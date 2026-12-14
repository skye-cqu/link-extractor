import { describe, expect, test } from "vitest";
import {
  DEFAULT_MODEL_CONFIG,
  PROVIDER_PRESETS,
  normalizeBaseUrl,
  validateModelConfig,
} from "@/utils/modelConfig";

describe("模型 API 配置", () => {
  test("默认配置使用 OpenAI 兼容接口", () => {
    expect(DEFAULT_MODEL_CONFIG.provider).toBe("openai");
    expect(DEFAULT_MODEL_CONFIG.baseUrl).toBe("https://api.openai.com/v1");
  });

  test("Base URL 会去掉末尾斜杠", () => {
    expect(normalizeBaseUrl(" https://api.openai.com/v1/ ")).toBe("https://api.openai.com/v1");
  });

  test("拒绝非 HTTP 协议", () => {
    expect(validateModelConfig({ ...DEFAULT_MODEL_CONFIG, baseUrl: "file:///tmp" }).baseUrl).toBeTruthy();
    expect(validateModelConfig({ ...DEFAULT_MODEL_CONFIG, baseUrl: "ftp://example.com" }).baseUrl).toBeTruthy();
  });

  test("允许本地 HTTP 服务和不填 API Key", () => {
    const errors = validateModelConfig({
      ...DEFAULT_MODEL_CONFIG,
      baseUrl: "http://127.0.0.1:11434/v1",
      apiKey: "",
    });
    expect(errors).toEqual({});
  });

  test("Base URL 为空时给出错误", () => {
    expect(validateModelConfig({ ...DEFAULT_MODEL_CONFIG, baseUrl: "" }).baseUrl).toBeTruthy();
  });

  test("提供 OpenAI、SiliconFlow 和自定义预设", () => {
    expect(PROVIDER_PRESETS.map((item) => item.value)).toEqual(["openai", "siliconflow", "custom"]);
  });
});
