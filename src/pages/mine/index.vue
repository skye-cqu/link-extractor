<template>
  <view class="mine">
    <AppNavbar title="我的" theme="page" />
    <view class="mine__body">
      <view class="profile">
        <view class="profile__avatar">
          <AppIcon name="audio-lines" :size="30" color="brand" :stroke-width="1.7" />
        </view>
        <view class="profile__text">
          <text class="profile__name">{{ appName }}</text>
          <text class="profile__sub">提取记录保存在当前设备</text>
        </view>
      </view>

      <view class="stats">
        <view v-for="item in statsItems" :key="item.label" class="stats__item">
          <text class="stats__value num">{{ item.value }}</text>
          <text class="stats__label">{{ item.label }}</text>
        </view>
      </view>

      <AppCellGroup>
        <AppCell title="提取记录" icon="history" @tap="goHistory" />
      </AppCellGroup>

      <AppCellGroup>
        <AppCell title="常见问题" icon="circle-question-mark" @tap="go('/pages/faq/index')" />
      </AppCellGroup>

      <AppCellGroup>
        <AppCell title="设置" icon="settings" @tap="go('/pages/settings/index')" />
        <AppCell title="关于" icon="info" @tap="go('/pages/about/index')" />
      </AppCellGroup>

      <text class="mine__version">{{ appName }} v{{ APP_VERSION }}</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { onShow } from "@dcloudio/uni-app";
import AppIcon from "@/components/AppIcon.vue";
import AppNavbar from "@/components/AppNavbar.vue";
import AppCell from "@/components/AppCell.vue";
import AppCellGroup from "@/components/AppCellGroup.vue";
import { getLocalStats } from "@/api/local";
import { APP_VERSION } from "@/config";
import { useAppStore } from "@/stores/app";
import { formatCount, formatHoursText } from "@/utils/format";
import type { UserStats } from "@/types";

const appStore = useAppStore();

const appName = computed(() => appStore.config.appName);

const stats = ref<UserStats>({ taskCount: 0, totalDurationSec: 0, totalWords: 0 });

const statsItems = computed(() => [
  { label: "累计提取", value: String(stats.value.taskCount) },
  { label: "内容时长", value: formatHoursText(stats.value.totalDurationSec) },
  { label: "提取文字", value: `${formatCount(stats.value.totalWords)} 字` },
]);

onShow(() => {
  loadStats();
});

async function loadStats(): Promise<void> {
  try {
    stats.value = await getLocalStats();
  } catch {
    // 统计加载失败时保留上次的数字，不打扰用户
  }
}

function go(url: string): void {
  uni.navigateTo({ url });
}

function goHistory(): void {
  uni.navigateTo({ url: "/pages/history/index" });
}
</script>

<style scoped>
.mine {
  min-height: 100vh;
  background: var(--bg);
}

.mine__body {
  padding: 8px 16px calc(var(--window-bottom, 0px) + 24px);
}

/* 头部 */
.profile {
  display: flex;
  align-items: center;
  padding: 20px 16px;
  border-radius: var(--radius-lg);
  background: var(--card);
}

.profile__avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 60px;
  height: 60px;
  overflow: hidden;
  border-radius: 50%;
  background: var(--brand-soft);
  flex-shrink: 0;
}

.profile__text {
  flex: 1;
  min-width: 0;
  margin-left: 14px;
}

.profile__name {
  display: block;
  font-size: var(--font-title-lg);
  font-weight: 600;
  line-height: 28px;
  color: var(--text-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.profile__sub {
  display: block;
  margin-top: 2px;
  font-size: var(--font-caption);
  color: var(--text-2);
}

/* 概览 */
.stats {
  display: flex;
  margin-top: 12px;
  padding: 16px 0;
  border-radius: var(--radius-lg);
  background: var(--card);
}

.stats__item {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  min-width: 0;
}

.stats__item + .stats__item {
  border-left: 1px solid var(--line);
}

.stats__value {
  font-size: var(--font-title-lg);
  font-weight: 600;
  line-height: 28px;
  color: var(--text-1);
  white-space: nowrap;
}

.stats__label {
  margin-top: 4px;
  font-size: var(--font-note);
  color: var(--text-2);
}

/* 概览卡片与第一组单元格之间留出间距 */
.stats + .cell-group {
  margin-top: 12px;
}

.mine__version {
  display: block;
  padding: 28px 0 8px;
  font-size: var(--font-note);
  color: var(--text-3);
  text-align: center;
}
</style>
