import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { SOURCE_ORDER } from "@/utils/taskMeta";

const root = path.resolve(__dirname, "..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");

describe("本地工具 UI 范围", () => {
  const pages = JSON.parse(read("src/pages.json")).pages as Array<{ path: string }>;
  const paths = pages.map((page) => page.path);

  test("不注册登录、客服和本地反馈表单页面", () => {
    expect(paths).not.toContain("pages/login/index");
    expect(paths).not.toContain("pages/service/index");
    expect(paths).not.toContain("pages/feedback/index");
  });

  test("本地功能不保留账号认证和登录跳转", () => {
    expect(read("src/stores/user.ts")).not.toContain("loginBy");
    expect(read("src/stores/user.ts")).not.toContain("token");
    expect(read("src/api/request.ts")).not.toContain("/pages/login/index");
    expect(read("src/api/request.ts")).not.toContain("Authorization");
    expect(read("src/pages/mine/index.vue")).toContain('from "@/api/local"');
  });

  test("设置页提供模型 API 配置入口", () => {
    expect(paths).toContain("pages/model-api/index");
    expect(read("src/pages/settings/index.vue")).toContain('title="模型 API"');
  });

  test("首页不保留与视频链接重复的快捷粘贴入口", () => {
    expect(read("src/pages/home/index.vue")).not.toContain("粘贴链接，一键提取文字");
  });

  test("首页工具区不再重复放置历史记录入口", () => {
    expect(read("src/pages/home/index.vue")).not.toContain('more="历史记录"');
  });

  test("历史记录不包含转写中任务", () => {
    const source = read("src/pages/history/index.vue");
    expect(source).not.toContain('label: "转写中"');
    expect(source).toContain("!isTaskActive(task)");
  });

  test("页面不重复强调本地工具", () => {
    expect(read("src/pages/mine/index.vue")).not.toContain("本地工具");
    expect(read("src/pages/about/index.vue")).not.toContain("本地运行 · 无需账号");
  });

  test("我的页面不出现登录、客服、本地反馈和电脑版入口", () => {
    const source = read("src/pages/mine/index.vue");
    for (const text of ["未登录", "登录", "同步转写", "联系客服", "意见反馈", "电脑版"]) {
      expect(source).not.toContain(text);
    }
  });

  test("设置页面不出现账号、退出登录和用户协议", () => {
    const source = read("src/pages/settings/index.vue");
    for (const text of ["账号与隐私", "退出登录", "用户协议"]) {
      expect(source).not.toContain(text);
    }
  });

  test("关于页面只保留隐私说明", () => {
    const source = read("src/pages/about/index.vue");
    expect(source).not.toContain("用户协议");
    expect(source).not.toContain("电脑版");
    expect(source).toContain("隐私说明");
  });

  test("FAQ 不引导联系客服，数据说明按本地保存描述", () => {
    expect(read("src/pages/faq/index.vue")).not.toContain("联系客服");
    const defaults = read("src/config/defaults.ts");
    expect(defaults).not.toContain("账号与数据");
    expect(defaults).not.toContain("90 天");
  });

  test("首页只保留分享链接入口", () => {
    expect(SOURCE_ORDER).toEqual(["link_video"]);
    const source = read("src/pages/home/index.vue");
    expect(source).toContain("分享链接");
    for (const text of ["手机相册视频", "录音录屏大文件", "微信音视频", "文章链接", "手机相册图片"]) {
      expect(source).not.toContain(text);
    }
  });

  test("不再注册本地文件确认页和独立链接页", () => {
    expect(paths).not.toContain("pages/task/confirm");
    expect(paths).not.toContain("pages/link/index");
  });

  test("首页直接粘贴分享链接，不再套工具列表", () => {
    const source = read("src/pages/home/index.vue");
    expect(read("src/config/defaults.ts")).toContain("粘贴分享链接或整段分享口令");
    expect(source).toContain("视频、音频、文字和图集");
    expect(source).not.toContain("detectLinkContent");
    expect(source).toContain("startLinkTask(text.value.trim())");
    expect(source).not.toContain('class="entries"');
  });

  test("首页只负责开始识别，不自动判定或同时处理提取内容", () => {
    const home = read("src/pages/home/index.vue");
    expect(home).toContain("开始识别");
    expect(home).toContain("识别后再按实际内容处理");
    expect(home).not.toContain("已识别：");
    expect(home).not.toContain("提取内容");
    expect(home).not.toContain("extractOptions");
    expect(home).not.toContain("extractActionLabel");
  });

  test("不再注册进度页，提取进度改为当前页弹窗", () => {
    expect(paths).not.toContain("pages/task/progress");
    const home = read("src/pages/home/index.vue");
    expect(home).toContain("<ExtractProgress");
    expect(home).not.toContain("/pages/task/progress");
    const modal = read("src/components/ExtractProgress.vue");
    expect(modal).toContain("取消提取");
    expect(modal).toContain("重试");
    expect(modal).toContain("查看结果");
  });

  test("提取过程中一次只处理一条，不再有排队和离开页面的说法", () => {
    for (const file of [
      "src/pages/home/index.vue",
      "src/components/ExtractProgress.vue",
      "src/components/TaskItem.vue",
      "src/pages/history/index.vue",
    ]) {
      expect(read(file), file).not.toContain("排队");
      expect(read(file), file).not.toContain("可以离开页面");
    }
  });

  test("结果页展示简介、标签和保存入口", () => {
    const source = read("src/pages/task/result.vue");
    for (const text of ["简介", "tags__chip", "保存到相册", "保存音频", "保存全部", "转写文字"]) {
      expect(source, text).toContain(text);
    }
  });

  test("结果页按实际资源展示，支持多视频、图集勾选和视频片段", () => {
    const source = read("src/pages/task/result.vue");
    for (const text of ["assets", "selectedImages", "保存所选", "clipOpen", "片段", "转写文字"]) {
      expect(source, text).toContain(text);
    }
    for (const text of ["previewOpen", "clip__timeline", "clip__handle", "openPreview", "previewImage"]) {
      expect(source, text).toContain(text);
    }
    for (const text of ["onHandleTouch", "onHandleMouse", "onTimelineTouchMove", "onTimelineMouseMove"]) {
      expect(source, text).toContain(text);
    }
    expect(source).not.toContain("onHandlePointer");
    expect(source).toContain("fullscreen");
    expect(read("src/components/AppSheet.vue")).toContain("sheet--fullscreen");
    expect(source).toContain("没有识别到文字");
    expect(source).not.toContain("transcriptAvailable");
  });

  test("输入区铺满整行，不再嵌白底和右侧灰缝", () => {
    const source = read("src/pages/home/index.vue");
    const input = source.match(/\.editor__input\s*\{([^}]*)\}/)?.[1] || "";
    expect(input).toContain("width: 100%");
    expect(input).toContain("background: transparent");
    expect(source).not.toContain("width: calc(100% - 30px)");
    expect(source).not.toContain("border-top: 1px solid var(--line)");
  });

  test("输入框固定较大尺寸，长内容始终在框内滚动", () => {
    const source = read("src/pages/home/index.vue");
    expect(source).not.toContain("auto-height");
    const input = source.match(/\.editor__input\s*\{([^}]*)\}/)?.[1] || "";
    expect(input).toContain("height: 144px");
    expect(source).toContain("overflow-y: auto");
  });

  test("长分享文本不在输入前被截断", () => {
    const source = read("src/pages/home/index.vue");
    expect(source).not.toContain("MAX_LENGTH");
    expect(source).not.toContain("slice(0, MAX_LENGTH)");
    expect(source).toContain(':maxlength="-1"');
    expect(source).toContain("{{ text.length }} 字");
  });

  test("结果页长数字不覆盖状态和操作区", () => {
    const source = read("src/pages/task/result.vue");
    const fileText = source.match(/\.file__text\s*\{([^}]*)\}/)?.[1] || "";
    const fileState = source.match(/\.file__state\s*\{([^}]*)\}/)?.[1] || "";
    const assetMeta = source.match(/\.asset__meta\s*\{([^}]*)\}/)?.[1] || "";
    for (const block of [fileText, assetMeta]) {
      expect(block).toContain("min-width: 0");
      expect(block).toContain("overflow: hidden");
      expect(block).toContain("white-space: nowrap");
      expect(block).toContain("text-overflow: ellipsis");
    }
    expect(fileState).toContain("flex-shrink: 0");
    expect(fileState).toContain("margin-left: 8px");
  });

  test("结果页按画幅展示视频，竖屏视频不裁成横屏", () => {
    const source = read("src/pages/task/result.vue");
    expect(source).toContain("media__frame--vertical");
    expect(source).toContain("ratio");
  });

  test("选项框只放文字，文字居中", () => {
    expect(read("src/components/Segmented.vue")).not.toContain("icon");
  });

  test("分段选择的白色选中框上下贴着轨道内边，不写死高度", () => {
    const source = read("src/components/Segmented.vue");
    const thumb = source.match(/\.seg__thumb\s*\{([^}]*)\}/)?.[1] || "";
    expect(thumb).toContain("bottom: 4px");
    // 写死高度就会和选项高度对不上，白框会偏上或偏下
    expect(thumb).not.toMatch(/height:/);
  });

  test("首页不再放最近记录，提取记录只从“我的”进入", () => {
    const home = read("src/pages/home/index.vue");
    expect(home).not.toContain("最近记录");
    expect(home).not.toContain("loadRecent");
    for (const file of ["src/stores/task.ts", "src/pages/history/index.vue", "src/components/ExtractProgress.vue"]) {
      expect(read(file), file).not.toContain("loadRecent");
    }
    expect(read("src/pages/mine/index.vue")).toContain('title="提取记录"');
  });

  test("支持平台最多排两行，放不下时展开更多", () => {
    const home = read("src/pages/home/index.vue");
    expect(home).not.toContain("scroll-x");
    expect(home).toContain("flex-wrap");
    expect(home).toContain("展开更多");
    expect(home).toContain("collapsedCount");
  });

  test("常用平台都列为支持", () => {
    const defaults = read("src/config/defaults.ts");
    for (const name of ["抖音", "哔哩哔哩", "快手", "红果短剧", "汽水音乐", "网易云音乐"]) {
      expect(defaults, name).toContain(`"${name}"`);
    }
  });
});
