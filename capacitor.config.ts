import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.skyecqu.linkextractor",
  appName: "链接提取",
  webDir: "dist/build/h5",
  android: {
    minWebViewVersion: 60,
  },
};

export default config;
