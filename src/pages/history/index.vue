<template>
  <view class="history" :class="{ 'history--edit': editing }">
    <AppNavbar title="历史记录" back>
      <template #right>
        <view class="nav-action" hover-class="nav-action--hover" @tap="toggleEdit">
          <text class="nav-action__text">{{ editing ? "完成" : "编辑" }}</text>
        </view>
      </template>
    </AppNavbar>

    <view class="history__filter">
      <Segmented v-model="filter" :options="FILTERS" />
    </view>

    <view class="history__body">
      <view v-if="loading && !items.length" class="skeleton">
        <view v-for="n in 3" :key="n" class="skeleton__row">
          <view class="skeleton__tile" />
          <view class="skeleton__lines">
            <view class="skeleton__line skeleton__line--long" />
            <view class="skeleton__line skeleton__line--short" />
          </view>
        </view>
      </view>

      <EmptyState
        v-else-if="loadError && !items.length"
        icon="wifi-off"
        tone="danger"
        title="加载失败"
        :desc="loadError"
      >
        <AppButton size="small" type="secondary" text="重新加载" @click="reload" />
      </EmptyState>

      <EmptyState
        v-else-if="!items.length"
        :icon="filter === 'failed' ? 'circle-alert' : 'file-text'"
        :title="emptyTitle"
        :desc="filter ? '换个筛选条件看看' : '粘贴一条分享链接，提取视频、音频或文字'"
      >
        <AppButton size="small" type="ghost" text="去提取" @click="goHome" />
      </EmptyState>

      <template v-else>
        <view class="history__list">
          <TaskItem
            v-for="task in items"
            :key="task.id"
            :task="task"
            :selectable="editing"
            :selected="selected.includes(task.id)"
            @tap="onItemTap(task)"
            @toggle="toggleSelect(task.id)"
            @retry="doRetry(task)"
          />
        </view>
        <text class="history__more">{{ footerText }}</text>
      </template>
    </view>

    <view v-if="editing" class="bottom-bar">
      <view class="select-all" hover-class="select-all--hover" @tap="toggleSelectAll">
        <view class="select-all__check" :class="{ 'select-all__check--on': allSelected }">
          <AppIcon v-if="allSelected" name="check" :size="13" color="#FFFFFF" :stroke-width="3.2" />
        </view>
        <text class="select-all__text">全选</text>
      </view>
      <view class="bottom-bar__main">
        <AppButton
          type="danger"
          block
          :text="`删除（${selected.length}）`"
          :disabled="!selected.length"
          :loading="removing"
          @click="removeSelected"
        />
      </view>
    </view>

    <ExtractProgress v-model="progressOpen" :task-id="progressTaskId" @done="onDone" />
  </view>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { onLoad, onPullDownRefresh, onReachBottom } from "@dcloudio/uni-app";
import AppIcon from "@/components/AppIcon.vue";
import AppNavbar from "@/components/AppNavbar.vue";
import AppButton from "@/components/AppButton.vue";
import EmptyState from "@/components/EmptyState.vue";
import Segmented from "@/components/Segmented.vue";
import type { SegmentOption } from "@/components/Segmented.vue";
import TaskItem from "@/components/TaskItem.vue";
import ExtractProgress from "@/components/ExtractProgress.vue";
import { deleteTasks, listTasks, retryTask } from "@/api/task";
import { getErrorMessage } from "@/api/errors";
import { confirmDialog, toast, toastError, toastSuccess } from "@/utils/feedback";
import { isTaskActive } from "@/utils/taskMeta";
import type { Task, TaskListStatus } from "@/types";

const PAGE_SIZE = 20;

const FILTERS: SegmentOption[] = [
  { label: "全部", value: "" },
  { label: "已完成", value: "completed" },
  { label: "失败", value: "failed" },
];

const filter = ref("");
const items = ref<Task[]>([]);
const page = ref(1);
const hasMore = ref(false);
const loading = ref(false);
const loadingMore = ref(false);
const loadError = ref("");

const editing = ref(false);
const selected = ref<string[]>([]);
const removing = ref(false);

/** 失败的记录在这里重试，同样一次只处理一条 */
const progressOpen = ref(false);
const progressTaskId = ref("");

const allSelected = computed(
  () => items.value.length > 0 && items.value.every((item) => selected.value.includes(item.id))
);

const emptyTitle = computed(() => {
  switch (filter.value) {
    case "failed":
      return "没有失败的记录";
    case "completed":
      return "还没有完成的提取";
    default:
      return "还没有提取记录";
  }
});

const footerText = computed(() => {
  if (loadingMore.value) return "加载中…";
  return hasMore.value ? "上拉加载更多" : `共 ${items.value.length} 条，没有更多了`;
});

/** reset 为 true 时从第一页重新加载，否则加载下一页 */
async function fetchPage(reset: boolean): Promise<void> {
  if (!reset && (loadingMore.value || !hasMore.value)) return;
  if (reset) {
    loading.value = true;
    page.value = 1;
  } else {
    loadingMore.value = true;
    page.value += 1;
  }
  loadError.value = "";
  try {
    const res = await listTasks({
      page: page.value,
      pageSize: PAGE_SIZE,
      status: (filter.value || undefined) as TaskListStatus | undefined,
    });
    const list = res.list.filter((task) => !isTaskActive(task));
    items.value = reset ? list : items.value.concat(list);
    hasMore.value = res.hasMore;
  } catch (error) {
    loadError.value = getErrorMessage(error);
    if (!reset) page.value -= 1;
  } finally {
    loading.value = false;
    loadingMore.value = false;
  }
}

function reload(): void {
  fetchPage(true);
}

function goHome(): void {
  uni.switchTab({ url: "/pages/home/index" });
}

function toggleEdit(): void {
  editing.value = !editing.value;
  if (!editing.value) selected.value = [];
}

function toggleSelect(id: string): void {
  selected.value = selected.value.includes(id)
    ? selected.value.filter((item) => item !== id)
    : [...selected.value, id];
}

function toggleSelectAll(): void {
  selected.value = allSelected.value ? [] : items.value.map((item) => item.id);
}

function onItemTap(task: Task): void {
  if (editing.value) {
    toggleSelect(task.id);
    return;
  }
  if (task.status !== "completed") {
    toast("这条记录没有提取成功，点右侧“重试”重新提取");
    return;
  }
  uni.navigateTo({ url: `/pages/task/result?id=${encodeURIComponent(task.id)}` });
}

async function doRetry(task: Task): Promise<void> {
  try {
    await retryTask(task.id);
    progressTaskId.value = task.id;
    progressOpen.value = true;
  } catch (error) {
    toastError(getErrorMessage(error));
  }
}

/** 重试成功：刷新列表并进入结果页 */
async function onDone(task: Task): Promise<void> {
  progressOpen.value = false;
  await fetchPage(true);
  uni.navigateTo({ url: `/pages/task/result?id=${encodeURIComponent(task.id)}` });
}

async function removeSelected(): Promise<void> {
  if (!selected.value.length) return;
  const ok = await confirmDialog({
    content: "删除后无法恢复，确定删除吗？",
    confirmText: "删除",
    danger: true,
  });
  if (!ok) return;
  removing.value = true;
  try {
    await deleteTasks(selected.value);
    editing.value = false;
    selected.value = [];
    toastSuccess("已删除");
    await fetchPage(true);
  } catch (error) {
    toastError(getErrorMessage(error));
  } finally {
    removing.value = false;
  }
}

watch(filter, () => {
  editing.value = false;
  selected.value = [];
  fetchPage(true);
});

onLoad(() => {
  fetchPage(true);
});

onPullDownRefresh(async () => {
  await fetchPage(true);
  uni.stopPullDownRefresh();
});

onReachBottom(() => {
  fetchPage(false);
});
</script>

<style scoped>
.history {
  min-height: 100vh;
  background: var(--bg);
}

.history--edit {
  padding-bottom: calc(80px + env(safe-area-inset-bottom));
}

.nav-action {
  display: flex;
  align-items: center;
  height: 36px;
  padding: 0 8px;
  border-radius: var(--radius-sm);
}

.nav-action--hover {
  background: var(--fill);
}

.nav-action__text {
  font-size: var(--font-subtitle);
  color: var(--brand-deep);
}

.history__filter {
  padding: 12px 16px 4px;
}

.history__body {
  padding: 12px 16px calc(24px + env(safe-area-inset-bottom));
}

.history__list > .task + .task {
  margin-top: 12px;
}

.history__more {
  display: block;
  padding: 18px 0 4px;
  font-size: var(--font-note);
  color: var(--text-3);
  text-align: center;
}

.bottom-bar__main {
  flex: 1;
}

.select-all {
  display: flex;
  align-items: center;
  height: 48px;
  padding: 0 6px 0 4px;
  margin-right: 4px;
}

.select-all--hover {
  opacity: 0.6;
}

.select-all__check {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border: 1.5px solid var(--text-4);
  border-radius: 50%;
}

.select-all__check--on {
  border-color: var(--brand-strong);
  background: var(--brand-strong);
}

.select-all__text {
  margin-left: 8px;
  font-size: var(--font-caption);
  color: var(--text-1);
}

/* 骨架屏 */
.skeleton {
  overflow: hidden;
  border-radius: var(--radius-lg);
  background: var(--card);
}

.skeleton__row {
  display: flex;
  align-items: center;
  padding: 12px 16px;
}

.skeleton__tile,
.skeleton__line {
  background: linear-gradient(90deg, #f1f2f6 25%, #e9eaf0 37%, #f1f2f6 63%);
  background-size: 400% 100%;
  animation: history-shimmer 1.4s ease infinite;
}

.skeleton__tile {
  width: 40px;
  height: 40px;
  border-radius: var(--radius-md);
}

.skeleton__lines {
  flex: 1;
  margin-left: 12px;
}

.skeleton__line {
  height: 12px;
  border-radius: 6px;
}

.skeleton__line--long {
  width: 46%;
}

.skeleton__line--short {
  width: 28%;
  margin-top: 8px;
}

@keyframes history-shimmer {
  0% {
    background-position: 100% 50%;
  }
  100% {
    background-position: 0 50%;
  }
}
</style>
