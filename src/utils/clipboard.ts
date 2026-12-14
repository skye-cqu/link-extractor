/**
 * 读写剪贴板。
 * H5 优先用浏览器接口，不可用时回退到 uni 的手动粘贴框；
 * silent 为 true 时用于后台自动检测，读不到就放弃，不弹任何界面。
 */
export function readClipboard(silent = false): Promise<string> {
  return new Promise((resolve, reject) => {
    // #ifdef H5
    const clipboard = typeof navigator !== "undefined" ? navigator.clipboard : undefined;
    if (clipboard && typeof clipboard.readText === "function") {
      clipboard
        .readText()
        .then((text) => resolve(text || ""))
        .catch(() => {
          if (silent) reject(new Error("clipboard unavailable"));
          else readByUni(resolve, reject);
        });
      return;
    }
    if (silent) {
      reject(new Error("clipboard unavailable"));
      return;
    }
    // #endif
    readByUni(resolve, reject);
  });
}

function readByUni(
  resolve: (value: string) => void,
  reject: (reason: unknown) => void
): void {
  uni.getClipboardData({
    success: (res) => resolve(res.data || ""),
    fail: reject,
  });
}

export function writeClipboard(text: string): Promise<void> {
  return new Promise((resolve, reject) => {
    uni.setClipboardData({
      data: text,
      success: () => resolve(),
      fail: reject,
    });
  });
}
