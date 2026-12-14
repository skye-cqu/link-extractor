import { Capacitor } from "@capacitor/core";
import { linkExtractorBridge } from "./nativeLinkExtractor";
import { mockLinkExtractor, type LinkExtractorService } from "./mockLinkExtractor";

export function createLinkExtractor(): LinkExtractorService {
  return Capacitor.isNativePlatform() ? linkExtractorBridge : mockLinkExtractor;
}
