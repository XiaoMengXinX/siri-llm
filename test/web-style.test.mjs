import assert from "node:assert/strict";
import { test } from "node:test";
import { STYLE } from "../src/web-style.mjs";

/** 取样式里 from 之后的第一个 :root 块的内容（这些块里没有嵌套的花括号） */
const rootBlock = (from = 0, selector = ":root") => {
	const open = STYLE.indexOf(selector + "{", from) + selector.length;
	assert.ok(open >= selector.length);
	return STYLE.slice(open + 1, STYLE.indexOf("}", open));
};

/** "--a:1;--b:rgba(1,2,3,.5)" 转成 { "--a": "1", "--b": "rgba(1,2,3,.5)" } */
const variables = text =>
	Object.fromEntries(
		text
			.split(";")
			.filter(Boolean)
			.map(item => {
				const at = item.indexOf(":");
				return [item.slice(0, at).trim(), item.slice(at + 1).trim()];
			}),
	);

const LIGHT = variables(rootBlock());
const DARK = { ...LIGHT, ...variables(rootBlock(STYLE.indexOf("@media (prefers-color-scheme:dark)"))) };

/** "#rgb"、"#rrggbb" 或 "rgba(r,g,b,a)" 转成 { r, g, b, a } */
function color(text) {
	const value = text.trim().toLowerCase();
	const hex = /^#([0-9a-f]{6}|[0-9a-f]{3})$/.exec(value);
	if (hex) {
		const full = hex[1].length === 3 ? [...hex[1]].map(digit => digit + digit).join("") : hex[1];
		const n = Number.parseInt(full, 16);
		return { r: n >> 16, g: (n >> 8) & 255, b: n & 255, a: 1 };
	}
	const rgba = /^rgba?\(([^)]*)\)$/.exec(value);
	if (rgba) {
		const [r, g, b, a = 1] = rgba[1].split(",").map(Number);
		return { r, g, b, a };
	}
	throw new Error(`认不出的颜色：${text}`);
}

/** top 盖在 bottom 上的结果（bottom 当作不透明） */
const over = (top, bottom) => ({ r: top.r * top.a + bottom.r * (1 - top.a), g: top.g * top.a + bottom.g * (1 - top.a), b: top.b * top.a + bottom.b * (1 - top.a), a: 1 });

const channel = value => {
	const s = value / 255;
	return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const luminance = ({ r, g, b }) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
const contrast = (a, b) => {
	const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (high + 0.05) / (low + 0.05);
};

const minimal = "html.theme-minimal";
const simple = variables(rootBlock(0, minimal));
const simpleDark = variables(rootBlock(STYLE.indexOf("@media (prefers-color-scheme:dark){html.theme-minimal"), minimal));

for (const [name, palette] of [
	["浅色", LIGHT],
	["深色", DARK],
	["简约浅色", { ...LIGHT, ...simple }],
	["简约深色", { ...DARK, ...simple, ...simpleDark }],
]) {
	const read = key => color(palette["--" + key]);
	test(name + "正文、状态和控件满足 WCAG 对比度", () => {
		const check = (fg, bg, threshold = 4.5) => {
			const ratio = contrast(read(fg), bg);
			assert.ok(ratio >= threshold, name + " " + fg + " 只有 " + ratio.toFixed(2) + ":1");
		};
		for (const key of ["bg", "surface", "field"]) {
			for (const text of ["text", "muted", "link", "good", "bad", "warn"]) check(text, read(key));
			check("faint", read(key), 3);
		}
		check("link", read("tint"));
		check("on-accent", read("accent"));
		check("surface", read("bad"));
		for (const base of ["#000", "#fff"]) {
			const nav = over(read("nav"), color(base));
			for (const text of ["text", "muted", "link"]) check(text, nav);
		}
	});
}

test("导航模糊仅在浏览器支持且系统允许透明效果时启用", () => {
	assert.ok(STYLE.includes("(prefers-reduced-transparency:no-preference)"));
	assert.ok(STYLE.includes("(prefers-contrast:no-preference)"));
	assert.ok(STYLE.includes("(forced-colors:none)"));
	assert.ok(STYLE.includes("@supports ((-webkit-backdrop-filter:blur(1px)) or (backdrop-filter:blur(1px)))"));
	assert.ok(STYLE.includes("-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px)"));
	assert.ok(STYLE.includes("@media (prefers-contrast:more)"));
	assert.ok(STYLE.includes("@media (forced-colors:active)"));
	assert.ok(STYLE.includes("@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}"));
});

test("触控按钮、输入框及开关的点击区域至少 44px", () => {
	for (const selector of [".btn", ".link", ".row input[type=text],.search"]) {
		const rule = STYLE.split("\n").find(line => line.startsWith(selector + "{"));
		assert.match(rule, /height:44px/);
	}
	assert.match(STYLE, /\.switch\{[^}]*height:28px/);
	assert.match(STYLE, /\.switch:after\{[^}]*inset:-8px/);
});
