import { registerPlugin } from "@capacitor/core";
import type { NativeLinkExtractor, NativeTaskService } from "@/types";
import type { ModelApiPublicConfig, SaveModelApiPayload } from "@/utils/modelConfig";

export interface LinkExtractorBridge extends NativeLinkExtractor, NativeTaskService {
  echo(options: { value: string }): Promise<{ value: string }>;
  getModelApiConfig(): Promise<ModelApiPublicConfig>;
  saveModelApiConfig(payload: SaveModelApiPayload): Promise<ModelApiPublicConfig>;
}

export const linkExtractorBridge = registerPlugin<LinkExtractorBridge>("LinkExtractor");
