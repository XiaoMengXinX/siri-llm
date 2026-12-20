function withoutSearch({ serverTools, body = {}, ...base }) {
	const { tools, tool_choice, web_search_options, enable_search, ...params } = body;
	return { ...base, body: params };
}

/** 识屏优先沿用联网时的协议，两种接口都只保留识屏工具。 */
export function screenConfig({ searchConfig, ...cfg }) {
	const chat = withoutSearch(cfg);
	return searchConfig ? { ...chat, ...withoutSearch(searchConfig), chatConfig: chat } : chat;
}
