/**
 * Mock 接口实现。每个接口的入参、返回和错误码与 docs/API.md 保持一致。
 */
import { DEFAULT_CONFIG, DEFAULT_FAQS } from "@/config/defaults";
import type { Faq, Task, TaskListStatus } from "@/types";
import { ApiError } from "@/api/errors";
import type { HttpMethod, QueryParams } from "@/api/request";
import { detectLinkContent, extractUrl } from "@/utils/validate";
import { extractOptions } from "@/utils/taskMeta";
import {
  advanceAll,
  buildDetail,
  buildParagraphs,
  createFileRecord,
  createLinkRecord,
  fakeUploadToken,
  findRecord,
  getMockDb,
  resetMockDb,
  saveMockDb,
} from "./db";

export interface MockContext {
  method: HttpMethod;
  /** 路径参数，如 /tasks/:id 里的 id */
  params: Record<string, string>;
  /** 查询参数 */
  query: Record<string, string>;
  /** 请求体 */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: any;
}

export interface MockRoute {
  method: HttpMethod;
  path: string;
  handler: (ctx: MockContext) => unknown;
}

function sortedRecords() {
  return [...getMockDb().records].sort(
    (a, b) => Date.parse(b.task.createdAt) - Date.parse(a.task.createdAt)
  );
}

function matchesStatus(task: Task, status?: string): boolean {
  if (!status) return true;
  if (status === "processing") {
    return task.status === "pending" || task.status === "uploading" || task.status === "processing";
  }
  return task.status === status;
}

const AGREEMENTS: Record<string, { title: string; content: string }> = {
  privacy: {
    title: "隐私说明",
    content:
      "<p>本工具为本地应用，不提供账号登录，也不收集手机号、邮箱等账号信息。</p><p>提取记录、设置和缓存保存在当前设备。你可以在历史记录中删除单条记录，也可以在设置中清理缓存。</p><p>清理应用数据或卸载应用会同时删除本地记录。若后续接入第三方模型服务，文件或文字将发送到你所配置的服务商，请以该服务商的隐私政策为准。</p>",
  },
};

export const routes: MockRoute[] = [
  {
    method: "GET",
    path: "/user/stats",
    handler: () => {
      advanceAll();
      const done = getMockDb().records.filter((record) => record.task.status === "completed");
      return {
        taskCount: done.length,
        totalDurationSec: done.reduce((sum, record) => sum + (record.task.durationSec || 0), 0),
        totalWords: done.reduce((sum, record) => sum + (record.task.wordCount || 0), 0),
      };
    },
  },
  {
    method: "POST",
    path: "/tasks/link",
    handler: ({ data }) => {
      const input = String(data?.input ?? "");
      const url = extractUrl(input);
      const content = url ? detectLinkContent(input) : null;
      if (!url || !content) throw new ApiError(40001, "链接格式不正确");
      const type = content.type;
      // Mock 在服务端模拟真实解析器：页面只提交分享文本，不预先选择作品类型
      const extract = data?.extract === "all" ? "all" : extractOptions(type)[0].value;
      if (url.includes("unsupported")) {
        throw new ApiError(50301, "暂不支持该平台的链接，请确认链接来自支持的平台");
      }
      advanceAll();
      return { task: createLinkRecord(url, type, extract).task };
    },
  },
  {
    method: "POST",
    path: "/tasks/upload-token",
    handler: ({ data }) => {
      const size = Number(data?.fileSize || 0);
      if (size > DEFAULT_CONFIG.limits.maxFileSize) {
        throw new ApiError(40301, "文件超过大小限制，单个文件最大 2GB");
      }
      return fakeUploadToken(String(data?.fileName ?? "file"));
    },
  },
  {
    method: "POST",
    path: "/tasks/file",
    handler: ({ data }) => {
      if (!data?.fileId || !data?.fileName || !data?.source || !data?.options) {
        throw new ApiError(40001, "参数不完整");
      }
      advanceAll();
      return { task: createFileRecord(data).task };
    },
  },
  // 具体路径要放在 :id 之前
  {
    method: "GET",
    path: "/tasks/recent",
    handler: ({ query }) => {
      advanceAll();
      const limit = Math.max(1, Number(query.limit) || 3);
      return { list: sortedRecords().slice(0, limit).map((record) => record.task) };
    },
  },
  {
    method: "GET",
    path: "/tasks",
    handler: ({ query }) => {
      advanceAll();
      const page = Math.max(1, Number(query.page) || 1);
      const pageSize = Math.max(1, Number(query.pageSize) || 20);
      const status = query.status as TaskListStatus | undefined;
      const all = sortedRecords().filter((record) => matchesStatus(record.task, status));
      const start = (page - 1) * pageSize;
      return {
        list: all.slice(start, start + pageSize).map((record) => record.task),
        total: all.length,
        page,
        pageSize,
        hasMore: start + pageSize < all.length,
      };
    },
  },
  {
    method: "DELETE",
    path: "/tasks",
    handler: ({ data }) => {
      const ids: string[] = Array.isArray(data?.ids) ? data.ids : [];
      if (!ids.length) throw new ApiError(40001, "请选择要删除的记录");
      const db = getMockDb();
      db.records = db.records.filter((record) => !ids.includes(record.task.id));
      saveMockDb();
      return {};
    },
  },
  {
    method: "GET",
    path: "/tasks/:id",
    handler: ({ params }) => {
      advanceAll();
      const record = findRecord(params.id);
      if (!record) throw new ApiError(40001, "任务不存在");
      return { task: record.task };
    },
  },
  {
    method: "POST",
    path: "/tasks/:id/cancel",
    handler: ({ params }) => {
      const record = findRecord(params.id);
      if (!record) throw new ApiError(40001, "任务不存在");
      if (["pending", "uploading", "processing"].includes(record.task.status)) {
        record.task.status = "canceled";
        delete record.task.stage;
        saveMockDb();
      }
      return { task: record.task };
    },
  },
  {
    method: "POST",
    path: "/tasks/:id/retry",
    handler: ({ params }) => {
      advanceAll();
      const record = findRecord(params.id);
      if (!record) throw new ApiError(40001, "任务不存在");
      if (!["failed", "canceled"].includes(record.task.status)) {
        throw new ApiError(40001, "只有失败或已取消的任务可以重试");
      }
      const now = Date.now();
      const isLink = record.task.source.startsWith("link");
      record.task.status = isLink ? "processing" : "pending";
      record.task.progress = 0;
      // 链接任务重试后立即重新开始；演示用的失败链接重试时放行
      if (isLink) record.task.stage = "resolve";
      else delete record.task.stage;
      delete record.task.failReason;
      delete record.failAtProgress;
      record.startedAt = isLink ? now : now + 600;
      saveMockDb();
      return { task: record.task };
    },
  },
  {
    method: "DELETE",
    path: "/tasks/:id",
    handler: ({ params }) => {
      const db = getMockDb();
      const before = db.records.length;
      db.records = db.records.filter((record) => record.task.id !== params.id);
      if (db.records.length === before) throw new ApiError(40001, "任务不存在");
      saveMockDb();
      return {};
    },
  },
  {
    method: "GET",
    path: "/tasks/:id/result",
      handler: ({ params }) => {
        advanceAll();
        const record = findRecord(params.id);
        if (!record) throw new ApiError(40001, "任务不存在");
        if (record.task.status !== "completed") throw new ApiError(40001, "任务尚未完成");
        const detail = buildDetail(record.task);
        return {
          task: record.task,
          paragraphs: buildParagraphs(record.task),
          ...(detail ? { detail } : {}),
        };
      },
  },
  {
    method: "GET",
    path: "/tasks/:id/export",
    handler: ({ params, query }) => {
      const format = ["txt", "docx", "srt"].includes(query.format) ? query.format : "txt";
      const record = findRecord(params.id);
      if (!record) throw new ApiError(40001, "任务不存在");
      return {
        downloadUrl: `https://files.example.com/${record.task.id}.${format}?expires=900`,
      };
    },
  },
  { method: "GET", path: "/app/config", handler: () => DEFAULT_CONFIG },
  {
    method: "GET",
    path: "/faqs",
    handler: ({ query }) => {
      const list =
        query.scene === "link"
          ? DEFAULT_FAQS.filter((faq) => faq.category === "链接提取")
          : DEFAULT_FAQS;
      return { list };
    },
  },
  {
    method: "GET",
    path: "/agreements/:type",
    handler: ({ params }) => {
      const hit = AGREEMENTS[params.type];
      if (!hit) throw new ApiError(40001, "协议不存在");
      return hit;
    },
  },
];

/** 供单元测试使用：恢复初始演示数据 */
export function resetMockData(): void {
  resetMockDb();
}

export function parseQuery(params?: QueryParams): Record<string, string> {
  const result: Record<string, string> = {};
  Object.keys(params || {}).forEach((key) => {
    const value = params?.[key];
    if (value !== undefined && value !== null) result[key] = String(value);
  });
  return result;
}
