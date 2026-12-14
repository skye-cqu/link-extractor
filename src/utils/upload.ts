/** 文件直传：用后端下发的表单凭据把文件传到对象存储 */

import { ApiError } from "@/api/errors";
import type { UploadToken } from "@/types";

/**
 * 把本地文件直传到 uploadUrl（表单方式，文件字段名 file)。
 * onProgress 上报 0-100 的上传进度。
 */
export function uploadDirect(
  filePath: string,
  token: UploadToken,
  onProgress?: (percent: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const task = uni.uploadFile({
      url: token.uploadUrl,
      filePath,
      name: "file",
      formData: token.formData || {},
      timeout: 10 * 60 * 1000,
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve();
        } else {
          reject(new ApiError(50000, "文件上传失败，请重试"));
        }
      },
      fail: () => reject(new ApiError(50000, "文件上传失败，请检查网络后重试")),
    });
    if (onProgress && task && typeof task.onProgressUpdate === "function") {
      task.onProgressUpdate((res) => onProgress(res.progress));
    }
  });
}
