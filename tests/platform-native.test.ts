import { describe, expect, test, vi } from "vitest";

const native = vi.hoisted(() => ({
  resolveLink: vi.fn(async ({ input }: { input: string }) => ({
    work: {
      platform: "抖音",
      title: input,
      description: "",
      tags: [],
      assets: [],
      images: [],
    },
  })),
}));

vi.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: () => true },
  registerPlugin: () => native,
}));

import { createLinkExtractor } from "@/services/platform";

describe("Android 平台服务边界", () => {
  test("Android 调用原生 resolveLink", async () => {
    const service = createLinkExtractor();

    const result = await service.resolveLink({ input: "https://v.douyin.com/abc/" });

    expect(result.work.platform).toBe("抖音");
    expect(native.resolveLink).toHaveBeenCalledWith({ input: "https://v.douyin.com/abc/" });
  });
});
