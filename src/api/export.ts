import { Capacitor } from "@capacitor/core";
import { linkExtractorBridge } from "@/services/nativeLinkExtractor";
import type { ExportDocumentPayload, ExportedDocument } from "@/types";

export function exportDocument(payload: ExportDocumentPayload): Promise<ExportedDocument> {
  if (Capacitor.isNativePlatform()) return linkExtractorBridge.exportDocument(payload);
  return Promise.reject(new Error("H5 预览不执行本地文稿导出"));
}
