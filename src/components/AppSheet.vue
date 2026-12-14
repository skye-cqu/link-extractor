<template>
  <view v-show="rendered" class="sheet" :class="{ 'sheet--fullscreen': fullscreen }">
    <view class="sheet__mask" :class="{ 'sheet__mask--show': animated }" @tap="onMaskTap" @touchmove.stop.prevent />
    <view class="sheet__panel" :class="{ 'sheet__panel--show': animated }">
      <view class="sheet__grabber" />
      <view v-if="title" class="sheet__head">
        <text class="sheet__title">{{ title }}</text>
        <view v-if="closable" class="sheet__close" hover-class="sheet__close--hover" @tap="close">
          <AppIcon name="x" :size="18" color="text-2" :stroke-width="2" />
        </view>
      </view>
      <slot />
      <view class="sheet__safe" />
    </view>
  </view>
</template>

<script setup lang="ts">
import AppIcon from "@/components/AppIcon.vue";
import { nextTick, onBeforeUnmount, ref, watch } from "vue";

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  title: { type: String, default: "" },
  closable: { type: Boolean, default: true },
  /** 锁定时点遮罩不关闭，用于处理中不能打断的场景 */
  lock: { type: Boolean, default: false },
  /** 全屏预览，用于视频和图片查看 */
  fullscreen: { type: Boolean, default: false },
});

const emit = defineEmits<{
  (event: "update:modelValue", value: boolean): void;
  (event: "close"): void;
}>();

function onMaskTap(): void {
  if (!props.lock) close();
}

const LEAVE_MS = 260;

/** 是否渲染到页面（关闭动画结束后才卸载） */
const rendered = ref(props.modelValue);
/** 是否处于展开状态（控制进出场动画） */
const animated = ref(false);
let leaveTimer: ReturnType<typeof setTimeout> | null = null;

watch(
  () => props.modelValue,
  (value) => {
    if (value) {
      if (leaveTimer) clearTimeout(leaveTimer);
      rendered.value = true;
      // 下一帧再切换，保证先以收起状态挂载，再播放展开动画
      nextTick(() => {
        animated.value = true;
      });
    } else {
      animated.value = false;
      leaveTimer = setTimeout(() => {
        rendered.value = false;
      }, LEAVE_MS);
    }
  },
  { immediate: true }
);

onBeforeUnmount(() => {
  if (leaveTimer) clearTimeout(leaveTimer);
});

function close(): void {
  emit("update:modelValue", false);
  emit("close");
}
</script>

<style scoped>
.sheet__mask {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  /* 层级要高于 H5 的页签栏，否则在首页弹出时按钮会被页签栏盖住 */
  z-index: 1000;
  background: rgba(0, 0, 0, 0.45);
  opacity: 0;
  transition: opacity 0.24s ease;
}

.sheet__mask--show {
  opacity: 1;
}

.sheet__panel {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 1001;
  max-height: 82vh;
  padding: 8px 16px 0;
  overflow-y: auto;
  background: var(--card);
  border-radius: var(--radius-xl) var(--radius-xl) 0 0;
  box-shadow: var(--shadow-float);
  transform: translateY(100%);
  transition: transform 0.26s cubic-bezier(0.32, 0.72, 0, 1);
}

.sheet__panel--show {
  transform: translateY(0);
}

.sheet--fullscreen .sheet__panel {
  top: 0;
  bottom: 0;
  max-height: none;
  padding: calc(8px + env(safe-area-inset-top)) 16px 0;
  border-radius: 0;
}

.sheet--fullscreen .sheet__grabber {
  display: none;
}

.sheet--fullscreen .sheet__head {
  height: 60px;
}

.sheet--fullscreen .sheet__title {
  max-width: 75%;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.sheet--fullscreen .sheet__safe {
  height: calc(28px + env(safe-area-inset-bottom));
}

.sheet__grabber {
  width: 36px;
  height: 4px;
  margin: 0 auto;
  border-radius: 2px;
  background: var(--text-4);
}

.sheet__head {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 52px;
}

.sheet__title {
  font-size: var(--font-title);
  font-weight: 600;
  color: var(--text-1);
}

.sheet__close {
  position: absolute;
  top: 4px;
  right: -8px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
}

.sheet__close--hover {
  background: var(--fill);
}

.sheet__safe {
  height: 20px;
  height: calc(20px + env(safe-area-inset-bottom));
}
</style>
