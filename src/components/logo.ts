/** 品牌 Logo：紫色圆底 + 中心圆点 + 两段对称弧线 */

let cache = "";

export function logoSvgDataUrl(): string {
  if (cache) return cache;
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
    '<circle cx="32" cy="32" r="32" fill="#6867F3"/>' +
    '<path d="M33.05 12.03A20 20 0 0 0 12.01 32.7" fill="none" stroke="#FFFFFF" stroke-width="6.4" stroke-linecap="round"/>' +
    '<path d="M30.95 51.97A20 20 0 0 0 51.99 31.3" fill="none" stroke="#FFFFFF" stroke-width="6.4" stroke-linecap="round"/>' +
    '<circle cx="32" cy="32" r="9" fill="#FFFFFF"/>' +
    "</svg>";
  cache = `data:image/svg+xml;base64,${btoa(svg)}`;
  return cache;
}
