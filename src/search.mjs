import { GEMINI_ROOT } from "./urls.mjs";

/** 识屏提取日历场次，已走 Responses 的中转继续使用同一接口。 */
export function screenConfig(cfg) {
	const protocol = !["responses", "gemini", "anthropic", "azure"].includes(cfg.format) ? searchConfig(cfg, { readURL: true }) : cfg;
	const { nativeTools, serverTools, body = {}, ...base } = protocol;
	const { tools, tool_choice, web_search_options, enable_search, ...params } = body;
	if (base.format === "responses") params.tool_choice = "required";
	return { ...base, body: params, search: false };
}

/** 只调整这一轮对话的协议，保留原配置给识图、撰写和画图。 */
export function searchConfig(cfg, search) {
	const { provider, format } = cfg;
	if (format === "azure") throw new Error("当前 Azure 部署接口未配置搜索工具，请关闭联网搜索或选择支持搜索的服务商。");
	if (format === "anthropic") return { ...cfg, nativeTools: [{ type: "web_search_20250305", name: "web_search" }] };
	if (provider === "gemini") return { ...cfg, format: "gemini" };
	if (provider === "deepseek" || /^https:\/\/api\.deepseek\.com(?:\/|$)/i.test(cfg.baseURL)) {
		const nativeTools = [{ type: "deepseek_web_search" }];
		if (search.readURL) nativeTools.push({ type: "deepseek_read_url" });
		return { ...cfg, nativeTools };
	}
	const nativeTools = [{ type: "web_search" }];
	if (provider === "grok" && search.x) nativeTools.push({ type: "x_search" });
	// Chat Completions 的 reasoning_effort 在 Responses 中是嵌套字段。
	const { reasoning_effort, ...body } = cfg.body ?? {};
	if (reasoning_effort && provider !== "openai" && !body.reasoning) body.reasoning = { effort: reasoning_effort };
	return { ...cfg, format: "responses", baseURL: cfg.baseURL.replace(/\/chat\/completions\/?$/, ""), body, nativeTools };
}

/** 自定义参数可以细化同名工具，画图始终使用脚本自身的参数定义。 */
export function combineTools(functions = [], native = [], extra = []) {
	if (!Array.isArray(extra)) throw new Error("额外请求体参数中的 tools 必须是数组。");
	const tools = new Map();
	for (const tool of [...native, ...extra, ...functions]) {
		const name = tool.function?.name ?? tool.name ?? tool.type;
		tools.set(name, tool);
	}
	return [...tools.values()];
}

export function geminiRequest(cfg, system, messages, functions, maxTokens, headers) {
	const contents = messages.map(({ role, parts }) => ({
		role: role === "assistant" ? "model" : "user",
		parts: parts.map(p => p.type === "text" ? { text: p.text } : { inlineData: { mimeType: p.mime, data: p.data } }),
	}));
	const body = { systemInstruction: { parts: [{ text: system }] }, contents, tools: [{ googleSearch: {} }] };
	if (functions?.length) {
		body.tools.push({ functionDeclarations: functions });
		body.toolConfig = { includeServerSideToolInvocations: true };
	}
	if (maxTokens) body.generationConfig = { maxOutputTokens: maxTokens };
	const model = encodeURIComponent(cfg.model.replace(/^models\//, ""));
	return { url: `${GEMINI_ROOT}/models/${model}:generateContent`, headers, body: JSON.stringify(body) };
}

export function geminiReply(json) {
	const candidate = json.candidates?.[0];
	const parts = (candidate?.content?.parts ?? []).filter(part => !part.thought);
	const text = parts.map(part => part.text ?? "").join("");
	const toolCalls = parts.filter(p => p.functionCall).map(({ functionCall }) => ({ name: functionCall.name, arguments: functionCall.args ?? {} }));
	if (!text && !toolCalls.length) throw new Error(`Gemini 没有返回回答（${json.promptFeedback?.blockReason ?? candidate?.finishReason ?? "空响应"}）。`);
	return { text, toolCalls };
}

/** 从服务商返回的调用状态和引用识别实际联网，模型自己写的链接不作依据。 */
export function searchResult(json) {
	const sources = new Map();
	const add = (item, offset = 0) => {
		const ref = item?.url_citation ?? item;
		const url = ref?.url ?? ref?.uri;
		if (typeof url !== "string" || !/^https?:\/\/[^\s/]+(?:\/[^\s]*)?$/i.test(url)) return;
		if (sources.has(url)) return;
		const source = { url, title: String(ref.title || url.split("/")[2]) };
		if (Number.isInteger(ref.end_index)) source.end = offset + ref.end_index;
		sources.set(url, source);
	};
	let used = false;
	const calls = (json.output ?? []).filter(item => ["web_search_call", "x_search_call"].includes(item.type));
	let offset = 0;
	for (const item of json.output ?? []) {
		if (item.type !== "message" || !Array.isArray(item.content)) continue;
		for (const part of item.content) {
			part.annotations?.forEach(ref => add(ref, offset));
			offset += Array.from(part.text ?? "").length;
		}
	}
	const message = json.choices?.[0]?.message ?? json.choices?.[0]?.delta;
	message?.annotations?.forEach(ref => add(ref));
	calls.push(...(message?.server_tool_calls ?? []));
	for (const call of calls) {
		if (call.status === "failed" || call.error) throw new Error("联网搜索失败，请检查模型和中转的搜索权限。");
		if (call.status === "completed") used = true;
	}
	for (const block of json.content ?? []) {
		if (block.type === "web_search_tool_result") {
			if (block.content?.type === "web_search_tool_result_error") throw new Error(`联网搜索失败（${block.content.error_code}）。`);
			used = true;
		}
		if (block.type === "text") block.citations?.forEach(ref => add(ref));
	}
	if (json.stop_reason === "pause_turn") throw new Error("Claude 暂停了搜索，尚未生成完整回答。请缩小查询范围后重试。");
	const grounding = json.candidates?.[0]?.groundingMetadata;
	if (grounding?.webSearchQueries?.length) used = true;
	for (const chunk of grounding?.groundingChunks ?? []) add(chunk.web);
	for (const url of json.citations ?? []) add({ url });
	return { searched: used || sources.size > 0, sources: [...sources.values()] };
}

/** 部分中转把内部引用直接写入正文。拼完分片再移除，保留独立返回的 URL 引用。 */
const INTERNAL_CITE = / ?\uE200cite(?:\uE202turn\d+[a-z]+\d+)+\uE201/g;

export function cleanSearchReply(reply, text) {
	const body = text.trimStart();
	const indexed = reply.sources.filter(source => source.end !== undefined);
	// 上游按原文码点定位，先扣除开头的思考和空白，再按出现顺序扣除引用标记。
	const prefix = Array.from(reply.text.slice(0, reply.text.length - body.length)).length;
	for (const source of indexed) source.end -= prefix;
	let cursor = 0;
	let position = 0;
	const clean = body.replace(INTERNAL_CITE, (marker, offset) => {
		position += Array.from(body.slice(cursor, offset)).length;
		cursor = offset + marker.length;
		for (const source of indexed) {
			if (source.end > position) source.end = Math.max(position, source.end - marker.length);
		}
		return "";
	});
	return { ...reply, text: clean.trimEnd() };
}

/** 上游的 end_index 以 Unicode 码点计数。Siri 和面板共用同一份引用位置。 */
export function answerParts(text, sources) {
	if (!text || !sources?.length) return [text];
	const chars = Array.from(text);
	const parts = [];
	let position = 0;
	const endOf = source => source.end > 0 && source.end <= chars.length ? source.end : chars.length;
	for (const source of [...sources].sort((a, b) => endOf(a) - endOf(b))) {
		const end = endOf(source);
		if (end > position) parts.push(chars.slice(position, end).join(""));
		parts.push(source);
		position = end;
	}
	if (position < chars.length) parts.push(chars.slice(position).join(""));
	return parts;
}

export function citedAnswer(reply) {
	const text = reply.text.trim();
	const sources = reply.sources?.filter(({ url }) => !text.includes(url));
	return answerParts(text, sources).map(part => {
		if (typeof part === "string") return part;
		const label = part.title.replace(/[\[\]\r\n]/g, " ");
		const url = part.url.replaceAll("(", "%28").replaceAll(")", "%29");
		return ` [${label}](${url})`;
	}).join("");
}
