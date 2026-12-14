// 与参考图做同尺寸前后对比。左:用户提供的参考截图(1080×2400);
// 右:本实现在 360×730 视口下的 3 倍渲染图,上下补上状态栏和手势条,拼成同样的 1080×2400。
// 状态栏和手势条是合成的示意,不是真机截图,图上已标注。
// 用法(先用 npm run dev:h5 起好开发服务器):npm run compare
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "evidence/compare");
const refDir = path.join(out, "reference");

const arg = (name, fallback) => {
  const hit = process.argv.find((item) => item.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};
const base = arg("base", "http://localhost:5173");

/** 参考图文件名 ↔ 本实现的页面。light:状态栏用白字(页面顶部是紫色头图) */
const PAIRS = [
  {
    name: "1-home",
    ref: "1-home.jpg",
    refTitle: "落地页",
    appTitle: "首页",
    url: "/#/pages/home/index",
    light: true,
    strip: "#FFFFFF",
    wait: 1700,
  },
  {
    name: "2-tools",
    ref: "2-tools.jpg",
    refTitle: "工具列表",
    appTitle: "首页(分享链接主操作区)",
    url: "/#/pages/home/index",
    light: true,
    strip: "#FFFFFF",
    wait: 1700,
  },
];

const STATUS_ICONS = `
<svg width="18" height="12" viewBox="0 0 18 12" fill="currentColor"><rect x="0" y="8" width="3" height="4" rx="0.8"/><rect x="5" y="5.5" width="3" height="6.5" rx="0.8"/><rect x="10" y="3" width="3" height="9" rx="0.8"/><rect x="15" y="0" width="3" height="12" rx="0.8"/></svg>
<span class="net">5G</span>
<svg width="16" height="12" viewBox="0 0 16 12" fill="currentColor"><path d="M8 12 2.3 5.6a8.5 8.5 0 0 1 11.4 0Z"/></svg>
<svg width="26" height="13" viewBox="0 0 26 13"><rect x="0.5" y="0.5" width="21" height="12" rx="3.5" fill="none" stroke="currentColor" opacity="0.5"/><rect x="2.5" y="2.5" width="14" height="8" rx="2" fill="currentColor"/><rect x="23" y="4" width="2" height="5" rx="1" fill="currentColor" opacity="0.5"/></svg>`;

function compositeHtml({ refDataUrl, appDataUrl, refTitle, appTitle, light, strip }) {
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>
html, body { margin: 0; background: #E9E9EE; font-family: "Microsoft YaHei", "PingFang SC", system-ui, sans-serif; }
.wrap { display: flex; }
figure { margin: 0; }
.phone { position: relative; width: 360px; height: 800px; overflow: hidden; background: #fff; }
.shot { display: block; width: 360px; height: 730px; }
.bar { position: absolute; left: 0; top: 0; display: flex; align-items: center; justify-content: space-between; box-sizing: border-box; width: 360px; height: 36px; padding: 0 14px 0 20px; font-size: 14px; font-weight: 600; }
.bar--light { color: #fff; }
.bar--dark { color: #1a1a1a; }
.bar .icons { display: flex; align-items: center; gap: 4px; }
.bar svg { display: block; }
.bar .net { font-size: 10px; font-weight: 600; }
.gesture { position: absolute; left: 0; bottom: 0; width: 360px; height: 34px; }
.gesture::after { content: ""; position: absolute; left: 50%; bottom: 9px; width: 128px; height: 4px; margin-left: -64px; border-radius: 2px; background: rgba(0, 0, 0, 0.22); }
figcaption { display: flex; flex-direction: column; align-items: center; justify-content: center; height: 56px; font-size: 12px; line-height: 18px; color: #666; }
figcaption b { font-size: 16px; font-weight: 600; color: #1a1a1a; }
</style></head><body><div class="wrap">
<figure><img src="${refDataUrl}" width="360" height="800" style="display:block;width:360px;height:800px"><figcaption><b>参考图:${refTitle}</b><span>原小程序的真机截图</span></figcaption></figure>
<figure><div class="phone"><img class="shot" src="${appDataUrl}"><div class="bar bar--${light ? "light" : "dark"}"><span>9:41</span><span class="icons">${STATUS_ICONS}</span></div><div class="gesture" style="background:${strip}"></div></div><figcaption><b>本实现:${appTitle}</b><span>uni-app 渲染图,状态栏和手势条为合成示意</span></figcaption></figure>
</div></body></html>`;
}

async function launch() {
  const failures = [];
  for (const channel of ["msedge", "chrome"]) {
    try {
      return await chromium.launch({ channel, headless: true });
    } catch (error) {
      failures.push(`${channel}: ${String(error.message).split("\n")[0]}`);
    }
  }
  throw new Error(`无法启动浏览器:\n${failures.join("\n")}`);
}

mkdirSync(out, { recursive: true });
const browser = await launch();

for (const pair of PAIRS) {
  // 手机端:360×730 的页面区域,3 倍图
  const phone = await browser.newContext({
    viewport: { width: 360, height: 730 },
    deviceScaleFactor: 3,
    locale: "zh-CN",
    timezoneId: "Asia/Shanghai",
  });
  const phonePage = await phone.newPage();
  const errors = [];
  phonePage.on("console", (message) => {
    if (message.type() === "error" || (message.type() === "warning" && /Vue warn/.test(message.text()))) {
      errors.push(message.text().split("\n")[0]);
    }
  });
  await phonePage.goto(`${base}${pair.url}?preview=1`, { waitUntil: "networkidle", timeout: 60000 });
  await phonePage.waitForTimeout(pair.wait);
  const app = await phonePage.screenshot();
  await phone.close();

  // 拼版:两台手机并排
  const ref = readFileSync(path.join(refDir, pair.ref)).toString("base64");
  const board = await browser.newContext({
    viewport: { width: 720, height: 856 },
    deviceScaleFactor: 3,
    locale: "zh-CN",
  });
  const boardPage = await board.newPage();
  await boardPage.setContent(
    compositeHtml({
      refDataUrl: `data:image/jpeg;base64,${ref}`,
      appDataUrl: `data:image/png;base64,${app.toString("base64")}`,
      refTitle: pair.refTitle,
      appTitle: pair.appTitle,
      light: pair.light,
      strip: pair.strip,
    })
  );
  await boardPage.waitForTimeout(300);
  const file = path.join(out, `${pair.name}.png`);
  await boardPage.screenshot({ path: file });
  await board.close();

  console.log(
    `${pair.name.padEnd(10)} ${path.relative(root, file)}${errors.length ? `  控制台问题 ${errors.length} 条` : "  无报错无警告"}`
  );
  errors.slice(0, 3).forEach((item) => console.log(`    ${item.slice(0, 200)}`));
}

await browser.close();
