import { expect, test } from "vitest";
import { detectLinkContent, extractUrl, guessLinkType, isHttpUrl, isMainlandPhone, isSmsCode } from "@/utils/validate";

test("合法的 http(s) 链接通过校验", () => {
  expect(isHttpUrl("https://v.douyin.com/iABCDEF/")).toBe(true);
  expect(isHttpUrl("http://example.com/a?b=1")).toBe(true);
});

test("非法输入不通过校验", () => {
  expect(isHttpUrl("")).toBe(false);
  expect(isHttpUrl("ftp://example.com/a")).toBe(false);
  expect(isHttpUrl("douyin.com")).toBe(false);
  expect(isHttpUrl("https://localhost/a")).toBe(false);
});

test("直接粘贴链接时原样返回", () => {
  expect(extractUrl("https://v.douyin.com/iABCDEF/")).toBe("https://v.douyin.com/iABCDEF/");
});

test("粘贴整段分享文案时取其中的链接,并去掉末尾标点", () => {
  const text = "7.89 复制打开抖音,看看【产品介绍】 https://v.douyin.com/iABCDEF/ 4@5.com :3pm";
  expect(extractUrl(text)).toBe("https://v.douyin.com/iABCDEF/");
  expect(extractUrl("看这个:https://b23.tv/xyz。")).toBe("https://b23.tv/xyz");
});

test("没有链接时返回 null", () => {
  expect(extractUrl("复制打开抖音")).toBeNull();
  expect(extractUrl("")).toBeNull();
});

test("分享文本超过一千字、链接在后面时仍能提取", () => {
  const text = `${"很长的分享说明".repeat(300)} https://v.douyin.com/iABCDEF/`;
  expect(text.length).toBeGreaterThan(1000);
  expect(extractUrl(text)).toBe("https://v.douyin.com/iABCDEF/");
  expect(detectLinkContent(text)?.platform).toBe("抖音");
});

test("分享链接按内容识别为视频、音频、文章或图集", () => {
  expect(guessLinkType("https://v.douyin.com/iABCDEF/")).toBe("video");
  expect(guessLinkType("7.89 复制打开抖音，听听这段音频 https://v.douyin.com/audio/")).toBe("audio");
  expect(guessLinkType("https://mp.weixin.qq.com/s/demo")).toBe("article");
  expect(guessLinkType("小红书图文笔记 https://www.xiaohongshu.com/explore/abc")).toBe("gallery");
});

test("音频分享链接识别对应平台", () => {
  expect(detectLinkContent("https://www.xiaoyuzhoufm.com/episode/demo")?.platform).toBe("小宇宙");
});

test("常用平台的分享链接都能识别出平台", () => {
  expect(detectLinkContent("https://v.kuaishou.com/abc123/")?.platform).toBe("快手");
  expect(detectLinkContent("https://qishui.douyin.com/s/iRSNtxYM")?.platform).toBe("汽水音乐");
  expect(
    detectLinkContent("https://music.douyin.com/qishui/share/track?track_id=1")?.platform
  ).toBe("汽水音乐");
  expect(detectLinkContent("https://music.163.com/song?id=186016")?.platform).toBe("网易云音乐");
  expect(detectLinkContent("【红果短剧】第 12 集 https://example.com/x")?.platform).toBe("红果短剧");
  expect(detectLinkContent("https://novelquickapp.com/s/m416hx3H3LI/")?.platform).toBe("红果短剧");
  expect(detectLinkContent("https://v.m.chenzhongtech.com/fw/photo/3xaqufpe7jcdr9u")?.platform).toBe(
    "快手"
  );
});

test("音乐和播客链接按站点识别为音频", () => {
  expect(guessLinkType("https://music.163.com/song?id=186016")).toBe("audio");
  expect(guessLinkType("https://qishui.douyin.com/s/iRSNtxYM")).toBe("audio");
  expect(guessLinkType("https://www.xiaoyuzhoufm.com/episode/demo")).toBe("audio");
  expect(detectLinkContent("https://music.163.com/song?id=186016")?.label).toBe("音频");
});

test("手机号校验", () => {
  expect(isMainlandPhone("13800138000")).toBe(true);
  expect(isMainlandPhone("12345678901")).toBe(false);
  expect(isMainlandPhone("1380013800")).toBe(false);
});

test("验证码为 6 位数字", () => {
  expect(isSmsCode("123456")).toBe(true);
  expect(isSmsCode("12345")).toBe(false);
  expect(isSmsCode("12345a")).toBe(false);
});
