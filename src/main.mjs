import { actionFor, actionPrompt, calendarOptions, clarifyCalendar, continuePreview, deviceCommand, hasDeviceAssistant, prepareAction, screenTool } from "./actions.mjs";
import { secondsLeft } from "./budget.mjs";
import { BLANK_REFINEMENTS, composeSystem, splitCompose } from "./compose.mjs";
import { resolveConfig, TOOL_DEFAULTS } from "./config.mjs";
import { FEATURE_NAMES, identifyFeature, isEnabled } from "./features.mjs";
import { headerOf } from "./headers.mjs";
import { IMAGE_TOOL, generateImage, publishImage } from "./image.mjs";
import { callModel, imageRejected, toolsRejected } from "./llm.mjs";
import { complete, log, setLogLevel } from "./log.mjs";
import { notify } from "./notify.mjs";
import { APP, FIX_HINT, PARAMS } from "./platform.mjs";
import { citedAnswer, screenConfig } from "./search.mjs";
import { finishAction, recallConversation, rememberConversation } from "./session.mjs";
import { loadArgs } from "./settings.mjs";
import { IMAGE_GONE, SIRI_VISION_MODEL_ID, buildComposeBody, buildDeviceCall, buildSiriBody, buildSiriImageBody, deriveSummary, describeShape, detectRequest, newChoiceId, newSessionId, parseSiriRequest, sessionIdOf, stripImages, userText } from "./siri.mjs";
import { recordPass, recordRequest } from "./state.mjs";
import { noVisionText, visionSummary } from "./vision.mjs";

const SSE_HEADERS = { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache" };
/** 配置有问题、拿不到服务商网址时，continue_url 用千问官网 */
const FALLBACK_SITE = "https://m.qianwen.com/";
/** 总共允许的时间用掉大半之后，剩下不足这么多秒就不再发起新的请求（画图、重试），直接说明原因 */
const MIN_SECONDS = 5;

const reasonOf = error => error?.message ?? String(error);
/** 把几行字拼成一段，空的行去掉 */
const lines = (...parts) => parts.filter(Boolean).join("\n");
/** 请求失败时显示给用户的回答（显示在 Siri 的回答里，或写作工具的正文里）。hint 是原因后面补充的一行建议 */
const failure = (cfg, reason, hint = "") => ({ ok: false, kind: "text", text: lines("请求失败", `服务商：${cfg.label} · ${cfg.model}`, `原因：${reason}`, hint), error: reason });
/** 服务商说图片有问题时，提醒用户这个模型可能不能识图 */
const imageHint = error => (imageRejected(error) ? "提示：这个模型可能不能识图，请换一个能识图的模型。" : "");
/** 日志里怎么称呼这一类请求 */
const ACTION = { chat: "对话", compose: "创作", vision: "视觉" };

/**
 * 通知里能写的出错原因。通知可能显示在锁屏上，所以不写请求的内容：
 * JSON 解析错误的说明里会带上一段原文，只说「数据格式有误」；其余的截短。
 * @param {unknown} error 捕获到的错误
 * @returns {string} 一句话
 */
const safeReason = error => (error instanceof SyntaxError ? "数据格式有误" : reasonOf(error).slice(0, 80));

/**
 * 这条请求没有用上你的模型、原样交给了千问：弹一条通知告诉你。
 * @param {string} subtitle 一句话说明发生了什么
 * @param {string} body 补充说明
 */
const notifyPassThrough = (subtitle, body) => notify("Siri 大模型", subtitle, body);

/**
 * 读出请求里的消息，并判断是 Siri 对话还是写作工具里的「撰写」（见 detectRequest）。
 * @param {string|object|undefined} raw `$request.body`
 * @param {Record<string, string>|undefined} headers `$request.headers`（里面的 User-Agent 用来认是哪一类功能，见 features.mjs）
 * @returns {object|null} 消息、工具回执和请求种类
 */
function readRequest(raw, headers) {
	try {
		const body = typeof raw === "string" ? JSON.parse(raw) : raw;
		log.debug("Siri 请求结构：", JSON.stringify(describeShape(body)));
		const format = { ...detectRequest(body), feature: identifyFeature(headerOf(headers, "user-agent"), body) };
		// 只有 Siri 的话是语音转写出来的，才需要去掉「问千问」这类唤起说法；写作工具里是打字输入的要求，视觉智能是照片
		const messages = parseSiriRequest(body, { clean: format.feature === "chat" });
		if (Array.isArray(body.tool_call_outputs) && body.tool_call_outputs.length && !messages.length) {
			return { ...format, outputs: body.tool_call_outputs, choiceId: body.previous_choice_id };
		}
		return messages.length ? { messages, available: hasDeviceAssistant(body), ...format, choiceId: body.previous_choice_id } : null;
	} catch {
		return null;
	}
}

/**
 * 仅启用画图时保留普通对话重试。搜索工具被拒绝时直接提示。
 * @param {object} cfg resolveConfig 的成功结果
 * @param {object[]} input 内部消息
 * @param {object[]|undefined} tools 可以让模型调用的工具
 * @param {() => number} left 还剩多少秒
 * @returns {Promise<{text:string,toolCalls:object[]}>} 模型的回答
 */
async function askModel(cfg, input, tools, left) {
	try {
		return await callModel(cfg, input, { tools, search: cfg.search, timeout: left() });
	} catch (error) {
		if (cfg.search || !tools?.length || tools.some(t => t.name !== IMAGE_TOOL.name) || !toolsRejected(error) || left() < MIN_SECONDS) throw error;
		log.warn("模型或中转不支持工具调用，改用普通对话（这样不能画图）");
		return callModel(cfg, input, { timeout: left() });
	}
}

/**
 * 模型决定要画图后：请求画图接口，把图片存到本地，拿到给 Siri 的图片地址。
 * @param {object} cfg resolveConfig 的成功结果
 * @param {object[]} messages 内部消息（取不到画图描述时用用户说的话）
 * @param {{arguments:{prompt?:string,caption?:string}}} call 模型的工具调用
 * @param {string} replyText 模型同时说的话（可能为空）
 * @param {() => number} left 还剩多少秒
 * @returns {Promise<object>} 本次结果
 */
async function drawImage(cfg, messages, call, replyText, left) {
	const prompt = String(call.arguments?.prompt ?? "").trim() || userText(messages);
	const caption = String(call.arguments?.caption ?? "").trim() || replyText.trim() || prompt;
	const fail = reason => ({ ok: false, kind: "image", text: lines("画图失败", `绘图：${cfg.image.label} · ${cfg.image.model}`, `原因：${reason}`), error: reason });
	if (!prompt) return fail("模型没有给出画图的描述。");
	if (left() < MIN_SECONDS) return fail(`等待时间不够了，请在${PARAMS}里把 Timeout 调大一些。`);
	try {
		const bytes = await generateImage(cfg.image, prompt, { timeout: left(), policy: cfg.policy });
		return { ok: true, kind: "image", text: caption, image: { ...publishImage(bytes), prompt } };
	} catch (error) {
		return fail(reasonOf(error));
	}
}

/**
 * 处理写作工具里的「撰写」：只请求模型写文字（不画图），回答按约定的格式拆成正文和三条修改建议。
 * @param {object} cfg resolveConfig 的成功结果
 * @param {object[]} messages 内部消息
 * @param {number} started 开始时间（毫秒），用来算还剩多少时间
 * @returns {Promise<{ok:boolean,kind:"text",text:string,refinements:string[],error?:string}>} 本次结果；失败时 text 是给用户看的说明
 */
async function compose(cfg, messages, started) {
	const input = cfg.vision ? messages : stripImages(messages);
	try {
		const reply = await callModel(cfg, input, { system: composeSystem(cfg.composePrompt), timeout: secondsLeft(started, cfg.timeout) });
		const { body, refinements } = splitCompose(reply.text);
		return body ? { ok: true, kind: "text", text: body, refinements } : { ...failure(cfg, "模型没有返回内容。"), refinements: BLANK_REFINEMENTS };
	} catch (error) {
		return { ...failure(cfg, reasonOf(error)), refinements: BLANK_REFINEMENTS };
	}
}

/**
 * 处理视觉智能（相机识图）：用户消息里只有一张照片。模型不能识图时直接说明、不去问模型；能识图就用视觉智能提示词，不带任何工具。
 * @param {object} cfg resolveConfig 的成功结果
 * @param {object[]} messages 内部消息
 * @param {number} started 开始时间（毫秒），用来算还剩多少时间
 * @returns {Promise<{ok:boolean,kind:"text",text:string,error?:string}>} 本次结果；失败时 text 是给用户看的说明
 */
async function see(cfg, messages, started) {
	if (!cfg.vision) return { ok: false, kind: "text", text: noVisionText(cfg), error: "当前模型不支持识图" };
	try {
		const reply = await callModel(cfg, messages, { system: cfg.visionPrompt, timeout: secondsLeft(started, cfg.timeout) });
		const text = reply.text.trim();
		return text ? { ok: true, kind: "text", text } : failure(cfg, "模型没有返回内容。");
	} catch (error) {
		return failure(cfg, reasonOf(error), imageHint(error));
	}
}

/**
 * 处理对话、绘图和本轮允许的系统操作。
 * @param {object} cfg resolveConfig 的成功结果
 * @param {object[]} messages 内部消息
 * @param {number} started 开始时间（毫秒），用来算还剩多少时间
 * @param {object|null} action 当前请求允许的系统操作
 * @param {object} args 当前设置
 * @returns {Promise<{ok:boolean,kind:"text"|"image"|"action",text:string,error?:string,image?:object,template?:string,fields?:object,contentReference?:string}>} 本次结果；失败时 text 是给用户看的说明
 */
async function converse(cfg, messages, started, action, args) {
	const withImage = messages.at(-1).parts.some(p => p.type === "image");
	if (action?.screen && !withImage) {
		const text = "Siri 没有传来屏幕图片，日程尚未保存。请打开活动页面，重新唤起 Siri 识别屏幕。";
		return { ok: false, kind: "text", text, error: text };
	}
	if (action && withImage && !cfg.vision) return failure(cfg, noVisionText(cfg));
	const unavailable = "Siri 本轮未开放系统操作，未保存。可以先查询详情，再直接向 Siri 追问。";
	if (action?.unavailable && !withImage) return { ok: false, kind: "text", text: unavailable, error: unavailable };
	const extracting = action?.clarifying || action?.preview || (withImage && action?.tool?.name === "create_calendar_event");
	if (action) cfg = { ...cfg, system: actionPrompt(action, args, extracting, cfg.system) };
	if (extracting) cfg = screenConfig(cfg);
	const tools = cfg.image?.ok && !action ? [IMAGE_TOOL] : [];
	if (action?.tool) tools.push(extracting ? screenTool(action.tool) : action.tool);
	if (extracting) {
		let start = messages.length - 1;
		while (start >= 2 && messages[start - 1].calendarQuestionId && !messages[start].parts.some(p => p.type === "image")) start -= 2;
		if (!cfg.vision || !messages[start].parts.some(p => p.type === "image")) return failure(cfg, "原图已不可用，请重新识别屏幕。");
		messages = messages.slice(start);
	}
	const left = () => secondsLeft(started, cfg.timeout);
	const input = cfg.vision ? messages : stripImages(messages);
	const fail = reason => failure(cfg, reason);

	let reply;
	try {
		reply = await askModel(cfg, input, tools, left);
		if (action?.tool) {
			const selected = reply.toolCalls.find(item => item.name === action.tool.name);
			if (selected) {
				if (extracting && reply.toolCalls.every(item => item.name === selected.name)) return calendarOptions(action, reply.toolCalls);
				if (reply.toolCalls.length !== 1) return fail("请一次只创建一项记录。");
				return prepareAction(action, selected.arguments);
			}
			if (extracting) return clarifyCalendar(reply);
			if (!reply.toolCalls.length && /[?\uFF1F]$/.test(reply.text.trim())) {
				return { kind: "text", ok: true, text: reply.text, actionQuestion: action.tool.name };
			}
			return fail("未提交系统操作。请补充具体信息，并确认模型支持工具调用。");
		}
	} catch (error) {
		return failure(cfg, reasonOf(error), imageHint(error));
	}
	const call = reply.toolCalls.find(item => item.name === IMAGE_TOOL.name);
	if (call && tools.includes(IMAGE_TOOL)) return drawImage(cfg, messages, call, reply.text, left);
	const text = citedAnswer(reply);
	if (action?.unavailable) return { ok: true, kind: "text", text: lines(text, unavailable) };
	return text ? { ok: true, kind: "text", text } : fail("模型没有返回内容。");
}

/**
 * 这条请求属于哪段会话、前文是什么。追问发往 /v1/sessions/<会话号>/responses，请求里只有新的一句话，
 * 前文要从自己存的对话里取回来，接在新的话前面；第一次提问就新开一个会话号。
 * @param {string|undefined} url `$request.url`
 * @param {object[]} asked 请求里的内部消息
 * @returns {{session:{id:string,resumed:boolean},messages:object[]}} 会话，以及要发给模型的完整消息
 */
function openSession(url, asked) {
	const id = sessionIdOf(url);
	if (!id) return { session: { id: newSessionId(), resumed: false }, messages: asked };
	// 请求里已经带着之前的回答，说明发来的就是完整的对话，不用再接
	const before = asked.some(message => message.role === "assistant") ? [] : recallConversation(id);
	const photos = before.flatMap(message => message.parts).filter(part => part.type === "image").length;
	if (before.length) log.info(`追问：带上前文 ${before.length} 条，照片 ${photos} 张`);
	else log.warn("追问：没找到这段对话的前文（已过期或没存下来），只按这一句回答");
	return { session: { id, resumed: true }, messages: [...before, ...asked] };
}

/**
 * 按请求种类把结果包成响应体：写作工具要 {body, refinements}，Siri 要文字或图片回答。
 * @param {{mode:"chat"|"compose",feature:string,contentKey:string,outcome:object,messages:object[],continueUrl:string,session:{id:string,resumed:boolean}}} options mode 是请求种类；contentKey 是请求要求的放正文的键；outcome 是本次结果；messages 用来取标题；session 是这条响应所属的会话
 * @returns {string} 完整的 SSE 文本
 */
function buildBody({ mode, feature, contentKey, outcome, messages, continueUrl, session }) {
	if (mode === "compose") return buildComposeBody({ text: outcome.text, refinements: outcome.refinements ?? BLANK_REFINEMENTS, contentKey, continueUrl, session });
	if (feature === "vision") return buildSiriBody({ text: outcome.text, continueUrl, summary: visionSummary(outcome.text), model: SIRI_VISION_MODEL_ID, session });
	const summary = deriveSummary(messages);
	return outcome.ok && outcome.kind === "image" ? buildSiriImageBody({ ...outcome.image, caption: outcome.text, summary, continueUrl, session }) : buildSiriBody({ text: outcome.text, continueUrl, summary, session });
}

/**
 * http-request 脚本入口：拦下 Siri 发往千问的请求，改调你配置的模型，再按千问的格式把结果交给 Siri。
 * 任何环节出错都保证只调用一次 `$done`：看不懂的请求原样放行（同时弹一条通知），其余错误显示在 Siri 的回答里。
 * @returns {Promise<void>} `$done` 被调用后结束
 */
export async function run() {
	let finished = false;
	const finish = payload => {
		if (finished) return;
		finished = true;
		complete(payload);
	};
	const respond = body => finish({ response: { status: 200, headers: SSE_HEADERS, body } });
	try {
		const args = loadArgs();
		setLogLevel(args.LogLevel);
		const request = readRequest(globalThis.$request?.body, globalThis.$request?.headers);
		if (!request) {
			log.warn("请求体不是预期的 Siri 格式，已原样放行");
			notifyPassThrough("请求格式看不懂，已交给千问", lines("这条请求不是预期的 Siri 对话，没有用你的模型。", "把日志等级调到 DEBUG 再问一次，日志里会有请求的结构。"));
			return finish({});
		}

		const { mode, contentKey, feature } = request;
		const actionsEnabled = (args.SiriActions ?? TOOL_DEFAULTS.SiriActions) === "1";
		if (request.outputs) {
			const id = sessionIdOf(globalThis.$request?.url);
			const result = finishAction(id, request.choiceId, request.outputs);
			if (!result && (!isEnabled(args, feature) || !actionsEnabled)) return finish({});
			const text = result?.text ?? "没有匹配的系统操作回执，请检查设备上的记录。";
			const cfg = resolveConfig(args);
			recordRequest({ ok: !!result?.ok, kind: "action", feature, provider: cfg.provider, model: cfg.model, label: cfg.label, ms: result?.ms ?? 0, chars: text.length, error: result?.ok ? undefined : text });
			const body = buildSiriBody({ text, contentKey, summary: "系统操作", continueUrl: cfg.site || FALLBACK_SITE, session: id ? { id, resumed: true } : undefined });
			return respond(body);
		}
		if (!isEnabled(args, feature)) {
			log.info(`${FEATURE_NAMES[feature]}已在设置里关闭，原样放行`);
			recordPass(feature);
			return finish({});
		}
		const { session, messages } = openSession(globalThis.$request?.url, request.messages);
		const cfg = resolveConfig(args);
		if (mode === "chat" && actionsEnabled) request.action = actionFor(request.available, messages, request.choiceId);
		const started = Date.now();
		const handler = mode === "compose" ? compose : feature === "vision" && !request.action ? see : converse;
		const previous = messages.at(-2)?.draft;
		const continued = request.action?.local ?? continuePreview(request.action, previous, request.choiceId);
		const outcome = continued ?? (cfg.ok ? await handler(cfg, messages, started, request.action, args) : { ok: false, kind: "text", text: lines("还没配置好", `原因：${cfg.error}`, `处理：${FIX_HINT}`), error: cfg.error });
		const continueUrl = cfg.site || FALLBACK_SITE;
		if (outcome.kind === "action") {
			const { command, error } = deviceCommand(outcome, args);
			if (error) return respond(buildSiriBody({ text: error + "未提交给 Siri。", session, continueUrl, contentKey, summary: "系统操作" }));
			const { body, id, choiceId } = buildDeviceCall({ command, session, continueUrl });
			if (rememberConversation(session.id, messages, Date.now(), { id, choiceId, started, confirmation: outcome.text })) {
				log.info("已交给 Siri，等待系统操作回执");
				return respond(body);
			}
			const text = "无法保存操作状态，未提交给 Siri。";
			return respond(buildSiriBody({ text, session, continueUrl, contentKey, summary: "系统操作" }));
		}
		const ms = Date.now() - started;
		recordRequest({ ok: outcome.ok, kind: outcome.kind, feature, provider: cfg.provider, label: cfg.label, model: cfg.model, ms, chars: outcome.text.length, error: outcome.error });
		log.info(`${outcome.kind === "image" ? "绘图" : ACTION[feature]} ${cfg.label ?? "-"} ${cfg.model ?? "-"} ${outcome.ok ? "成功" : `失败：${outcome.error}`} · ${ms} 毫秒 · ${outcome.text.length} 字`);

		if (outcome.ok) {
			const talk = cfg.vision ? messages : stripImages(messages, IMAGE_GONE);
			const answer = { role: "assistant", parts: [{ type: "text", text: outcome.text }] };
			if (outcome.actionQuestion) {
				session.choiceId = newChoiceId();
				answer.choiceId = session.choiceId;
				answer.actionQuestion = outcome.actionQuestion;
			}
			if (outcome.draft || outcome.calendarQuestion) {
				session.choiceId = newChoiceId();
				if (outcome.draft) answer.draft = { choiceId: session.choiceId, ...outcome.draft };
				else {
					answer.calendarQuestionId = session.choiceId;
					if (outcome.events) answer.events = outcome.events;
				}
				const saved = rememberConversation(session.id, [...talk, answer]);
				const text = saved ? outcome.text : "无法保留日程信息，请重新识别屏幕。";
				return respond(buildSiriBody({ text, session, continueUrl, summary: outcome.calendarQuestion ? "确认场次" : "日程预览", model: feature === "vision" ? SIRI_VISION_MODEL_ID : undefined }));
			}
			rememberConversation(session.id, [...talk, answer]);
		}

		const body = buildBody({ mode, feature, contentKey, outcome, messages, continueUrl, session });
		respond(body);
	} catch (error) {
		log.error(reasonOf(error));
		// 已经交出响应之后才出的错，请求并没有放行，不用通知
		if (!finished) notifyPassThrough("脚本出错，请求已交给千问", lines(`原因：${safeReason(error)}`, `详细情况看 ${APP} 的日志。`));
		finish({});
	}
}
