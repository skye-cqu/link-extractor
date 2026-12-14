import { Capacitor } from "@capacitor/core";
import { linkExtractorBridge } from "@/services/nativeLinkExtractor";
import type { StartTranscriptionPayload, Task } from "@/types";

export function startTranscription(payload: StartTranscriptionPayload): Promise<{ task: Task }> {
  if (Capacitor.isNativePlatform()) return linkExtractorBridge.startTranscription(payload);
  return Promise.resolve({
    task: {
      id: payload.taskId,
      source: "link_video",
      title: "H5 预览",
      status: "completed",
      progress: 100,
      createdAt: new Date().toISOString(),
      transcribeStatus: "failed",
      transcribeFailReason: "H5 预览不执行真实转写，请在 Android 应用中使用",
    },
  });
}
