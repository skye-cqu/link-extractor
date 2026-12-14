/** 清理缓存：删除本地临时文件；演示模式下同时把演示数据恢复到初始状态 */
import { USE_MOCK } from "@/config";
import { resetMockData } from "@/mock/handlers";

export async function clearAppCache(): Promise<void> {
  // #ifndef H5
  await new Promise<void>((resolve) => {
    uni.getSavedFileList({
      success: (res) => {
        const removals = (res.fileList || []).map(
          (item) =>
            new Promise<void>((done) => {
              uni.removeSavedFile({ filePath: item.filePath, complete: () => done() });
            })
        );
        Promise.all(removals).then(() => resolve());
      },
      fail: () => resolve(),
    });
  });
  // #endif

  // Mock 模块本来就会随请求层一起打包,这里直接引用即可
  if (USE_MOCK) resetMockData();
}
