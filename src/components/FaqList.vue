<template>
  <view class="faqs">
    <view v-for="(item, index) in items" :key="item.id" class="faqs__item">
      <view class="faqs__question" hover-class="faqs__question--hover" @tap="toggle(index)">
        <text class="faqs__q-text">{{ item.question }}</text>
        <AppIcon
          :name="opened.includes(index) ? 'chevron-up' : 'chevron-down'"
          :size="18"
          color="text-3"
          :stroke-width="2"
        />
      </view>
      <view v-if="opened.includes(index)" class="faqs__answer">
        <text class="faqs__a-text">{{ item.answer }}</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, watch } from "vue";
import type { PropType } from "vue";
import AppIcon from "@/components/AppIcon.vue";
import type { Faq } from "@/types";

const props = defineProps({
  items: { type: Array as PropType<Faq[]>, default: () => [] },
  /** 默认展开第一项 */
  defaultOpen: { type: Boolean, default: true },
});

const opened = ref<number[]>([]);

watch(
  () => props.items,
  (items) => {
    opened.value = props.defaultOpen && items.length ? [0] : [];
  },
  { immediate: true }
);

function toggle(index: number): void {
  opened.value = opened.value.includes(index)
    ? opened.value.filter((item) => item !== index)
    : [...opened.value, index];
}
</script>

<style scoped>
.faqs__item + .faqs__item {
  border-top: 1px solid var(--line);
}

.faqs__question {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 52px;
}

.faqs__question--hover {
  opacity: 0.6;
}

.faqs__q-text {
  flex: 1;
  font-size: var(--font-subtitle);
  color: var(--text-1);
}

.faqs__answer {
  padding: 0 0 14px;
}

.faqs__a-text {
  font-size: var(--font-caption);
  line-height: 1.65;
  color: var(--text-2);
}
</style>
