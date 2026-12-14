<template>
  <view class="section">
    <view class="section__head">
      <text class="section__title">{{ title }}</text>
      <view v-if="more" class="section__more" hover-class="section__more--hover" :hover-stay-time="60" @tap="emit('more')">
        <text class="section__more-text">{{ more }}</text>
        <AppIcon name="chevron-right" :size="16" color="text-3" :stroke-width="2" />
      </view>
    </view>
    <slot />
  </view>
</template>

<script setup lang="ts">
import AppIcon from "@/components/AppIcon.vue";
defineProps({
    title: { type: String, required: true },
    /** 右侧链接文字，如"查看全部" */
    more: { type: String, default: "" },
});

const emit = defineEmits<{ (event: "more"): void }>();
</script>

<style scoped>
.section {
  margin-top: 20px;
}

.section__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 24px;
  margin-bottom: 10px;
  padding: 0 2px;
}

.section__title {
  font-size: var(--font-title);
  font-weight: 600;
  color: var(--text-1);
}

.section__more {
  display: flex;
  align-items: center;
  height: 32px;
  margin-right: -8px;
  padding: 0 8px;
}

.section__more--hover {
  opacity: 0.6;
}

.section__more-text {
  font-size: var(--font-caption);
  color: var(--text-2);
}
</style>
