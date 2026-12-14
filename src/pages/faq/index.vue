<template>
  <view class="page faq">
    <AppNavbar title="常见问题" back />

    <view v-if="loading" class="skeleton">
      <view v-for="n in 5" :key="n" class="skeleton__line" :class="n % 2 === 0 ? 'skeleton__line--short' : ''" />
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

    <template v-else>
      <view v-for="group in groups" :key="group.category" class="faq__group">
        <text class="faq__category">{{ group.category }}</text>
        <view class="faq__card">
          <FaqList :items="group.items" :default-open="false" />
        </view>
      </view>

    </template>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { onLoad } from "@dcloudio/uni-app";
import AppNavbar from "@/components/AppNavbar.vue";
import AppButton from "@/components/AppButton.vue";
import EmptyState from "@/components/EmptyState.vue";
import FaqList from "@/components/FaqList.vue";
import { getFaqs } from "@/api/misc";
import { getErrorMessage } from "@/api/errors";
import type { Faq } from "@/types";

const loading = ref(true);
const loadError = ref("");
const faqs = ref<Faq[]>([]);

/** 按分类分组，保持接口返回的顺序 */
const groups = computed(() => {
  const order: string[] = [];
  const map: Record<string, Faq[]> = {};
  faqs.value.forEach((item) => {
    if (!map[item.category]) {
      map[item.category] = [];
      order.push(item.category);
    }
    map[item.category].push(item);
  });
  return order.map((category) => ({ category, items: map[category] }));
});

async function load(): Promise<void> {
  loading.value = true;
  loadError.value = "";
  try {
    faqs.value = (await getFaqs()).list;
  } catch (error) {
    loadError.value = getErrorMessage(error);
  } finally {
    loading.value = false;
  }
}

onLoad(load);
</script>

<style scoped>
.faq {
  padding-top: 12px;
}

.faq__group + .faq__group {
  margin-top: 20px;
}

.faq__category {
  display: block;
  margin-bottom: 8px;
  padding: 0 4px;
  font-size: var(--font-note);
  color: var(--text-3);
}

.faq__card {
  padding: 0 16px;
  border-radius: var(--radius-lg);
  background: var(--card);
}

/* 骨架屏 */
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
  animation: faq-shimmer 1.4s ease infinite;
}

.skeleton__line--short {
  width: 48%;
}

@keyframes faq-shimmer {
  0% {
    background-position: 100% 50%;
  }
  100% {
    background-position: 0 50%;
  }
}
</style>
