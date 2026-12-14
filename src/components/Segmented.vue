<template>
  <view class="seg">
    <view class="seg__thumb" :style="thumbStyle" />
    <view
      v-for="(item, index) in options"
      :key="item.value"
      class="seg__item"
      @tap="select(item.value)"
    >
      <text class="seg__label" :class="{ 'seg__label--active': index === activeIndex }">{{ item.label }}</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from "vue";

export interface SegmentOption {
  label: string;
  value: string;
}

const props = withDefaults(
  defineProps<{
    options: SegmentOption[];
    modelValue: string;
  }>(),
  {}
);

const emit = defineEmits<{ (event: "update:modelValue", value: string): void }>();

const activeIndex = computed(() => {
  const index = props.options.findIndex((item) => item.value === props.modelValue);
  return index < 0 ? 0 : index;
});

const thumbStyle = computed(() => ({
  width: `calc((100% - 8px) / ${props.options.length})`,
  transform: `translateX(${activeIndex.value * 100}%)`,
}));

function select(value: string): void {
  if (value !== props.modelValue) emit("update:modelValue", value);
}
</script>

<style scoped>
.seg {
  position: relative;
  display: flex;
  padding: 4px;
  border-radius: var(--radius-md);
  background: var(--fill);
}

/* 上下各留 4px、不写死高度：白框始终和选项一样高，在轨道里竖直居中 */
.seg__thumb {
  position: absolute;
  top: 4px;
  bottom: 4px;
  left: 4px;
  border-radius: 9px;
  background: var(--card);
  box-shadow: 0 1px 4px rgba(31, 35, 64, 0.12);
  transition: transform 0.22s cubic-bezier(0.32, 0.72, 0, 1);
}

.seg__item {
  position: relative;
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  height: 34px;
  z-index: 1;
}

.seg__label {
  font-size: var(--font-caption);
  line-height: 1.2;
  color: var(--text-2);
  transition: color 0.2s ease;
}

.seg__label--active {
  color: var(--text-1);
  font-weight: 600;
}
</style>
