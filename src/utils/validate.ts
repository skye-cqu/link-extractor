/** 输入校验 */

import type { LinkTaskType } from "@/types";

/** 从分享文本里找出第一个 http(s) 链接 */
const URL_IN_TEXT = /https?:\/\/[^\s<>"'，。；、！？（）【】]+/i;

export function isHttpUrl(value: string): boolean {
  const text = (value || "").trim();
  if (!/^https?:\/\//i.test(text)) return false;
  try {
    const url = new URL(text);
    return (url.protocol === "http:" || url.protocol === "https:") && url.hostname.includes(".");
  } catch {
    return false;
  }
}

/**
 * 把用户粘贴的内容规整成一个链接。
 * 支持直接粘贴整段分享文案（如"7.89 复制打开抖音…… https://v.douyin.com/abc/")，自动取其中的链接。
 * 找不到链接时返回 null。
 */
export function extractUrl(text: string): string | null {
  const match = URL_IN_TEXT.exec(text || "");
  if (!match) return null;
  return match[0].replace(/[)\].,:;!?。，:;！？]+$/, "");
}

export function isMainlandPhone(value: string): boolean {
  return /^1[3-9]\d{9}$/.test((value || "").trim());
}

/** 常见的图文文章站点 */
const ARTICLE_HOSTS = [
  "mp.weixin.qq.com",
  "zhihu.com",
  "toutiao.com",
  "baijiahao.baidu.com",
  "sohu.com",
  "163.com",
  "csdn.net",
  "jianshu.com",
];

/** 音乐与播客站点，按站点直接判为音频 */
const AUDIO_HOSTS = [
  "music.163.com",
  "163cn.tv",
  "qishui.douyin.com",
  "music.douyin.com",
  "xiaoyuzhoufm.com",
  "ximalaya.com",
];

export interface LinkContentInfo {
  type: LinkTaskType;
  label: string;
  platform: string;
  description: string;
}

const CONTENT_META: Record<LinkTaskType, Pick<LinkContentInfo, "label" | "description">> = {
  video: { label: "视频", description: "可下载视频、提取音频，或把语音转成文字" },
  audio: { label: "音频", description: "可下载音频，或把语音转成文字" },
  article: { label: "文章", description: "提取文章正文，可复制或导出" },
  gallery: { label: "图集", description: "保存全部图片，并带出笔记文案和标签" },
};

// 子域名更具体的平台排在前面：qishui.douyin.com 不能落进抖音
const PLATFORM_RULES: Array<{ label: string; hosts: string[]; keywords: string[] }> = [
  { label: "汽水音乐", hosts: ["qishui.douyin.com", "music.douyin.com"], keywords: ["汽水音乐"] },
  { label: "抖音", hosts: ["douyin.com", "iesdouyin.com"], keywords: ["抖音"] },
  { label: "快手", hosts: ["kuaishou.com", "gifshow.com", "chenzhongtech.com"], keywords: ["快手"] },
  { label: "哔哩哔哩", hosts: ["bilibili.com", "b23.tv"], keywords: ["b站", "哔哩哔哩"] },
  { label: "红果短剧", hosts: ["novelquickapp.com", "hongguo.com"], keywords: ["红果"] },
  { label: "小红书", hosts: ["xiaohongshu.com", "xhslink.com"], keywords: ["小红书"] },
  { label: "西瓜视频", hosts: ["ixigua.com"], keywords: ["西瓜视频"] },
  { label: "微信公众号", hosts: ["mp.weixin.qq.com"], keywords: ["微信公众号", "公众号"] },
  { label: "知乎", hosts: ["zhihu.com"], keywords: ["知乎"] },
  { label: "今日头条", hosts: ["toutiao.com"], keywords: ["今日头条", "头条"] },
  { label: "微博", hosts: ["weibo.com"], keywords: ["微博"] },
  { label: "小宇宙", hosts: ["xiaoyuzhoufm.com"], keywords: ["小宇宙"] },
  { label: "喜马拉雅", hosts: ["ximalaya.com"], keywords: ["喜马拉雅"] },
  { label: "网易云音乐", hosts: ["music.163.com", "163cn.tv"], keywords: ["网易云音乐", "网易云"] },
];

function hostIncludes(host: string, item: string): boolean {
  return host === item || host.endsWith(`.${item}`);
}

/** 从分享文案中识别平台与内容类型；没有链接时返回 null */
export function detectLinkContent(input: string): LinkContentInfo | null {
  const url = extractUrl(input);
  if (!url) return null;
  const text = (input || "").toLowerCase();
  let host = "";
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }

  const platform =
    PLATFORM_RULES.find(
      (rule) =>
        rule.hosts.some((item) => hostIncludes(host, item)) ||
        rule.keywords.some((item) => text.includes(item))
    )?.label ?? "其他平台";

  let type: LinkTaskType = "video";
  if (/图集|图文|画廊|gallery|album|photo/.test(text)) {
    type = "gallery";
  } else if (
    /音频|音乐|播客|audio|music|sound/.test(text) ||
    AUDIO_HOSTS.some((item) => hostIncludes(host, item))
  ) {
    type = "audio";
  } else if (
    /文章|专栏|article|journal/.test(text) ||
    ARTICLE_HOSTS.some((item) => hostIncludes(host, item))
  ) {
    type = "article";
  }

  return { type, platform, ...CONTENT_META[type] };
}

/** 根据分享文案判断链接内容类型，无法判断时按视频处理 */
export function guessLinkType(input: string): LinkTaskType {
  return detectLinkContent(input)?.type ?? "video";
}

export function isSmsCode(value: string): boolean {
  return /^\d{6}$/.test((value || "").trim());
}
