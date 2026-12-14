export interface ResolvedAsset {
  id: string;
  kind: "video" | "audio";
  title: string;
  url: string;
  headers: Record<string, string>;
  mime: string;
  quality: string;
  size?: number;
  durationMs?: number;
  width?: number;
  height?: number;
  expiresAt?: number;
}

export interface ResolvedImage {
  id: string;
  url: string;
  headers: Record<string, string>;
  width?: number;
  height?: number;
}

export interface ResolvedWork {
  platform: string;
  title: string;
  description: string;
  tags: string[];
  assets: ResolvedAsset[];
  images: ResolvedImage[];
  durationMs?: number;
  coverUrl?: string;
  notice?: string;
}

export interface ResolveLinkResult {
  work: ResolvedWork;
}

export interface NativeLinkExtractor {
  resolveLink(options: { input: string }): Promise<ResolveLinkResult>;
}
