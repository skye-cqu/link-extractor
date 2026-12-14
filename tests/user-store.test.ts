import { beforeEach, expect, test } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { storageMemory } from "./setup";
import { useUserStore } from "@/stores/user";

beforeEach(() => {
  storageMemory().clear();
  setActivePinia(createPinia());
});

test("转写偏好默认只保存在本机", async () => {
  const store = useUserStore();
  expect(store.settings.clipboardDetect).toBe(true);

  await store.saveSettings({ clipboardDetect: false, outputFormat: "srt" });

  expect(store.settings.clipboardDetect).toBe(false);
  expect(store.settings.outputFormat).toBe("srt");
  expect(storageMemory().get("vvt:settings")).toEqual(store.settings);
});

test("重新启动应用后恢复本机偏好", async () => {
  const first = useUserStore();
  await first.saveSettings({ speakerSeparation: true });

  setActivePinia(createPinia());
  const restored = useUserStore();
  expect(restored.settings.speakerSeparation).toBe(true);
  expect(restored.settings.language).toBe("zh");
});
