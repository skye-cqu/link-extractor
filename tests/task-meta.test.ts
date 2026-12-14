import { expect, test } from "vitest";
import {
  extractActionLabel,
  extractMeta,
  extractOptions,
  extractStages,
  stageIndexOf,
  taskMetaText,
  taskSourceText,
  taskStatusText,
} from "@/utils/taskMeta";
import type { Task, TaskStage } from "@/types";

function task(fileUrl: string, patch: Partial<Task> = {}): Task {
  return {
    id: "t_demo",
    source: "link_video",
    title: "示例视频",
    status: "completed",
    progress: 100,
    fileUrl,
    createdAt: "2026-12-13T10:00:00.000Z",
    ...patch,
  };
}

test("视频链接可选视频、音频或文字，音频链接可选音频或文字", () => {
  expect(extractOptions("video").map((item) => item.value)).toEqual(["video", "audio", "text"]);
  expect(extractOptions("audio").map((item) => item.value)).toEqual(["audio", "text"]);
});

test("图集和文章只有一种提取内容", () => {
  expect(extractOptions("gallery").map((item) => item.value)).toEqual(["images"]);
  expect(extractOptions("article").map((item) => item.value)).toEqual(["text"]);
  expect(extractOptions("gallery")[0].label).toBe("图片");
});

test("按钮文案跟随提取内容", () => {
  expect(extractActionLabel("video", "video")).toBe("下载视频");
  expect(extractActionLabel("video", "audio")).toBe("提取音频");
  expect(extractActionLabel("video", "text")).toBe("转写文字");
  expect(extractActionLabel("audio", "audio")).toBe("下载音频");
  expect(extractActionLabel("gallery", "images")).toBe("保存图片");
  expect(extractActionLabel("article", "text")).toBe("提取正文");
});

test("弹窗里的阶段随提取内容变化", () => {
  expect(extractStages({ source: "link_video", extract: "video" })).toEqual([
    "解析链接",
    "获取视频信息",
    "下载视频",
  ]);
  expect(extractStages({ source: "link_video", extract: "audio" })).toEqual([
    "解析链接",
    "获取视频信息",
    "提取音频",
  ]);
  expect(extractStages({ source: "link_video", extract: "text" })).toEqual([
    "解析链接",
    "获取信息",
    "转写文字",
    "整理",
  ]);
  expect(extractStages({ source: "link_audio", extract: "text" })).toEqual([
    "解析链接",
    "获取信息",
    "转写文字",
    "整理",
  ]);
  expect(extractStages({ source: "link_audio", extract: "audio" })).toEqual([
    "解析链接",
    "获取音频信息",
    "下载音频",
  ]);
  expect(extractStages({ source: "link_gallery", extract: "images" })).toEqual([
    "解析链接",
    "获取笔记信息",
    "保存图片",
  ]);
  expect(extractStages({ source: "link_article", extract: "text" })).toEqual([
    "解析链接",
    "获取文章正文",
  ]);
});

test("阶段序号：解析第一步、获取第二步、下载与转写第三步、整理最后一步", () => {
  const video = { source: "link_video", extract: "text" } as const;
  const stages: TaskStage[] = ["resolve", "fetch", "transcribe", "polish"];
  expect(stages.map((stage) => stageIndexOf(video, stage))).toEqual([0, 1, 2, 3]);
  expect(stageIndexOf({ source: "link_video", extract: "video" }, "download")).toBe(2);
  // 没有阶段时停在第一步
  expect(stageIndexOf(video, undefined)).toBe(0);
});

test("记录元信息显示平台与提取内容", () => {
  expect(
    taskMetaText(task("https://v.douyin.com/demo/", { extract: "video", durationSec: 72 }))
  ).toContain("抖音 · 视频 · 01:12");
  expect(taskMetaText(task("https://www.xiaohongshu.com/explore/demo", { extract: "images" }))).toContain(
    "小红书 · 图片"
  );
});

test("旧记录没有提取内容时按链接类型显示", () => {
  expect(taskSourceText(task("https://v.douyin.com/demo/"))).toBe("抖音 · 视频");
  expect(taskSourceText(task("https://music.163.com/song?id=1", { source: "link_audio" }))).toBe(
    "网易云音乐 · 音频"
  );
});

test("图标和配色按提取内容取", () => {
  expect(extractMeta({ source: "link_video", extract: "audio" }).icon).toBe("audio-lines");
  expect(extractMeta({ source: "link_video", extract: "text" }).icon).toBe("file-text");
  expect(extractMeta({ source: "link_gallery", extract: undefined }).icon).toBe("image");
  expect(extractMeta({ source: "link_video", extract: "video" }).label).toBe("视频");
});

test("状态文案不再出现排队和转写", () => {
  expect(taskStatusText({ status: "pending" })).toBe("提取中");
  expect(taskStatusText({ status: "processing" })).toBe("提取中");
  expect(taskStatusText({ status: "uploading" })).toBe("提取中");
  expect(taskStatusText({ status: "failed" })).toBe("提取失败");
  expect(taskStatusText({ status: "canceled" })).toBe("已取消");
});
