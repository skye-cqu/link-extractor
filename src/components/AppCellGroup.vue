<template>
  <view class="cell-group">
    <slot />
  </view>
</template>

<script setup lang="ts">
// 列表单元格分组：白底圆角卡片，组内单元格之间有分割线
</script>

<style scoped>
.cell-group {
  background: var(--card);
  border-radius: var(--radius-lg);
  overflow: hidden;
}

.cell-group + .cell-group {
  margin-top: 12px;
}
</style>

<style>
/* 分组内相邻单元格之间的分割线（跨越组件，不能加 scoped) */
.cell-group > .cell + .cell {
  position: relative;
}

.cell-group > .cell + .cell::before {
  content: "";
  position: absolute;
  left: 16px;
  right: 0;
  top: 0;
  height: 1px;
  background: var(--line);
  transform: scaleY(0.75);
}

.cell-group > .cell + .cell.has-icon::before {
  left: 60px;
}
</style>
