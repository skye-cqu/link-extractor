<template>
  <view class="page model-api">
    <AppNavbar title="模型 API" back />

    <view class="intro">
      <text class="intro__title">配置模型服务</text>
      <text class="intro__desc">填写接口地址和模型名称，保存后可在应用中使用。</text>
    </view>

    <text class="model-api__label">服务商</text>
    <view class="providers">
      <view
        v-for="item in PROVIDER_PRESETS"
        :key="item.value"
        class="providers__item"
        :class="{ 'providers__item--on': form.provider === item.value }"
        hover-class="providers__item--hover"
        :hover-stay-time="60"
        @tap="selectProvider(item)"
      >
        <text class="providers__text">{{ item.label }}</text>
        <AppIcon
          v-if="form.provider === item.value"
          name="check"
          :size="14"
          color="#FFFFFF"
          :stroke-width="3"
        />
      </view>
    </view>

    <view class="form">
      <view class="field" :class="{ 'field--error': errors.baseUrl }">
        <text class="field__label">API Base URL</text>
        <input
          class="field__input"
          :value="form.baseUrl"
          placeholder="https://api.openai.com/v1"
          placeholder-style="color:#8E8E93"
          @input="onInput('baseUrl', $event)"
        />
        <text v-if="errors.baseUrl" class="field__error">{{ errors.baseUrl }}</text>
      </view>

      <view class="field">
        <view class="field__head">
          <text class="field__label">API Key</text>
          <text class="field__action" @tap="showKey = !showKey">{{ showKey ? "隐藏" : "显示" }}</text>
        </view>
        <input
          class="field__input"
          :value="form.apiKey"
          :password="!showKey"
          :placeholder="keySaved ? '已保存，留空不修改' : '本地服务可留空'"
          placeholder-style="color:#8E8E93"
          @input="onInput('apiKey', $event)"
        />
        <text v-if="nativeAndroid" class="field__hint">密钥使用 Android Keystore 加密保存在本机</text>
      </view>

      <view class="field">
        <text class="field__label">语音转写模型</text>
        <input
          class="field__input"
          :value="form.transcribeModel"
          placeholder="例如 whisper-1"
          placeholder-style="color:#8E8E93"
          @input="onInput('transcribeModel', $event)"
        />
      </view>

      <view class="field">
        <text class="field__label">图片识别模型</text>
        <input
          class="field__input"
          :value="form.visionModel"
          placeholder="例如 gpt-4o-mini"
          placeholder-style="color:#8E8E93"
          @input="onInput('visionModel', $event)"
        />
      </view>

      <view class="field">
        <text class="field__label">文本处理模型</text>
        <input
          class="field__input"
          :value="form.textModel"
          placeholder="例如 gpt-4o-mini"
          placeholder-style="color:#8E8E93"
          @input="onInput('textModel', $event)"
        />
      </view>
    </view>

    <AppButton type="primary" block text="保存配置" :loading="saving" @click="save" />
  </view>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from "vue";
import { Capacitor } from "@capacitor/core";
import AppIcon from "@/components/AppIcon.vue";
import AppNavbar from "@/components/AppNavbar.vue";
import AppButton from "@/components/AppButton.vue";
import {
  DEFAULT_MODEL_CONFIG,
  PROVIDER_PRESETS,
  normalizeBaseUrl,
  validateModelConfig,
} from "@/utils/modelConfig";
import type { ModelApiConfig, ModelProvider, ProviderPreset } from "@/utils/modelConfig";
import { STORAGE_KEYS, storageGet } from "@/utils/storage";
import { getModelApiConfig, saveModelApiConfig } from "@/api/model";
import { detailOf } from "@/utils/event";
import { toastError, toastSuccess } from "@/utils/feedback";

const nativeAndroid = Capacitor.isNativePlatform();
const form = reactive<ModelApiConfig>({
  ...DEFAULT_MODEL_CONFIG,
  ...(nativeAndroid ? {} : storageGet<Partial<ModelApiConfig>>(STORAGE_KEYS.modelApi, {})),
});
const errors = ref<Partial<Record<keyof ModelApiConfig, string>>>({});
const showKey = ref(false);
const saving = ref(false);
const keySaved = ref(false);

onMounted(async () => {
  if (!nativeAndroid) {
    keySaved.value = Boolean(form.apiKey);
    return;
  }
  try {
    const config = await getModelApiConfig();
    form.provider = config.provider;
    form.baseUrl = config.baseUrl || form.baseUrl;
    form.transcribeModel = config.transcribeModel || form.transcribeModel;
    form.visionModel = config.visionModel || form.visionModel;
    form.textModel = config.textModel || form.textModel;
    keySaved.value = config.hasApiKey;
  } catch (error) {
    toastError(error instanceof Error ? error.message : "读取配置失败");
  }
});

type TextFieldKey = Exclude<keyof ModelApiConfig, "provider">;

function selectProvider(preset: ProviderPreset): void {
  form.provider = preset.value;
  form.baseUrl = preset.baseUrl;
  errors.value = {};
}

function onInput(key: TextFieldKey, event: unknown): void {
  form[key] = detailOf<{ value: string }>(event).value;
  if (errors.value[key]) errors.value = {};
}

async function save(): Promise<void> {
  if (saving.value) return;
  errors.value = validateModelConfig(form);
  if (Object.keys(errors.value).length) return;
  form.baseUrl = normalizeBaseUrl(form.baseUrl);
  saving.value = true;
  try {
    const saved = await saveModelApiConfig({ ...form, apiKey: form.apiKey.trim() });
    form.provider = saved.provider;
    form.baseUrl = saved.baseUrl;
    form.transcribeModel = saved.transcribeModel;
    form.visionModel = saved.visionModel;
    form.textModel = saved.textModel;
    keySaved.value = saved.hasApiKey;
    form.apiKey = "";
    toastSuccess("配置已保存");
  } catch (error) {
    toastError(error instanceof Error ? error.message : "保存配置失败");
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped>
.model-api {
  padding-top: 12px;
}

.intro {
  padding: 20px 16px;
  border-radius: var(--radius-lg);
  background: var(--brand-soft);
}

.intro__title {
  display: block;
  font-size: var(--font-title);
  font-weight: 600;
  color: var(--text-1);
}

.intro__desc {
  display: block;
  margin-top: 6px;
  font-size: var(--font-caption);
  line-height: 20px;
  color: var(--text-2);
}

.model-api__label {
  display: block;
  margin: 20px 4px 8px;
  font-size: var(--font-note);
  color: var(--text-3);
}

.providers {
  display: flex;
  gap: 8px;
}

.providers__item {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 42px;
  border-radius: var(--radius-md);
  background: var(--card);
}

.providers__item--hover {
  opacity: 0.75;
}

.providers__item--on {
  background: var(--brand-strong);
}

.providers__text {
  font-size: var(--font-caption);
  font-weight: 600;
  color: var(--text-1);
}

.providers__item--on .providers__text {
  color: #ffffff;
}

.form {
  margin-top: 12px;
  overflow: hidden;
  border-radius: var(--radius-lg);
  background: var(--card);
}

.field {
  position: relative;
  padding: 16px;
}

.field + .field::before {
  content: "";
  position: absolute;
  top: 0;
  right: 0;
  left: 16px;
  height: 1px;
  background: var(--line);
  transform: scaleY(0.75);
}

.field--error {
  box-shadow: inset 0 0 0 1px var(--danger);
}

.field__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.field__label {
  display: block;
  font-size: var(--font-note);
  color: var(--text-2);
}

.field__action {
  padding: 2px 4px;
  font-size: var(--font-note);
  font-weight: 600;
  color: var(--brand-deep);
}

.field__input {
  height: 36px;
  margin-top: 6px;
  font-size: var(--font-subtitle);
  color: var(--text-1);
}

.field__error {
  display: block;
  margin-top: 4px;
  font-size: var(--font-note);
  color: var(--danger-text);
}

.field__hint {
  display: block;
  margin-top: 6px;
  font-size: var(--font-note);
  line-height: 18px;
  color: var(--text-3);
}

.model-api > .btn {
  margin-top: 20px;
}
</style>
