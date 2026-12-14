import { describe, expect, test, vi } from "vitest";

vi.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: () => false },
  registerPlugin: () => ({
    echo: vi.fn(async ({ value }: { value: string }) => ({ value })),
  }),
}));

import { createLinkExtractor } from "@/services/platform";

describe("平台服务边界", () => {
  test("H5 使用 Mock，不调用原生插件", async () => {
    const service = createLinkExtractor();
    await expect(service.echo({ value: "h5" })).resolves.toEqual({ value: "[mock] h5" });
  });
});
