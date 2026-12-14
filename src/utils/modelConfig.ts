export type ModelProvider = "openai" | "siliconflow" | "custom";

export interface ModelApiConfig {
  provider: ModelProvider;
  baseUrl: string;
  apiKey: string;
  transcribeModel: string;
  visionModel: string;
  textModel: string;
}

export interface ModelApiPublicConfig {
  provider: ModelProvider;
  baseUrl: string;
  transcribeModel: string;
  visionModel: string;
  textModel: string;
  hasApiKey: boolean;
}

export type SaveModelApiPayload = Omit<ModelApiConfig, "apiKey"> & { apiKey?: string };

export interface ProviderPreset {
  label: string;
  value: ModelProvider;
  baseUrl: string;
}

export const PROVIDER_PRESETS: ProviderPreset[] = [
  { label: "OpenAI", value: "openai", baseUrl: "https://api.openai.com/v1" },
  { label: "SiliconFlow", value: "siliconflow", baseUrl: "https://api.siliconflow.cn/v1" },
  { label: "自定义", value: "custom", baseUrl: "" },
];

export const DEFAULT_MODEL_CONFIG: ModelApiConfig = {
  provider: "openai",
  baseUrl: "https://api.openai.com/v1",
  apiKey: "",
  transcribeModel: "whisper-1",
  visionModel: "gpt-4o-mini",
  textModel: "gpt-4o-mini",
};

export function normalizeBaseUrl(value: string): string {
  return value.trim().replace(/\/+$/, "");
}

export function validateModelConfig(config: ModelApiConfig): Partial<Record<keyof ModelApiConfig, string>> {
  const errors: Partial<Record<keyof ModelApiConfig, string>> = {};
  const baseUrl = normalizeBaseUrl(config.baseUrl);
  if (!baseUrl) {
    errors.baseUrl = "请输入 API Base URL";
  } else if (!/^https?:\/\//i.test(baseUrl)) {
    errors.baseUrl = "请输入以 http:// 或 https:// 开头的地址";
  }
  return errors;
}
