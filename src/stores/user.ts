import { defineStore } from "pinia";
import { ref } from "vue";
import type { UserSettings } from "@/types";
import { STORAGE_KEYS, storageGet, storageSet } from "@/utils/storage";

const DEFAULT_SETTINGS: UserSettings = {
  language: "zh",
  outputFormat: "text",
  speakerSeparation: false,
  clipboardDetect: true,
};

/** 本机转写偏好 */
export const useUserStore = defineStore("user", () => {
  const settings = ref<UserSettings>({
    ...DEFAULT_SETTINGS,
    ...storageGet<Partial<UserSettings>>(STORAGE_KEYS.settings, {}),
  });

  async function saveSettings(patch: Partial<UserSettings>): Promise<void> {
    settings.value = { ...settings.value, ...patch };
    storageSet(STORAGE_KEYS.settings, settings.value);
  }

  return { settings, saveSettings };
});
