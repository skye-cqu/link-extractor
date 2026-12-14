<template>
  <view
    class="task"
    hover-class="task--hover"
    :hover-stay-time="60"
    @tap="emit('tap')"
  >
    <view
      v-if="selectable"
      class="task__check"
      :class="{ 'task__check--on': selected }"
      @tap.stop="emit('toggle')"
    >
      <AppIcon v-if="selected" name="check" :size="13" color="#FFFFFF" :stroke-width="3.2" />
    </view>
    <view class="task__tile" :style="{ background: meta.soft }">
      <AppIcon :name="meta.icon" :size="22" :color="meta.color" :stroke-width="1.9" />
    </view>
    <view class="task__body">
      <text class="task__title">{{ task.title }}</text>
      <text class="task__meta">{{ metaText }}</text>
    </view>
    <view class="task__status">
      <text v-if="task.status === 'completed'" class="task__state task__state--done">已完成</text>
      <template v-else-if="active">
        <text class="task__state task__state--running">提取中 {{ task.progress }}%</text>
        <view class="task__bar">
          <view class="task__bar-fill" :style="{ width: task.progress + '%' }" />
        </view>
      </template>
      <template v-else>
        <text class="task__state" :class="task.status === 'failed' ? 'task__state--failed' : ''">
          {{ statusText }}
        </text>
        <view class="task__retry" hover-class="task__retry--hover" @tap.stop="emit('retry')">
          <text class="task__retry-text">重试</text>
        </view>
      </template>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { PropType } from "vue";
import AppIcon from "@/components/AppIcon.vue";
import type { Task } from "@/types";
import { extractMeta, isTaskActive, taskMetaText, taskStatusText } from "@/utils/taskMeta";

const props = defineProps({
  task: { type: Object as PropType<Task>, required: true },
  /** 是否显示多选框（编辑模式） */
  selectable: { type: Boolean, default: false },
  selected: { type: Boolean, default: false },
});

const emit = defineEmits<{
  (event: "tap"): void;
  (event: "toggle"): void;
  (event: "retry"): void;
}>();

const meta = computed(() => extractMeta(props.task));
const active = computed(() => isTaskActive(props.task));
const metaText = computed(() => taskMetaText(props.task));
const statusText = computed(() => taskStatusText(props.task));
</script>

<style scoped>
.task {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  background: var(--card);
  border-radius: var(--radius-lg);
}

.task--hover {
  background: #fafafc;
}

.task__check {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  margin-right: 12px;
  border: 1.5px solid var(--text-4);
  border-radius: 50%;
  flex-shrink: 0;
}

.task__check--on {
  border-color: var(--brand-strong);
  background: var(--brand-strong);
}

.task__tile {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: var(--radius-md);
  flex-shrink: 0;
}

.task__body {
  flex: 1;
  min-width: 0;
  margin-left: 12px;
}

.task__title {
  display: block;
  font-size: var(--font-subtitle);
  font-weight: 600;
  line-height: 22px;
  color: var(--text-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.task__meta {
  display: block;
  margin-top: 2px;
  font-size: 13px;
  line-height: 18px;
  color: var(--text-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.task__status {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  justify-content: center;
  margin-left: 8px;
  flex-shrink: 0;
}

.task__state {
  font-size: 13px;
  line-height: 18px;
  color: var(--text-2);
  white-space: nowrap;
}

.task__state--done {
  color: var(--success-text);
}

.task__state--running {
  color: var(--brand-strong);
  font-weight: 600;
}

.task__state--failed {
  color: var(--danger-text);
}

.task__bar {
  width: 52px;
  height: 3px;
  margin-top: 6px;
  border-radius: 2px;
  background: var(--brand-soft);
  overflow: hidden;
}

.task__bar-fill {
  height: 100%;
  border-radius: 2px;
  background: var(--brand);
}

.task__retry {
  margin-top: 4px;
  padding: 1px 10px;
  border-radius: 999px;
  background: var(--brand-soft);
}

.task__retry--hover {
  opacity: 0.7;
}

.task__retry-text {
  font-size: 12px;
  line-height: 18px;
  font-weight: 600;
  color: var(--brand-deep);
}
</style>
