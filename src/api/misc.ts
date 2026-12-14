/** 应用配置、常见问题与协议 */
import { request } from "./request";
import type { Agreement, AgreementType, AppConfig, Faq, FaqScene } from "@/types/misc";

export function getAppConfig() {
  return request<AppConfig>({ url: "/app/config" });
}

export function getFaqs(scene?: FaqScene) {
  return request<{ list: Faq[] }>({ url: "/faqs", params: { scene } });
}

export function getAgreement(type: AgreementType) {
  return request<Agreement>({
    url: `/agreements/${encodeURIComponent(type)}`,
  });
}
