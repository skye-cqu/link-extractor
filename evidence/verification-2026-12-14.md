# 验证记录：2026-12-14

## 结论

- 前端：16 个测试文件、130 项测试全部通过；TypeScript 类型检查通过。
- Android：29 个测试套件、76 项测试，0 failure、0 error、1 skipped。
- H5 构建与 Capacitor Android 同步通过。
- Debug APK 与 Release APK 均构建成功；Release APK 当前未签名。
- Android Lint：0 error、50 warning；`lintVitalRelease` 通过。

## 环境

- Node.js `v24.9.0`
- npm `11.6.0`
- OpenJDK `21.0.13.1`
- Android Gradle Plugin `9.4.1`
- Gradle `9.8.2`
- compileSdk / targetSdk `37`，minSdk `29`

## 执行命令与结果

### 前端

```bash
npm test -- --reporter=verbose
npm run type-check
npm run build:h5
npx cap sync android
```

结果：130/130 测试通过；类型检查通过；H5 构建完成；Capacitor 同步完成。

### Android

```bash
android/gradlew -p android testDebugUnitTest assembleDebug assembleRelease --console=plain
android/gradlew -p android :app:lintDebug --console=plain
```

结果：全部命令成功。Lint 文本报告摘要为 `0 errors, 50 warnings`。

### 本轮发现并修复

1. WorkManager `SystemForegroundService` 缺少 `dataSync` 类型，导致 `lintVitalRelease` 失败。
   - 新增 `TranscriptionWorkerManifestTest`，先确认失败，再补 Manifest 声明，复测通过。
2. `HttpFetcher` 使用 Android 33 才提供的 `InputStream.readNBytes`，与 minSdk 29 不兼容。
   - 新增有界读取回归测试，先确认失败，再改为兼容 API 29 的手动有界读取。
3. Coil 图集错误图缺少 `coil3.request.error` 导入，Lint 提示可能调用 `kotlin.error()`。
   - 补导入后复测通过。
4. AGP 9.4.1 的 SARIF lint reporter 在现有 warning 上下文上触发 `ArrayIndexOutOfBoundsException`。
   - 关闭 SARIF 报告，保留 HTML/TXT/XML 报告；Lint 正常完成且无 error。

## APK 产物

| 文件 | 大小 | SHA-256 |
|---|---:|---|
| `android/app/build/outputs/apk/debug/app-debug.apk` | 33,055,056 bytes | `315f943bae6252ec0454b2e2713adad0948fab5326a41921a20ece10efacdfb1` |
| `android/app/build/outputs/apk/release/app-release-unsigned.apk` | 4,215,223 bytes | `80089b18d9d94deb742913c206dc6ffc99b5dcd9ab7441857e4e12a77c027f21` |

已核对：

- 包名 `com.skyecqu.linkextractor`，versionCode `1`，versionName `1.0`。
- 启动 Activity 为 `com.skyecqu.linkextractor.MainActivity`。
- `MediaPreviewActivity`、`ImagePreviewActivity` 已打包且 `exported=false`、竖屏。
- `SystemForegroundService` 的 `foregroundServiceType` 为 `dataSync`（值 `0x00000001`）。
- APK 中包含 H5 `assets/public/index.html`。
- APK dex 中包含 `androidx.media3`、`coil3`、`androidx.work`。

## 未验证范围

- 按用户要求未做真机验收。
- 未提供真实模型 API Key，未执行真实转写 API 调用。
- DOCX 仅验证 ZIP/OOXML 结构，未用 Microsoft Word 实际打开。
- Android Keystore、WorkManager 长任务恢复、MediaStore 发布结果未在真机验证。
- ExoPlayer/Coil 的重定向目标尚未实现与下载器相同的本地/内网地址拦截；当前媒体直链来自受支持平台的解析结果。
- Release APK 未签名：项目中没有 release keystore。
- GitHub Release 未发布：当前 `gh` 登录令牌无效，且项目没有 Git remote。
