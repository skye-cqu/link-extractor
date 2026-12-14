import { beforeEach, describe, expect, test, vi } from "vitest";

const task = {
  id: "task-1",
  source: "link_video",
  title: "真实解析结果",
  status: "completed",
  progress: 100,
  createdAt: "2026-12-14T10:00:00Z",
};

const native = vi.hoisted(() => ({
  resolveLink: vi.fn(),
  createLinkTask: vi.fn(async () => ({ task })),
  getTask: vi.fn(async () => ({ task })),
  listTasks: vi.fn(async () => ({ list: [task], total: 1, page: 1, pageSize: 20, hasMore: false })),
  cancelTask: vi.fn(async () => ({ task })),
  retryTask: vi.fn(async () => ({ task })),
  deleteTask: vi.fn(async () => ({})),
  deleteTasks: vi.fn(async () => ({})),
  getTaskResult: vi.fn(async () => ({ task, paragraphs: [], detail: { description: "简介", tags: [] } })),
  saveMedia: vi.fn(async () => ({
    saved: [{ id: "asset-1", kind: "video", title: "视频", uri: "content://media/video/1", mime: "video/mp4", size: 5 }],
    folder: "Movies/链接提取/",
  })),
  getLocalStats: vi.fn(async () => ({ taskCount: 1, totalDurationSec: 12, totalWords: 4 })),
  openMediaPreview: vi.fn(async () => ({ opened: true })),
  openMediaClip: vi.fn(async () => ({ opened: true })),
  openImagePreview: vi.fn(async () => ({ opened: true })),
  extractAudio: vi.fn(async () => ({
    id: "asset-1",
    kind: "audio",
    title: "视频音轨",
    uri: "content://media/audio/1",
    mime: "audio/mp4",
    size: 5,
  })),
  startTranscription: vi.fn(async () => ({
    task: { ...task, transcribeStatus: "processing", transcribeProgress: 0 },
  })),
  exportDocument: vi.fn(async () => ({
    uri: "content://downloads/1",
    fileName: "文稿.txt",
    mime: "text/plain",
    size: 12,
  })),
}));

vi.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: () => true },
  registerPlugin: () => native,
}));

import {
  cancelTask,
  createLinkTask,
  deleteTask,
  deleteTasks,
  getTask,
  getTaskResult,
  listTasks,
  retryTask,
} from "@/api/task";
import { getLocalStats } from "@/api/local";
import { saveMedia, openMediaPreview, openMediaClip, openImagePreview, extractAudio } from "@/api/media";
import { startTranscription } from "@/api/transcription";
import { exportDocument } from "@/api/export";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("Android 任务 API 边界", () => {
  test("创建链接任务直接调用原生，不经过 Mock 或 HTTP", async () => {
    const result = await createLinkTask({ input: "https://v.douyin.com/abc/", extract: "all" });

    expect(result.task.id).toBe("task-1");
    expect(native.createLinkTask).toHaveBeenCalledWith({
      input: "https://v.douyin.com/abc/",
      extract: "all",
    });
    expect(uni.request).not.toHaveBeenCalled();
  });

  test("查询、历史和结果读取原生任务库", async () => {
    await getTask("task-1");
    await listTasks({ page: 2, pageSize: 10, status: "completed" });
    const result = await getTaskResult("task-1");

    expect(native.getTask).toHaveBeenCalledWith({ id: "task-1" });
    expect(native.listTasks).toHaveBeenCalledWith({ page: 2, pageSize: 10, status: "completed" });
    expect(native.getTaskResult).toHaveBeenCalledWith({ id: "task-1" });
    expect(result.task.title).toBe("真实解析结果");
    expect(uni.request).not.toHaveBeenCalled();
  });

  test("取消、重试和删除都落到原生任务库", async () => {
    await cancelTask("task-1");
    await retryTask("task-1");
    await deleteTask("task-1");
    await deleteTasks(["task-1", "task-2"]);

    expect(native.cancelTask).toHaveBeenCalledWith({ id: "task-1" });
    expect(native.retryTask).toHaveBeenCalledWith({ id: "task-1" });
    expect(native.deleteTask).toHaveBeenCalledWith({ id: "task-1" });
    expect(native.deleteTasks).toHaveBeenCalledWith({ ids: ["task-1", "task-2"] });
    expect(uni.request).not.toHaveBeenCalled();
  });

  test("媒体保存直接调用原生并返回 MediaStore 地址", async () => {
    const result = await saveMedia({ taskId: "task-1", assetIds: ["asset-1"] });

    expect(result.saved[0].uri).toBe("content://media/video/1");
    expect(native.saveMedia).toHaveBeenCalledWith({ taskId: "task-1", assetIds: ["asset-1"] });
    expect(uni.request).not.toHaveBeenCalled();
  });

  test("本机统计直接读取原生", async () => {
    const stats = await getLocalStats();

    expect(stats.taskCount).toBe(1);
    expect(native.getLocalStats).toHaveBeenCalledWith();
    expect(uni.request).not.toHaveBeenCalled();
  });

  test("预览与裁剪入口打开 Android 原生媒体页面", async () => {
    await openMediaPreview({ taskId: "task-1", assetId: "asset-1" });
    await openMediaClip({ taskId: "task-1", assetId: "asset-1" });

    expect(native.openMediaPreview).toHaveBeenCalledWith({ taskId: "task-1", assetId: "asset-1" });
    expect(native.openMediaClip).toHaveBeenCalledWith({ taskId: "task-1", assetId: "asset-1" });
    expect(uni.request).not.toHaveBeenCalled();
  });

  test("图集预览只打开选中的原生图片", async () => {
    await openImagePreview({ taskId: "task-1", imageIndexes: [2, 4] });

    expect(native.openImagePreview).toHaveBeenCalledWith({ taskId: "task-1", imageIndexes: [2, 4] });
    expect(uni.request).not.toHaveBeenCalled();
  });

  test("提取音频直接调用原生并返回 MediaStore 地址", async () => {
    const result = await extractAudio({ taskId: "task-1", assetId: "asset-1" });

    expect(result.uri).toBe("content://media/audio/1");
    expect(native.extractAudio).toHaveBeenCalledWith({ taskId: "task-1", assetId: "asset-1" });
    expect(uni.request).not.toHaveBeenCalled();
  });

  test("发起转写直接调用原生串行任务", async () => {
    const result = await startTranscription({ taskId: "task-1", assetId: "asset-1" });

    expect(result.task.transcribeStatus).toBe("processing");
    expect(native.startTranscription).toHaveBeenCalledWith({ taskId: "task-1", assetId: "asset-1" });
    expect(uni.request).not.toHaveBeenCalled();
  });

  test("文稿导出直接调用原生并返回下载目录地址", async () => {
    const result = await exportDocument({ id: "task-1", format: "txt" });

    expect(result.fileName).toBe("文稿.txt");
    expect(native.exportDocument).toHaveBeenCalledWith({ id: "task-1", format: "txt" });
    expect(uni.request).not.toHaveBeenCalled();
  });
});
