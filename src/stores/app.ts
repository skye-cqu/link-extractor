import { defineStore } from "pinia";
import { ref } from "vue";
import { getAppConfig } from "@/api/misc";
import { DEFAULT_CONFIG } from "@/config/defaults";
import type { AppConfig } from "@/types";

/** 应用配置：支持平台、语言与格式选项、客服信息等都从这里取 */
export const useAppStore = defineStore("app", () => {
  const config = ref<AppConfig>(DEFAULT_CONFIG);
  const loaded = ref(false);

  async function loadConfig(): Promise<void> {
    if (loaded.value) return;
    loaded.value = true;
    try {
      config.value = await getAppConfig();
    } catch {
      // 接口不可用时继续使用内置默认值
    }
  }

  return { config, loaded, loadConfig };
});
