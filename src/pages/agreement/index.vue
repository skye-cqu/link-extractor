<template>
  <view class="page agreement">
    <AppNavbar title="隐私说明" back />

    <view v-if="loading" class="skeleton">
      <view v-for="n in 6" :key="n" class="skeleton__line" :class="n % 3 === 0 ? 'skeleton__line--short' : ''" />
    </view>

    <EmptyState
      v-else-if="loadError"
      icon="circle-alert"
      tone="danger"
      title="加载失败"
      :desc="loadError"
    >
      <AppButton size="small" type="secondary" text="重新加载" @click="load" />
    </EmptyState>

    <view v-else class="agreement__body">
      <rich-text :nodes="nodes" />
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { onLoad } from "@dcloudio/uni-app";
import AppNavbar from "@/components/AppNavbar.vue";
import AppButton from "@/components/AppButton.vue";
import EmptyState from "@/components/EmptyState.vue";
import { getAgreement } from "@/api/misc";
import { getErrorMessage } from "@/api/errors";

const content = ref("");
const loading = ref(true);
const loadError = ref("");

/** 富文本内部的元素拿不到页面的作用域样式，用内联样式统一排版 */
const nodes = computed(
  () =>
    `<div style="font-size:15px;line-height:1.85;color:#1A1A1A;word-break:break-all;">${content.value}</div>`
);

async function load(): Promise<void> {
  loading.value = true;
  loadError.value = "";
  try {
    const result = await getAgreement("privacy");
    content.value = result.content;
  } catch (error) {
    loadError.value = getErrorMessage(error);
  } finally {
    loading.value = false;
  }
}

onLoad(load);
</script>

<style scoped>
.agreement {
  padding-top: 12px;
}

.agreement__body {
  padding: 20px 16px;
  border-radius: var(--radius-lg);
  background: var(--card);
}

.skeleton {
  padding: 20px 16px;
  border-radius: var(--radius-lg);
  background: var(--card);
}

.skeleton__line {
  height: 16px;
  margin-bottom: 16px;
  border-radius: 8px;
  background: linear-gradient(90deg, #f1f2f6 25%, #e9eaf0 37%, #f1f2f6 63%);
  background-size: 400% 100%;
  animation: agreement-shimmer 1.4s ease infinite;
}

.skeleton__line--short {
  width: 52%;
}

@keyframes agreement-shimmer {
  0% {
    background-position: 100% 50%;
  }
  100% {
    background-position: 0 50%;
  }
}
</style>
