<template>
  <image
    class="app-icon"
    :src="src"
    :style="{ width: `${size}px`, height: `${size}px` }"
    mode="aspectFit"
  />
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { PropType } from "vue";
import { iconSvgDataUrl, type IconName } from "./icons";
import { resolveColor } from "@/styles/tokens";

const props = defineProps({
    name: { type: String as PropType<IconName>, required: true },
    size: { type: Number, default: 24 },
    /** 令牌名（如 text-2)或任意颜色值 */
    color: { type: String, default: "text-1" },
    strokeWidth: { type: Number, default: 1.8 },
});

const src = computed(() =>
  iconSvgDataUrl(props.name, resolveColor(props.color), props.strokeWidth)
);
</script>

<style scoped>
.app-icon {
  display: block;
  flex-shrink: 0;
}
</style>
