<template>
  <view class="navbar" :class="`navbar--${theme}`">
    <view :style="{ height: statusBarHeight + 'px' }" />
    <view class="navbar__bar">
      <view class="navbar__side">
        <view
          v-if="back"
          class="navbar__btn"
          hover-class="navbar__btn--hover"
          :hover-stay-time="60"
          @tap="goBack"
        >
          <AppIcon name="chevron-left" :size="24" :color="theme === 'brand' ? 'white' : 'text-1'" :stroke-width="2" />
        </view>
      </view>
      <view class="navbar__title">
        <text class="navbar__title-text">{{ title }}</text>
      </view>
      <view class="navbar__side navbar__side--right">
        <slot name="right" />
      </view>
    </view>
  </view>
  <view v-if="placeholder" class="navbar__placeholder" :style="{ height: statusBarHeight + 44 + 'px' }" />
</template>

<script setup lang="ts">
import AppIcon from "@/components/AppIcon.vue";
import type { PropType } from "vue";
import { getStatusBarHeight } from "@/utils/system";

defineProps({
    title: { type: String, default: "" },
    /** light 白底；page 与页面同色；transparent 透明；brand 品牌色 */
    theme: {
      type: String as PropType<"light" | "page" | "transparent" | "brand">,
      default: "light",
    },
    back: { type: Boolean, default: false },
    /** 是否在导航栏下方占位 */
    placeholder: { type: Boolean, default: true },
});

const statusBarHeight = getStatusBarHeight();

function goBack(): void {
  const pages = getCurrentPages();
  if (pages.length > 1) {
    uni.navigateBack();
  } else {
    uni.switchTab({ url: "/pages/home/index" });
  }
}
</script>

<style scoped>
.navbar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 100;
  background: var(--card);
}

.navbar--page {
  background: var(--bg);
}

.navbar--transparent {
  background: transparent;
}

.navbar--brand {
  background: var(--brand-gradient);
}

.navbar__bar {
  position: relative;
  display: flex;
  align-items: center;
  height: var(--nav-height);
}

.navbar__side {
  display: flex;
  align-items: center;
  height: 100%;
  min-width: 44px;
  z-index: 1;
}

/* 右侧占满剩余宽度，操作按钮才能靠右 */
.navbar__side--right {
  flex: 1;
  justify-content: flex-end;
  padding-right: 8px;
}

.navbar__btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
}

.navbar__btn--hover {
  background: rgba(0, 0, 0, 0.05);
}

.navbar__title {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  max-width: 60%;
  display: flex;
  justify-content: center;
}

.navbar__title-text {
  font-size: var(--font-title);
  font-weight: 600;
  color: var(--text-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.navbar--brand .navbar__title-text {
  color: #ffffff;
}
</style>
