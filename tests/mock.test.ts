import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ApiError } from "@/api/errors";
import { LINK_STAGE_MS, configureMock, sampleWordCount } from "@/mock/db";
import { mockRequest, setMockDelay } from "@/mock";
import { resetMockData } from "@/mock/handlers";
import type { Task, TaskResult } from "@/types";

const T0 = new Date(2026, 11, 13, 15, 0, 0).getTime();
const { resolve, fetch, video } = LINK_STAGE_MS;

beforeEach(() => {
  // 只接管 Date,任务推进由 advanceAll 按当前时间计算
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(T0);
  configureMock({ persist: false });
  resetMockData();
  setMockDelay(0);
});

afterEach(() => {
  vi.useRealTimers();
});

async function getTask(id: string): Promise<Task> {
  return (await mockRequest<{ task: Task }>({ url: `/tasks/${id}` })).task;
}

async function createLink(data: Record<string, string>): Promise<Task> {
  return (
    await mockRequest<{ task: Task }>({ url: "/tasks/link", method: "POST", data })
  ).task;
}

async function rejected(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    return error as ApiError;
  }
  throw new Error("应当抛出错误");
}

test("链接任务立即开始，依次经过解析、获取信息、整理资源", async () => {
  const created = await createLink({
    input: "https://v.douyin.com/abc/",
    extract: "all",
  });
  expect(created.status).toBe("processing");
  expect(created.stage).toBe("resolve");
  expect(created.progress).toBe(0);
  expect(created.extract).toBe("all");

  vi.setSystemTime(T0 + resolve + 100);
  let task = await getTask(created.id);
  expect(task.stage).toBe("fetch");
  expect(task.progress).toBeGreaterThanOrEqual(25);

  vi.setSystemTime(T0 + resolve + fetch + 200);
  task = await getTask(created.id);
  expect(task.stage).toBe("polish");
  expect(task.progress).toBeGreaterThan(45);
  expect(task.progress).toBeLessThan(100);

  vi.setSystemTime(T0 + resolve + fetch + video + 200);
  task = await getTask(created.id);
  expect(task.status).toBe("completed");
  expect(task.progress).toBe(100);
  expect(task.stage).toBeUndefined();
  expect(task.fileSize).toBeGreaterThan(0);
  expect(task.completedAt).toBeTruthy();
  // 只下载视频时不产生文字
  expect(task.wordCount).toBeUndefined();
});

test("解析完成后保留实际资源，不自动转写", async () => {
  const created = await createLink({
    input: "https://www.bilibili.com/video/BVdemo",
    extract: "all",
  });

  vi.setSystemTime(T0 + resolve + fetch + 200);
  expect((await getTask(created.id)).stage).toBe("polish");

  vi.setSystemTime(T0 + resolve + fetch + 1000 + 200);
  const task = await getTask(created.id);
  expect(task.status).toBe("completed");
  expect(task.wordCount).toBeUndefined();
  expect(task.durationSec).toBeGreaterThan(0);
});

test("文章正文在获取信息后直接完成，图集保存图片", async () => {
  const article = await createLink({
    input: "https://mp.weixin.qq.com/s/demo",
    extract: "all",
  });
  vi.setSystemTime(T0 + resolve + fetch + 1000 + 200);
  expect((await getTask(article.id)).status).toBe("completed");

  vi.setSystemTime(T0 + resolve + fetch + 300);
  const gallery = await createLink({
    input: "小红书 图集 https://www.xiaohongshu.com/explore/demo",
    extract: "all",
  });
  vi.setSystemTime(T0 + resolve + fetch + 300 + resolve + fetch + 200);
  expect((await getTask(gallery.id)).stage).toBe("polish");
  vi.setSystemTime(T0 + resolve + fetch + 300 + resolve + fetch + 1000 + 200);
  const done = await getTask(gallery.id);
  expect(done.status).toBe("completed");
  expect(done.pageCount).toBe(9);
});

test("视频详情带画幅：抖音是竖屏，哔哩哔哩是横屏", async () => {
  const douyin = await createLink({ input: "https://v.douyin.com/abc/", extract: "all" });
  const bili = await createLink({
    input: "https://www.bilibili.com/video/BVdemo",
    extract: "all",
  });
  vi.setSystemTime(T0 + resolve + fetch + video + 200);
  const ratioOf = async (id: string) =>
    (await mockRequest<TaskResult>({ url: `/tasks/${id}/result` })).detail?.assets?.[0].ratio;
  expect(await ratioOf(douyin.id)).toBeLessThan(1);
  expect(await ratioOf(bili.id)).toBeGreaterThan(1);
});

test("接口每次返回独立快照，不暴露内部对象", async () => {
  const created = await createLink({
    input: "https://v.douyin.com/abc/",
    extract: "all",
  });
  vi.setSystemTime(T0 + resolve + fetch + 200);
  const later = await getTask(created.id);
  expect(later).not.toBe(created);
  expect(later.stage).toBe("polish");
  // 之前拿到的快照不会被后面的推进改写
  expect(created.stage).toBe("resolve");
});

test("服务端根据分享文本识别作品类型，页面无需预判", async () => {
  const video = await createLink({ input: "https://v.douyin.com/abc/", extract: "all" });
  const article = await createLink({ input: "https://mp.weixin.qq.com/s/demo", extract: "all" });
  expect(video.source).toBe("link_video");
  expect(article.source).toBe("link_article");
  expect(video.extract).toBe("all");
  expect(article.extract).toBe("all");
});

test("解析作品不预设提取类型，保留作品里的实际资源", async () => {
  const task = await createLink({ input: "https://v.douyin.com/abc/", extract: "all" });
  expect(task.extract).toBe("all");
});

test("极端长文稿记录可打开，并保留完整字数和时长", async () => {
  const result = await mockRequest<TaskResult>({ url: "/tasks/t_demo_long_text_1/result" });
  expect(result.task.wordCount).toBe(123_456_789);
  expect(result.task.durationSec).toBe(999_999);
  expect(result.paragraphs.length).toBeGreaterThan(0);
});

test("多视频作品返回多个独立视频资源", async () => {
  const result = await mockRequest<TaskResult>({ url: "/tasks/t_demo_multi_1/result" });
  expect(result.task.extract).toBe("all");
  expect(result.detail?.assets).toHaveLength(2);
  expect(result.detail?.assets?.every((asset) => asset.kind === "video")).toBe(true);
});

test("纯音乐作品返回音频资源，不提前判断是否有人声", async () => {
  const result = await mockRequest<TaskResult>({ url: "/tasks/t_demo_bgm_1/result" });
  expect(result.detail?.assets).toHaveLength(1);
  expect(result.detail?.assets?.[0].kind).toBe("audio");
  expect(result.detail).not.toHaveProperty("transcriptAvailable");
});

test("含 fail 的链接在获取信息时失败，重试后可以完成", async () => {
  const created = await createLink({
    input: "https://v.douyin.com/fail-demo/",
    extract: "all",
  });
  vi.setSystemTime(T0 + resolve + fetch + 100);
  let task = await getTask(created.id);
  expect(task.status).toBe("failed");
  expect(task.progress).toBe(40);
  expect(task.failReason).toBeTruthy();

  // 失败后不再推进
  vi.setSystemTime(T0 + 60000);
  expect((await getTask(created.id)).status).toBe("failed");

  const retried = await mockRequest<{ task: Task }>({
    url: `/tasks/${created.id}/retry`,
    method: "POST",
  });
  expect(retried.task.status).toBe("processing");
  expect(retried.task.stage).toBe("resolve");
  expect(retried.task.failReason).toBeUndefined();
  vi.setSystemTime(T0 + 60000 + resolve + fetch + video + 500);
  expect((await getTask(created.id)).status).toBe("completed");
});

test("文件任务先上传再转写，完成后带时长", async () => {
  const created = await mockRequest<{ task: Task }>({
    url: "/tasks/file",
    method: "POST",
    data: {
      fileId: "f_demo",
      fileName: "会议.mp3",
      fileSize: 5_000_000,
      mime: "audio/mpeg",
      source: "audio_file",
      options: { language: "zh", outputFormat: "text", speakerSeparation: false },
    },
  });
  vi.setSystemTime(T0 + 700);
  let task = await getTask(created.task.id);
  expect(task.status).toBe("uploading");
  expect(task.stage).toBe("upload");

  vi.setSystemTime(T0 + 700 + 2500 + 300);
  task = await getTask(created.task.id);
  expect(task.stage).toBe("transcribe");
  expect(task.progress).toBeGreaterThanOrEqual(30);

  vi.setSystemTime(T0 + 700 + 2500 + 9000 + 1500 + 300);
  task = await getTask(created.task.id);
  expect(task.status).toBe("completed");
  expect(task.durationSec).toBe(332);
});

test("不支持的平台链接返回 50301", async () => {
  const error = await rejected(
    mockRequest({
      url: "/tasks/link",
      method: "POST",
      data: { input: "https://example.com/unsupported", extract: "all" },
    })
  );
  expect(error.code).toBe(50301);
});

test("历史记录分页与状态筛选", async () => {
  const all = await mockRequest<{ list: Task[]; total: number; hasMore: boolean }>({
    url: "/tasks",
    params: { page: 1, pageSize: 20 },
  });
  expect(all.total).toBe(9);
  expect(all.list).toHaveLength(9);

  const page2 = await mockRequest<{ list: Task[]; total: number; hasMore: boolean }>({
    url: "/tasks",
    params: { page: 2, pageSize: 2 },
  });
  expect(page2.list).toHaveLength(2);
  expect(page2.hasMore).toBe(true);
  expect(page2.list[0].id).toBe(all.list[2].id);

  const failed = await mockRequest<{ list: Task[]; total: number }>({
    url: "/tasks",
    params: { status: "failed" },
  });
  expect(failed.total).toBe(1);
  expect(failed.list[0].status).toBe("failed");
});

test("最近任务按创建时间倒序取前几条", async () => {
  const recent = await mockRequest<{ list: Task[] }>({
    url: "/tasks/recent",
    params: { limit: 3 },
  });
  expect(recent.list).toHaveLength(3);
  const times = recent.list.map((task) => Date.parse(task.createdAt));
  expect(times[0]).toBeGreaterThanOrEqual(times[1]);
  expect(times[1]).toBeGreaterThanOrEqual(times[2]);
});

test("演示记录只包含分享链接来源，且没有进行中的任务", async () => {
  const all = await mockRequest<{ list: Task[] }>({ url: "/tasks" });
  expect(all.list.every((task) => task.source.startsWith("link"))).toBe(true);
  expect(all.list.every((task) => task.extract)).toBe(true);
  const active = await mockRequest<{ list: Task[]; total: number }>({
    url: "/tasks",
    params: { status: "processing" },
  });
  expect(active.total).toBe(0);
});

test("删除单条与批量删除", async () => {
  await mockRequest({ url: "/tasks/t_demo_image_1", method: "DELETE" });
  let all = await mockRequest<{ list: Task[] }>({ url: "/tasks" });
  expect(all.list.some((task) => task.id === "t_demo_image_1")).toBe(false);

  await mockRequest({
    url: "/tasks",
    method: "DELETE",
    data: { ids: ["t_demo_article_1", "t_demo_audio_1"] },
  });
  all = await mockRequest<{ list: Task[] }>({ url: "/tasks" });
  expect(all.list).toHaveLength(6);

  const error = await rejected(mockRequest({ url: "/tasks/not_exist", method: "DELETE" }));
  expect(error.code).toBe(40001);
});

test("取消进行中的任务", async () => {
  const created = await createLink({
    input: "https://v.douyin.com/abc/",
    extract: "all",
  });
  const result = await mockRequest<{ task: Task }>({
    url: `/tasks/${created.id}/cancel`,
    method: "POST",
  });
  expect(result.task.status).toBe("canceled");
  vi.setSystemTime(T0 + 60000);
  expect((await getTask(created.id)).status).toBe("canceled");
});

test("结果在完成后才可获取，并带简介、标签和媒体信息", async () => {
  const created = await createLink({
    input: "https://v.douyin.com/abc/",
    extract: "all",
  });
  const early = await rejected(mockRequest({ url: `/tasks/${created.id}/result` }));
  expect(early.code).toBe(40001);

  vi.setSystemTime(T0 + 60000);
  const result = await mockRequest<TaskResult>({ url: `/tasks/${created.id}/result` });
  expect(result.task.status).toBe("completed");
  expect(result.detail?.description).toBeTruthy();
  expect(result.detail?.tags.length).toBeGreaterThan(0);
  expect(result.detail?.assets?.[0].quality).toBe("1080P");
  expect(result.detail?.assets?.[0].size).toBeGreaterThan(0);
});

test("图集结果带图片数量，文章结果没有简介", async () => {
  const gallery = await mockRequest<TaskResult>({ url: "/tasks/t_demo_image_1/result" });
  expect(gallery.detail?.imageCount).toBe(9);
  expect(gallery.detail?.media).toBeUndefined();

  const created = await createLink({
    input: "https://mp.weixin.qq.com/s/demo",
    extract: "all",
  });
  vi.setSystemTime(T0 + 60000);
  const article = await mockRequest<TaskResult>({ url: `/tasks/${created.id}/result` });
  expect(article.detail).toBeUndefined();
  expect(article.paragraphs.length).toBeGreaterThan(0);
});

test("开启说话人分离的结果带 speaker", async () => {
  const result = await mockRequest<TaskResult>({ url: "/tasks/t_demo_podcast_1/result" });
  expect(result.paragraphs[0].speaker).toBe("说话人 1");
  expect(new Set(result.paragraphs.map((p) => p.speaker)).size).toBe(3);
  expect(result.task.wordCount).toBe(
    result.paragraphs.reduce((sum, p) => sum + p.text.replace(/\s/g, "").length, 0)
  );
});

test("文稿时间戳是毫秒:首段从 0 开始,末段正好结束在音频时长", async () => {
  const result = await mockRequest<TaskResult>({ url: "/tasks/t_demo_podcast_1/result" });
  const durationMs = (result.task.durationSec || 0) * 1000;
  expect(result.paragraphs[0].startMs).toBe(0);
  expect(result.paragraphs[result.paragraphs.length - 1].endMs).toBe(durationMs);
  result.paragraphs.forEach((paragraph, index) => {
    expect(paragraph.endMs).toBeGreaterThan(paragraph.startMs);
    // 段与段首尾相接
    if (index > 0) {
      expect(paragraph.startMs).toBe(result.paragraphs[index - 1].endMs);
    }
  });
});

test("图集的笔记文案没有时间戳,导出返回下载地址", async () => {
  const gallery = await mockRequest<TaskResult>({ url: "/tasks/t_demo_image_1/result" });
  expect(gallery.paragraphs[0].startMs).toBeUndefined();
  const exported = await mockRequest<{ downloadUrl: string }>({
    url: "/tasks/t_demo_image_1/export",
  });
  expect(exported).toEqual({
    downloadUrl: "https://files.example.com/t_demo_image_1.txt?expires=900",
  });
});

test("统计只计算已完成的任务", async () => {
  const stats = await mockRequest<{
    taskCount: number;
    totalDurationSec: number;
    totalWords: number;
  }>({ url: "/user/stats" });
  // 视频 72 + 多视频 156 + B站文字 228 + 汽水音频 214 + 纯音乐 185 + 小宇宙文字 332 + 长文稿 999999
  expect(stats.taskCount).toBe(8);
  expect(stats.totalDurationSec).toBe(72 + 156 + 228 + 214 + 185 + 332 + 999_999);
  expect(stats.totalWords).toBe(
    123_456_789 + sampleWordCount("review") + sampleWordCount("ocr") + sampleWordCount("meeting")
  );
});

test("常见问题按场景筛选", async () => {
  const link = await mockRequest<{ list: { category: string }[] }>({
    url: "/faqs",
    params: { scene: "link" },
  });
  expect(link.list.length).toBeGreaterThan(0);
  expect(link.list.every((faq) => faq.category === "链接提取")).toBe(true);

  const all = await mockRequest<{ list: unknown[] }>({ url: "/faqs" });
  expect(all.list.length).toBeGreaterThan(link.list.length);
});

test("已完成的任务再次推进时不会被改动", async () => {
  const before = (await mockRequest<TaskResult>({ url: "/tasks/t_demo_podcast_1/result" })).task;
  vi.setSystemTime(T0 + 60000);
  const { advanceAll, findRecord } = await import("@/mock/db");
  advanceAll();
  const after = findRecord("t_demo_podcast_1")?.task;
  expect(after).toEqual(before);
});
