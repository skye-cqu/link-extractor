/** 轻提示与确认框 */

/** 普通文字提示 */
export function toast(title: string): void {
  uni.showToast({ title, icon: "none", duration: 1800 });
}

/** 轻成功：1.5 秒自动消失，不打断流程 */
export function toastSuccess(title: string): void {
  uni.showToast({ title, icon: "success", duration: 1500 });
}

/** 错误用文字提示，停留久一些 */
export function toastError(title: string): void {
  uni.showToast({ title, icon: "none", duration: 2400 });
}

export function showLoading(title = "加载中"): void {
  uni.showLoading({ title, mask: true });
}

export function hideLoading(): void {
  uni.hideLoading();
}

/** 确认对话框，返回用户是否点了确认 */
export function confirmDialog(options: {
  content: string;
  title?: string;
  confirmText?: string;
  cancelText?: string;
  /** 危险操作（删除等）时确认按钮用红色 */
  danger?: boolean;
}): Promise<boolean> {
  return new Promise((resolve) => {
    uni.showModal({
      title: options.title || "提示",
      content: options.content,
      confirmText: options.confirmText || "确定",
      cancelText: options.cancelText || "取消",
      confirmColor: options.danger ? "#DC2626" : "#5F60EE",
      success: (res) => resolve(res.confirm),
      fail: () => resolve(false),
    });
  });
}
