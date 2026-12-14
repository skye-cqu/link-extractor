import { onBeforeUnmount, ref } from "vue";
import type { Ref } from "vue";
import { getTask } from "@/api/task";
import { getErrorMessage } from "@/api/errors";
import { isTaskActive } from "@/utils/taskMeta";
import type { Task } from "@/types";

/** 轮询任务状态，直到完成、失败或被取消；页面卸载时自动停止 */

const DEFAULT_INTERVAL = 2000;

function wait(ms: number): { promise: Promise<void>; cancel: () => void } {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let release: (() => void) | null = null;
  const promise = new Promise<void>((resolve) => {
    release = resolve;
    timer = setTimeout(resolve, ms);
  });
  return {
    promise,
    cancel: () => {
      if (timer) clearTimeout(timer);
      release?.();
    },
  };
}

export function useTaskPolling(taskId: Ref<string>, interval = DEFAULT_INTERVAL) {
  const task = ref<Task | null>(null);
  const error = ref("");
  /** 是否正在轮询 */
  const polling = ref(false);
  let stopped = true;
  let waiting: { cancel: () => void } | null = null;

  async function fetchOnce(): Promise<Task | null> {
    try {
      task.value = (await getTask(taskId.value)).task;
      error.value = "";
    } catch (err) {
      error.value = getErrorMessage(err);
    }
    return task.value;
  }

  function stop(): void {
    stopped = true;
    polling.value = false;
    waiting?.cancel();
  }

  /** 启动轮询；任务结束时 resolve 为最终任务，中途停止则 resolve 为 null */
  function start(): Promise<Task | null> {
    stop();
    stopped = false;
    polling.value = true;
    return new Promise<Task | null>((resolve) => {
      void (async () => {
        while (!stopped) {
          const latest = await fetchOnce();
          if (stopped) break;
          if (latest && !isTaskActive(latest)) {
            resolve(latest);
            return;
          }
          const pending = wait(interval);
          waiting = pending;
          await pending.promise;
        }
        resolve(null);
      })();
    }).finally(() => {
      polling.value = false;
    });
  }

  onBeforeUnmount(stop);

  return { task, error, polling, start, stop, fetchOnce };
}
