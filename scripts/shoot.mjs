// 逐页截图、走主流程,并收集控制台报错与 Vue 警告。产物写入 evidence/shots/。
// 用法(先用 npm run dev:h5 起好开发服务器):
//   npm run shoot
//   node scripts/shoot.mjs --scale=3 --width=360 --height=730 --only=home,link-video --out=evidence/compare/app
// 使用本机已安装的 Edge 或 Chrome,不额外下载浏览器。
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function arg(name, fallback) {
  const hit = process.argv.find((item) => item.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
}

const base = arg("base", "http://localhost:5173");
const out = path.resolve(root, arg("out", "evidence/shots"));
const width = Number(arg("width", 390));
const height = Number(arg("height", 844));
const scale = Number(arg("scale", 2));
const only = arg("only", "").split(",").filter(Boolean);

const HOME = "/#/pages/home/index";
const RESULT = "/#/pages/task/result";

const shot = (name, url, wait = 800) => ({ name, url, wait });

/** 分段选择的白色选中框要在灰色轨道里竖直居中，文字要在白框正中 */
async function assertSegCentered(page, selector) {
  const gaps = await page.evaluate((sel) => {
    const seg = document.querySelector(sel);
    const track = seg.getBoundingClientRect();
    const thumb = seg.querySelector(".seg__thumb").getBoundingClientRect();
    const label = seg.querySelector(".seg__label--active").getBoundingClientRect();
    return {
      top: thumb.top - track.top,
      bottom: track.bottom - thumb.bottom,
      text: (label.top + label.bottom) / 2 - (thumb.top + thumb.bottom) / 2,
    };
  }, selector);
  if (Math.abs(gaps.top - gaps.bottom) > 0.5 || Math.abs(gaps.text) > 0.5) {
    throw new Error(
      `分段选择的白框没有竖直居中：上留 ${gaps.top.toFixed(1)}px 下留 ${gaps.bottom.toFixed(1)}px，文字偏 ${gaps.text.toFixed(1)}px`
    );
  }
  return `上留 ${gaps.top.toFixed(1)} / 下留 ${gaps.bottom.toFixed(1)}px`;
}

/** 输入框铺满整行，长内容最多五行，超出后原生输入框可滚动 */
async function assertLongEditor(page) {
  const stats = await page.evaluate(() => {
    const editor = document.querySelector(".editor");
    const root = document.querySelector(".editor__input");
    const native = root?.querySelector("textarea");
    if (!editor || !root || !native) throw new Error("首页输入区不存在");
    native.scrollTop = native.scrollHeight;
    return {
      length: native.value.length,
      endsWithUrl: native.value.endsWith("https://v.douyin.com/iGoodLink/"),
      height: root.getBoundingClientRect().height,
      clientHeight: native.clientHeight,
      scrollHeight: native.scrollHeight,
      scrollTop: native.scrollTop,
      overflowY: getComputedStyle(native).overflowY,
      background: getComputedStyle(root).backgroundColor,
      bodyWidth: document.body.scrollWidth,
      viewportWidth: document.documentElement.clientWidth,
    };
  });
  if (stats.length <= 1000 || !stats.endsWithUrl) throw new Error("长分享文本被截断，链接没有完整保留");
  if (stats.height > 144.5 || stats.clientHeight > 144.5) throw new Error("输入框高度不稳定");
  if (stats.scrollHeight <= stats.clientHeight || stats.scrollTop <= 0 || stats.overflowY !== "auto") {
    throw new Error("长内容未能在输入框内滚动");
  }
  if (stats.background !== "rgba(0, 0, 0, 0)") throw new Error("输入框仍保留框架白底");
  if (stats.bodyWidth > stats.viewportWidth) throw new Error("长内容把页面撑出横向滚动");
  return `${stats.length} 字 / 固定 ${stats.height.toFixed(0)}px / 可滚动`;
}

/** 各页面的入口。run(page, capture) 用于把页面切换到需要的状态并截多张图 */
const PAGES = [
  shot("home", HOME, 1700),
  shot("mine", "/#/pages/mine/index", 1000),
  shot("result-text", `${RESULT}?id=t_demo_text_1`, 1300),
  {
    name: "result-long-count",
    url: `${RESULT}?id=t_demo_long_text_1`,
    async run(page, capture, log) {
      await page.locator(".file__text").waitFor({ timeout: 10000 });
      await page.locator(".file").scrollIntoViewIfNeeded();
      await page.waitForTimeout(600);
      const layout = await page.evaluate(() => {
        const file = document.querySelector(".file")?.getBoundingClientRect();
        const fileText = document.querySelector(".file__text")?.getBoundingClientRect();
        const fileState = document.querySelector(".file__state")?.getBoundingClientRect();
        return {
          textRight: fileText?.right ?? 0,
          stateLeft: fileState?.left ?? file?.right ?? 0,
          bodyWidth: document.body.scrollWidth,
          viewportWidth: document.documentElement.clientWidth,
          text: document.querySelector(".file__text")?.textContent ?? "",
        };
      });
      if (!layout.text || layout.textRight > layout.stateLeft + 1) {
        throw new Error("长字数信息覆盖了状态区域");
      }
      if (layout.bodyWidth > layout.viewportWidth) {
        throw new Error("长字数把页面撑出了横向滚动");
      }
      log(`长字数布局:${layout.text}，信息右缘 ${layout.textRight.toFixed(1)} / 状态左缘 ${layout.stateLeft.toFixed(1)}`);
      await capture("result-long-count");
    },
  },
  shot("result-video", `${RESULT}?id=t_demo_video_1`, 1300),
  shot("result-audio", `${RESULT}?id=t_demo_audio_1`, 1300),
  shot("result-images", `${RESULT}?id=t_demo_image_1`, 1300),
  shot("result-multi", `${RESULT}?id=t_demo_multi_1`, 1300),
  shot("result-bgm", `${RESULT}?id=t_demo_bgm_1`, 1300),
  shot("history", "/#/pages/history/index", 1100),
  shot("faq", "/#/pages/faq/index"),
  shot("settings", "/#/pages/settings/index"),
  shot("model-api", "/#/pages/model-api/index"),
  shot("about", "/#/pages/about/index"),
  shot("privacy", "/#/pages/agreement/index"),

  // ---------- 流程:链接提取的校验与错误 ----------
  {
    name: "flow-link-errors",
    url: HOME,
    async run(page, capture) {
      await page.locator(".actions .btn--primary").click();
      await page.waitForTimeout(300);
      await capture("link-error-empty");

      const editor = page.locator("uni-textarea textarea");
      await editor.fill("复制打开抖音看看这个视频");
      await page.locator(".actions .btn--primary").click();
      await page.waitForTimeout(300);
      await capture("link-error-no-url");

      await editor.fill("https://example.com/unsupported");
      await page.locator(".actions .btn--primary").click();
      await page.getByText("暂不支持该平台").first().waitFor({ timeout: 8000 });
      await capture("link-error-unsupported");
    },
  },

  // ---------- 流程:粘贴链接 → 用户开始识别 → 进入作品页 ----------
  {
    name: "flow-recognize",
    url: HOME,
    async run(page, capture, log) {
      await capture("home-choice-empty");

      // 平台标签：收起时最多两行，点“展开更多”显示全部
      const more = page.locator(".platforms__chip--more");
      if (await more.count()) {
        const rows = await page.evaluate(
          () =>
            new Set(
              Array.from(document.querySelectorAll(".platforms__row .platforms__chip")).map((el) =>
                Math.round(el.getBoundingClientRect().top)
              )
            ).size
        );
        log(`平台标签收起时 ${rows} 行`);
        await more.click();
        await page.waitForTimeout(250);
        await capture("home-platforms-expanded");
        await more.click();
        await page.waitForTimeout(250);
      }

      const editor = page.locator("uni-textarea textarea");
      const cta = page.locator(".actions .btn--primary");
      const shareText = "7.89 复制打开抖音，看看【产品介绍】 https://v.douyin.com/iGoodLink/ 4@5.com";

      await editor.fill(shareText);
      await page.waitForTimeout(250);
      await capture("home-choice-video");
      log(`首页主按钮:${(await cta.innerText()).trim()}`);

      const longText = `${"这是一段超过一千字的分享说明，用来验证输入框不会把后面的链接截断。".repeat(40)} https://v.douyin.com/iGoodLink/`;
      await editor.fill(longText);
      await page.waitForTimeout(300);
      log(`长内容输入框:${await assertLongEditor(page)}`);
      await capture("home-input-long");
      await page.locator(".editor__clear").click();
      await page.waitForTimeout(250);
      if (await editor.inputValue()) throw new Error("清空后输入框仍保留内容");
      log("清空后输入框保持固定高度");

      await editor.fill(shareText);
      await cta.click();
      await page.locator(".sheet__panel--show").waitFor({ timeout: 8000 });
      await page.waitForTimeout(500);
      await capture("recognize-modal");

      await page.waitForURL(/task\/result/, { timeout: 30000 });
      await page.locator(".source").waitFor({ timeout: 10000 });
      await page.waitForTimeout(500);
      await capture("result-recognized");
      log(`作品页主操作:${(await page.locator(".bottom-bar .btn--primary").innerText()).trim()}`);
      log(`作品页次级操作:${(await page.locator(".bottom-bar .btn--secondary").innerText()).trim()}`);
    },
  },

  // ---------- 流程:多视频作品与片段选择 ----------
  {
    name: "flow-multi-video",
    url: `${RESULT}?id=t_demo_multi_1`,
    async run(page, capture, log) {
      await page.locator(".asset-list").waitFor({ timeout: 8000 });
      await capture("result-multi");
      log(`多视频资源:${await page.locator(".asset").count()} 个`);

      await page.locator(".asset__thumb").first().click();
      await page.locator(".preview__screen").waitFor({ timeout: 5000 });
      await capture("result-video-preview");
      await page.locator(".preview__play").click();
      await page.waitForTimeout(1100);
      const previewTime = await page.locator(".preview__time").innerText();
      if (previewTime.startsWith("00:00")) throw new Error("视频预览时间没有推进");
      log(`视频预览播放:${previewTime.trim()}`);
      await page.locator(".sheet--fullscreen .sheet__close").click();
      await page.waitForTimeout(350);

      await page.locator(".asset__action--brand").first().click();
      await page.locator(".clip").waitFor({ timeout: 5000 });
      await capture("result-clip-sheet");
      const saveClipButton = await page.locator(".clip .btn--primary").boundingBox();
      if (!saveClipButton || saveClipButton.y + saveClipButton.height > height + 1) {
        throw new Error("片段保存按钮未在当前视口内完整显示");
      }

      const timeline = await page.locator(".clip__timeline").boundingBox();
      const leftHandle = await page.locator(".clip__handle--left").boundingBox();
      if (!timeline || !leftHandle) throw new Error("片段时间轴或裁剪手柄不存在");
      await page.mouse.move(leftHandle.x + leftHandle.width / 2, leftHandle.y + leftHandle.height / 2);
      await page.mouse.down();
      await page.mouse.move(timeline.x + timeline.width * 0.25, timeline.y + timeline.height / 2, { steps: 8 });
      await page.mouse.up();
      await page.waitForTimeout(250);
      const leftTimes = await page.locator(".clip__times").innerText();
      if (!leftTimes.includes("入点 00:12")) throw new Error(`左手柄拖动失败:${leftTimes.trim()}`);
      log(`左手柄拖动:${leftTimes.trim()}`);

      const rightHandle = await page.locator(".clip__handle--right").boundingBox();
      if (!rightHandle) throw new Error("右手柄不存在");
      await page.mouse.move(rightHandle.x + rightHandle.width / 2, rightHandle.y + rightHandle.height / 2);
      await page.mouse.down();
      await page.mouse.move(timeline.x + timeline.width * 0.75, timeline.y + timeline.height / 2, { steps: 8 });
      await page.mouse.up();
      await page.waitForTimeout(250);
      await capture("result-clip-dragged");
      const rightTimes = await page.locator(".clip__times").innerText();
      if (!rightTimes.includes("出点 00:36")) throw new Error(`右手柄拖动失败:${rightTimes.trim()}`);
      log(`右手柄拖动:${rightTimes.trim()}`);
    },
  },

  // ---------- 流程:图集只保存选中的图片 ----------
  {
    name: "flow-gallery-select",
    url: `${RESULT}?id=t_demo_image_1`,
    async run(page, capture, log) {
      await page.locator(".gallery").waitFor({ timeout: 8000 });
      await capture("result-gallery-all");
      await page.locator(".grid__tile").nth(1).click();
      await page.locator(".grid__tile").nth(3).click();
      await page.waitForTimeout(250);
      await capture("result-gallery-selected");
      log(`图集已选:${await page.locator(".gallery__count").innerText()}`);
      log(`图集主操作:${(await page.locator(".bottom-bar .btn--primary").innerText()).trim()}`);

      await page.locator(".gallery__preview").click();
      await page.locator(".preview__image").waitFor({ timeout: 5000 });
      await capture("result-image-preview");
      const firstImage = await page.locator(".preview__image-index").innerText();
      await page.locator(".preview__nav-btn").filter({ hasText: "下一张" }).click();
      await page.waitForTimeout(250);
      const nextImage = await page.locator(".preview__image-index").innerText();
      if (firstImage === nextImage) throw new Error("图片预览切换没有生效");
      log(`图片预览切换:${firstImage.trim()} → ${nextImage.trim()}`);
      await capture("result-image-preview-next");
    },
  },

  // ---------- 流程:识别作品 → 弹窗进度 → 作品页 ----------
  {
    name: "flow-extract-video",
    url: HOME,
    async run(page, capture) {
      await page.locator("uni-textarea textarea").fill("https://v.douyin.com/iGoodLink/");
      await page.locator(".actions .btn--primary").click();
      await page.locator(".sheet__panel--show").waitFor({ timeout: 8000 });
      await page.waitForTimeout(1300);
      await capture("extract-modal-fetch");

      await page.locator(".stage__icon--success").waitFor({ timeout: 30000 });
      await capture("extract-modal-done");

      await page.waitForURL(/task\/result/, { timeout: 10000 });
      await page.locator(".media__frame").waitFor({ timeout: 10000 });
      await page.waitForTimeout(600);
      await capture("result-video-new");

      await page.locator(".nav-btn").click();
      await page.waitForTimeout(500);
      await capture("result-more-sheet");
    },
  },

  // ---------- 流程:横屏视频(哔哩哔哩)的结果 ----------
  {
    name: "flow-extract-video-wide",
    url: HOME,
    async run(page, capture) {
      await page.locator("uni-textarea textarea").fill("https://www.bilibili.com/video/BV1qTyMz1EKj/");
      await page.locator(".actions .btn--primary").click();
      await page.waitForURL(/task\/result/, { timeout: 30000 });
      await page.locator(".media__frame").waitFor({ timeout: 10000 });
      await page.waitForTimeout(600);
      await capture("result-video-wide");
    },
  },

  // ---------- 流程:文字结果的时间戳、导出、复制 ----------
  {
    name: "flow-extract-text",
    url: `${RESULT}?id=t_demo_text_1`,
    async run(page, capture, log) {
      await page.locator(".paper .para").first().waitFor({ timeout: 10000 });
      await page.waitForTimeout(600);
      log(`文稿页签:${await assertSegCentered(page, ".result__tabs .seg")}`);
      await capture("result-text-new");

      await page.locator(".result__tabs .seg__item").nth(1).click();
      await page.waitForTimeout(400);
      await capture("result-timestamp");

      await page.locator(".result__tabs .seg__item").nth(2).click();
      await page.waitForTimeout(400);
      await capture("result-srt");

      await page.locator(".bottom-bar .btn--secondary").click();
      await page.waitForTimeout(500);
      await capture("result-export-sheet");
      await page.locator(".sheet__mask:visible").click({ position: { x: 10, y: 10 } });
      await page.waitForTimeout(400);

      await page.locator(".bottom-bar .btn--primary").click();
      await page.getByText("已复制").first().waitFor({ timeout: 6000 });
      log("复制文字:出现“已复制”提示");
    },
  },

  // ---------- 流程:识别失败与重试 ----------
  {
    name: "flow-extract-failed",
    url: HOME,
    async run(page, capture) {
      await page.locator("uni-textarea textarea").fill("https://v.douyin.com/fail-demo/");
      await page.locator(".actions .btn--primary").click();
      await page.getByText("识别失败").first().waitFor({ timeout: 20000 });
      await page.waitForTimeout(400);
      await capture("extract-modal-failed");

      await page.locator(".sheet .btn--primary").click();
      await page.waitForURL(/task\/result/, { timeout: 30000 });
      await page.waitForTimeout(800);
      await capture("result-after-retry");
    },
  },

  // ---------- 流程:取消提取 ----------
  {
    name: "flow-extract-cancel",
    url: HOME,
    async run(page, capture) {
      await page.locator("uni-textarea textarea").fill("https://v.douyin.com/iGoodLink/");
      await page.locator(".actions .btn--primary").click();
      await page.locator(".sheet__panel--show").waitFor({ timeout: 8000 });
      await page.waitForTimeout(700);

      // 处理中点遮罩不会关闭
      await page.locator(".sheet__mask:visible").click({ position: { x: 10, y: 10 } });
      await page.waitForTimeout(300);
      await capture("extract-modal-running");

      await page.locator(".sheet .btn--secondary").click();
      await page.waitForTimeout(400);
      await capture("extract-cancel-confirm");
      await page.locator(".sheet .btn--danger").click();
      await page.waitForTimeout(700);
      await capture("after-cancel");
    },
  },

  // ---------- 流程:历史记录筛选、编辑、删除 ----------
  {
    name: "flow-history",
    url: "/#/pages/history/index",
    async run(page, capture, log) {
      log(`历史筛选:${await assertSegCentered(page, ".seg")}`);
      await page.locator(".seg__item").nth(2).click();
      await page.waitForTimeout(900);
      await capture("history-failed");

      await page.locator(".seg__item").nth(0).click();
      await page.waitForTimeout(900);
      await page.locator(".nav-action").click();
      await page.locator(".task").nth(3).click();
      await page.locator(".task").nth(4).click();
      await page.waitForTimeout(300);
      await capture("history-edit");

      await page.locator(".bottom-bar .btn--danger").click();
      await page.locator(".uni-modal__bd").waitFor({ timeout: 5000 });
      await page.waitForTimeout(350);
      await capture("history-delete-dialog");
      await page.locator(".uni-modal__btn_primary").click();
      await page.getByText("已删除").first().waitFor({ timeout: 6000 });
      await page.waitForTimeout(900);
      const left = await page.locator(".task").count();
      log(`批量删除 2 条后列表剩余:${left} 条`);
      await capture("history-after-delete");
    },
  },

];

async function launch() {
  const failures = [];
  for (const channel of ["msedge", "chrome"]) {
    try {
      const browser = await chromium.launch({ channel, headless: true });
      return { browser, channel };
    } catch (error) {
      failures.push(`${channel}: ${String(error.message).split("\n")[0]}`);
    }
  }
  throw new Error(`无法启动浏览器:\n${failures.join("\n")}`);
}

function withPreview(url) {
  return `${url}${url.includes("?") ? "&" : "?"}preview=1`;
}

mkdirSync(out, { recursive: true });
const { browser, channel } = await launch();
console.log(`浏览器:${channel}  视口:${width}x${height} @${scale}x  服务:${base}`);

const report = [];
for (const spec of PAGES) {
  if (only.length && !only.includes(spec.name)) continue;

  // 每个场景用全新的上下文:演示数据从初始状态开始,互不影响
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: scale,
    locale: "zh-CN",
    timezoneId: "Asia/Shanghai",
  });
  // 让“复制文案”等流程能在无界面浏览器里读写剪贴板
  await context.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
  const page = await context.newPage();
  const errors = [];
  // 报错和 Vue 警告都算问题:漏引组件这类错误只产生警告,容易被忽略
  page.on("console", (message) => {
    const text = message.text();
    if (message.type() === "error" || (message.type() === "warning" && /Vue warn/.test(text))) {
      errors.push(text.split("\n")[0]);
    }
  });
  page.on("pageerror", (error) => errors.push(`PAGEERROR ${error.message}`));

  const logs = [];
  const captures = [];
  const capture = async (name) => {
    await page.waitForTimeout(250);
    const file = path.join(out, `${name}.png`);
    await page.screenshot({ path: file });
    captures.push({ name, file: path.relative(root, file), errors: [...errors] });
    errors.length = 0;
    console.log(`${name.padEnd(26)} ${captures.at(-1).errors.length ? `控制台问题 ${captures.at(-1).errors.length} 条` : "无报错无警告"}`);
    captures.at(-1).errors.slice(0, 3).forEach((item) => console.log(`    ${item.slice(0, 220)}`));
  };

  try {
    await page.goto(withPreview(base + spec.url), { waitUntil: "networkidle", timeout: 60000 });
    if (spec.run) {
      await spec.run(page, capture, (message) => logs.push(message));
    } else {
      await page.waitForTimeout(spec.wait ?? 700);
      await capture(spec.name);
    }
    report.push({ name: spec.name, url: spec.url, logs, captures });
  } catch (error) {
    const message = String(error.message).split("\n")[0];
    console.log(`${spec.name.padEnd(26)} 流程中断:${message}`);
    report.push({ name: spec.name, url: spec.url, logs, captures, failure: message });
  } finally {
    await context.close();
  }
}

await browser.close();
writeFileSync(path.join(out, "report.json"), JSON.stringify(report, null, 2));

const allCaptures = report.flatMap((item) => item.captures || []);
const withErrors = allCaptures.filter((item) => item.errors.length);
const failures = report.filter((item) => item.failure);
console.log(`完成:${allCaptures.length} 张截图,其中 ${withErrors.length} 张所在页面有控制台问题;流程中断 ${failures.length} 个。明细见 ${path.relative(root, path.join(out, "report.json"))}`);
report.filter((item) => item.logs.length).forEach((item) => item.logs.forEach((line) => console.log(`  · ${line}`)));
