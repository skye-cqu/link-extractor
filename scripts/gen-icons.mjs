// 从 Lucide 图标库生成本项目用到的图标数据,以及页签栏的 PNG 图标。
// 用法:npm run icons(改图标清单后重新运行)
// 图标来自 Lucide(https://lucide.dev),ISC License
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const nodes = JSON.parse(
  readFileSync(path.join(root, "node_modules/lucide-static/icon-nodes.json"), "utf8")
);

/** 项目用到的图标:键是项目里的名字,值是 Lucide 的图标名 */
export const ICONS = {
  house: "house",
  user: "user",
  history: "history",
  "chevron-right": "chevron-right",
  "chevron-left": "chevron-left",
  "chevron-down": "chevron-down",
  "chevron-up": "chevron-up",
  "chevrons-up-down": "chevrons-up-down",
  x: "x",
  check: "check",
  "check-check": "check-check",
  clipboard: "clipboard",
  "clipboard-check": "clipboard-check",
  "clipboard-paste": "clipboard-paste",
  link: "link",
  flame: "flame",
  clapperboard: "clapperboard",
  "audio-lines": "audio-lines",
  mic: "mic",
  "message-circle": "message-circle",
  "messages-square": "messages-square",
  newspaper: "newspaper",
  "file-text": "file-text",
  image: "image",
  images: "images",
  file: "file",
  "file-music": "file-music",
  "file-video-camera": "file-video-camera",
  "file-play": "file-play",
  "refresh-cw": "refresh-cw",
  "rotate-ccw": "rotate-ccw",
  "trash-2": "trash-2",
  pencil: "pencil",
  download: "download",
  upload: "upload",
  copy: "copy",
  ellipsis: "ellipsis",
  settings: "settings",
  "circle-question-mark": "circle-question-mark",
  "message-square-text": "message-square-text",
  headset: "headset",
  info: "info",
  phone: "phone",
  "log-out": "log-out",
  camera: "camera",
  plus: "plus",
  play: "play",
  "loader-circle": "loader-circle",
  "circle-alert": "circle-alert",
  "triangle-alert": "triangle-alert",
  "circle-check": "circle-check",
  "circle-x": "circle-x",
  monitor: "monitor",
  clock: "clock",
  mail: "mail",
  "shield-check": "shield-check",
  "file-text-lock": "file-lock",
  "user-x": "user-x",
  sparkles: "sparkles",
  "arrow-right": "arrow-right",
  "scan-text": "scan-text",
  type: "type",
  captions: "captions",
  inbox: "inbox",
  "wifi-off": "wifi-off",
  smartphone: "smartphone",
  "external-link": "external-link",
};

/** 页签栏图标:默认色与选中色 */
const TABBAR_ICONS = [
  { file: "home", icon: "house" },
  { file: "mine", icon: "user" },
];
const TABBAR_COLORS = { default: "#8A8A8F", active: "#5F60EE" };

const num = (value) => Number(value);
const round = (value) => {
  const n = Math.round(num(value) * 1000) / 1000;
  return String(n);
};

/** 把 Lucide 的形状节点转成 path 的 d 属性。每个节点单独输出一个 <path>,不做拼接:
 *  拼接后,段首的相对移动命令 m 会接着上一段的终点算,图形就画错了 */
function shapeToPath(tag, attrs) {
  switch (tag) {
    case "path":
      return attrs.d;
    case "circle": {
      const r = round(attrs.r);
      return `M${round(num(attrs.cx) - num(attrs.r))} ${round(attrs.cy)}a${r} ${r} 0 1 0 ${round(
        2 * num(attrs.r)
      )} 0a${r} ${r} 0 1 0 ${round(-2 * num(attrs.r))} 0`;
    }
    case "ellipse": {
      const rx = round(attrs.rx);
      const ry = round(attrs.ry);
      return `M${round(num(attrs.cx) - num(attrs.rx))} ${round(attrs.cy)}a${rx} ${ry} 0 1 0 ${round(
        2 * num(attrs.rx)
      )} 0a${rx} ${ry} 0 1 0 ${round(-2 * num(attrs.rx))} 0`;
    }
    case "line":
      return `M${round(attrs.x1)} ${round(attrs.y1)}L${round(attrs.x2)} ${round(attrs.y2)}`;
    case "rect": {
      const x = round(attrs.x);
      const y = round(attrs.y);
      const w = round(attrs.width);
      const h = round(attrs.height);
      const rx = round(attrs.rx ?? 0);
      return rx === "0"
        ? `M${x} ${y}h${w}v${h}h${-num(w)}z`
        : `M${round(num(attrs.x) + num(attrs.rx))} ${y}h${round(num(attrs.width) - 2 * num(attrs.rx))}a${rx} ${rx} 0 0 1 ${rx} ${rx}v${round(
            num(attrs.height) - 2 * num(attrs.rx)
          )}a${rx} ${rx} 0 0 1 ${-num(attrs.rx)} ${rx}h${round(
            -(num(attrs.width) - 2 * num(attrs.rx))
          )}a${rx} ${rx} 0 0 1 ${-num(attrs.rx)} ${-num(attrs.rx)}v${round(
            -(num(attrs.height) - 2 * num(attrs.rx))
          )}a${rx} ${rx} 0 0 1 ${num(attrs.rx)} ${-num(attrs.rx)}z`;
    }
    case "polyline":
      return `M${attrs.points.trim().split(/\s+/).join("L")}`;
    case "polygon":
      return `M${attrs.points.trim().split(/\s+/).join("L")}Z`;
    default:
      throw new Error(`不支持的形状:${tag}`);
  }
}

const missing = Object.entries(ICONS).filter(([, lucideName]) => !nodes[lucideName]);
if (missing.length) {
  throw new Error(`图标库里找不到:${missing.map(([key, name]) => `${key}(${name})`).join(", ")}`);
}

/** 把一个图标的各段路径拼成 SVG 片段,每段一个 <path> */
function toSvgPaths(lucideName) {
  return nodes[lucideName]
    .map(([tag, attrs]) => shapeToPath(tag, attrs))
    .map((d) => `<path d="${d}"/>`)
    .join("");
}

const entries = Object.entries(ICONS)
  .map(([key, lucideName]) => {
    const paths = nodes[lucideName].map(([tag, attrs]) => JSON.stringify(shapeToPath(tag, attrs)));
    return `  ${key.includes("-") ? `"${key}"` : key}: [${paths.join(", ")}],`;
  })
  .join("\n");

const output = `/* 由 scripts/gen-icons.mjs 生成,请勿手改。图标来自 Lucide(https://lucide.dev),ISC License */
export const ICON_PATHS = {
${entries}
} as const;

export type IconName = keyof typeof ICON_PATHS;

const cache = new Map<string, string>();

/** 生成 <image> 可用的 SVG data URL。每段路径各自一个 <path>,与 Lucide 的结构一致 */
export function iconSvgDataUrl(name: IconName, color: string, strokeWidth = 1.8): string {
  const key = \`\${name}|\${color}|\${strokeWidth}\`;
  const hit = cache.get(key);
  if (hit) return hit;
  const paths = ICON_PATHS[name].map((d) => \`<path d="\${d}"/>\`).join("");
  const svg = \`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="\${color}" stroke-width="\${strokeWidth}" stroke-linecap="round" stroke-linejoin="round">\${paths}</svg>\`;
  const url = \`data:image/svg+xml;base64,\${btoa(svg)}\`;
  if (cache.size > 500) cache.clear();
  cache.set(key, url);
  return url;
}
`;

writeFileSync(path.join(root, "src/components/icons.ts"), output, "utf8");

const tabbarDir = path.join(root, "src/static/tabbar");
mkdirSync(tabbarDir, { recursive: true });
for (const { file, icon } of TABBAR_ICONS) {
  for (const [state, color] of Object.entries(TABBAR_COLORS)) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="81" height="81" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${toSvgPaths(icon)}</svg>`;
    const target = path.join(tabbarDir, `${file}${state === "active" ? "-active" : ""}.png`);
    await sharp(Buffer.from(svg)).resize(81, 81).png().toFile(target);
  }
}

console.log(`已生成 ${Object.keys(ICONS).length} 个图标 → src/components/icons.ts`);
console.log(`已生成 ${TABBAR_ICONS.length * 2} 个页签栏图标 → src/static/tabbar/`);

// 全套图标对照表,用来肉眼核对有没有画错(按上面 ICONS 的顺序,每行 8 个)
const CELL = 96;
const PER_ROW = 8;
const rows = Math.ceil(Object.keys(ICONS).length / PER_ROW);
const cells = Object.values(ICONS)
  .map(
    (lucideName, index) =>
      `<g transform="translate(${(index % PER_ROW) * CELL + 16} ${Math.floor(index / PER_ROW) * CELL + 16}) scale(2.67)">${toSvgPaths(lucideName)}</g>`
  )
  .join("");
const sheet = `<svg xmlns="http://www.w3.org/2000/svg" width="${PER_ROW * CELL}" height="${rows * CELL}" viewBox="0 0 ${PER_ROW * CELL} ${rows * CELL}" fill="none" stroke="#1A1A1A" stroke-width="0.67" stroke-linecap="round" stroke-linejoin="round"><rect width="100%" height="100%" fill="#FFFFFF"/>${cells}</svg>`;
mkdirSync(path.join(root, "evidence"), { recursive: true });
await sharp(Buffer.from(sheet)).png().toFile(path.join(root, "evidence/icons-sheet.png"));
console.log(`已生成图标对照表 → evidence/icons-sheet.png(每行 ${PER_ROW} 个,共 ${rows} 行)`);
