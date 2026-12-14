/** 转写任务 */
import { Capacitor } from "@capacitor/core";
import { request } from "./request";
import { linkExtractorBridge } from "@/services/nativeLinkExtractor";
import type { Paged, TaskListStatus } from "@/types/common";
import type {
  CreateFileTaskPayload,
  CreateLinkTaskPayload,
  ExportFormat,
  Task,
  TaskResult,
  UploadToken,
  UploadTokenPayload,
} from "@/types/task";

/** Android 本地任务优先于 Mock；H5 继续走原有 Mock/HTTP 路由 */
function nativeTasks() {
  return Capacitor.isNativePlatform() ? linkExtractorBridge : null;
}

/** 创建链接提取任务 */
export function createLinkTask(payload: CreateLinkTaskPayload) {
  const native = nativeTasks();
  if (native) return native.createLinkTask(payload);
  return request<{ task: Task }>({
    url: "/tasks/link",
    method: "POST",
    data: payload,
  });
}

/** 获取文件直传凭据 */
export function getUploadToken(payload: UploadTokenPayload) {
  return request<UploadToken>({
    url: "/tasks/upload-token",
    method: "POST",
    data: payload,
  });
}

/** 用已上传的文件创建任务 */
export function createFileTask(payload: CreateFileTaskPayload) {
  return request<{ task: Task }>({
    url: "/tasks/file",
    method: "POST",
    data: payload,
  });
}

/** 查询任务，用于轮询 */
export function getTask(id: string) {
  const native = nativeTasks();
  if (native) return native.getTask({ id });
  return request<{ task: Task }>({ url: `/tasks/${encodeURIComponent(id)}` });
}

/** 历史记录分页 */
export function listTasks(options: {
  page?: number;
  pageSize?: number;
  status?: TaskListStatus;
}) {
  const native = nativeTasks();
  if (native) {
    return native.listTasks({
      page: options.page ?? 1,
      pageSize: options.pageSize ?? 20,
      status: options.status,
    });
  }
  return request<Paged<Task>>({
    url: "/tasks",
    params: {
      page: options.page ?? 1,
      pageSize: options.pageSize ?? 20,
      status: options.status,
    },
  });
}

export function cancelTask(id: string) {
  const native = nativeTasks();
  if (native) return native.cancelTask({ id });
  return request<{ task: Task }>({
    url: `/tasks/${encodeURIComponent(id)}/cancel`,
    method: "POST",
  });
}

export function retryTask(id: string) {
  const native = nativeTasks();
  if (native) return native.retryTask({ id });
  return request<{ task: Task }>({
    url: `/tasks/${encodeURIComponent(id)}/retry`,
    method: "POST",
  });
}

export function deleteTask(id: string) {
  const native = nativeTasks();
  if (native) return native.deleteTask({ id });
  return request<Record<string, never>>({
    url: `/tasks/${encodeURIComponent(id)}`,
    method: "DELETE",
  });
}

export function deleteTasks(ids: string[]) {
  const native = nativeTasks();
  if (native) return native.deleteTasks({ ids });
  return request<Record<string, never>>({
    url: "/tasks",
    method: "DELETE",
    data: { ids },
  });
}

/** 转写结果 */
export function getTaskResult(id: string) {
  const native = nativeTasks();
  if (native) return native.getTaskResult({ id });
  return request<TaskResult>({
    url: `/tasks/${encodeURIComponent(id)}/result`,
  });
}

/** 导出文件地址 */
export function getExportUrl(id: string, format: ExportFormat) {
  return request<{ downloadUrl: string }>({
    url: `/tasks/${encodeURIComponent(id)}/export`,
    params: { format },
  });
}
