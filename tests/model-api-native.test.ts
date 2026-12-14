import { beforeEach, describe, expect, test, vi } from "vitest";

const native = vi.hoisted(() => ({
  getModelApiConfig: vi.fn(async () => ({
    provider: "openai",
    baseUrl: "https://api.openai.com/v1",
    transcribeModel: "whisper-1",
    visionModel: "gpt-4o-mini",
    textModel: "gpt-4o-mini",
    hasApiKey: true,
  })),
  saveModelApiConfig: vi.fn(async () => ({
    provider: "custom",
    baseUrl: "https://api.example.com/v1",
    transcribeModel: "whisper-1",
    visionModel: "vision",
    textModel: "text",
    hasApiKey: true,
  })),
}));

vi.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: () => true },
  registerPlugin: () => native,
}));

import { getModelApiConfig, saveModelApiConfig } from "@/api/model";

beforeEach(() => {
  vi.clearAllMocks();
  uni.removeStorageSync("vvt:model_api");
});

describe("Android 模型配置 API", () => {
  test("读取配置时不向 WebView 返回明文密钥", async () => {
    const config = await getModelApiConfig();

    expect(config.hasApiKey).toBe(true);
    expect(config).not.toHaveProperty("apiKey");
    expect(native.getModelApiConfig).toHaveBeenCalledWith();
  });

  test("保存配置直接调用原生安全存储", async () => {
    const payload = {
      provider: "custom" as const,
      baseUrl: "https://api.example.com/v1",
      apiKey: "sk-new-secret",
      transcribeModel: "whisper-1",
      visionModel: "vision",
      textModel: "text",
    };
    await saveModelApiConfig(payload);

    expect(native.saveModelApiConfig).toHaveBeenCalledWith(payload);
    expect(uni.getStorageSync("vvt:model_api")).toBe("");
  });
});
