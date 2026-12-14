import { defineConfig } from "vitest/config";
import path from "node:path";

// 单元测试只跑纯逻辑(接口层、Mock、工具函数),不加载 uni-app 插件
export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
    setupFiles: ["tests/setup.ts"],
  },
});
