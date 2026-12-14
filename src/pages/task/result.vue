<template>
  <view class="page result" :class="{ 'page--bar': !!result }">
    <AppNavbar title="作品内容" back>
      <template #right>
        <view class="nav-btn" hover-class="nav-btn--hover" @tap="moreOpen = true">
          <AppIcon name="ellipsis" :size="22" color="text-1" :stroke-width="2" />
        </view>
      </template>
    </AppNavbar>

    <view v-if="loading" class="skeleton">
      <view v-for="n in 5" :key="n" class="skeleton__line" :class="n % 3 === 0 ? 'skeleton__line--short' : ''" />
    </view>

    <EmptyState
      v-else-if="loadError"
      icon="circle-alert"
      tone="danger"
      title="加载失败"
      :desc="loadError"
    >
      <AppButton size="small" type="secondary" text="重新加载" @click="load" />
    </EmptyState>

    <template v-else-if="result">
      <view class="source">
        <view class="source__tile" :style="{ background: meta.soft }">
          <AppIcon :name="meta.icon" :size="22" :color="meta.color" :stroke-width="1.9" />
        </view>
        <view class="source__body">
          <text class="source__title">{{ result.task.title }}</text>
          <text class="source__meta">{{ metaLine }}</text>
        </view>
      </view>

      <view v-if="detail && detail.description" class="paper desc">
        <text class="paper__label">{{ isMusic ? "歌词" : "简介" }}</text>
        <text
          class="desc__text"
          :class="{ 'desc__text--clamp': !descOpen }"
          user-select
          @tap="descOpen = !descOpen"
        >{{ detail.description }}</text>
      </view>

      <view v-if="detail && detail.tags.length" class="tags">
        <text v-for="tag in detail.tags" :key="tag" class="tags__chip">#{{ tag }}</text>
      </view>

      <!-- 一个作品包含多段独立视频时，逐段展示，不拼接 -->
      <view v-if="isMultiVideo" class="asset-list">
        <view class="asset-list__head">
          <text class="asset-list__title">作品资源</text>
          <text class="asset-list__count num">{{ videoCount }} 个视频</text>
        </view>
        <view v-for="(asset, index) in assets" :key="asset.id" class="asset">
          <view class="asset__thumb" hover-class="asset__thumb--hover" @tap="openPreview(asset)">
            <AppIcon name="file-video-camera" :size="24" color="text-2" :stroke-width="1.7" />
            <view class="asset__play">
              <AppIcon name="play" :size="12" color="#FFFFFF" :stroke-width="2.4" />
            </view>
            <text class="asset__index num">{{ index + 1 }}</text>
          </view>
          <view class="asset__body">
            <text class="asset__title">{{ asset.title }}</text>
            <text class="asset__meta num">{{ formatClock(asset.durationSec || 0) }} · {{ asset.quality }} · {{ formatBytes(asset.size) }}</text>
          </view>
          <view class="asset__actions">
            <text class="asset__action" @tap="saveAsset(asset)">保存</text>
            <text class="asset__action asset__action--brand" @tap="openClip(asset)">片段</text>
          </view>
        </view>
        <text class="asset-list__note">每个视频独立保存，不会拼接成一段</text>
      </view>

      <!-- 视频 -->
      <view v-if="kind === 'video' && !isMultiVideo" class="media">
        <view class="media__frame" :class="{ 'media__frame--vertical': vertical }" @tap="openPreview(mediaAsset)">
          <text v-if="mediaInfo" class="media__badge num">{{ mediaInfo.quality }}</text>
          <view class="media__play">
            <AppIcon name="play" :size="28" color="#FFFFFF" :stroke-width="2" />
          </view>
          <text class="media__time num">{{ clock }}</text>
        </view>
        <view class="media__tools">
          <text class="media__clip" @tap="openClip(mediaAsset)">选择片段</text>
          <text class="media__duration num">完整时长 {{ clock }}</text>
        </view>
      </view>

      <!-- 音频 -->
      <view v-else-if="kind === 'audio'" class="media">
        <view class="media__audio">
          <view class="media__cover" :style="{ background: meta.soft }">
            <AppIcon name="file-music" :size="24" :color="meta.color" :stroke-width="1.8" />
          </view>
          <view class="media__wave">
            <view
              v-for="n in 30"
              :key="n"
              class="media__bar"
              :style="{ height: waveHeight(n) + 'px' }"
            />
          </view>
          <text class="media__length num">{{ clock }}</text>
        </view>
      </view>

      <!-- 图集：可以只保存其中的几张 -->
      <view v-else-if="kind === 'images'" class="gallery">
        <view class="gallery__head">
          <text class="gallery__title">选择要保存的图片</text>
          <view class="gallery__tools">
            <text class="gallery__preview" @tap="openImagePreview">预览</text>
            <text class="gallery__count num">已选 {{ selectedImages.size }}/{{ imageCount }}</text>
          </view>
        </view>
        <view class="grid">
          <view
            v-for="n in imageCount"
            :key="n"
            class="grid__tile"
            :class="{ 'grid__tile--selected': selectedImages.has(n) }"
            @tap="toggleImage(n)"
          >
            <view class="grid__icon">
              <AppIcon name="image" :size="22" color="#B9BCC7" :stroke-width="1.6" />
            </view>
            <text class="grid__index num">{{ n }}</text>
            <view class="grid__check">
              <AppIcon v-if="selectedImages.has(n)" name="check" :size="13" color="#FFFFFF" :stroke-width="2.6" />
            </view>
          </view>
        </view>
      </view>

      <!-- 文字 -->
      <template v-else-if="kind === 'text'">
        <view v-if="views.length > 1" class="result__tabs">
          <Segmented v-model="view" :options="views" />
        </view>

        <view class="paper">
          <view v-for="(item, index) in result.paragraphs" :key="item.id" class="para">
            <view v-if="view !== 'text' && hasTime" class="para__head">
              <text class="para__time num">{{ formatMs(item.startMs || 0) }}</text>
              <text v-if="view === 'srt'" class="para__range num">→ {{ formatMs(item.endMs || 0) }}</text>
              <text v-if="item.speaker && view === 'timestamp'" class="para__speaker">{{ item.speaker }}</text>
            </view>
            <view class="para__row">
              <text v-if="view === 'srt'" class="para__index num">{{ index + 1 }}</text>
              <text class="para__text" user-select>{{ item.text }}</text>
            </view>
          </view>
          <view v-if="!result.paragraphs.length" class="paper__empty">
            <text class="paper__empty-text">没有识别到文字</text>
            <text class="paper__empty-desc">这段内容可能没有人声，或只有背景音乐</text>
          </view>
        </view>
      </template>

      <view v-if="fileLine" class="file">
        <AppIcon :name="fileIcon" :size="18" color="text-2" :stroke-width="1.8" />
        <text class="file__text">{{ fileLine }}</text>
        <view v-if="kind !== 'text'" class="file__state">
          <AppIcon name="circle-check" :size="16" color="success" :stroke-width="2" />
          <text class="file__state-text">已就绪</text>
        </view>
      </view>
    </template>

    <template v-if="result">
      <view class="bottom-bar">
        <view class="bottom-bar__side">
          <AppButton
            type="secondary"
            block
            :icon="secondaryIcon"
            :text="secondaryLabel"
            :loading="transcribing"
            @click="onSecondary"
          />
        </view>
        <view class="bottom-bar__main">
          <AppButton
            type="primary"
            block
            :icon="primaryIcon"
            :text="primaryLabel"
            :loading="saving"
            @click="onPrimary"
          />
        </view>
      </view>

      <AppSheet v-model="previewOpen" :title="previewAsset ? previewAsset.title : '图片预览'" fullscreen>
        <view v-if="previewAsset" class="preview">
          <view class="preview__screen" :class="{ 'preview__screen--vertical': previewVertical }">
            <view class="preview__art">
              <AppIcon name="file-video-camera" :size="34" color="#FFFFFF" :stroke-width="1.5" />
            </view>
            <view class="preview__play" @tap="togglePreviewPlay">
              <AppIcon v-if="!previewPlaying" name="play" :size="30" color="#FFFFFF" :stroke-width="2" />
              <view v-else class="preview__pause"><view /><view /></view>
            </view>
            <text class="preview__time num">{{ formatClock(previewSec) }} / {{ formatClock(previewAsset.durationSec || 0) }}</text>
          </view>
          <view class="preview__bar">
            <text>预览模式</text>
            <text class="num">{{ previewAsset.quality }} · {{ formatClock(previewAsset.durationSec || 0) }}</text>
          </view>
        </view>

        <view v-else class="preview">
          <view class="preview__image">
            <AppIcon name="image" :size="42" color="#B9BCC7" :stroke-width="1.4" />
            <text class="preview__image-index num">{{ previewImageNumber }} / {{ previewImageIds.length }}</text>
          </view>
          <view class="preview__nav">
            <text class="preview__nav-btn" @tap="previousImage">上一张</text>
            <text class="preview__nav-btn" @tap="nextImage">下一张</text>
          </view>
          <view class="preview__thumbs">
            <view
              v-for="id in previewImageIds"
              :key="id"
              class="preview__thumb"
              :class="{ 'preview__thumb--active': id === previewImageNumber }"
              @tap="previewImagePos = previewImageIds.indexOf(id)"
            >{{ id }}</view>
          </view>
        </view>
      </AppSheet>

      <AppSheet v-model="clipOpen" title="选择视频片段">
        <view v-if="clipAsset" class="clip">
          <view class="clip__screen" :class="{ 'clip__screen--vertical': clipAsset.ratio && clipAsset.ratio < 1 }">
            <view class="clip__screen-art">
              <AppIcon name="file-video-camera" :size="32" color="#FFFFFF" :stroke-width="1.5" />
            </view>
            <view class="clip__screen-play" @tap="toggleClipPlay">
              <AppIcon v-if="!clipPlaying" name="play" :size="28" color="#FFFFFF" :stroke-width="2" />
              <view v-else class="preview__pause"><view /><view /></view>
            </view>
            <text class="clip__screen-time num">{{ formatClock(clipPreviewSec) }} / {{ formatClock(clipDuration) }}</text>
          </view>
          <view class="clip__toolbar">
            <text class="clip__name">{{ clipAsset.title }}</text>
            <text class="clip__mode">预览模式</text>
          </view>
          <view class="clip__timeline" @touchmove.stop.prevent="onTimelineTouchMove" @touchend.stop="endTimelineDrag" @touchcancel.stop="endTimelineDrag" @mousemove.stop="onTimelineMouseMove" @mouseup.stop="endTimelineDrag" @mouseleave.stop="endTimelineDrag">
            <view class="clip__filmstrip">
              <view v-for="n in 10" :key="n" class="clip__frame" :style="{ opacity: 0.62 + (n % 3) * 0.12 }" />
            </view>
            <view class="clip__range" :style="{ left: clipStartPct + '%', width: clipRangeWidth + '%' }">
              <view class="clip__handle clip__handle--left" @touchstart.stop.prevent="onHandleTouch($event, 'start')" @mousedown.stop="onHandleMouse($event, 'start')">
                <view class="clip__handle-line" />
              </view>
              <view class="clip__handle clip__handle--right" @touchstart.stop.prevent="onHandleTouch($event, 'end')" @mousedown.stop="onHandleMouse($event, 'end')">
                <view class="clip__handle-line" />
              </view>
            </view>
            <view class="clip__playhead" :style="{ left: clipPlayheadPct + '%' }" />
          </view>
          <view class="clip__times">
            <text class="num">入点 {{ formatClock(clipStart) }}</text>
            <text class="num">出点 {{ formatClock(clipEnd) }}</text>
          </view>
          <view class="clip__summary">
            <text>已选择 {{ formatClock(Math.max(0, clipEnd - clipStart)) }} 片段</text>
            <text class="num">总时长 {{ formatClock(clipDuration) }}</text>
          </view>
          <AppButton type="primary" block text="保存片段" @click="saveClip" />
        </view>
      </AppSheet>

      <AppSheet v-model="transcribeOpen" title="转写文字">
        <view v-if="transcribeTask" class="transcribe">
          <view class="transcribe__icon">
            <AppIcon name="audio-lines" :size="30" color="brand-deep" :stroke-width="1.8" />
          </view>
          <text class="transcribe__title">{{ transcribeStatusText }}</text>
          <text v-if="transcribeTask.transcribeStatus === 'processing'" class="transcribe__desc">
            正在处理第 {{ transcribeTask.transcribeProgress || 0 }}%，可以离开页面
          </text>
          <progress
            v-if="transcribeTask.transcribeStatus === 'processing'"
            :percent="transcribeTask.transcribeProgress || 0"
            activeColor="#5F60EE"
            backgroundColor="#E5E7EF"
            stroke-width="6"
          />
          <text v-if="transcribeTask.transcribeFailReason" class="transcribe__error">
            {{ transcribeTask.transcribeFailReason }}
          </text>
          <AppButton
            v-if="transcribeTask.transcribeStatus === 'failed'"
            type="primary"
            block
            text="重试转写"
            @click="retryTranscription"
          />
          <AppButton
            v-else
            type="secondary"
            block
            :text="transcribeTask.transcribeStatus === 'completed' ? '查看文稿' : '后台继续'"
            @click="transcribeOpen = false"
          />
        </view>
      </AppSheet>

      <AppSheet v-model="exportOpen" title="导出为">
        <view class="menu">
          <view
            v-for="item in exportOptions"
            :key="item.value"
            class="menu__item"
            hover-class="menu__item--hover"
            @tap="doExport(item.value)"
          >
            <view class="menu__icon">
              <AppIcon :name="item.icon" :size="20" color="text-2" :stroke-width="1.8" />
            </view>
            <text class="menu__label">{{ item.label }}</text>
            <AppIcon name="chevron-right" :size="18" color="text-4" :stroke-width="2" />
          </view>
        </view>
      </AppSheet>

      <AppSheet v-model="moreOpen" title="更多操作">
        <view class="menu">
          <view
            v-for="item in moreItems"
            :key="item.label"
            class="menu__item"
            hover-class="menu__item--hover"
            @tap="item.run"
          >
            <view class="menu__icon">
              <AppIcon :name="item.icon" :size="20" :color="item.danger ? 'danger' : 'text-2'" :stroke-width="1.8" />
            </view>
            <text class="menu__label" :class="{ 'menu__label--danger': item.danger }">{{ item.label }}</text>
            <AppIcon v-if="!item.danger" name="chevron-right" :size="18" color="text-4" :stroke-width="2" />
          </view>
        </view>
      </AppSheet>
    </template>
  </view>
</template>

<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch } from "vue";
import { Capacitor } from "@capacitor/core";
import { onLoad } from "@dcloudio/uni-app";
import AppIcon from "@/components/AppIcon.vue";
import AppNavbar from "@/components/AppNavbar.vue";
import AppButton from "@/components/AppButton.vue";
import AppSheet from "@/components/AppSheet.vue";
import EmptyState from "@/components/EmptyState.vue";
import Segmented from "@/components/Segmented.vue";
import type { SegmentOption } from "@/components/Segmented.vue";
import { deleteTask, getExportUrl, getTask, getTaskResult } from "@/api/task";
import { startTranscription } from "@/api/transcription";
import { saveMedia, extractAudio as extractAudioNative, openImagePreview as openImagePreviewNative, openMediaClip, openMediaPreview } from "@/api/media";
import { exportDocument } from "@/api/export";
import { getErrorMessage } from "@/api/errors";
import {
  extractKindOfTask,
  extractMeta,
  taskSourceText,
} from "@/utils/taskMeta";
import { formatBytes, formatClock, formatCount, formatMs, formatRelativeTime } from "@/utils/format";
import { writeClipboard } from "@/utils/clipboard";
import { downloadAndOpen } from "@/utils/file";
import { confirmDialog, toast, toastError, toastSuccess } from "@/utils/feedback";
import type { IconName } from "@/components/icons";
import type { ExportFormat, ExtractKind, MediaAsset, Task, TaskResult } from "@/types";

const id = ref("");
const loading = ref(true);
const loadError = ref("");
const saving = ref(false);
const extractingAudio = ref(false);
const transcribeOpen = ref(false);
const transcribing = ref(false);
const transcribeTask = ref<Task | null>(null);
let transcribeTimer: ReturnType<typeof setInterval> | null = null;
const result = ref<TaskResult | null>(null);
const view = ref("text");
const exportOpen = ref(false);
const moreOpen = ref(false);
const descOpen = ref(false);
const selectedImages = ref<Set<number>>(new Set());
const clipOpen = ref(false);
const clipAsset = ref<MediaAsset | null>(null);
const clipStart = ref(0);
const clipEnd = ref(0);
const clipPreviewSec = ref(0);
const clipPlaying = ref(false);
const dragHandle = ref<"start" | "end" | null>(null);
const timelineRect = ref({ left: 0, width: 0 });
const previewOpen = ref(false);
const previewAsset = ref<MediaAsset | null>(null);
const previewSec = ref(0);
const previewPlaying = ref(false);
const previewImagePos = ref(0);
let clipTimer: ReturnType<typeof setInterval> | null = null;
let previewTimer: ReturnType<typeof setInterval> | null = null;

const detail = computed(() => result.value?.detail);
const assets = computed(() => detail.value?.assets ?? []);
const mediaAsset = computed(() => assets.value[0]);
const meta = computed(() =>
  extractMeta(result.value?.task ?? { source: "link_video" })
);
const kind = computed<ExtractKind>(() => {
  const extracted = extractKindOfTask(result.value?.task ?? { source: "link_video" });
  if (extracted !== "all") return extracted;
  if (detail.value?.assets?.length) return detail.value.assets[0].kind;
  if (detail.value?.imageCount) return "images";
  return "text";
});
const isArticle = computed(() => result.value?.task.source === "link_article");
const isMusic = computed(() => /汽水音乐|网易云音乐/.test(sourceText.value));
const mediaInfo = computed(() => {
  if (detail.value?.media) return detail.value.media;
  const asset = mediaAsset.value;
  return asset?.kind === "video"
    ? { quality: asset.quality, size: asset.size, ratio: asset.ratio }
    : undefined;
});
const isMultiVideo = computed(
  () => assets.value.filter((asset) => asset.kind === "video").length > 1
);
const videoCount = computed(() => assets.value.filter((asset) => asset.kind === "video").length);
/** 竖屏视频（宽高比小于 1）不裁成横屏 */
const vertical = computed(() => Boolean(mediaInfo.value?.ratio && mediaInfo.value.ratio < 1));
const imageCount = computed(() => detail.value?.imageCount || result.value?.task.pageCount || 0);
const clock = computed(() => formatClock(result.value?.task.durationSec || 0));
const clipDuration = computed(() => clipAsset.value?.durationSec || 0);
const clipStartPct = computed(() => (clipDuration.value ? (clipStart.value / clipDuration.value) * 100 : 0));
const clipRangeWidth = computed(() =>
  clipDuration.value ? ((clipEnd.value - clipStart.value) / clipDuration.value) * 100 : 0
);
const clipPlayheadPct = computed(() =>
  clipDuration.value ? (clipPreviewSec.value / clipDuration.value) * 100 : 0
);
const previewVertical = computed(() => Boolean(previewAsset.value?.ratio && previewAsset.value.ratio < 1));
const previewImageIds = computed(() =>
  Array.from(selectedImages.value).sort((a, b) => a - b)
);
const previewImageNumber = computed(() => previewImageIds.value[previewImagePos.value] || 0);

const primaryLabel = computed(() => {
  switch (kind.value) {
    case "video":
      return isMultiVideo.value ? "保存全部视频" : "保存到相册";
    case "audio":
      return "保存音频";
    case "images":
      return selectedImages.value.size ? `保存所选 (${selectedImages.value.size})` : "保存全部";
    default:
      return isArticle.value ? "复制正文" : "复制文字";
  }
});
const primaryIcon = computed<IconName>(() => (kind.value === "text" ? "copy" : "download"));
const secondaryLabel = computed(() => {
  if (transcribing.value) return "转写中…";
  switch (kind.value) {
    case "text":
      return "导出";
    case "images":
      return selectedImages.value.size === imageCount.value ? "取消全选" : "全选";
    default:
      return "转写文字";
  }
});
const secondaryIcon = computed<IconName>(() => {
  if (kind.value === "text") return "file-text";
  if (kind.value === "images") return "check-check";
  return "sparkles";
});

const hasTime = computed(() =>
  Boolean(result.value?.paragraphs.some((item) => item.startMs !== undefined))
);
const transcribeStatusText = computed(() => {
  const task = transcribeTask.value;
  if (!task) return "准备转写";
  if (task.transcribeStatus === "completed") {
    return result.value?.paragraphs.length ? "转写完成" : "没有识别到文字";
  }
  if (task.transcribeStatus === "failed") return "转写失败";
  return task.transcribeProgress && task.transcribeProgress >= 40 ? "正在转写…" : "正在下载并提取音轨…";
});

const views = computed<SegmentOption[]>(() =>
  hasTime.value
    ? [
        { label: "文稿", value: "text" },
        { label: "时间戳", value: "timestamp" },
        { label: "字幕", value: "srt" },
      ]
    : [{ label: "文稿", value: "text" }]
);

interface ExportOption {
  label: string;
  value: ExportFormat;
  icon: IconName;
}

const exportOptions = computed<ExportOption[]>(() => {
  const options: ExportOption[] = [
    { label: "TXT 纯文本", value: "txt", icon: "file-text" },
    { label: "Word 文档", value: "docx", icon: "file" },
  ];
  if (hasTime.value) options.push({ label: "SRT 字幕", value: "srt", icon: "captions" });
  return options;
});

/** 声纹高度：按位置取固定的伪随机值，避免每次渲染跳动 */
function waveHeight(n: number): number {
  return Math.round(8 + Math.abs(Math.sin(n * 1.7) * Math.cos(n * 0.6)) * 24);
}

/** 文件信息行 */
const fileLine = computed(() => {
  const task = result.value?.task;
  if (!task) return "";
  const info = mediaInfo.value;
  switch (kind.value) {
    case "video":
      if (isMultiVideo.value) return `${videoCount.value} 个独立视频 · 原画质`;
      return info ? `MP4 · ${info.quality} · ${formatBytes(info.size)}` : "";
    case "audio":
      return info ? `MP3 · ${info.quality} · ${formatBytes(info.size)}` : "";
    case "images":
      return `${imageCount.value} 张图片 · 原图`;
    default:
      return task.wordCount
        ? `${formatCount(task.wordCount)} 字 · ${hasTime.value ? "含时间戳" : "纯文本"}`
        : "";
  }
});

const fileIcon = computed<IconName>(() => {
  switch (kind.value) {
    case "video":
      return "file-video-camera";
    case "audio":
      return "file-music";
    case "images":
      return "images";
    default:
      return "file-text";
  }
});

/** 来源说明：抖音 · 视频 · 01:12 · 今天 14:20 */
const sourceText = computed(() => (result.value?.task ? taskSourceText(result.value.task) : ""));

const metaLine = computed(() => {
  const task = result.value?.task;
  if (!task) return "";
  const parts = [sourceText.value];
  if (isMultiVideo.value) parts.push(`${videoCount.value} 个视频`);
  if (task.durationSec && kind.value !== "video" && kind.value !== "audio") parts.push(formatClock(task.durationSec));
  if (task.pageCount && kind.value !== "images") parts.push(`${task.pageCount} 张`);
  parts.push(formatRelativeTime(task.createdAt));
  return parts.join(" · ");
});

/** 更多操作随结果类型变化 */
const moreItems = computed<Array<{ label: string; icon: IconName; danger?: boolean; run: () => void }>>(() => {
  const items: Array<{ label: string; icon: IconName; danger?: boolean; run: () => void }> = [];
  const description = detail.value?.description || "";
  if (kind.value === "video") {
    items.push({
      label: "提取音频",
      icon: "audio-lines",
      run: () => extractAudio(mediaAsset.value),
    });
    items.push({
      label: "选择片段",
      icon: "file-play",
      run: () => openClip(mediaAsset.value),
    });
  }
  if (kind.value === "text") {
    items.push({ label: "导出文稿", icon: "file-text", run: openExport });
  }
  if (description && kind.value !== "text") {
    items.push({
      label: isMusic.value ? "复制歌词" : "复制简介",
      icon: "copy",
      run: () => copyText(description, "已复制"),
    });
  }
  if (detail.value?.tags.length) {
    items.push({
      label: "复制标签",
      icon: "copy",
      run: () => copyText(detail.value?.tags.map((tag) => `#${tag}`).join(" ") || "", "已复制标签"),
    });
  }
  items.push({ label: "删除这条记录", icon: "trash-2", danger: true, run: remove });
  return items;
});

onLoad((options) => {
  id.value = options?.id ?? "";
  load();
});

async function load(): Promise<void> {
  if (!id.value) {
    loading.value = false;
    loadError.value = "缺少任务编号";
    return;
  }
  loading.value = true;
  loadError.value = "";
  try {
    result.value = await getTaskResult(id.value);
    resetImageSelection();
  } catch (error) {
    loadError.value = getErrorMessage(error);
  } finally {
    loading.value = false;
  }
}

function leave(): void {
  const pages = getCurrentPages();
  if (pages.length > 1) {
    uni.navigateBack();
  } else {
    uni.switchTab({ url: "/pages/home/index" });
  }
}

async function copyText(content: string, doneText = "已复制"): Promise<void> {
  try {
    await writeClipboard(content);
    toastSuccess(doneText);
  } catch {
    toastError("复制失败，请长按文字手动复制");
  }
}

function resetImageSelection(): void {
  const count = result.value?.detail?.imageCount || result.value?.task.pageCount || 0;
  selectedImages.value = new Set(Array.from({ length: count }, (_, index) => index + 1));
}

function toggleImage(index: number): void {
  const next = new Set(selectedImages.value);
  if (next.has(index)) next.delete(index);
  else next.add(index);
  selectedImages.value = next;
}

function toggleAllImages(): void {
  selectedImages.value =
    selectedImages.value.size === imageCount.value
      ? new Set()
      : new Set(Array.from({ length: imageCount.value }, (_, index) => index + 1));
}

function openClip(asset?: MediaAsset): void {
  if (!asset) return;
  stopClip();
  moreOpen.value = false;
  if (Capacitor.isNativePlatform()) {
    void openMediaClip({ taskId: id.value, assetId: asset.id }).catch((error) => {
      toastError(getErrorMessage(error));
    });
    return;
  }
  clipAsset.value = asset;
  clipStart.value = 0;
  clipEnd.value = asset.durationSec || 0;
  clipPreviewSec.value = 0;
  clipPlaying.value = false;
  dragHandle.value = null;
  clipOpen.value = true;
  nextTick(measureClipTimeline);
}

function measureClipTimeline(): void {
  // 时间轴在 AppSheet 的插槽里，按页面组件作用域查询会漏掉子组件内容
  const query = uni.createSelectorQuery();
  query.select(".clip__timeline").boundingClientRect();
  query.exec((result) => {
    const rect = result[0] as UniApp.NodeInfo | null;
    if (rect?.width) timelineRect.value = { left: rect.left || 0, width: rect.width };
  });
}

function onHandleTouch(event: unknown, handle: "start" | "end"): void {
  dragHandle.value = handle;
  const touchEvent = event as {
    touches?: Array<{ clientX: number }>;
    changedTouches?: Array<{ clientX: number }>;
  };
  const touch = touchEvent.touches?.[0] || touchEvent.changedTouches?.[0];
  if (touch) updateHandleFromClientX(touch.clientX);
}

function onHandleMouse(event: unknown, handle: "start" | "end"): void {
  dragHandle.value = handle;
  updateHandleFromClientX((event as MouseEvent).clientX);
}

function onTimelineTouchMove(event: unknown): void {
  if (!dragHandle.value) return;
  const touchEvent = event as { touches?: Array<{ clientX: number }> };
  const touch = touchEvent.touches?.[0];
  if (touch) updateHandleFromClientX(touch.clientX);
}

function onTimelineMouseMove(event: unknown): void {
  if (dragHandle.value) updateHandleFromClientX((event as MouseEvent).clientX);
}

function endTimelineDrag(): void {
  dragHandle.value = null;
}

function updateHandleFromClientX(clientX: number): void {
  if (!clipDuration.value) return;
  if (!timelineRect.value.width) {
    measureClipTimeline();
    return;
  }
  const ratio = Math.min(1, Math.max(0, (clientX - timelineRect.value.left) / timelineRect.value.width));
  const seconds = Math.round(ratio * clipDuration.value);
  if (dragHandle.value === "start") {
    clipStart.value = Math.min(seconds, Math.max(0, clipEnd.value - 1));
    if (clipPreviewSec.value < clipStart.value) clipPreviewSec.value = clipStart.value;
  } else if (dragHandle.value === "end") {
    clipEnd.value = Math.max(seconds, Math.min(clipDuration.value, clipStart.value + 1));
    if (clipPreviewSec.value > clipEnd.value) clipPreviewSec.value = clipEnd.value;
  }
}

function toggleClipPlay(): void {
  if (!clipDuration.value) return;
  if (clipPlaying.value) {
    stopClip();
    return;
  }
  if (clipPreviewSec.value < clipStart.value || clipPreviewSec.value >= clipEnd.value) {
    clipPreviewSec.value = clipStart.value;
  }
  clipPlaying.value = true;
  clipTimer = setInterval(() => {
    clipPreviewSec.value += 1;
    if (clipPreviewSec.value >= clipEnd.value) {
      clipPreviewSec.value = clipEnd.value;
      stopClip();
    }
  }, 500);
}

function stopClip(): void {
  clipPlaying.value = false;
  if (clipTimer) clearInterval(clipTimer);
  clipTimer = null;
}

function openPreview(asset?: MediaAsset): void {
  if (!asset) return;
  stopPreview();
  moreOpen.value = false;
  clipOpen.value = false;
  if (Capacitor.isNativePlatform()) {
    void openMediaPreview({ taskId: id.value, assetId: asset.id }).catch((error) => {
      toastError(getErrorMessage(error));
    });
    return;
  }
  previewAsset.value = asset;
  previewSec.value = 0;
  previewPlaying.value = false;
  previewOpen.value = true;
}

function togglePreviewPlay(): void {
  const duration = previewAsset.value?.durationSec || 0;
  if (!duration) return;
  if (previewPlaying.value) {
    stopPreview();
    return;
  }
  if (previewSec.value >= duration) previewSec.value = 0;
  previewPlaying.value = true;
  previewTimer = setInterval(() => {
    previewSec.value += 1;
    if (previewSec.value >= duration) {
      previewSec.value = duration;
      stopPreview();
    }
  }, 500);
}

function stopPreview(): void {
  previewPlaying.value = false;
  if (previewTimer) clearInterval(previewTimer);
  previewTimer = null;
}

function openImagePreview(): void {
  if (!previewImageIds.value.length) {
    toast("请先选择要预览的图片");
    return;
  }
  if (Capacitor.isNativePlatform()) {
    void openImagePreviewNative({
      taskId: id.value,
      imageIndexes: Array.from(previewImageIds.value),
    }).catch((error) => {
      toastError(getErrorMessage(error));
    });
    return;
  }
  previewAsset.value = null;
  previewImagePos.value = 0;
  previewOpen.value = true;
}

function previousImage(): void {
  if (!previewImageIds.value.length) return;
  previewImagePos.value =
    (previewImagePos.value - 1 + previewImageIds.value.length) % previewImageIds.value.length;
}

function nextImage(): void {
  if (!previewImageIds.value.length) return;
  previewImagePos.value = (previewImagePos.value + 1) % previewImageIds.value.length;
}

watch(clipOpen, (open) => {
  if (open) nextTick(measureClipTimeline);
  else stopClip();
});

watch(previewOpen, (open) => {
  if (!open) stopPreview();
});

onUnmounted(() => {
  stopClip();
  stopPreview();
  stopTranscribePolling();
});

function saveClip(): void {
  const duration = Math.max(0, clipEnd.value - clipStart.value);
  if (!duration) {
    toast("请选择至少 1 秒的片段");
    return;
  }
  pending(`保存 ${formatClock(duration)} 片段`);
}

/** 媒体保存和转写要等接入真实功能 */
function pending(label: string): void {
  moreOpen.value = false;
  clipOpen.value = false;
  previewOpen.value = false;
  toast(`“${label}”将在功能开发阶段接入`);
}

function onPrimary(): void {
  if (!result.value || saving.value) return;
  if (kind.value === "text") {
    copyText(result.value.paragraphs.map((item) => item.text).join("\n"));
    return;
  }
  void saveCurrent();
}

async function extractAudio(asset?: MediaAsset): Promise<void> {
  if (!asset || extractingAudio.value) return;
  extractingAudio.value = true;
  moreOpen.value = false;
  try {
    await extractAudioNative({ taskId: id.value, assetId: asset.id });
    toastSuccess(`音频已保存到 Music/链接提取/`);
  } catch (error) {
    toastError(getErrorMessage(error));
  } finally {
    extractingAudio.value = false;
  }
}

async function startTranscribe(): Promise<void> {
  const asset = mediaAsset.value;
  if (!asset || transcribing.value) return;
  transcribing.value = true;
  transcribeTask.value = null;
  transcribeOpen.value = true;
  try {
    const response = await startTranscription({ taskId: id.value, assetId: asset.id });
    transcribeTask.value = response.task;
    if (response.task.transcribeStatus === "processing") {
      pollTranscription();
    } else {
      transcribing.value = false;
      if (response.task.transcribeStatus === "completed") await load();
    }
  } catch (error) {
    transcribing.value = false;
    toastError(getErrorMessage(error));
  }
}

function pollTranscription(): void {
  stopTranscribePolling();
  transcribeTimer = setInterval(async () => {
    try {
      const response = await getTask(id.value);
      transcribeTask.value = response.task;
      if (response.task.transcribeStatus !== "processing") {
        transcribing.value = false;
        stopTranscribePolling();
        if (response.task.transcribeStatus === "completed") {
          await load();
          toastSuccess(result.value?.paragraphs.length ? "转写完成" : "没有识别到文字");
        }
      }
    } catch (error) {
      transcribing.value = false;
      stopTranscribePolling();
      toastError(getErrorMessage(error));
    }
  }, 1_000);
}

function stopTranscribePolling(): void {
  if (transcribeTimer) clearInterval(transcribeTimer);
  transcribeTimer = null;
}

async function retryTranscription(): Promise<void> {
  transcribeOpen.value = false;
  transcribing.value = false;
  await startTranscribe();
}

async function saveCurrent(): Promise<void> {
  if (!result.value || saving.value) return;
  saving.value = true;
  try {
    const imageIndexes = kind.value === "images"
      ? Array.from(selectedImages.value).sort((a, b) => a - b)
      : [];
    const assetIds = kind.value === "images"
      ? []
      : isMultiVideo.value
        ? assets.value.filter((asset) => asset.kind === "video").map((asset) => asset.id)
        : mediaAsset.value
          ? [mediaAsset.value.id]
          : [];
    const saved = await saveMedia({ taskId: id.value, assetIds, imageIndexes });
    toastSuccess(`已保存 ${saved.saved.length} 个文件到 ${saved.folder}`);
  } catch (error) {
    toastError(getErrorMessage(error));
  } finally {
    saving.value = false;
  }
}

async function saveAsset(asset: MediaAsset): Promise<void> {
  if (saving.value) return;
  saving.value = true;
  try {
    const saved = await saveMedia({ taskId: id.value, assetIds: [asset.id] });
    toastSuccess(`已保存 ${saved.saved.length} 个文件到 ${saved.folder}`);
  } catch (error) {
    toastError(getErrorMessage(error));
  } finally {
    saving.value = false;
  }
}

function onSecondary(): void {
  if (kind.value === "text") {
    exportOpen.value = true;
    return;
  }
  if (kind.value === "images") {
    toggleAllImages();
    return;
  }
  void startTranscribe();
}

function openExport(): void {
  moreOpen.value = false;
  exportOpen.value = true;
}

async function doExport(format: ExportFormat): Promise<void> {
  exportOpen.value = false;
  try {
    if (Capacitor.isNativePlatform()) {
      const file = await exportDocument({ id: id.value, format });
      toastSuccess(`已导出到 Download/链接提取/${file.fileName}`);
      return;
    }
    const { downloadUrl } = await getExportUrl(id.value, format);
    await downloadAndOpen(downloadUrl);
  } catch (error) {
    toastError(getErrorMessage(error));
  }
}

async function remove(): Promise<void> {
  moreOpen.value = false;
  const ok = await confirmDialog({
    content: "删除后无法恢复，确定删除吗？",
    confirmText: "删除",
    danger: true,
  });
  if (!ok) return;
  try {
    await deleteTask(id.value);
    toastSuccess("已删除");
    setTimeout(leave, 600);
  } catch (error) {
    toastError(getErrorMessage(error));
  }
}
</script>

<style scoped>
.result {
  padding-top: 12px;
}

.nav-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  margin-left: -8px;
  border-radius: 50%;
}

.nav-btn--hover {
  background: var(--fill);
}

/* 来源 */
.source {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  border-radius: var(--radius-lg);
  background: var(--card);
}

.source__tile {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: var(--radius-md);
  flex-shrink: 0;
}

.source__body {
  flex: 1;
  min-width: 0;
  margin-left: 12px;
}

.source__title {
  display: block;
  font-size: var(--font-subtitle);
  font-weight: 600;
  line-height: 22px;
  color: var(--text-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.source__meta {
  display: block;
  margin-top: 2px;
  font-size: 13px;
  line-height: 18px;
  color: var(--text-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 卡片 */
.paper {
  margin-top: 12px;
  padding: 16px;
  border-radius: var(--radius-lg);
  background: var(--card);
}

.paper__label {
  display: block;
  margin-bottom: 8px;
  font-size: var(--font-note);
  font-weight: 600;
  color: var(--text-3);
}

.desc__text {
  display: block;
  font-size: var(--font-caption);
  line-height: 1.7;
  color: var(--text-1);
  white-space: pre-line;
  word-break: break-all;
}

.desc__text--clamp {
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  white-space: pre-line;
}

/* 标签 */
.tags {
  display: flex;
  flex-wrap: wrap;
  padding: 12px 4px 0;
}

.tags__chip {
  padding: 4px 10px;
  margin: 0 8px 8px 0;
  border-radius: 999px;
  background: var(--brand-soft);
  font-size: var(--font-note);
  line-height: 16px;
  color: var(--brand-deep);
}

/* 多视频资源 */
.asset-list {
  margin-top: 12px;
  padding: 14px;
  border-radius: var(--radius-lg);
  background: var(--card);
}

.asset-list__head,
.gallery__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.asset-list__title,
.gallery__title {
  font-size: var(--font-subtitle);
  font-weight: 600;
  color: var(--text-1);
}

.asset-list__count,
.gallery__count {
  font-size: var(--font-note);
  color: var(--text-3);
}

.gallery__tools {
  display: flex;
  align-items: center;
}

.gallery__preview {
  margin-right: 10px;
  font-size: var(--font-note);
  font-weight: 600;
  color: var(--brand-deep);
}

.asset {
  display: flex;
  align-items: center;
  padding: 10px 0;
  border-top: 1px solid var(--line);
}

.asset__thumb {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 54px;
  height: 54px;
  border-radius: 12px;
  background: var(--fill);
  flex-shrink: 0;
}

.asset__index {
  position: absolute;
  right: 4px;
  bottom: 3px;
  font-size: 11px;
  font-weight: 700;
  color: var(--text-3);
}

.asset__thumb--hover {
  opacity: 0.75;
}

.asset__play {
  position: absolute;
  right: 4px;
  top: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: rgba(26, 26, 26, 0.55);
}

.asset__body {
  flex: 1;
  min-width: 0;
  margin: 0 10px;
}

.asset__title {
  display: block;
  overflow: hidden;
  font-size: var(--font-caption);
  font-weight: 600;
  line-height: 20px;
  color: var(--text-1);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.asset__meta {
  display: block;
  min-width: 0;
  margin-top: 3px;
  overflow: hidden;
  font-size: var(--font-note);
  line-height: 16px;
  color: var(--text-3);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.asset__actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.asset__action {
  padding: 6px 8px;
  border-radius: 8px;
  background: var(--fill);
  font-size: 12px;
  line-height: 16px;
  color: var(--text-2);
}

.asset__action--brand {
  background: var(--brand-soft);
  color: var(--brand-deep);
}

.asset-list__note {
  display: block;
  padding-top: 8px;
  border-top: 1px solid var(--line);
  font-size: var(--font-note);
  line-height: 18px;
  color: var(--text-3);
}

/* 媒体 */
.media {
  margin-top: 12px;
  padding: 12px 16px;
  border-radius: var(--radius-lg);
  background: var(--card);
}

.media__frame {
  position: relative;
  height: 0;
  padding-top: 56.25%;
  overflow: hidden;
  border-radius: var(--radius-md);
  background:
    radial-gradient(circle at 82% 18%, rgba(255, 255, 255, 0.28) 0, rgba(255, 255, 255, 0.28) 18%, transparent 19%),
    linear-gradient(135deg, #8B8CF9 0%, #6867F3 52%, #4B4CD6 100%);
}

/* 竖屏视频：按 3:4 居中摆放，比例与抖音个人主页的封面一致 */
.media__frame--vertical {
  width: 195px;
  height: 260px;
  margin: 0 auto;
  padding-top: 0;
}

.media__badge {
  position: absolute;
  top: 10px;
  left: 10px;
  padding: 2px 8px;
  border-radius: 6px;
  background: rgba(0, 0, 0, 0.28);
  font-size: 12px;
  font-weight: 600;
  line-height: 18px;
  color: #ffffff;
}

.media__play {
  position: absolute;
  top: 50%;
  left: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  margin: -28px 0 0 -28px;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.3);
}

.media__time {
  position: absolute;
  right: 10px;
  bottom: 10px;
  padding: 1px 7px;
  border-radius: 5px;
  background: rgba(0, 0, 0, 0.32);
  font-size: 12px;
  line-height: 18px;
  color: #ffffff;
}

.media__tools {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 10px;
}

.media__clip {
  padding: 6px 10px;
  border-radius: 8px;
  background: var(--brand-soft);
  font-size: 12px;
  line-height: 16px;
  color: var(--brand-deep);
}

.media__duration {
  font-size: var(--font-note);
  color: var(--text-3);
}

.media__audio {
  display: flex;
  align-items: center;
  padding: 12px;
  border-radius: var(--radius-md);
  background: #FAFAFC;
}

.media__cover {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  border-radius: var(--radius-md);
  flex-shrink: 0;
}

.media__wave {
  display: flex;
  flex: 1;
  align-items: center;
  min-width: 0;
  margin: 0 12px;
  overflow: hidden;
}

.media__bar {
  width: 3px;
  margin-right: 3px;
  border-radius: 2px;
  background: var(--brand);
}

.media__length {
  font-size: 13px;
  color: var(--text-2);
}

/* 图集 */
.gallery {
  margin-top: 12px;
  padding: 14px;
  border-radius: var(--radius-lg);
  background: var(--card);
}

.grid {
  display: flex;
  flex-wrap: wrap;
}

/* 图集：真实图片接入前先用素净的占位块 */
.grid__tile {
  position: relative;
  width: calc((100% - 16px) / 3);
  padding-top: calc((100% - 16px) / 3);
  margin: 0 8px 8px 0;
  overflow: hidden;
  border-radius: 10px;
  background: linear-gradient(150deg, #F1F2F6 0%, #E4E6ED 100%);
}

.grid__tile:nth-child(3n) {
  margin-right: 0;
}

.grid__icon {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.grid__tile--selected {
  box-shadow: inset 0 0 0 2px var(--brand);
}

.grid__index {
  position: absolute;
  left: 6px;
  bottom: 4px;
  font-size: 11px;
  font-weight: 600;
  color: var(--text-3);
}

.grid__check {
  position: absolute;
  top: 5px;
  right: 5px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border: 1px solid rgba(255, 255, 255, 0.9);
  border-radius: 50%;
  background: rgba(26, 26, 26, 0.22);
}

.grid__tile--selected .grid__check {
  border-color: var(--brand);
  background: var(--brand);
}

/* 文件信息 */
.file {
  display: flex;
  align-items: center;
  margin-top: 12px;
  padding: 0 16px;
  border-radius: var(--radius-lg);
  background: var(--card);
}

.file__text {
  flex: 1;
  min-width: 0;
  margin-left: 8px;
  overflow: hidden;
  font-size: var(--font-caption);
  line-height: 48px;
  color: var(--text-2);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.file__state {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  margin-left: 8px;
}

.file__state-text {
  margin-left: 4px;
  font-size: 13px;
  color: var(--success-text);
}

.result__tabs {
  margin: 16px 0 12px;
}

/* 文稿 */
.para + .para {
  margin-top: 16px;
}

.para__head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  margin-bottom: 4px;
}

.para__head > .para-time + .para-range,
.para__head > * + * {
  margin-left: 8px;
}

.para__time {
  padding: 1px 8px;
  border-radius: 6px;
  background: var(--brand-soft);
  font-size: var(--font-note);
  font-weight: 600;
  line-height: 18px;
  color: var(--brand-deep);
}

.para__range {
  font-size: var(--font-note);
  color: var(--text-3);
}

.para__speaker {
  font-size: var(--font-note);
  line-height: 18px;
  color: var(--text-2);
}

.para__row {
  display: flex;
  align-items: flex-start;
}

.para__index {
  width: 22px;
  flex-shrink: 0;
  font-size: 13px;
  line-height: 1.75;
  color: var(--text-3);
}

.para__text {
  flex: 1;
  font-size: var(--font-body);
  line-height: 1.75;
  color: var(--text-1);
  word-break: break-all;
}

.paper__empty {
  padding: 24px 0;
  text-align: center;
}

.paper__empty-text {
  display: block;
  font-size: var(--font-caption);
  color: var(--text-3);
}

.paper__empty-desc {
  display: block;
  margin-top: 6px;
  font-size: var(--font-note);
  line-height: 18px;
  color: var(--text-4);
}

/* 次级按钮要放得下“转写文字”这类四个字，占位稍宽、左右留白收窄 */
.bottom-bar__side {
  flex: 1.25;
  margin-right: 12px;
}

.bottom-bar__side :deep(.btn) {
  padding: 0 10px;
}

.bottom-bar__main {
  flex: 1.75;
}

/* 视频预览与片段 */
.transcribe {
  padding: 20px 4px 4px;
  text-align: center;
}

.transcribe__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  margin: 0 auto 16px;
  border-radius: 50%;
  background: var(--brand-soft);
}

.transcribe__title {
  display: block;
  font-size: var(--font-title);
  font-weight: 600;
  color: var(--text-1);
}

.transcribe__desc {
  display: block;
  margin-top: 8px;
  font-size: var(--font-caption);
  line-height: 20px;
  color: var(--text-2);
}

.transcribe progress {
  margin: 20px 0;
}

.transcribe__error {
  display: block;
  margin: 16px 0 20px;
  font-size: var(--font-caption);
  line-height: 20px;
  color: var(--danger-text);
}

.preview,
.clip {
  padding-bottom: 8px;
}

.preview__screen,
.clip__screen {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 190px;
  overflow: hidden;
  border-radius: var(--radius-md);
  background:
    radial-gradient(circle at 78% 20%, rgba(255, 255, 255, 0.24) 0, rgba(255, 255, 255, 0.24) 16%, transparent 17%),
    linear-gradient(135deg, #8B8CF9 0%, #6867F3 55%, #4B4CD6 100%);
}

.preview__screen--vertical,
.clip__screen--vertical {
  width: 132px;
  margin: 0 auto;
}

.preview__screen {
  height: 46vh;
  max-height: 420px;
}

.preview__screen--vertical {
  width: 160px;
}

.preview__art,
.clip__screen-art {
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0.32;
}

.preview__play,
.clip__screen-play {
  position: absolute;
  top: 50%;
  left: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 54px;
  height: 54px;
  margin: -27px 0 0 -27px;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.28);
}

.preview__pause {
  display: flex;
  gap: 5px;
}

.preview__pause > view {
  width: 5px;
  height: 20px;
  border-radius: 2px;
  background: #ffffff;
}

.preview__time,
.clip__screen-time {
  position: absolute;
  right: 10px;
  bottom: 9px;
  padding: 2px 7px;
  border-radius: 5px;
  background: rgba(0, 0, 0, 0.3);
  font-size: 12px;
  line-height: 16px;
  color: #ffffff;
}

.preview__bar,
.clip__toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 10px;
  font-size: var(--font-note);
  color: var(--text-3);
}

.clip__name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-size: var(--font-caption);
  font-weight: 600;
  color: var(--text-1);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.clip__mode {
  margin-left: 10px;
  font-size: var(--font-note);
  color: var(--brand-deep);
}

.clip__timeline {
  position: relative;
  height: 56px;
  margin-top: 14px;
  overflow: hidden;
  border-radius: 8px;
  background: #D9DBE4;
  touch-action: none;
}

.clip__filmstrip {
  display: flex;
  height: 100%;
}

.clip__frame {
  flex: 1;
  border-right: 2px solid rgba(255, 255, 255, 0.75);
  background: linear-gradient(150deg, #6F70F4 0%, #A5A6FF 48%, #4B4CD6 100%);
}

.clip__frame:last-child {
  border-right: 0;
}

.clip__range {
  position: absolute;
  top: 0;
  bottom: 0;
  border: 2px solid var(--brand);
  border-radius: 7px;
  background: rgba(95, 96, 238, 0.16);
  pointer-events: none;
}

.clip__handle {
  position: absolute;
  top: -2px;
  bottom: -2px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  background: var(--brand);
  pointer-events: auto;
}

.clip__handle--left {
  left: -2px;
  border-radius: 6px 0 0 6px;
}

.clip__handle--right {
  right: -2px;
  border-radius: 0 6px 6px 0;
}

.clip__handle-line {
  width: 3px;
  height: 18px;
  border-radius: 2px;
  background: #ffffff;
}

.clip__playhead {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 2px;
  background: #ffffff;
  box-shadow: 0 0 3px rgba(0, 0, 0, 0.35);
  pointer-events: none;
}

.clip__times {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 8px;
  font-size: var(--font-note);
  color: var(--text-3);
}

.clip__summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 18px 0;
  padding: 10px 12px;
  border-radius: var(--radius-sm);
  background: var(--brand-soft);
  font-size: var(--font-note);
  color: var(--brand-deep);
}

/* 小屏手机压缩片段面板的预览和间距，保证保存按钮首屏可见 */
@media (max-height: 640px) {
  .clip__screen {
    height: 132px;
  }

  .clip__toolbar {
    margin-top: 8px;
  }

  .clip__timeline {
    height: 48px;
    margin-top: 10px;
  }

  .clip__summary {
    margin: 12px 0;
    padding: 8px 10px;
  }
}

.preview__image {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 52vh;
  max-height: 460px;
  border-radius: var(--radius-md);
  background: linear-gradient(150deg, #F1F2F6 0%, #E4E6ED 100%);
}

.preview__image-index {
  position: absolute;
  right: 10px;
  bottom: 9px;
  padding: 2px 8px;
  border-radius: 5px;
  background: rgba(26, 26, 26, 0.48);
  font-size: 12px;
  color: #ffffff;
}

.preview__nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 12px;
}

.preview__nav-btn {
  padding: 8px 14px;
  border-radius: 8px;
  background: var(--fill);
  font-size: var(--font-caption);
  color: var(--text-2);
}

.preview__thumbs {
  display: flex;
  margin-top: 12px;
  overflow-x: auto;
}

.preview__thumb {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  margin-right: 8px;
  border: 1px solid var(--line);
  border-radius: 7px;
  background: var(--fill);
  font-size: 12px;
  color: var(--text-3);
  flex-shrink: 0;
}

.preview__thumb--active {
  border-color: var(--brand);
  background: var(--brand-soft);
  color: var(--brand-deep);
}

/* 弹层里的菜单 */
.menu {
  padding-bottom: 8px;
}

.menu__item {
  display: flex;
  align-items: center;
  min-height: 54px;
  margin: 0 -16px;
  padding: 0 24px;
  border-radius: var(--radius-md);
}

.menu__item--hover {
  background: #f7f7fa;
}

.menu__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  margin-right: 12px;
  border-radius: 10px;
  background: var(--fill);
}

.menu__label {
  flex: 1;
  font-size: 16px;
  color: var(--text-1);
}

.menu__label--danger {
  color: var(--danger-text);
}

/* 骨架屏 */
.skeleton {
  padding: 20px 16px;
  border-radius: var(--radius-lg);
  background: var(--card);
}

.skeleton__line {
  height: 16px;
  margin-bottom: 14px;
  border-radius: 8px;
  background: linear-gradient(90deg, #f1f2f6 25%, #e9eaf0 37%, #f1f2f6 63%);
  background-size: 400% 100%;
  animation: result-shimmer 1.4s ease infinite;
}

.skeleton__line--short {
  width: 55%;
}

@keyframes result-shimmer {
  0% {
    background-position: 100% 50%;
  }
  100% {
    background-position: 0 50%;
  }
}
</style>
