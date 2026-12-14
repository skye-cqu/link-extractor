<template>
  <view class="home">
    <view class="hero" :style="{ paddingTop: statusBarHeight + 16 + 'px' }">
      <view class="hero__ring hero__ring--1" />
      <view class="hero__ring hero__ring--2" />
      <view class="hero__brand">
        <AppLogo :size="36" />
        <text class="hero__name">{{ appName }}</text>
      </view>
      <view class="hero__copy">
        <text class="hero__title">粘贴分享链接\n想要什么自己选</text>
        <text class="hero__slogan">视频、音频、文字和图集，一个入口搞定</text>
      </view>
    </view>

    <view class="home__body">
      <view class="composer">
        <view class="composer__head">
          <text class="composer__title">分享链接</text>
          <text class="composer__auto">粘贴后手动开始</text>
        </view>

        <view class="editor" :class="{ 'editor--error': error }">
          <textarea
            class="editor__input"
            :value="text"
            :placeholder="placeholder"
            placeholder-style="color:#8E8E93"
            :maxlength="-1"
            :show-confirm-bar="false"
            :disable-default-padding="true"
            @input="onInput"
          />
          <view class="editor__foot">
            <text v-if="error" class="editor__error">{{ error }}</text>
            <text v-else class="editor__hint">自动识别链接，无需清理</text>
            <view class="editor__tools">
              <text v-if="text" class="editor__clear" hover-class="editor__clear--hover" @tap="clear">清空</text>
              <text class="editor__count num">{{ text.length }} 字</text>
            </view>
          </view>
        </view>

        <view class="parse-note">
          <AppIcon name="info" :size="15" color="text-3" :stroke-width="2" />
          <text class="parse-note__text">识别后再按实际内容处理，支持多视频、音频和图集</text>
        </view>

        <view class="flow">
          <view class="flow__step">
            <text class="flow__num num">01</text>
            <text class="flow__label">粘贴链接</text>
          </view>
          <AppIcon name="chevron-right" :size="14" color="text-4" :stroke-width="2" />
          <view class="flow__step">
            <text class="flow__num num">02</text>
            <text class="flow__label">开始识别</text>
          </view>
          <AppIcon name="chevron-right" :size="14" color="text-4" :stroke-width="2" />
          <view class="flow__step">
            <text class="flow__num num">03</text>
            <text class="flow__label">选择内容</text>
          </view>
        </view>

        <view class="platforms">
          <view
            class="platforms__row"
            :class="{ 'platforms__row--pending': !platformsReady }"
            :style="platformStyle"
          >
            <text v-for="name in shownPlatforms" :key="name" class="platforms__chip">{{ name }}</text>
            <text
              v-if="platformsFoldable"
              class="platforms__chip platforms__chip--more"
              hover-class="platforms__chip--hover"
              @tap="platformsExpanded = !platformsExpanded"
            >{{ platformsExpanded ? "收起" : PLATFORM_MORE_LABEL }}</text>
          </view>
          <!-- 只用来量每个标签的宽度，不显示 -->
          <view class="platforms__ruler" :style="platformStyle">
            <text v-for="name in platforms" :key="name" class="platforms__chip">{{ name }}</text>
            <text class="platforms__chip">{{ PLATFORM_MORE_LABEL }}</text>
          </view>
        </view>

        <view class="actions">
          <view class="actions__side">
            <AppButton type="secondary" block icon="clipboard-paste" text="粘贴" @click="paste" />
          </view>
          <view class="actions__main">
            <AppButton
              type="primary"
              block
              icon="scan-text"
              text="开始识别"
              :loading="submitting"
              @click="submit"
            />
          </view>
        </view>
      </view>
    </view>

    <ExtractProgress v-model="progressOpen" :task-id="progressTaskId" @done="onDone" />
  </view>
</template>

<script setup lang="ts">
import { computed, getCurrentInstance, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { onResize, onShow } from "@dcloudio/uni-app";
import AppIcon from "@/components/AppIcon.vue";
import AppLogo from "@/components/AppLogo.vue";
import AppButton from "@/components/AppButton.vue";
import ExtractProgress from "@/components/ExtractProgress.vue";
import { getErrorMessage } from "@/api/errors";
import { useAppStore } from "@/stores/app";
import { useTaskStore } from "@/stores/task";
import { useUserStore } from "@/stores/user";
import { collapsedCount } from "@/utils/wrap";
import { getStatusBarHeight } from "@/utils/system";
import { readClipboard } from "@/utils/clipboard";
import { extractUrl } from "@/utils/validate";
import { detailOf } from "@/utils/event";
import { toast, toastError } from "@/utils/feedback";
import type { Task } from "@/types";

/** 平台标签之间留的空隙，排版和计算共用这一个值 */
const PLATFORM_GAP = 6;
/** 平台标签最多排两行，放不下的收进“展开更多” */
const MAX_PLATFORM_ROWS = 2;
const PLATFORM_MORE_LABEL = "展开更多";

const appStore = useAppStore();
const taskStore = useTaskStore();
const userStore = useUserStore();
const statusBarHeight = getStatusBarHeight();

const appName = computed(() => appStore.config.appName);
const placeholder = computed(() => appStore.config.link.placeholder);
const platforms = computed(() => appStore.config.link.platforms);
const text = ref("");
const error = ref("");
const submitting = ref(false);

/* 支持的平台：最多两行，放不下的收进“展开更多” */
const platformsExpanded = ref(false);
/** 折叠时显示几个；null 表示还没量过标签宽度 */
const platformLimit = ref<number | null>(null);
const platformStyle = { gap: `${PLATFORM_GAP}px` };

/** 量完宽度之前先不显示，免得先多出一行再缩回去 */
const platformsReady = computed(() => platformLimit.value !== null);
const platformsFoldable = computed(
  () => platformLimit.value !== null && platformLimit.value < platforms.value.length
);
const shownPlatforms = computed(() => {
  const limit = platformLimit.value;
  if (limit === null || platformsExpanded.value || limit >= platforms.value.length) {
    return platforms.value;
  }
  return platforms.value.slice(0, limit);
});

const instance = getCurrentInstance();

/** 量出每个标签的宽度和可用宽度，算出两行能放下几个 */
function measurePlatforms(): void {
  if (!instance) return;
  const query = uni.createSelectorQuery().in(instance.proxy);
  query.select(".platforms__row").boundingClientRect();
  query.selectAll(".platforms__ruler .platforms__chip").boundingClientRect();
  query.exec((result) => {
    const row = result[0] as UniApp.NodeInfo | null;
    const chips = ((result[1] as UniApp.NodeInfo[]) || []).slice();
    // 最后一个量的是“展开更多”
    const more = chips.pop();
    if (!row || !row.width || !more || chips.length !== platforms.value.length) return;
    const limit = collapsedCount(
      chips.map((item) => item.width || 0),
      row.width,
      PLATFORM_GAP,
      MAX_PLATFORM_ROWS,
      more.width || 0
    );
    // 窗口变宽后可能全部放得下，“展开”状态就没有意义了
    if (limit >= platforms.value.length) platformsExpanded.value = false;
    platformLimit.value = limit;
  });
}

onMounted(() => nextTick(measurePlatforms));
onResize(measurePlatforms);
watch(platforms, () => nextTick(measurePlatforms));

// #ifdef H5
window.addEventListener("resize", measurePlatforms);
onUnmounted(() => window.removeEventListener("resize", measurePlatforms));
// #endif

/** 识别进度弹窗：一次只处理这一个作品 */
const progressOpen = ref(false);
const progressTaskId = ref("");

onShow(() => {
  checkClipboard();
});

/** 剪贴板里有新链接时直接填入，不弹窗打断 */
async function checkClipboard(): Promise<void> {
  if (!userStore.settings.clipboardDetect || text.value.trim()) return;
  try {
    const value = await readClipboard(true);
    if (extractUrl(value)) text.value = value;
  } catch {
    // 读不到剪贴板时静默跳过
  }
}

function onInput(event: unknown): void {
  text.value = detailOf<{ value: string }>(event).value;
  if (error.value) error.value = "";
}

function clear(): void {
  text.value = "";
  error.value = "";
}

async function paste(): Promise<void> {
  try {
    const value = await readClipboard();
    if (!value.trim()) {
      toast("剪贴板是空的，请先复制链接");
      return;
    }
    text.value = value.trim();
    error.value = extractUrl(text.value) ? "" : "剪贴板内容里没有识别到链接";
  } catch {
    toastError("读取剪贴板失败，请长按输入框手动粘贴");
  }
}

async function submit(): Promise<void> {
  if (submitting.value || progressOpen.value) return;
  if (!text.value.trim()) {
    error.value = "请先粘贴分享链接";
    return;
  }
  const url = extractUrl(text.value);
  if (!url) {
    error.value = "没有识别到链接，请检查后重试";
    return;
  }
  error.value = "";
  submitting.value = true;
  try {
    const task = await taskStore.startLinkTask(text.value.trim());
    runTask(task.id);
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    submitting.value = false;
  }
}

function runTask(id: string): void {
  progressTaskId.value = id;
  progressOpen.value = true;
}

/** 提取完成：清空输入，进入结果页 */
function onDone(task: Task): void {
  progressOpen.value = false;
  text.value = "";
  uni.navigateTo({ url: `/pages/task/result?id=${encodeURIComponent(task.id)}` });
}
</script>

<style scoped>
.home {
  min-height: 100vh;
  background: var(--bg);
}

/* 品牌头图 */
.hero {
  position: relative;
  padding: 0 20px 52px;
  overflow: hidden;
  background: var(--brand-gradient);
}

.hero__ring {
  position: absolute;
  border: 28px solid rgba(255, 255, 255, 0.07);
  border-radius: 50%;
}

.hero__ring--1 {
  top: -96px;
  right: -72px;
  width: 260px;
  height: 260px;
}

.hero__ring--2 {
  top: 32px;
  right: -40px;
  width: 132px;
  height: 132px;
  border-width: 18px;
  border-color: rgba(255, 255, 255, 0.06);
}

.hero__brand {
  position: relative;
  display: flex;
  align-items: center;
}

.hero__name {
  margin-left: 10px;
  font-size: var(--font-title);
  font-weight: 600;
  color: #ffffff;
  letter-spacing: 0.5px;
}

.hero__copy {
  position: relative;
  margin-top: 22px;
}

.hero__title {
  display: block;
  font-size: 28px;
  font-weight: 700;
  line-height: 38px;
  color: #ffffff;
  letter-spacing: 0.5px;
  white-space: pre-line;
}

.hero__slogan {
  display: block;
  margin-top: 8px;
  font-size: var(--font-caption);
  line-height: 20px;
  color: rgba(255, 255, 255, 0.82);
}

.home__body {
  position: relative;
  padding: 0 16px calc(var(--window-bottom, 0px) + 24px);
}

/* 单一主操作区 */
.composer {
  position: relative;
  margin-top: -32px;
  padding: 16px;
  border-radius: var(--radius-xl);
  background: var(--card);
  box-shadow: 0 12px 32px rgba(31, 35, 64, 0.1);
}

.composer__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.composer__title {
  font-size: var(--font-title);
  font-weight: 600;
  color: var(--text-1);
}

.composer__auto {
  font-size: var(--font-note);
  color: var(--text-3);
}

.editor {
  position: relative;
  padding: 12px 14px 10px;
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  background: #F7F8FB;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.editor:focus-within {
  border-color: rgba(95, 96, 238, 0.55);
  box-shadow: 0 0 0 3px rgba(95, 96, 238, 0.08);
}

.editor--error {
  border-color: var(--danger);
  box-shadow: inset 0 0 0 1px var(--danger);
}

.editor__input {
  display: block;
  /* 固定较大尺寸，长内容在框内滚动，页面布局不会跳 */
  width: 100%;
  height: 144px;
  font-size: var(--font-subtitle);
  line-height: 24px;
  color: var(--text-1);
  background: transparent;
  caret-color: var(--brand);
}

/* uni-textarea 默认是白底，这里让它和输入区融成一块 */
.editor__input :deep(.uni-textarea-wrapper) {
  height: 144px;
  overflow: hidden;
}

/* 超过固定高度后，由原生输入框内部滚动 */
.editor__input :deep(.uni-textarea-textarea) {
  height: 144px;
  overflow-y: auto !important;
}

.editor__foot {
  display: flex;
  align-items: center;
  min-height: 20px;
  margin-top: 6px;
}

.editor__hint {
  flex: 1;
  min-width: 0;
  font-size: var(--font-note);
  color: var(--text-3);
}

.editor__error {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--danger-text);
}

.editor__tools {
  display: flex;
  align-items: center;
  flex: none;
}

.editor__clear {
  padding: 2px 0 2px 10px;
  font-size: 12px;
  line-height: 18px;
  color: var(--text-3);
}

.editor__clear--hover {
  opacity: 0.6;
}

.editor__count {
  margin-left: 10px;
  font-size: var(--font-note);
  color: var(--text-3);
}

.parse-note {
  display: flex;
  align-items: flex-start;
  margin-top: 10px;
  padding: 9px 10px;
  border-radius: var(--radius-sm);
  background: var(--fill);
}

.parse-note__text {
  flex: 1;
  min-width: 0;
  margin-left: 6px;
  font-size: var(--font-note);
  line-height: 18px;
  color: var(--text-2);
}

.flow {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 12px;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  background: var(--card);
}

.flow__step {
  display: flex;
  align-items: center;
  min-width: 0;
}

.flow__num {
  margin-right: 5px;
  font-size: 11px;
  font-weight: 700;
  color: var(--brand);
}

.flow__label {
  font-size: var(--font-note);
  color: var(--text-2);
  white-space: nowrap;
}

/* 支持的平台：最多两行，放不下的收进“展开更多” */
.platforms {
  position: relative;
  margin-top: 12px;
  /* 量宽度用的隐藏标签比屏幕宽，不能让它把页面撑出横向滚动 */
  overflow: hidden;
}

.platforms__row {
  display: flex;
  flex-wrap: wrap;
  /* 量宽度之前先占住两行的高度，下面的按钮不会跳 */
  min-height: 50px;
}

.platforms__row--pending {
  visibility: hidden;
}

.platforms__ruler {
  position: absolute;
  top: 0;
  left: 0;
  display: flex;
  visibility: hidden;
  pointer-events: none;
  white-space: nowrap;
}

.platforms__chip {
  padding: 3px 9px;
  border-radius: 6px;
  background: var(--fill);
  font-size: var(--font-note);
  line-height: 16px;
  color: var(--text-2);
  white-space: nowrap;
  flex: none;
}

.platforms__chip--more {
  color: var(--brand-deep);
}

.platforms__chip--hover {
  opacity: 0.75;
}

.actions {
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
