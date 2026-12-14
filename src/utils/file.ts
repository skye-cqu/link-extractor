/** 下载文件并用系统方式打开(App 端）;H5 直接新开下载地址 */

export function downloadAndOpen(url: string): Promise<void> {
  let opened = false;
  // #ifdef H5
  window.open(url, "_blank");
  opened = true;
  // #endif
  if (opened) return Promise.resolve();

  return new Promise((resolve, reject) => {
    uni.downloadFile({
      url,
      success: (res) => {
        if (res.statusCode !== 200) {
          reject(new Error("文件下载失败，请稍后重试"));
          return;
        }
        uni.openDocument({
          filePath: res.tempFilePath,
          showMenu: true,
          success: () => resolve(),
          fail: () => reject(new Error("没有可以打开该文件的应用")),
        });
      },
      fail: () => reject(new Error("文件下载失败，请检查网络后重试")),
    });
  });
}
