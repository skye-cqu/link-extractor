/** 从手机选择文件 */

import type { TaskSource } from "@/types";
import { toast } from "./feedback";

export interface PickedFile {
  /** 临时文件路径 */
  path: string;
  name: string;
  /** 字节 */
  size: number;
  durationSec?: number;
  pageCount?: number;
  mime?: string;
}

const AUDIO_EXTENSIONS = [
  ".mp3", ".m4a", ".aac", ".wav", ".flac", ".amr", ".ogg",
  ".mp4", ".mov", ".mkv", ".avi", ".3gp",
];

interface VideoResult {
  tempFilePath: string;
  size: number;
  duration: number;
}

interface TempFile {
  path: string;
  size: number;
  name?: string;
  type?: string;
}

interface FileResult {
  tempFilePaths: string[];
  tempFiles: TempFile[];
}

function fileNameOf(path: string, fallback: string): string {
  const last = (path || "").split(/[\\/]/).pop() || "";
  try {
    return decodeURIComponent(last) || fallback;
  } catch {
    return last || fallback;
  }
}

function isCancel(error: unknown): boolean {
  const message = (error as { errMsg?: string } | null)?.errMsg || "";
  return /cancel/i.test(message);
}

function chooseVideo(): Promise<VideoResult> {
  return new Promise((resolve, reject) => {
    uni.chooseVideo({
      sourceType: ["album"],
      compressed: false,
      maxDuration: 3600,
      success: (res) => resolve(res as unknown as VideoResult),
      fail: reject,
    });
  });
}

function chooseImage(): Promise<FileResult> {
  return new Promise((resolve, reject) => {
    uni.chooseImage({
      count: 9,
      sizeType: ["original"],
      sourceType: ["album"],
      success: (res) => resolve(res as unknown as FileResult),
      fail: reject,
    });
  });
}

function chooseFile(): Promise<FileResult> {
  return new Promise((resolve, reject) => {
    uni.chooseFile({
      count: 1,
      type: "all",
      extension: AUDIO_EXTENSIONS,
      success: (res) => resolve(res as unknown as FileResult),
      fail: reject,
    });
  });
}

/**
 * 调用系统选择器。
 * 用户取消时返回 null；选择失败会给出文字提示。
 */
export async function pickFromDevice(source: TaskSource): Promise<PickedFile | null> {
  try {
    if (source === "album_video") {
      const res = await chooseVideo();
      return {
        path: res.tempFilePath,
        name: fileNameOf(res.tempFilePath, "相册视频.mp4"),
        size: res.size || 0,
        durationSec: Math.round(res.duration || 0),
        mime: "video/mp4",
      };
    }
    if (source === "album_image") {
      const res = await chooseImage();
      const first = res.tempFiles?.[0];
      const path = res.tempFilePaths[0];
      return {
        path,
        name: fileNameOf(first?.name || path, "图片.jpg"),
        size: first?.size || 0,
        pageCount: res.tempFiles.length || 1,
        mime: first?.type || "image/jpeg",
      };
    }
    // 录音、录屏、微信文件：选任意文件
    if (typeof uni.chooseFile !== "function") {
      toast("当前环境暂不支持选择文件");
      return null;
    }
    const res = await chooseFile();
    const first = res.tempFiles?.[0];
    const path = res.tempFilePaths[0];
    return {
      path,
      name: fileNameOf(first?.name || path, "录音文件.mp3"),
      size: first?.size || 0,
      mime: first?.type,
    };
  } catch (error) {
    if (!isCancel(error)) toast("选择文件失败，请重试");
    return null;
  }
}
