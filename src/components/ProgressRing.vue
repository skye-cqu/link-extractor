<template>
  <view class="ring" :class="{ 'ring--pending': pending }" :style="ringStyle">
    <view class="ring__track" :style="trackStyle" />
    <view class="ring__inner" :style="innerStyle">
      <slot />
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from "vue";

const props = defineProps({
  /** 0-100 */
  percent: { type: Number, default: 0 },
  size: { type: Number, default: 132 },
  /** 环的粗细 */
  thickness: { type: Number, default: 10 },
  color: { type: String, default: "#6867F3" },
  track: { type: String, default: "#ECECFE" },
  /** 尚未开始（排队中）：显示一段旋转的弧 */
  pending: { type: Boolean, default: false },
});

const safePercent = computed(() => Math.max(0, Math.min(100, props.percent)));

const ringStyle = computed(() => ({
  width: `${props.size}px`,
  height: `${props.size}px`,
}));

/** 环形遮罩只加在轨道这一层，中间的内容不受影响 */
const trackStyle = computed(() => {
  const mask =
    `radial-gradient(farthest-side, transparent calc(100% - ${props.thickness}px), ` +
    `#000 calc(100% - ${props.thickness - 1}px))`;
  return {
    background: props.pending
      ? `conic-gradient(from 0deg, ${props.color} 0deg 70deg, ${props.track} 70deg 360deg)`
      : `conic-gradient(${props.color} ${safePercent.value * 3.6}deg, ${props.track} 0deg)`,
    "-webkit-mask": mask,
    mask,
  };
});

const innerStyle = computed(() => {
  const inner = props.size - props.thickness * 2;
  return {
    width: `${inner}px`,
    height: `${inner}px`,
    top: `${props.thickness}px`,
    left: `${props.thickness}px`,
  };
});
</script>

<style scoped>
.ring {
  position: relative;
  flex-shrink: 0;
}

.ring__track {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  border-radius: 50%;
}

.ring--pending .ring__track {
  animation: ring-spin 1.1s linear infinite;
}

.ring__inner {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--card);
}

@keyframes ring-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
