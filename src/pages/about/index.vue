<template>
  <view class="page about">
    <AppNavbar title="关于" back />

    <view class="about__head">
      <view class="about__logo">
        <AppLogo :size="80" />
      </view>
      <text class="about__name">{{ appName }}</text>
      <text class="about__slogan">分享链接，提取文案与素材</text>
      <text class="about__version">版本 {{ APP_VERSION }}</text>
    </view>

    <AppCellGroup>
      <AppCell title="隐私说明" @tap="openPrivacy" />
    </AppCellGroup>

    <text class="about__copyright">© {{ year }} {{ appName }}</text>
  </view>
</template>

<script setup lang="ts">
import { computed } from "vue";
import AppLogo from "@/components/AppLogo.vue";
import AppNavbar from "@/components/AppNavbar.vue";
import AppCell from "@/components/AppCell.vue";
import AppCellGroup from "@/components/AppCellGroup.vue";
import { APP_VERSION } from "@/config";
import { useAppStore } from "@/stores/app";

const appStore = useAppStore();

const appName = computed(() => appStore.config.appName);
const year = new Date().getFullYear();

function openPrivacy(): void {
  uni.navigateTo({ url: "/pages/agreement/index" });
}
</script>

<style scoped>
.about__head {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 28px 16px 32px;
}

.about__logo {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 128px;
  height: 128px;
  border-radius: 50%;
  background: var(--brand-soft);
}

.about__name {
  margin-top: 18px;
  font-size: var(--font-title-xl);
  font-weight: 600;
  color: var(--text-1);
}

.about__slogan {
  margin-top: 8px;
  font-size: var(--font-caption);
  color: var(--text-2);
}

.about__version {
  margin-top: 6px;
  font-size: var(--font-note);
  color: var(--text-3);
}

.about__copyright {
  display: block;
  padding: 40px 0 12px;
  font-size: var(--font-note);
  color: var(--text-3);
  text-align: center;
}
</style>
