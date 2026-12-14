/**
 * 系统相关信息。
 * H5 预览时地址带 preview=1 会模拟 36px 状态栏，方便按真机布局截图；
 * 正式访问 H5 和 App 端都取真实值。
 */

export const PREVIEW_STATUS_BAR_HEIGHT = 36;

let statusBarHeightCache: number | null = null;

export function isPreviewMode(): boolean {
  let preview = false;
  // #ifdef H5
  preview = /[?&]preview=1(&|$)/.test(window.location.href);
  // #endif
  return preview;
}

export function getStatusBarHeight(): number {
  if (statusBarHeightCache !== null) return statusBarHeightCache;
  let height = 0;
  // #ifdef H5
  if (isPreviewMode()) height = PREVIEW_STATUS_BAR_HEIGHT;
  // #endif
  // #ifndef H5
  try {
    height = uni.getWindowInfo().statusBarHeight || 0;
  } catch {
    height = 0;
  }
  // #endif
  statusBarHeightCache = height;
  return height;
}
