<template>
  <AppSheet
    :model-value="modelValue"
    :title="sheetTitle"
    :lock="phase === 'running'"
    :closable="false"
    @update:model-value="onVisibleChange"
  >
    <view class="target">
      <view class="target__tile" :style="{ background: meta.soft }">
        <AppIcon :name="meta.icon" :size="22" :color="meta.color" :stroke-width="1.9" />
      </view>
      <view class="target__body">
        <text class="target__title">{{ title }}</text>
        <text class="target__meta">{{ metaLine }}</text>
      </view>
    </view>

    <view class="stage">
      <ProgressRing :percent="percent" :size="124" :thickness="11" :color="ringColor">
        <view v-if="phase === 'success'" class="stage__icon stage__icon--success">
          <AppIcon name="check" :size="36" color="#FFFFFF" :stroke-width="2.6" />
        </view>
        <view v-else-if="phase === 'failed'" class="stage__icon stage__icon--danger">
          <AppIcon name="x" :size="30" color="#FFFFFF" :stroke-width="2.6" />
        </view>
        <template v-else>
          <text class="stage__percent num">{{ percent }}%</text>
          <text class="stage__phase">{{ phaseText }}</text>
        </template>
      </ProgressRing>

      <view v-if="phase === 'failed'" class="reason">
        <text class="reason__text">{{ failReason }}</text>
      </view>

      <template v-else>
        <view class="steps">
          <view class="steps__track">
            <template v-for="(label, index) in steps" :key="label">
              <view class="steps__dot" :class="`steps__dot--${dotState(index)}`" />
              <view
                v-if="index < steps.length - 1"
                class="steps__line"
                :class="{ 'steps__line--done': index < stepIndex || phase === 'success' }"
              />
            </template>
          </view>
          <view class="steps__labels">
            <text
              v-for="(label, index) in steps"
              :key="label"
              class="steps__label"
              :class="{ 'steps__label--active': index <= stepIndex || phase === 'success' }"
            >{{ label }}</text>
          </view>
        </view>
        <text v-if="pollError" class="stage__error">{{ pollError }}，正在自动重试</text>
      </template>
    </view>

    <view class="actions">
      <template v-if="phase === 'running'">
        <view v-if="confirming" class="confirm">
          <text class="confirm__text">取消后不会保存，确定取消吗？</text>
          <view class="confirm__row">
            <view class="actions__side">
              <AppButton type="secondary" block :text="recognizing ? '继续识别' : '继续提取'" @click="confirming = false" />
            </view>
            <view class="actions__main">
              <AppButton type="danger" block :text="recognizing ? '取消识别' : '取消提取'" @click="confirmCancel" />
            </view>
          </view>
        </view>
        <AppButton v-else type="secondary" block :text="recognizing ? '取消识别' : '取消提取'" @click="confirming = true" />
      </template>
      <template v-else-if="phase === 'failed'">
        <view class="actions__side">
          <AppButton type="secondary" block text="关闭" @click="close" />
        </view>
        <view class="actions__main">
          <AppButton type="primary" block text="重试" :loading="retrying" @click="retry" />
        </view>
      </template>
      <AppButton
        v-else
        type="primary"
        block
        icon="circle-check"
        text="查看结果"
        @click="finish"
      />
    </view>
  </AppSheet>
</template>

<script setup lang="ts">
import { computed, ref, toRef, watch } from "vue";
import AppIcon from "@/components/AppIcon.vue";
import AppButton from "@/components/AppButton.vue";
import AppSheet from "@/components/AppSheet.vue";
import ProgressRing from "@/components/ProgressRing.vue";
import { cancelTask, retryTask } from "@/api/task";
import { getErrorMessage } from "@/api/errors";
import { useTaskPolling } from "@/composables/useTaskPolling";
import { extractMeta, extractStages, stageIndexOf, taskSourceText } from "@/utils/taskMeta";
import { formatClock } from "@/utils/format";
import { toastError } from "@/utils/feedback";
import type { Task } from "@/types";

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  /** 正在提取的任务 */
  taskId: { type: String, default: "" },
});

const emit = defineEmits<{
  (event: "update:modelValue", value: boolean): void;
  /** 提取完成，可以进入下一步 */
  (event: "done", task: Task): void;
}>();

const phase = ref<"running" | "failed" | "success">("running");
const failReason = ref("");
const retrying = ref(false);
/** 是否在弹窗里做取消前的二次确认 */
const confirming = ref(false);

/** 弹窗打开期间只盯着这一个任务 */
const { task, error: pollError, start, stop } = useTaskPolling(toRef(props, "taskId"), 600);

const meta = computed(() =>
  extractMeta(task.value ?? { source: "link_video", extract: "all" })
);
const recognizing = computed(() => task.value?.extract === "all");
const sheetTitle = computed(() => {
  const action = recognizing.value ? "识别" : "提取";
  if (phase.value === "failed") return `${action}失败`;
  if (phase.value === "success") return `${action}完成`;
  return `${action}进度`;
});
const title = computed(() => task.value?.title || "正在识别链接");
const metaLine = computed(() => {
  if (!task.value) return "识别后显示作品内容";
  const parts = [taskSourceText(task.value)];
  if (task.value.durationSec) parts.push(formatClock(task.value.durationSec));
  return parts.join(" · ");
});

const steps = computed(() =>
  extractStages(task.value ?? { source: "link_video", extract: "all" })
);
const stepIndex = computed(() => (task.value ? stageIndexOf(task.value, task.value.stage) : 0));
const percent = computed(() =>
  phase.value === "success" ? 100 : (task.value?.progress ?? 0)
);
const phaseText = computed(() => steps.value[stepIndex.value] ?? "准备中");
const ringColor = computed(() => {
  if (phase.value === "failed") return "#FA5151";
  if (phase.value === "success") return "#00B578";
  return "#5F60EE";
});

function dotState(index: number): "done" | "active" | "todo" {
  if (phase.value === "success" || index < stepIndex.value) return "done";
  if (index === stepIndex.value) return "active";
  return "todo";
}

watch(
  () => props.modelValue,
  async (open) => {
    if (!open) {
      stop();
      return;
    }
    phase.value = "running";
    failReason.value = "";
    confirming.value = false;
    settle(await start());
  }
);

/** 任务结束：完成则进入下一步，失败或取消则留在弹窗里说明原因 */
function settle(final: Task | null): void {
  if (!final) return;
  if (final.status === "completed") {
    phase.value = "success";
    // 让用户看到完成状态再进入下一步
    setTimeout(finish, 700);
    return;
  }
  phase.value = "failed";
  failReason.value =
    final.status === "canceled"
      ? "本次提取已取消"
      : final.failReason || "提取没有完成，请重试";
}

function finish(): void {
  if (task.value) emit("done", task.value);
}

function close(): void {
  emit("update:modelValue", false);
}

function onVisibleChange(value: boolean): void {
  emit("update:modelValue", value);
}

/** 取消确认放在弹窗内部：系统的确认框层级在弹窗之下，会被盖住 */
async function confirmCancel(): Promise<void> {
  stop();
  try {
    if (props.taskId) {
      await cancelTask(props.taskId);
    }
  } catch (error) {
    toastError(getErrorMessage(error));
  }
  close();
}

async function retry(): Promise<void> {
  if (retrying.value || !props.taskId) return;
  retrying.value = true;
  try {
    await retryTask(props.taskId);
    phase.value = "running";
    failReason.value = "";
    settle(await start());
  } catch (error) {
    toastError(getErrorMessage(error));
  } finally {
    retrying.value = false;
  }
}
</script>

<style scoped>
.target {
  display: flex;
  align-items: center;
  padding: 12px 14px;
  border-radius: var(--radius-lg);
  background: var(--fill);
}

.target__tile {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: var(--radius-md);
  flex-shrink: 0;
}

.target__body {
  flex: 1;
  min-width: 0;
  margin-left: 12px;
}

.target__title {
  display: block;
  font-size: var(--font-subtitle);
  font-weight: 600;
  line-height: 22px;
  color: var(--text-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.target__meta {
  display: block;
  margin-top: 2px;
  font-size: 13px;
  line-height: 18px;
  color: var(--text-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 进度 */
.stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 28px 0 4px;
}

.stage__percent {
  font-size: 34px;
  font-weight: 600;
  line-height: 1.15;
  color: var(--text-1);
}

.stage__phase {
  margin-top: 4px;
  font-size: 13px;
  color: var(--text-2);
}

.stage__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 68px;
  height: 68px;
  border-radius: 50%;
}

.stage__icon--success {
  background: var(--success);
}

.stage__icon--danger {
  background: var(--danger);
}

.steps {
  width: 100%;
  max-width: 260px;
  margin-top: 28px;
}

.steps__track {
  display: flex;
  align-items: center;
}

.steps__dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
  background: var(--text-4);
}

.steps__dot--done {
  background: var(--brand);
}

.steps__dot--active {
  background: var(--brand-strong);
  box-shadow: 0 0 0 5px var(--brand-soft);
}

.steps__line {
  flex: 1;
  height: 2px;
  margin: 0 8px;
  border-radius: 1px;
  background: var(--brand-soft-2);
}

.steps__line--done {
  background: var(--brand);
}

.steps__labels {
  display: flex;
  margin-top: 12px;
}

.steps__label {
  flex: 1;
  font-size: var(--font-note);
  line-height: 1.5;
  text-align: center;
  color: var(--text-3);
}

.steps__label--active {
  font-weight: 600;
  color: var(--text-1);
}

.reason {
  width: 100%;
  margin-top: 20px;
  padding: 12px 14px;
  border-radius: var(--radius-md);
  background: var(--danger-soft);
}

.reason__text {
  font-size: var(--font-caption);
  line-height: 1.6;
  color: var(--danger-text);
}

.stage__error {
  margin-top: 16px;
  font-size: var(--font-note);
  line-height: 1.6;
  color: var(--warning-text);
  text-align: center;
}

.actions {
  display: flex;
  margin-top: 20px;
}

/* 作为横向排列里的子项，要自己撑满一行，文字才能居中、按钮才能等宽 */
.confirm {
  flex: 1;
  min-width: 0;
}

.confirm__text {
  display: block;
  font-size: var(--font-caption);
  line-height: 22px;
  color: var(--text-2);
  text-align: center;
}

.confirm__row {
  display: flex;
  margin-top: 12px;
}

.actions__side {
  flex: 1;
  margin-right: 12px;
}

.actions__main {
  flex: 1.5;
}
</style>
