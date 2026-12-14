import type { NativeLinkExtractor, ResolvedWork } from "@/types";

export interface LinkExtractorService extends NativeLinkExtractor {
  echo(options: { value: string }): Promise<{ value: string }>;
}

function mockWork(input: string): ResolvedWork {
  return {
    platform: "Mock",
    title: input,
    description: "H5 预览的模拟解析结果",
    tags: [],
    assets: [],
    images: [],
  };
}

export const mockLinkExtractor: LinkExtractorService = {
  async echo({ value }) {
    return { value: `[mock] ${value}` };
  },
  async resolveLink({ input }) {
    return { work: mockWork(input) };
  },
};
