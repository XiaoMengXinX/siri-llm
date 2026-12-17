import assert from "node:assert/strict";
import { test } from "node:test";
import "./surge-global.mjs";
import { resolveConfig } from "../src/config.mjs";
import { IMAGE_TOOL, generateImage } from "../src/image.mjs";
import { buildRequest, parseResponse } from "../src/llm.mjs";
import { answerParts, citedAnswer } from "../src/search.mjs";
import { readSettings } from "../src/settings.mjs";
import { openPanel } from "./panel-harness.mjs";
import { stubHttp } from "./helpers.mjs";

const messages = [{ role: "user", parts: [{ type: "text", text: "最新消息" }] }];
const config = (Provider, args = {}) => resolveConfig({ Provider, GrokKey: "g", OpenAIKey: "o", ClaudeKey: "c", GeminiKey: "m", DeepSeekKey: "d", ...args });
const request = cfg => {
	const req = buildRequest(cfg, "系统", messages, { tools: [IMAGE_TOOL], search: cfg.search });
	return { ...req, body: JSON.parse(req.body) };
};
const parse = json => parseResponse(200, JSON.stringify(json), "application/json", true);
const ref = { type: "url_citation", title: "来源", url: "https://example.org/" };
const message = { type: "message", content: [{ type: "output_text", text: "最新消息", annotations: [{ ...ref, end_index: 2 }] }] };

test("Grok 和 OpenAI 仅在对话开启搜索时切到 Responses，保留画图工具", () => {
	for (const id of ["grok", "openai"]) {
		const cfg = config(id);
		const { body, url } = request(cfg);
		assert.equal(url, cfg.baseURL + "/responses");
		assert.equal(body.store, false);
		assert.equal(body.reasoning_effort, undefined);
		assert.deepEqual(body.tools.map(t => t.type), ["web_search", "function"]);
		assert.equal(body.tools[1].name, "generate_image");
		const compose = buildRequest(cfg, "撰写", messages);
		assert.ok(compose.url.endsWith("/chat/completions"));
		assert.equal(JSON.parse(compose.body).tools, undefined);
		const off = request(config(id, { WebSearch: "0" }));
		assert.ok(off.url.endsWith("/chat/completions"));
		assert.equal(off.body.tools[0].function.name, "generate_image");
	}
	assert.equal(request(config("grok", { XSearch: "1" })).body.tools[1].type, "x_search");
});

test("DeepSeek 和 Claude 沿用原协议，服务端搜索和客户端画图各自声明", () => {
	const ds = request(config("deepseek"));
	assert.ok(ds.url.endsWith("/chat/completions"));
	assert.deepEqual(ds.body.tools.map(t => t.type), ["deepseek_web_search", "deepseek_read_url", "function"]);
	assert.deepEqual(ds.body.thinking, { type: "disabled" });
	assert.equal(request(config("deepseek", { ReadURL: "0" })).body.tools.length, 2);
	const claude = request(config("claude"));
	assert.ok(claude.url.endsWith("/messages"));
	assert.deepEqual(claude.body.tools[0], { name: "web_search", type: "web_search_20250305" });
	assert.deepEqual(claude.body.tools[1].input_schema, IMAGE_TOOL.parameters);
});

test("Gemini 联网用原生接口，解析 grounding 和画图请求，跳过思考", () => {
	const { url, headers, body } = request(config("gemini"));
	assert.ok(url.endsWith(":generateContent"));
	assert.equal(headers["x-goog-api-key"], "m");
	assert.equal(headers.Authorization, undefined);
	assert.deepEqual(body.tools, [{ googleSearch: {} }, { functionDeclarations: [IMAGE_TOOL] }]);
	assert.equal(body.toolConfig.includeServerSideToolInvocations, true);
	const parts = [{ thought: true, text: "思考" }, { text: "结果" }, { functionCall: { name: "generate_image", args: { prompt: "ink" } } }];
	const result = parse({ candidates: [{ content: { parts }, groundingMetadata: { groundingChunks: [{ web: { uri: ref.url, title: ref.title } }] } }] });
	assert.equal(result.text, "结果");
	assert.equal(result.sources[0].url, ref.url);
	assert.deepEqual(result.toolCalls, [{ name: "generate_image", arguments: { prompt: "ink" } }]);
});

test("中转完整地址切换协议，额外工具去重，画图参数保持有效", () => {
	const cfg = config("relay", { RelayURL: "https://example.org/v1/chat/completions", RelayModel: "m" });
	cfg.body = { tools: [{ type: "web_search", search_context_size: "low" }, { type: "function", name: "generate_image" }] };
	const { url, body } = request(cfg);
	assert.equal(url, "https://example.org/v1/responses");
	assert.equal(body.tools.length, 2);
	assert.equal(body.tools[0].search_context_size, "low");
	assert.deepEqual(body.tools[1].parameters, IMAGE_TOOL.parameters);
});

test("回显工具或正文含网址都不能证明执行了搜索，真实引用按位置显示", () => {
	const echoed = parse({ tools: [{ type: "web_search" }], output: [{ type: "message", content: "官网 https://example.org/" }] });
	assert.equal(echoed.searched, false);
	const result = parse({ output: [{ type: "web_search_call", status: "completed" }, message] });
	assert.equal(result.searched, true);
	assert.equal(citedAnswer(result), "最新 [来源](https://example.org/)消息");
	const ds = parse({ choices: [{ message: { content: "最新消息", annotations: [{ url_citation: ref }] } }] });
	assert.equal(ds.sources[0].url, ref.url);
	const claude = parse({ content: [{ type: "text", text: "新闻", citations: [ref, ref, { url: "javascript:alert(1)" }] }] });
	assert.equal(claude.sources.length, 1);
	assert.throws(() => parse({ content: [{ type: "web_search_tool_result", content: { type: "web_search_tool_result_error", error_code: "unavailable" } }] }), /联网搜索失败/);
	assert.throws(() => parse({ output: [{ type: "web_search_call", status: "failed" }] }), /联网搜索失败/);
});

test("新闻中的多条内部引用不进入 Siri 和面板，保留列表、链接及普通文字", () => {
	const text = "- 第一条。 \uE200cite\uE202turn0search5\uE202turn0search7\uE202turn0search11\uE201\n- [官网](https://example.org/) \uE200cite\uE202turn0view1\uE201\n- cite 和 turn0search0";
	const result = parse({ output: [{ type: "web_search_call", status: "completed" }, { type: "message", content: text }] });
	assert.equal(result.text, "- 第一条。\n- [官网](https://example.org/)\n- cite 和 turn0search0");
	assert.equal(result.searched, true);
	assert.deepEqual(result.sources, []);
	assert.equal(citedAnswer(result), result.text);
});

test("去掉内部标记后，结构化来源仍跟在原文对应位置", () => {
	const prefix = "前文。\uE200cite\uE202turn1search2\uE201𠮷野";
	const part = { type: "output_text", text: prefix + "的消息", annotations: [{ ...ref, end_index: Array.from(prefix).length }] };
	const result = parse({ output: [{ type: "message", content: [part] }] });
	assert.equal(citedAnswer(result), "前文。𠮷野 [来源](https://example.org/)的消息");
	assert.deepEqual(answerParts(result.text, result.sources), ["前文。𠮷野", result.sources[0], "的消息"]);
});

test("中转 SSE 分片拼接后识别完整引用，保留相邻标点", () => {
	const data = ["消息\uE200ci", "te\uE202turn0sea", "rch5\uE201。"].map(delta => "data: " + JSON.stringify({ type: "response.output_text.delta", delta }));
	const result = parseResponse(200, data.join("\n\n"), "text/event-stream", true);
	assert.equal(result.text, "消息。");
	assert.equal(result.searched, false);
});

test("中转返回 SSE 时从完整事件读取来源和画图参数，正文只出现一次", () => {
	const response = { output: [message, { type: "function_call", name: "generate_image", arguments: '{"prompt":"ink"}' }] };
	const data = [{ type: "response.output_text.delta", delta: "最新消息" }, { type: "response.completed", response }];
	const reply = parseResponse(200, data.map(e => "data: " + JSON.stringify(e)).join("\n\n"), "text/event-stream", true);
	assert.equal(reply.text, "最新消息");
	assert.equal(reply.sources[0].url, ref.url);
	assert.equal(reply.toolCalls[0].arguments.prompt, "ink");
});

test("模型页默认按需联网，关闭时保留独立的 X 搜索偏好", async () => {
	const panel = await openPanel({ args: { GrokKey: "g" } });
	panel.go("模型");
	assert.equal(panel.switchOf("联网搜索").getAttribute("aria-checked"), "true");
	panel.switchOf("搜索 X").click();
	panel.switchOf("联网搜索").click();
	panel.button("保存").click();
	await panel.settle();
	assert.deepEqual(readSettings(), { WebSearch: "0", XSearch: "1" });
	assert.equal(panel.switchOf("联网搜索").getAttribute("aria-checked"), "false");
});

test("绘图请求提前超时时标明所处阶段、代理和请求时限，避免重复计费", async t => {
	const seen = stubHttp(t, "post", (_, cb) => cb("timeout"));
	const image = { baseURL: "https://example.org/v1/responses", model: "img" };
	await assert.rejects(generateImage(image, "ink", { timeout: 55 }), /图片生成超时.*Surge.*55 秒/);
	assert.equal(seen.length, 1);
	assert.equal(seen[0].url, "https://example.org/v1/images/generations");
});
