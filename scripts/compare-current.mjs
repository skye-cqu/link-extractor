import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "evidence/acceptance");
mkdirSync(out, { recursive: true });

const font = "Microsoft YaHei, PingFang SC, sans-serif";

function labelSvg(width, height, title, subtitle = "") {
  const safeTitle = title.replace(/[<>&"]/g, "");
  const safeSubtitle = subtitle.replace(/[<>&"]/g, "");
  return Buffer.from(`
    <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <rect width="100%" height="100%" fill="#F6F7FB"/>
      <text x="${width / 2}" y="34" text-anchor="middle" font-family="${font}" font-size="22" font-weight="700" fill="#1A1A1A">${safeTitle}</text>
      <text x="${width / 2}" y="62" text-anchor="middle" font-family="${font}" font-size="14" fill="#6B6B70">${safeSubtitle}</text>
    </svg>
  `);
}

async function compare(name, title, before, after) {
  const beforeMeta = await sharp(before).metadata();
  const afterMeta = await sharp(after).metadata();
  if (beforeMeta.width !== afterMeta.width || beforeMeta.height !== afterMeta.height) {
    throw new Error(`${name} 前后截图尺寸不一致`);
  }
  const gap = 24;
  const header = 84;
  const width = beforeMeta.width * 2 + gap;
  const height = beforeMeta.height + header;
  const board = await sharp({
    create: { width, height, channels: 4, background: "#F6F7FB" },
  })
    .composite([
      { input: labelSvg(width, header, title, "同视口 · 同倍率 · 左侧改版前 / 右侧改版后"), top: 0, left: 0 },
      { input: before, top: header, left: 0 },
      { input: after, top: header, left: beforeMeta.width + gap },
      {
        input: Buffer.from(
          `<svg width="${gap}" height="${height}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#F6F7FB"/></svg>`
        ),
        top: 0,
        left: beforeMeta.width,
      },
    ])
    .png()
    .toBuffer();
  const file = path.join(out, name);
  await sharp(board).toFile(file);
  console.log(path.relative(root, file));
}

await compare(
  "home-390-before-after.png",
  "首页输入区改版对比（390×844）",
  path.join(root, "evidence/shots-before-input-redesign/home-choice-video.png"),
  path.join(root, "evidence/shots/home-choice-video.png")
);

await compare(
  "home-320-before-after.png",
  "首页输入区改版对比（320×568）",
  path.join(root, "evidence/shots-before-input-redesign/home-choice-video-320.png"),
  path.join(root, "evidence/shots-320/home-choice-video.png")
);

const overviewItems = [
  ["首页 · 开始识别", "evidence/shots/home.png"],
  ["多视频作品", "evidence/shots/result-multi.png"],
  ["视频片段 · 拖动裁剪", "evidence/shots/result-clip-dragged.png"],
  ["图集 · 部分保存", "evidence/shots/result-gallery-selected.png"],
  ["图片 · 全屏预览", "evidence/shots/result-image-preview.png"],
  ["纯音乐 · 保留转写入口", "evidence/shots/result-bgm.png"],
];

const cellW = 390;
const cellH = 844;
const labelH = 56;
const gap = 20;
const cols = 3;
const rows = Math.ceil(overviewItems.length / cols);
const boardW = cols * cellW + (cols + 1) * gap;
const boardH = rows * (cellH + labelH) + (rows + 1) * gap + 84;
const composites = [
  { input: labelSvg(boardW, 84, "UI 验收总览", "390×844 视口 · 当前 Mock 阶段"), top: 0, left: 0 },
];

for (let index = 0; index < overviewItems.length; index += 1) {
  const [label, relative] = overviewItems[index];
  const col = index % cols;
  const row = Math.floor(index / cols);
  const left = gap + col * (cellW + gap);
  const top = 84 + gap + row * (cellH + labelH + gap);
  const shot = await sharp(path.join(root, relative)).resize(cellW, cellH).png().toBuffer();
  const caption = Buffer.from(
    `<svg width="${cellW}" height="${labelH}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#FFFFFF"/><text x="${cellW / 2}" y="34" text-anchor="middle" font-family="${font}" font-size="18" font-weight="600" fill="#1A1A1A">${label}</text></svg>`
  );
  composites.push({ input: shot, top, left });
  composites.push({ input: caption, top: top + cellH, left });
}

const overview = await sharp({ create: { width: boardW, height: boardH, channels: 4, background: "#F6F7FB" } })
  .composite(composites)
  .png()
  .toBuffer();
const overviewFile = path.join(out, "overview-390.png");
await sharp(overview).toFile(overviewFile);
console.log(path.relative(root, overviewFile));
