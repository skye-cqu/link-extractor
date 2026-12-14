<template>
  <view
    class="cell"
    :class="{ 'has-icon': icon }"
    :hover-class="hoverable ? 'cell--hover' : 'none'"
    :hover-stay-time="60"
    @tap="onTap"
  >
    <view v-if="icon" class="cell__icon">
      <AppIcon :name="icon" :size="20" color="text-2" :stroke-width="1.8" />
    </view>
    <view class="cell__body">
      <text class="cell__title">{{ title }}</text>
      <text v-if="desc" class="cell__desc">{{ desc }}</text>
    </view>
    <slot />
    <text v-if="value" class="cell__value">{{ value }}</text>
    <text v-if="badge" class="cell__badge">{{ badge }}</text>
    <AppIcon v-if="arrow" name="chevron-right" :size="18" color="text-4" :stroke-width="2" />
  </view>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { PropType } from "vue";
import AppIcon from "@/components/AppIcon.vue";
import type { IconName } from "./icons";

const props = defineProps({
  title: { type: String, required: true },
  /** 标题下方的说明 */
  desc: { type: String, default: "" },
  icon: { type: String as PropType<IconName>, default: "" },
  /** 右侧说明文字 */
  value: { type: String, default: "" },
  /** 右侧圆角标签 */
  badge: { type: String, default: "" },
  arrow: { type: Boolean, default: true },
});

const emit = defineEmits<{ (event: "tap"): void }>();

/** 可点击时才有按下的反馈 */
const hoverable = computed(() => props.arrow || !!props.badge);

function onTap(): void {
  if (hoverable.value) emit("tap");
}
</script>

<style scoped>
.cell {
  display: flex;
  align-items: center;
  min-height: 56px;
  padding: 10px 16px;
}

.cell--hover {
  background: #f7f7fa;
}

.cell__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  margin-right: 12px;
  border-radius: 10px;
  background: var(--fill);
  flex-shrink: 0;
}

.cell__body {
  flex: 1;
  min-width: 0;
}

.cell__title {
  display: block;
  font-size: 16px;
  line-height: 22px;
  color: var(--text-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cell__desc {
  display: block;
  margin-top: 2px;
  font-size: var(--font-note);
  line-height: 18px;
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cell__value {
  max-width: 45%;
  margin-left: 12px;
  font-size: var(--font-caption);
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cell__badge {
  margin-left: 8px;
  padding: 1px 8px;
  border-radius: 999px;
  background: var(--brand-soft);
  color: var(--brand-deep);
  font-size: var(--font-note);
  font-weight: 600;
}
</style>
