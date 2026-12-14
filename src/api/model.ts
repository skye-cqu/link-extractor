import { Capacitor } from "@capacitor/core";
import { linkExtractorBridge } from "@/services/nativeLinkExtractor";
import {
  DEFAULT_MODEL_CONFIG,
  normalizeBaseUrl,
  type ModelApiConfig,
  type ModelApiPublicConfig,
  type SaveModelApiPayload,
} from "@/utils/modelConfig";
import { STORAGE_KEYS, storageGet, storageSet } from "@/utils/storage";

function publicConfig(config: ModelApiConfig): ModelApiPublicConfig {
  return {
    provider: config.provider,
    baseUrl: config.baseUrl,
    transcribeModel: config.transcribeModel,
    visionModel: config.visionModel,
    textModel: config.textModel,
    hasApiKey: Boolean(config.apiKey),
  };
}

function localConfig(): ModelApiConfig {
  return {
    ...DEFAULT_MODEL_CONFIG,
    ...storageGet<Partial<ModelApiConfig>>(STORAGE_KEYS.modelApi, {}),
  };
}

export async function getModelApiConfig(): Promise<ModelApiPublicConfig> {
  if (Capacitor.isNativePlatform()) return linkExtractorBridge.getModelApiConfig();
  return publicConfig(localConfig());
}

export async function saveModelApiConfig(payload: SaveModelApiPayload): Promise<ModelApiPublicConfig> {
  if (Capacitor.isNativePlatform()) return linkExtractorBridge.saveModelApiConfig(payload);
  const current = localConfig();
  const config: ModelApiConfig = {
    ...payload,
    baseUrl: normalizeBaseUrl(payload.baseUrl),
    apiKey: payload.apiKey?.trim() || current.apiKey,
  };
  storageSet(STORAGE_KEYS.modelApi, config);
  return publicConfig(config);
}
