<template>
  <image
    class="app-logo"
    :src="src"
    :style="{ width: `${size}px`, height: `${size}px` }"
    mode="aspectFit"
  />
</template>

<script setup lang="ts">
import { computed } from "vue";
import { logoSvgDataUrl } from "./logo";

const props = defineProps({
  size: { type: Number, default: 40 },
});

const src = computed(() => logoSvgDataUrl());
</script>

<style scoped>
.app-logo {
  display: block;
  flex-shrink: 0;
  border-radius: 50%;
}
</style>
