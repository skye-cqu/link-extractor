<template>
  <view class="empty">
    <view class="empty__art" :class="{ 'empty__art--danger': tone === 'danger' }">
      <AppIcon
        :name="icon"
        :size="32"
        :color="tone === 'danger' ? 'danger' : 'brand'"
        :stroke-width="1.6"
      />
    </view>
    <text class="empty__title">{{ title }}</text>
    <text v-if="desc" class="empty__desc">{{ desc }}</text>
    <view class="empty__action">
      <slot />
    </view>
  </view>
</template>

<script setup lang="ts">
import AppIcon from "@/components/AppIcon.vue";
import type { PropType } from "vue";
import type { IconName } from "./icons";

defineProps({
    icon: { type: String as PropType<IconName>, default: "inbox" },
    title: { type: String, default: "暂无内容" },
    desc: { type: String, default: "" },
    tone: { type: String as PropType<"default" | "danger">, default: "default" },
});
</script>

<style scoped>
.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 40px 24px;
}

.empty__art {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 88px;
  height: 88px;
  border-radius: 50%;
  background: var(--brand-soft);
}

.empty__art--danger {
  background: var(--danger-soft);
}

.empty__title {
  margin-top: 16px;
  font-size: var(--font-subtitle);
  font-weight: 600;
  color: var(--text-1);
}

.empty__desc {
  margin-top: 6px;
  font-size: var(--font-caption);
  line-height: 1.6;
  color: var(--text-2);
  text-align: center;
}

.empty__action {
  margin-top: 20px;
}
</style>
