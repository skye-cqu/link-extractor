import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { TOKEN_COLORS } from "@/styles/tokens";

const css = readFileSync(path.resolve(__dirname, "../src/styles/tokens.css"), "utf8");

function cssVariable(name: string): string {
  const match = new RegExp(`--${name}:\\s*([^;]+);`).exec(css);
  if (!match) throw new Error(`tokens.css 里没有 --${name}`);
  return match[1].trim().replace(/\s+/g, " ");
}

/** WCAG 相对亮度 */
function luminance(hex: string): number {
  const channels = [1, 3, 5].map((offset) => {
    const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

test("tokens.ts 与 tokens.css 的颜色值一致", () => {
  (Object.keys(TOKEN_COLORS) as (keyof typeof TOKEN_COLORS)[]).forEach((key) => {
    if (key === "white") return;
    expect(TOKEN_COLORS[key], key).toBe(cssVariable(key));
  });
});

test("品牌色取自参考图实测值", () => {
  expect(TOKEN_COLORS.brand.toUpperCase()).toBe("#6867F3");
});

test("主按钮上的白字对比度不低于 4.5:1", () => {
  const ratio = contrast(TOKEN_COLORS["brand-strong"], "#FFFFFF");
  expect(ratio).toBeGreaterThanOrEqual(4.5);
  // 参考图原色略低于标准,所以按钮用的是加深一档的 brand-strong
  expect(contrast(TOKEN_COLORS.brand, "#FFFFFF")).toBeLessThan(4.5);
});

test("各级文字色在白底上的对比度", () => {
  expect(contrast(TOKEN_COLORS["text-1"], "#FFFFFF")).toBeGreaterThanOrEqual(12);
  expect(contrast(TOKEN_COLORS["text-2"], "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
  // 三级文字只用于占位和弱提示,标准放宽到 3:1
  expect(contrast(TOKEN_COLORS["text-3"], "#FFFFFF")).toBeGreaterThanOrEqual(3);
});

test("tokens.css 里的颜色在 tokens.ts 中都有对应项", () => {
  const names = [...css.matchAll(/(--[a-z0-9-]+):\s*(#[0-9A-Fa-f]{6});/g)].map((match) => match[1].slice(2));
  expect(names.length).toBeGreaterThan(10);
  names.forEach((name) => {
    expect(TOKEN_COLORS[name as keyof typeof TOKEN_COLORS], name).toBeDefined();
  });
});

test("语义色的文字版本在白底上不低于 4.5:1", () => {
  (["success-text", "danger-text", "warning-text"] as const).forEach((name) => {
    expect(contrast(TOKEN_COLORS[name], "#FFFFFF"), name).toBeGreaterThanOrEqual(4.5);
  });
});

test("浅底上的品牌色文字用 brand-deep", () => {
  (["brand-soft", "fill", "bg", "white"] as const).forEach((bg) => {
    expect(contrast(TOKEN_COLORS["brand-deep"], TOKEN_COLORS[bg]), bg).toBeGreaterThanOrEqual(4.5);
  });
  // brand-strong 只够用在白底上
  expect(contrast(TOKEN_COLORS["brand-strong"], TOKEN_COLORS["brand-soft"])).toBeLessThan(4.5);
});
