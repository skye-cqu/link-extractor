/**
 * 设计令牌中的颜色值，给需要具体色值的地方(AppIcon 的 SVG)使用。
 * 与 tokens.css 保持一致，tests/tokens.test.ts 会校验两边不漂移。
 */
export const TOKEN_COLORS = {
  brand: "#6867F3",
  "brand-strong": "#5F60EE",
  "brand-deep": "#4B4CD6",
  "brand-soft": "#ECECFE",
  "brand-soft-2": "#DFE0FD",
  "text-1": "#1A1A1A",
  "text-2": "#6B6B70",
  "text-3": "#8E8E93",
  "text-4": "#C5C5C9",
  line: "rgba(0, 0, 0, 0.06)",
  bg: "#F6F7FB",
  card: "#FFFFFF",
  fill: "#F2F3F5",
  success: "#00B578",
  "success-text": "#008453",
  "success-soft": "#E3F6EE",
  warning: "#FF8F1F",
  "warning-text": "#B85000",
  "warning-soft": "#FFF1E3",
  danger: "#FA5151",
  "danger-text": "#DC2626",
  "danger-soft": "#FEECEC",
  white: "#FFFFFF",
} as const;

export type ColorToken = keyof typeof TOKEN_COLORS;

/** 令牌名或任意合法颜色值 → 具体颜色值 */
export function resolveColor(color: string): string {
  if (color.startsWith("#") || color.startsWith("rgb")) return color;
  const hit = (TOKEN_COLORS as Record<string, string>)[color.replace(/^--/, "")];
  return hit || color;
}
