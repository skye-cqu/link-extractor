/** 任务来源的展示信息与任务状态判断 */

import type { ExtractKind, LinkTaskType, Task, TaskSource, TaskStage } from "@/types";
import type { IconName } from "@/components/icons";
import { formatClock, formatRelativeTime } from "./format";
import { detectLinkContent } from "./validate";

export interface SourceMeta {
  label: string;
  icon: IconName;
  /** 图标颜色 */
  color: string;
  /** 图标底色 */
  soft: string;
}

/** 各来源的名称、图标与配色。颜色取自参考图里对应入口图标的实测值 */
export const SOURCE_META: Record<TaskSource, SourceMeta> = {
  link_video: { label: "视频链接", icon: "flame", color: "#F28A3C", soft: "#FEF2E8" },
  link_audio: { label: "音频链接", icon: "audio-lines", color: "#2FAF9C", soft: "#E6F6F3" },
  link_article: { label: "文章链接", icon: "newspaper", color: "#3FAFC3", soft: "#E8F5F8" },
  link_gallery: { label: "图集链接", icon: "image", color: "#5A7FBE", soft: "#EDF1F9" },
  album_video: { label: "相册视频", icon: "clapperboard", color: "#4E97E6", soft: "#EAF3FD" },
  audio_file: { label: "录音/录屏", icon: "audio-lines", color: "#2FAF9C", soft: "#E6F6F3" },
  wechat_media: { label: "微信音视频", icon: "messages-square", color: "#34B066", soft: "#E8F6EE" },
  album_image: { label: "相册图片", icon: "image", color: "#5A7FBE", soft: "#EDF1F9" },
};

export const SOURCE_ORDER: TaskSource[] = ["link_video"];

/** 来源入口文案；旧来源保留用于兼容已有记录 */
export const SOURCE_ENTRIES: Record<TaskSource, { title: string; desc: string }> = {
  link_video: { title: "分享链接", desc: "视频 / 音频 / 文章 / 图集" },
  link_audio: { title: "音频链接", desc: "提取音频文案并下载" },
  link_article: { title: "文章链接", desc: "提取文章正文" },
  link_gallery: { title: "图集链接", desc: "提取图集文案并保存原图" },
  album_video: { title: "手机相册视频", desc: "适合非录制拍摄的小文件" },
  audio_file: { title: "录音录屏大文件", desc: "适合音频 / 大视频文件" },
  wechat_media: { title: "微信音视频", desc: "从微信聊天选择音视频文件" },
  album_image: { title: "手机相册图片", desc: "适合提取图片里的文字" },
};

const SOURCE_LIST: TaskSource[] = [
  "link_video",
  "link_audio",
  "link_article",
  "link_gallery",
  "album_video",
  "audio_file",
  "wechat_media",
  "album_image",
];

export function isTaskSource(value: unknown): value is TaskSource {
  return typeof value === "string" && (SOURCE_LIST as string[]).includes(value);
}

export function sourceMeta(source: TaskSource): SourceMeta {
  return SOURCE_META[source] || SOURCE_META.link_video;
}

/** 分享链接来源对应的内容类型；旧本地文件来源返回 null */
export function linkTypeOfSource(source: TaskSource): LinkTaskType | null {
  switch (source) {
    case "link_video":
      return "video";
    case "link_audio":
      return "audio";
    case "link_article":
      return "article";
    case "link_gallery":
      return "gallery";
    default:
      return null;
  }
}

/** 各提取内容的名称、图标与配色 */
export const EXTRACT_META: Record<ExtractKind, SourceMeta> = {
  all: { label: "作品", icon: "scan-text", color: "#6867F3", soft: "#ECECFE" },
  video: { label: "视频", icon: "flame", color: "#F28A3C", soft: "#FEF2E8" },
  audio: { label: "音频", icon: "audio-lines", color: "#2FAF9C", soft: "#E6F6F3" },
  text: { label: "文字", icon: "file-text", color: "#6867F3", soft: "#ECECFE" },
  images: { label: "图片", icon: "image", color: "#5A7FBE", soft: "#EDF1F9" },
};

/** 这条记录提取的是什么；旧记录按链接类型推断 */
export function extractKindOfTask(task: Pick<Task, "source" | "extract">): ExtractKind {
  if (task.extract) return task.extract;
  switch (linkTypeOfSource(task.source)) {
    case "audio":
      return "audio";
    case "article":
      return "text";
    case "gallery":
      return "images";
    default:
      return "video";
  }
}

export function extractMeta(task: Pick<Task, "source" | "extract">): SourceMeta {
  return EXTRACT_META[extractKindOfTask(task)];
}

export interface ExtractOption {
  label: string;
  value: ExtractKind;
}

const EXTRACT_OPTIONS: Record<LinkTaskType, ExtractOption[]> = {
  video: [
    { label: "视频", value: "video" },
    { label: "音频", value: "audio" },
    { label: "文字", value: "text" },
  ],
  audio: [
    { label: "音频", value: "audio" },
    { label: "文字", value: "text" },
  ],
  gallery: [{ label: "图片", value: "images" }],
  article: [{ label: "正文", value: "text" }],
};

/** 某类链接可以提取的内容，第一项是默认值 */
export function extractOptions(type: LinkTaskType): ExtractOption[] {
  return EXTRACT_OPTIONS[type] || EXTRACT_OPTIONS.video;
}

/** 提取按钮的文案 */
export function extractActionLabel(type: LinkTaskType, kind: ExtractKind): string {
  switch (kind) {
    case "all":
      return "解析作品";
    case "video":
      return "下载视频";
    case "audio":
      return type === "video" ? "提取音频" : "下载音频";
    case "images":
      return "保存图片";
    case "text":
      return type === "article" ? "提取正文" : "转写文字";
  }
}

/** 提取过程分几步，每步的名称 */
export function extractStages(task: Pick<Task, "source" | "extract">): string[] {
  const type = linkTypeOfSource(task.source);
  switch (task.extract) {
    case "all":
      return ["解析链接", "获取作品信息", "整理资源"];
    case "video":
      return ["解析链接", "获取视频信息", "下载视频"];
    case "audio":
      return type === "audio"
        ? ["解析链接", "获取音频信息", "下载音频"]
        : ["解析链接", "获取视频信息", "提取音频"];
    case "images":
      return ["解析链接", "获取笔记信息", "保存图片"];
    case "text":
      return type === "article"
        ? ["解析链接", "获取文章正文"]
        : ["解析链接", "获取信息", "转写文字", "整理"];
    default:
      return ["解析链接", "获取信息"];
  }
}

/** 任务进行到第几步 */
export function stageIndexOf(
  task: Pick<Task, "source" | "extract">,
  stage?: TaskStage
): number {
  const last = extractStages(task).length - 1;
  switch (stage) {
    case "fetch":
      return Math.min(1, last);
    case "download":
    case "transcribe":
      return Math.min(2, last);
    case "polish":
      return last;
    default:
      return 0;
  }
}

/** 是否还在进行中 */
export function isTaskActive(task: Pick<Task, "status">): boolean {
  return (
    task.status === "pending" || task.status === "uploading" || task.status === "processing"
  );
}

/** 记录里的来源说明，如“抖音 · 视频” */
export function taskSourceText(
  task: Pick<Task, "source" | "fileUrl" | "extract">
): string {
  const platform = task.fileUrl ? detectLinkContent(task.fileUrl)?.platform : null;
  const label = linkTypeOfSource(task.source)
    ? EXTRACT_META[extractKindOfTask(task)].label
    : sourceMeta(task.source).label;
  return platform && platform !== "其他平台" ? `${platform} · ${label}` : label;
}

/** 列表里的说明文字，如"抖音 · 视频 · 37:30 · 昨天 20:55" */
export function taskMetaText(task: Task): string {
  const parts = [taskSourceText(task)];
  if (task.durationSec) parts.push(formatClock(task.durationSec));
  if (task.pageCount) parts.push(`${task.pageCount} 张`);
  parts.push(formatRelativeTime(task.createdAt));
  return parts.join(" · ");
}

export function taskStatusText(task: Pick<Task, "status">): string {
  switch (task.status) {
    case "completed":
      return "已完成";
    case "failed":
      return "提取失败";
    case "canceled":
      return "已取消";
    default:
      return "提取中";
  }
}
