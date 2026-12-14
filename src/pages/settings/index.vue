<template>
  <view class="page settings">
    <AppNavbar title="设置" back />

    <AppCellGroup>
      <AppCell title="模型 API" desc="配置接口地址、密钥和模型" icon="settings" @tap="openModelApi" />
    </AppCellGroup>

    <text class="settings__label">识别偏好</text>
    <AppCellGroup>
      <picker :range="languageLabels" :value="languageIndex" @change="onLanguage">
        <AppCell title="默认识别语言" :value="languageLabels[languageIndex]" />
      </picker>
      <picker :range="formatLabels" :value="formatIndex" @change="onFormat">
        <AppCell title="默认输出格式" :value="formatLabels[formatIndex]" />
      </picker>
      <AppCell title="说话人分离" desc="识别时区分不同的说话人" :arrow="false">
        <switch
          class="settings__switch"
          :checked="userStore.settings.speakerSeparation"
          color="#5F60EE"
          @change="onSpeaker"
        />
      </AppCell>
    </AppCellGroup>

    <text class="settings__label">通用</text>
    <AppCellGroup>
      <AppCell title="剪贴板链接识别" desc="回到首页时，提示是否提取复制过的链接" :arrow="false">
        <switch
          class="settings__switch"
          :checked="userStore.settings.clipboardDetect"
          color="#5F60EE"
          @change="onClipboard"
        />
      </AppCell>
      <AppCell title="清除缓存" :value="cacheText" @tap="clearCache" />
    </AppCellGroup>

    <text class="settings__label">隐私与协议</text>
    <AppCellGroup>
      <AppCell title="隐私说明" @tap="openPrivacy" />
    </AppCellGroup>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { onShow } from "@dcloudio/uni-app";
import AppNavbar from "@/components/AppNavbar.vue";
import AppCell from "@/components/AppCell.vue";
import AppCellGroup from "@/components/AppCellGroup.vue";
import { getErrorMessage } from "@/api/errors";
import { useAppStore } from "@/stores/app";
import { useUserStore } from "@/stores/user";
import { storageUsageKb } from "@/utils/storage";
import { clearAppCache } from "@/utils/cache";
import { detailOf } from "@/utils/event";
import { confirmDialog, toastError, toastSuccess } from "@/utils/feedback";
import type { OutputFormat } from "@/types";

const appStore = useAppStore();
const userStore = useUserStore();

const cacheText = ref("");

const languages = computed(() => appStore.config.options.languages);
const languageLabels = computed(() => languages.value.map((item) => item.label));
const languageIndex = computed(
  () => Math.max(0, languages.value.findIndex((item) => item.value === userStore.settings.language))
);

const formats = computed(() => appStore.config.options.outputFormats);
const formatLabels = computed(() => formats.value.map((item) => item.label));
const formatIndex = computed(
  () => Math.max(0, formats.value.findIndex((item) => item.value === userStore.settings.outputFormat))
);

onShow(() => {
  const kb = storageUsageKb();
  cacheText.value = kb > 0 ? `${kb} KB` : "无缓存";
});

async function save(patch: Partial<typeof userStore.settings>): Promise<void> {
  try {
    await userStore.saveSettings(patch);
  } catch (error) {
    toastError(getErrorMessage(error));
  }
}

function onLanguage(event: unknown): void {
  const hit = languages.value[Number(detailOf<{ value: number | string }>(event).value)];
  if (hit) save({ language: hit.value });
}

function onFormat(event: unknown): void {
  const hit = formats.value[Number(detailOf<{ value: number | string }>(event).value)];
  if (hit) save({ outputFormat: hit.value as OutputFormat });
}

function onSpeaker(event: unknown): void {
  save({ speakerSeparation: detailOf<{ value: boolean }>(event).value });
}

function onClipboard(event: unknown): void {
  save({ clipboardDetect: detailOf<{ value: boolean }>(event).value });
}

async function clearCache(): Promise<void> {
  const ok = await confirmDialog({ content: "将清除本地缓存，确定继续吗？" });
  if (!ok) return;
  try {
    await clearAppCache();
    const kb = storageUsageKb();
    cacheText.value = kb > 0 ? `${kb} KB` : "无缓存";
    toastSuccess("已清理");
  } catch (error) {
    toastError(getErrorMessage(error));
  }
}

function openModelApi(): void {
  uni.navigateTo({ url: "/pages/model-api/index" });
}

function openPrivacy(): void {
  uni.navigateTo({ url: "/pages/agreement/index" });
}
</script>

<style scoped>
.settings {
  padding-top: 4px;
}

.settings__label {
  display: block;
  margin: 16px 4px 8px;
  font-size: var(--font-note);
  color: var(--text-3);
}

.settings__switch {
  margin-right: -4px;
  transform: scale(0.82);
}
</style>
