import { Capacitor } from "@capacitor/core";
import { linkExtractorBridge } from "@/services/nativeLinkExtractor";
import type {
  OpenMediaPayload,
  OpenMediaResult,
  OpenImagePreviewPayload,
  ExtractAudioPayload,
  SaveMediaPayload,
  SaveMediaResult,
  SavedMedia,
} from "@/types";

/** 媒体保存：Android 走原生下载与 MediaStore，H5 返回可交互的预览结果 */
export function saveMedia(payload: SaveMediaPayload): Promise<SaveMediaResult> {
  if (Capacitor.isNativePlatform()) return linkExtractorBridge.saveMedia(payload);

  const saved: SavedMedia[] = [
    ...(payload.assetIds ?? []).map((id, index) => ({
      id,
      kind: "video" as const,
      title: `预览视频 ${index + 1}`,
      uri: `mock://media/${id}`,
      mime: "video/mp4",
      size: 0,
    })),
    ...(payload.imageIndexes ?? []).map((index) => ({
      id: `image-${index}`,
      kind: "image" as const,
      title: `预览图片 ${index}`,
      uri: `mock://media/image-${index}`,
      mime: "image/jpeg",
      size: 0,
    })),
  ];
  return Promise.resolve({
    saved,
    folder: payload.imageIndexes?.length ? "Pictures/链接提取/" : "Movies/链接提取/",
  });
}

export function openMediaPreview(payload: OpenMediaPayload): Promise<OpenMediaResult> {
  if (Capacitor.isNativePlatform()) return linkExtractorBridge.openMediaPreview(payload);
  return Promise.resolve({ opened: false });
}

export function openMediaClip(payload: OpenMediaPayload): Promise<OpenMediaResult> {
  if (Capacitor.isNativePlatform()) return linkExtractorBridge.openMediaClip(payload);
  return Promise.resolve({ opened: false });
}

export function openImagePreview(payload: OpenImagePreviewPayload): Promise<OpenMediaResult> {
  if (Capacitor.isNativePlatform()) return linkExtractorBridge.openImagePreview(payload);
  return Promise.resolve({ opened: false });
}

export function extractAudio(payload: ExtractAudioPayload): Promise<SavedMedia> {
  if (Capacitor.isNativePlatform()) return linkExtractorBridge.extractAudio(payload);
  return Promise.resolve({
    id: payload.assetId,
    kind: "audio",
    title: "预览音轨",
    uri: `mock://audio/${payload.assetId}`,
    mime: "audio/mp4",
    size: 0,
  });
}
