/**
 * 应用配置的内置默认值。
 * 正常情况下由 GET /app/config 下发；接口不可用时用它兜底，保证界面能正常使用。
 * 联系方式等为示例数据，上线前替换。
 */
import type { AppConfig, Faq, TaskSource } from "@/types";

const TIMED_SOURCES: TaskSource[] = ["link_video", "link_audio"];

export const DEFAULT_CONFIG: AppConfig = {
  appName: "链接提取",
  pcSiteUrl: "",
  service: {
    hours: "",
    phone: "",
    email: "",
    onlineUrl: "",
  },
  link: {
    placeholder: "粘贴分享链接或整段分享口令",
    platforms: [
      "抖音",
      "哔哩哔哩",
      "快手",
      "红果短剧",
      "汽水音乐",
      "网易云音乐",
      "小红书",
      "西瓜视频",
      "公众号",
      "知乎",
      "头条",
      "小宇宙",
    ],
  },
  options: {
    languages: [
      { label: "中文普通话", value: "zh" },
      { label: "粤语", value: "yue" },
      { label: "英语", value: "en" },
      { label: "中英混合", value: "zh-en" },
      { label: "日语", value: "ja" },
      { label: "韩语", value: "ko" },
    ],
    outputFormats: [
      { label: "纯文本", value: "text", sources: [] },
      { label: "带时间戳", value: "timestamp", sources: TIMED_SOURCES },
      { label: "SRT 字幕", value: "srt", sources: TIMED_SOURCES },
    ],
  },
  limits: {
    maxFileSize: 2 * 1024 * 1024 * 1024,
    maxDurationSec: 4 * 3600,
    maxImages: 9,
  },
};

export const DEFAULT_FAQS: Faq[] = [
  {
    id: "faq_link_1",
    category: "链接提取",
    question: "如何复制链接？",
    answer:
      "打开抖音、哔哩哔哩、快手、红果、汽水音乐等 App，找到想保存的视频、音频或图集，点“分享”，再点“复制链接”，回到这里粘贴即可。整段分享文案直接粘贴也行，会自动识别出链接。",
  },
  {
    id: "faq_link_2",
    category: "链接提取",
    question: "支持哪些平台和内容？",
    answer:
      "支持抖音、哔哩哔哩、快手、红果短剧、汽水音乐、网易云音乐、小红书、西瓜视频、微信公众号、知乎、今日头条、小宇宙、喜马拉雅等平台的分享链接。内容可以是视频、音频、文章或图集。",
  },
  {
    id: "faq_link_extract",
    category: "链接提取",
    question: "粘贴链接后可以拿到什么？",
    answer:
      "粘贴后可以选择下载视频、提取音频或转写文字；图集保存全部图片，文章提取正文。标题、简介和标签会一并带出，可以单独复制。",
  },
  {
    id: "faq_link_3",
    category: "链接提取",
    question: "提取失败可能原因？",
    answer:
      "常见原因有：链接不完整、内容已删除或设为私密、平台暂时限制了访问。可以重新复制完整链接后重试。",
  },
  {
    id: "faq_link_4",
    category: "链接提取",
    question: "提取需要多长时间？",
    answer: "一般几秒到一分钟，内容越长用时越久。一次处理一条，提取期间请保持页面打开。",
  },
  {
    id: "faq_result_1",
    category: "结果与导出",
    question: "转写文字需要配置模型 API 吗？",
    answer:
      "需要。把视频或音频里的语音转成文字，要在“设置 › 模型 API”里填好接口地址、密钥和模型。平台自带的标题、简介、标签不需要配置。",
  },
  {
    id: "faq_result_2",
    category: "结果与导出",
    question: "如何导出文稿？",
    answer:
      "打开提取结果，点“导出”，可以选择 TXT 或 Word；带时间戳的内容还可以导出 SRT 字幕。",
  },
  {
    id: "faq_local_1",
    category: "数据与隐私",
    question: "提取记录会保存多久？",
    answer: "记录保存在当前设备，不会自动上传。你可以在历史记录中随时删除，也可以在设置中清理缓存。",
  },
];
