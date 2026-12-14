# Android 功能基座实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在保留现有 UI 的前提下，建立 Capacitor + Kotlin Android 宿主、本地任务服务基座，修复首页预判和长数字 UI，并产出可安装的 debug APK。

**Architecture:** uni-app H5 构建作为 Web 层；Capacitor 提供 Android 宿主和 TypeScript/Kotlin 桥接；复杂媒体能力后续进入独立 Kotlin 模块。H5 继续使用 Mock，Android 使用原生服务。

**Tech Stack:** uni-app 3、Vue 3、TypeScript、Vitest、Node.js 24、Capacitor 9.2.0、Kotlin（AGP 9 内置支持）、Microsoft OpenJDK 21、Android SDK 37、Gradle 9.8.2、AGP 9.4.1。

---

## 范围与约束

- 本计划只实现“可编译基座 + 本地服务边界 + UI 修复”，不接真实平台解析、下载、裁剪和转写。
- 不提交 Git；项目当前不是仓库。Git 初始化和推送留到发布阶段。
- 不使用 DCloud 账号、云打包或真机。
- 每个任务完成后运行对应测试，再进入下一个任务。

## 文件结构

```text
capacitor.config.ts
android/
  app/src/main/java/com/skyecqu/linkextractor/MainActivity.kt
  app/src/main/java/com/skyecqu/linkextractor/LinkExtractorPlugin.kt
src/services/
  platform.ts
  nativeLinkExtractor.ts
  mockLinkExtractor.ts
src/types/task.ts
src/api/
  task.ts
  local.ts
src/mock/handlers.ts
src/stores/task.ts
src/pages/home/index.vue
src/pages/mine/index.vue
src/pages/task/result.vue
src/utils/format.ts
tests/format.test.ts
tests/ui-scope.test.ts
tests/mock.test.ts
tests/request.test.ts
scripts/shoot.mjs
```

---

### Task 1: 固定安卓工具链与 Capacitor 依赖

**Files:**
- Modify: `package.json`
- Create: `capacitor.config.ts`
- Create: `.gitignore`

- [ ] **Step 1: 安装 Capacitor 运行依赖**

Run:

```bash
npm install @capacitor/core@9.2.0 @capacitor/android@9.2.0
npm install -D @capacitor/cli@9.2.0
```

Expected: `package.json` 出现 `@capacitor/core`、`@capacitor/android`、`@capacitor/cli`，版本均为 `9.2.0`。

- [ ] **Step 2: 创建 Capacitor 配置**

Create `capacitor.config.ts`:

```ts
import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.skyecqu.linkextractor",
  appName: "链接提取",
  webDir: "dist/build/h5",
  android: {
    minWebViewVersion: 60,
  },
};

export default config;
```

- [ ] **Step 3: 补充 Git 忽略规则**

Append to `.gitignore`:

```gitignore
# Android / Capacitor
android/.gradle/
android/**/build/
android/local.properties
*.jks
*.keystore
*.apk
*.aab

# Local tooling
tools/
```

- [ ] **Step 4: 验证依赖**

Run:

```bash
npm ls @capacitor/core @capacitor/android @capacitor/cli --depth=0
npx cap --version
```

Expected: 三个包版本均为 `9.2.0`，Capacitor CLI 可执行。

---

### Task 2: 生成 Android 宿主并注册原生插件

**Files:**
- Create: `android/app/src/main/java/com/skyecqu/linkextractor/MainActivity.kt`
- Create: `android/app/src/main/java/com/skyecqu/linkextractor/LinkExtractorPlugin.kt`
- Modify: `android/app/src/main/AndroidManifest.xml`

- [ ] **Step 1: 生成 Android 工程**

Run:

```bash
npm run build:h5
npx cap add android
```

Expected: 生成 `android/`、`gradlew`、`gradlew.bat` 和 `android/app/src/main/assets/public`。

- [ ] **Step 2: 创建 Kotlin 插件**

Create `android/app/src/main/java/com/skyecqu/linkextractor/LinkExtractorPlugin.kt`:

```kotlin
package com.skyecqu.linkextractor

import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "LinkExtractor")
class LinkExtractorPlugin : Plugin() {
    @PluginMethod
    fun echo(call: PluginCall) {
        val value = call.getString("value") ?: ""
        val result = JSObject()
        result.put("value", value)
        call.resolve(result)
    }
}
```

- [ ] **Step 3: 注册插件**

Replace `android/app/src/main/java/com/skyecqu/linkextractor/MainActivity.kt`:

```kotlin
package com.skyecqu.linkextractor

import com.getcapacitor.android.BridgeActivity

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: android.os.Bundle?) {
        registerPlugin(LinkExtractorPlugin::class.java)
        super.onCreate(savedInstanceState)
    }
}
```

- [ ] **Step 4: 设置最低安卓版本**

In `android/variables.gradle`, ensure:

```gradle
minSdkVersion = 29
targetSdkVersion = 37
compileSdkVersion = 37
```

- [ ] **Step 5: 编译 Android 宿主**

Run:

```bash
cd android
./gradlew.bat assembleDebug
```

Expected: `android/app/build/outputs/apk/debug/app-debug.apk` 生成。

---

### Task 3: 建立 TypeScript 原生桥接与 H5 Mock 边界

**Files:**
- Create: `src/services/nativeLinkExtractor.ts`
- Create: `src/services/mockLinkExtractor.ts`
- Create: `src/services/platform.ts`

- [ ] **Step 1: 编写桥接失败测试**

Add `tests/platform.test.ts`:

```ts
import { describe, expect, test, vi } from "vitest";

vi.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: () => false },
  registerPlugin: () => ({
    echo: vi.fn(async ({ value }: { value: string }) => ({ value })),
  }),
}));

import { createLinkExtractor } from "@/services/platform";

describe("平台服务边界", () => {
  test("H5 使用 Mock，不调用原生插件", async () => {
    const service = createLinkExtractor();
    await expect(service.echo({ value: "h5" })).resolves.toEqual({ value: "[mock] h5" });
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run:

```bash
npx vitest run tests/platform.test.ts
```

Expected: FAIL，`@/services/platform` 不存在。

- [ ] **Step 3: 实现原生桥接**

Create `src/services/nativeLinkExtractor.ts`:

```ts
import { registerPlugin } from "@capacitor/core";

export interface LinkExtractorBridge {
  echo(options: { value: string }): Promise<{ value: string }>;
}

export const linkExtractorBridge = registerPlugin<LinkExtractorBridge>("LinkExtractor");
```

Create `src/services/mockLinkExtractor.ts`:

```ts
export interface LinkExtractorService {
  echo(options: { value: string }): Promise<{ value: string }>;
}

export const mockLinkExtractor: LinkExtractorService = {
  async echo({ value }) {
    return { value: `[mock] ${value}` };
  },
};
```

Create `src/services/platform.ts`:

```ts
import { Capacitor } from "@capacitor/core";
import { linkExtractorBridge } from "./nativeLinkExtractor";
import { mockLinkExtractor, type LinkExtractorService } from "./mockLinkExtractor";

export function createLinkExtractor(): LinkExtractorService {
  return Capacitor.isNativePlatform() ? linkExtractorBridge : mockLinkExtractor;
}
```

- [ ] **Step 4: 运行测试确认通过**

Run:

```bash
npx vitest run tests/platform.test.ts
```

Expected: PASS。

---

### Task 4: 首页只提交链接，不再预判作品类型

**Files:**
- Modify: `src/types/task.ts`
- Modify: `src/api/task.ts`
- Modify: `src/mock/handlers.ts`
- Modify: `src/stores/task.ts`
- Modify: `src/pages/home/index.vue`
- Modify: `tests/ui-scope.test.ts`
- Modify: `tests/mock.test.ts`
- Modify: `tests/request.test.ts`

- [ ] **Step 1: 修改任务载荷类型**

In `src/types/task.ts`, replace:

```ts
export interface CreateLinkTaskPayload {
  url: string;
  type: LinkTaskType;
  extract: ExtractKind;
}
```

with:

```ts
export interface CreateLinkTaskPayload {
  input: string;
  extract: "all";
}
```

- [ ] **Step 2: 修改 Store 接口**

In `src/stores/task.ts`, replace `startLinkTask` with:

```ts
async function startLinkTask(input: string): Promise<Task> {
  const result = await createLinkTask({ input, extract: "all" });
  return result.task;
}
```

- [ ] **Step 3: 修改首页提交逻辑**

In `src/pages/home/index.vue`:

```ts
import { extractUrl } from "@/utils/validate";
```

Replace the submit body classification with:

```ts
const url = extractUrl(text.value);
if (!url) {
  error.value = "没有识别到链接，请检查后重试";
  return;
}
error.value = "";
submitting.value = true;
try {
  const task = await taskStore.startLinkTask(text.value.trim());
  runTask(task.id);
} catch (err) {
  error.value = getErrorMessage(err);
} finally {
  submitting.value = false;
}
```

- [ ] **Step 4: 修改 Mock 接口**

In `src/mock/handlers.ts`, change `/tasks/link` to read `input`, call `detectLinkContent(input)` inside the Mock handler, and keep returning the same task shape. The page must no longer import `detectLinkContent`.

- [ ] **Step 5: 更新范围测试**

In `tests/ui-scope.test.ts`, replace the old assertion:

```ts
expect(source).toContain("detectLinkContent");
```

with:

```ts
expect(source).not.toContain("detectLinkContent");
expect(source).toContain("startLinkTask(text.value.trim())");
```

- [ ] **Step 6: 更新 Mock 与请求测试**

Update `tests/mock.test.ts` and `tests/request.test.ts` payloads from `{ url, type }` to `{ input, extract: "all" }`.

- [ ] **Step 7: 运行测试**

Run:

```bash
npx vitest run tests/ui-scope.test.ts tests/mock.test.ts tests/request.test.ts
npm run type-check
```

Expected: PASS。

---

### Task 5: 修复长字数、时长和资源元数据布局

**Files:**
- Modify: `src/utils/format.ts`
- Modify: `src/pages/task/result.vue`
- Modify: `tests/format.test.ts`
- Modify: `tests/ui-scope.test.ts`
- Modify: `src/mock/db.ts`
- Modify: `scripts/shoot.mjs`

- [ ] **Step 1: 增加超长字数失败测试**

Append to `tests/format.test.ts`:

```ts
test("超长数量使用亿单位，不生成冗长数字", () => {
  expect(formatCount(123_456_789)).toBe("1.2 亿");
  expect(formatCount(1_000_000_000)).toBe("10 亿");
  expect(formatCount(100_000_000_000)).toBe("1000 亿");
});
```

- [ ] **Step 2: 运行测试确认失败**

Run:

```bash
npx vitest run tests/format.test.ts
```

Expected: FAIL，当前 `formatCount` 对亿级数据仍返回“万”。

- [ ] **Step 3: 实现紧凑数量格式**

Replace `formatCount`:

```ts
export function formatCount(n: number): string {
  const v = Math.max(0, Math.round(n));
  if (v < 10000) return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  if (v < 100_000_000) {
    return `${(v / 10_000).toFixed(1).replace(/\.0$/, "")} 万`;
  }
  return `${(v / 100_000_000).toFixed(1).replace(/\.0$/, "")} 亿`;
}
```

- [ ] **Step 4: 修复结果页 CSS**

In `src/pages/task/result.vue`, update:

```css
.file__text {
  flex: 1;
  min-width: 0;
  margin-left: 8px;
  overflow: hidden;
  font-size: var(--font-caption);
  line-height: 48px;
  color: var(--text-2);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.file__state {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  margin-left: 8px;
}

.asset__meta {
  display: block;
  margin-top: 3px;
  overflow: hidden;
  font-size: var(--font-note);
  line-height: 16px;
  color: var(--text-3);
  white-space: nowrap;
  text-overflow: ellipsis;
}
```

- [ ] **Step 5: 增加极端数据 Mock 记录**

In `src/mock/db.ts`, add one completed text record with:

```ts
wordCount: 123_456_789,
durationSec: 999_999,
```

and at least one paragraph so the result page can open.

- [ ] **Step 6: 扩展截图流程**

In `scripts/shoot.mjs`, add a step that opens the extreme-count record and saves:

```text
evidence/shots/result-long-count.png
evidence/shots-320/result-long-count.png
```

Assert:

```js
const fileText = await page.locator(".file__text").boundingBox();
const fileState = await page.locator(".file__state").boundingBox();
if (!fileText || !fileState || fileText.x + fileText.width > fileState.x + 1) {
  throw new Error("长字数信息覆盖了状态区域");
}
```

- [ ] **Step 7: 运行测试与截图**

Run:

```bash
npx vitest run tests/format.test.ts tests/ui-scope.test.ts
npm run shoot
node scripts/shoot.mjs --width=320 --height=568 --out=evidence/shots-320
```

Expected: 测试通过，长字数截图不重叠。

---

### Task 6: 移除遗留登录和后端路径

**Files:**
- Delete: `src/api/auth.ts`
- Modify: `src/api/request.ts`
- Modify: `src/api/misc.ts`
- Create: `src/api/local.ts`
- Modify: `src/stores/user.ts`
- Modify: `src/pages/mine/index.vue`
- Modify: `src/utils/storage.ts`
- Modify: `tests/request.test.ts`
- Modify: `tests/ui-scope.test.ts`

- [ ] **Step 1: 删除认证 API**

Delete `src/api/auth.ts`。

- [ ] **Step 2: 简化用户 Store**

Replace `src/stores/user.ts` with a settings-only store:

```ts
import { defineStore } from "pinia";
import { ref } from "vue";
import type { UserSettings } from "@/types";
import { STORAGE_KEYS, storageGet, storageSet } from "@/utils/storage";

const DEFAULT_SETTINGS: UserSettings = {
  language: "zh",
  outputFormat: "text",
  speakerSeparation: false,
  clipboardDetect: true,
};

export const useUserStore = defineStore("user", () => {
  const settings = ref<UserSettings>({
    ...DEFAULT_SETTINGS,
    ...storageGet<Partial<UserSettings>>(STORAGE_KEYS.settings, {}),
  });

  async function saveSettings(patch: Partial<UserSettings>): Promise<void> {
    settings.value = { ...settings.value, ...patch };
    storageSet(STORAGE_KEYS.settings, settings.value);
  }

  return { settings, saveSettings };
});
```

- [ ] **Step 3: 简化请求层与杂项 API**

In `src/api/request.ts`, remove `AUTH_EXPIRED_EVENT`、`handleUnauthorized`、token/header/device-id logic and login navigation. Keep only Mock routing and the HTTP helper needed by future model API calls.

In `src/api/misc.ts`, keep `getAppConfig`、`getFaqs`、`getAgreement`; remove `checkVersion`、`submitFeedback`、`uploadImage` and their unused imports.

- [ ] **Step 4: 本地统计**

Create `src/api/local.ts`:

```ts
import { request } from "./request";
import type { UserStats } from "@/types";

export function getLocalStats() {
  return request<UserStats>({ url: "/user/stats" });
}
```

In `src/pages/mine/index.vue`, replace `getStats` from `@/api/auth` with `getLocalStats` from `@/api/local`. Android implementation will later read Room; H5 continues to use the Mock route.

- [ ] **Step 5: 移除废弃类型和存储键**

Remove `token` and `user` from `STORAGE_KEYS` if no remaining references. Remove login-only tests from `tests/request.test.ts` and add a test that 401 does not navigate to a login page.

- [ ] **Step 6: 运行全量测试**

Run:

```bash
npx vitest run
npm run type-check
```

Expected: PASS。

---

### Task 7: 全量回归与 debug APK

**Files:**
- Modify: `scripts/shoot.mjs` only if assertions fail.

- [ ] **Step 1: H5 构建与测试**

Run:

```bash
npm run type-check
npx vitest run
npm run build:h5
```

Expected: 全部通过。

- [ ] **Step 2: 三档截图回归**

Run:

```bash
npm run shoot
node scripts/shoot.mjs --width=320 --height=568 --out=evidence/shots-320
node scripts/shoot.mjs --width=430 --height=932 --out=evidence/shots-430
```

Expected: 0 流程中断、0 控制台错误，新增长字数截图通过。

- [ ] **Step 3: 同步 Web 资源并编译 APK**

Run:

```bash
npx cap sync android
cd android
./gradlew.bat testDebugUnitTest assembleDebug
```

Expected: `android/app/build/outputs/apk/debug/app-debug.apk` 生成。

- [ ] **Step 4: 检查 APK**

Run:

```bash
ls -lh android/app/build/outputs/apk/debug/app-debug.apk
sha256sum android/app/build/outputs/apk/debug/app-debug.apk
```

Expected: APK 存在且 SHA-256 可记录。

- [ ] **Step 5: 更新证据索引**

Append results to `docs/superpowers/specs/2026-12-14-app-functional-design.md`:

- Capacitor 版本。
- JDK/Android SDK 版本。
- 测试数量。
- 三档截图数量。
- APK 路径和 SHA-256。
- 明确“未做真机验收”。

---

## 后续计划边界

本计划完成后，下一份实施计划处理真实链接解析与平台适配器；再下一份处理下载、MediaStore、播放与裁剪；最后处理转写、安全存储和 GitHub Release。每份计划都必须能独立构建和验收。
