<template>
  <view
    class="btn"
    :class="[`btn--${type}`, `btn--${size}`, { 'btn--block': block, 'btn--disabled': isDisabled }]"
    :hover-class="isDisabled ? 'none' : 'btn--hover'"
    :hover-start-time="20"
    :hover-stay-time="60"
    @tap="onTap"
  >
    <view v-if="loading" class="btn__spinner" />
    <AppIcon
      v-else-if="icon"
      :name="icon"
      :size="size === 'small' ? 16 : 18"
      :color="iconColor"
      :stroke-width="2"
    />
    <text class="btn__text"><slot>{{ text }}</slot></text>
  </view>
</template>

<script setup lang="ts">
import AppIcon from "@/components/AppIcon.vue";
import { computed } from "vue";
import type { PropType } from "vue";
import type { IconName } from "./icons";
import { TOKEN_COLORS } from "@/styles/tokens";

const props = defineProps({
    text: { type: String, default: "" },
    type: {
      type: String as PropType<"primary" | "secondary" | "ghost" | "text" | "danger">,
      default: "primary",
    },
    size: { type: String as PropType<"large" | "medium" | "small">, default: "large" },
    /** 占满一行 */
    block: { type: Boolean, default: false },
    /** 胶囊形 */
    round: { type: Boolean, default: false },
    disabled: { type: Boolean, default: false },
    loading: { type: Boolean, default: false },
    icon: { type: String as PropType<IconName>, default: "" },
});

const emit = defineEmits<{ (event: "click"): void }>();

const isDisabled = computed(() => props.disabled || props.loading);

const iconColor = computed(() => {
  if (props.type === "primary") return TOKEN_COLORS.white;
  if (props.type === "danger") return TOKEN_COLORS.danger;
  if (props.type === "text") return TOKEN_COLORS["brand-strong"];
  return TOKEN_COLORS["text-1"];
});

function onTap(): void {
  if (!isDisabled.value) emit("click");
}
</script>

<style scoped>
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 0 20px;
  border-radius: var(--radius-md);
  font-weight: 600;
  white-space: nowrap;
  transition: opacity 0.15s ease;
}

.btn--block {
  display: flex;
  width: 100%;
}

.btn--large {
  height: 48px;
  font-size: var(--font-title);
}

.btn--medium {
  height: 40px;
  font-size: var(--font-subtitle);
}

.btn--small {
  height: 32px;
  padding: 0 14px;
  border-radius: var(--radius-sm);
  font-size: 13px;
}

.btn--round {
  border-radius: 999px;
}

/* 类型 */
.btn--primary {
  background: var(--brand-strong);
  color: #ffffff;
}

.btn--primary.btn--hover {
  background: var(--brand-deep);
}

.btn--secondary {
  background: var(--fill);
  color: var(--text-1);
}

.btn--secondary.btn--hover {
  background: #e9eaee;
}

.btn--ghost {
  background: var(--card);
  border: 1px solid var(--brand-soft-2);
  color: var(--brand-strong);
}

.btn--ghost.btn--hover {
  background: var(--brand-soft);
}

.btn--text {
  padding: 0 8px;
  background: transparent;
  color: var(--brand-deep);
}

.btn--text.btn--hover {
  opacity: 0.7;
}

.btn--danger {
  background: var(--danger-text);
  color: #ffffff;
}

.btn--danger.btn--hover {
  opacity: 0.88;
}

.btn--disabled {
  opacity: 0.45;
}

.btn__text {
  font-size: inherit;
  font-weight: inherit;
  color: inherit;
  line-height: 1.2;
  /* 按钮文字不折行，窄屏时宁可左右留白变少 */
  flex-shrink: 0;
  white-space: nowrap;
}

.btn__spinner {
  width: 18px;
  height: 18px;
  border: 2px solid rgba(255, 255, 255, 0.4);
  border-top-color: #ffffff;
  border-radius: 50%;
  animation: btn-spin 0.8s linear infinite;
}

.btn--secondary .btn__spinner,
.btn--ghost .btn__spinner,
.btn--text .btn__spinner {
  border-color: var(--brand-soft-2);
  border-top-color: var(--brand-strong);
}

@keyframes btn-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
