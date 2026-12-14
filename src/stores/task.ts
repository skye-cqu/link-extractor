import { defineStore } from "pinia";
import { ref } from "vue";
import { createFileTask, createLinkTask, getUploadToken } from "@/api/task";
import { USE_MOCK } from "@/config";
import type { Task, TaskOptions, TaskSource } from "@/types";
import type { PickedFile } from "@/utils/picker";
import { uploadDirect } from "@/utils/upload";

/** 待转写文件、创建任务 */
export const useTaskStore = defineStore("task", () => {
  /** 确认页写入、进度页读取 */
  const pending = ref<{
    file: PickedFile;
    source: TaskSource;
    options: TaskOptions;
  } | null>(null);

  function setPending(file: PickedFile, source: TaskSource, options: TaskOptions): void {
    pending.value = { file, source, options };
  }

  function clearPending(): void {
    pending.value = null;
  }

  /** 创建链接识别任务：首页只提交分享文本，由解析器判断实际资源类型 */
  async function startLinkTask(input: string): Promise<Task> {
    const result = await createLinkTask({ input, extract: "all" });
    return result.task;
  }

  /**
   * 上传文件并创建任务。
   * onProgress 上报 0-100 的上传进度。
   */
  async function startFileTask(
    file: PickedFile,
    source: TaskSource,
    options: TaskOptions,
    onProgress?: (percent: number) => void
  ): Promise<Task> {
    let fileId = `local_${Date.now().toString(36)}`;
    if (USE_MOCK) {
      // Mock 不真的上传文件
      if (onProgress) onProgress(100);
    } else {
      const token = await getUploadToken({
        fileName: file.name,
        fileSize: file.size,
        mime: file.mime || "application/octet-stream",
      });
      await uploadDirect(file.path, token, onProgress);
      fileId = token.fileId;
    }
    const result = await createFileTask({
      fileId,
      fileName: file.name,
      fileSize: file.size,
      mime: file.mime || "",
      source,
      durationSec: file.durationSec,
      pageCount: file.pageCount,
      options,
    });
    return result.task;
  }

  return {
    pending,
    setPending,
    clearPending,
    startLinkTask,
    startFileTask,
  };
});
