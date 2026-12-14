import { Capacitor } from "@capacitor/core";
import { request } from "./request";
import { linkExtractorBridge } from "@/services/nativeLinkExtractor";
import type { UserStats } from "@/types";

/** 本机提取统计；Android 读取 SQLite，H5 继续使用 Mock 路由 */
export function getLocalStats() {
  if (Capacitor.isNativePlatform()) return linkExtractorBridge.getLocalStats();
  return request<UserStats>({ url: "/user/stats" });
}
