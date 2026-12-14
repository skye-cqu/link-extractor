// 生成桌面图标源图(1024×1024 PNG),打包 App 时在 HBuilderX 的应用图标配置里选它。
// 用法:node scripts/gen-app-icon.mjs
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SIZE = 1024;

// 与 src/components/logo.ts 是同一个图形:中心圆点加两段对称弧线,这里只保留白色部分,
// 铺满品牌紫底(桌面启动器会自己裁圆角)
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7B7CF9"/><stop offset="0.52" stop-color="#6867F3"/><stop offset="1" stop-color="#5D5CEF"/></linearGradient></defs>
<rect width="${SIZE}" height="${SIZE}" fill="url(#bg)"/>
<g transform="translate(${SIZE / 2} ${SIZE / 2}) scale(${((SIZE * 0.6) / 46.4).toFixed(3)}) translate(-32 -32)">
<path d="M33.05 12.03A20 20 0 0 0 12.01 32.7" fill="none" stroke="#FFFFFF" stroke-width="6.4" stroke-linecap="round"/>
<path d="M30.95 51.97A20 20 0 0 0 51.99 31.3" fill="none" stroke="#FFFFFF" stroke-width="6.4" stroke-linecap="round"/>
<circle cx="32" cy="32" r="9" fill="#FFFFFF"/>
</g>
</svg>`;

const dir = path.join(root, "docs/assets");
mkdirSync(dir, { recursive: true });
const target = path.join(dir, "app-icon-1024.png");
await sharp(Buffer.from(svg)).png().toFile(target);
console.log(`已生成桌面图标源图 → ${path.relative(root, target)}(${SIZE}×${SIZE})`);
