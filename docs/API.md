# 接口与本地服务文档

当前版本不包含账号、登录态、设备标识或自建后端。H5 预览使用 `src/mock/` 模拟任务；Android 宿主通过 Capacitor 插件接入原生本地服务。`src/api/request.ts` 只保留 Mock 路由和后续模型 API 所需的 HTTP 解包能力。

## 1. 通用约定

- 请求体与响应体均为 JSON，UTF-8 编码。
- 时间使用 ISO 8601 字符串；文件大小单位字节；时长单位秒；文稿时间戳单位毫秒。
- 请求头只有 `Content-Type: application/json`，不携带 `Authorization` 或 `X-Device-Id`。
- Mock 响应格式：

```json
{ "code": 0, "message": "ok", "data": {} }
```

### 错误码

| code | 含义 | 前端处理 |
|---|---|---|
| 0 | 成功 | — |
| 40001 | 参数错误或任务不存在 | 原位提示或文字提示 |
| 40301 | 超出大小等限制 | 说明具体原因 |
| 50000 | 网络或服务异常 | 错误态 + 重试 |
| 50301 | 链接不支持或解析失败 | 提示具体原因 |

HTTP 401 按普通错误返回，不清除数据、不跳转登录页。

## 2. 主要数据结构

```ts
type TaskStatus = "pending" | "uploading" | "processing" | "completed" | "failed" | "canceled";

type TaskStage = "resolve" | "fetch" | "download" | "transcribe" | "polish" | "upload";

type ExtractKind = "all" | "video" | "audio" | "text" | "images";

interface Task {
  id: string;
  source: TaskSource;
  title: string;
  status: TaskStatus;
  stage?: TaskStage;
  progress: number;
  failReason?: string;
  fileUrl?: string;
  fileName?: string;
  fileSize?: number;
  durationSec?: number;
  pageCount?: number;
  wordCount?: number;
  extract?: ExtractKind;
  options?: TaskOptions;
  createdAt: string;
  completedAt?: string;
  transcribeStatus?: "processing" | "completed" | "failed";
  transcribeProgress?: number;
  transcribeFailReason?: string;
}

interface Paragraph {
  id: string;
  text: string;
  startMs?: number;
  endMs?: number;
  speaker?: string;
}

interface TaskResult {
  task: Task;
  paragraphs: Paragraph[];
  detail?: ContentDetail;
}
```

`ContentDetail` 包含简介、标签、媒体资源或图集数量；一个作品可以返回多个独立视频资源。

## 3. Mock 任务接口

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/tasks/link` | 创建链接识别任务 |
| GET | `/tasks/:id` | 查询任务 |
| GET | `/tasks` | 历史记录分页与状态筛选 |
| DELETE | `/tasks/:id` | 删除一条记录 |
| DELETE | `/tasks` | 批量删除记录 |
| POST | `/tasks/:id/cancel` | 取消任务 |
| POST | `/tasks/:id/retry` | 重试失败或已取消任务 |
| GET | `/tasks/:id/result` | 获取作品详情与文稿 |
| GET | `/tasks/:id/export` | 获取 Mock 导出地址 |
| GET | `/user/stats` | 本机提取统计 |

### POST /tasks/link

首页只提交分享文本，不在客户端预判作品类型：

```json
{
  "input": "7.89 复制打开抖音看看这个视频 https://v.douyin.com/example/",
  "extract": "all"
}
```

响应：`data: { "task": Task }`。Mock 服务端从分享文本中提取 URL 并识别平台/类型；`extract: "all"` 表示先解析作品，再按实际资源展示保存和转写入口。

错误：`40001` 链接格式不正确；`50301` 暂不支持该平台。

### GET /tasks

查询参数：`page`（从 1 开始）、`pageSize`（默认 20）、`status`（`processing`、`completed`、`failed`、`canceled`）。

响应：`data: { list, total, page, pageSize, hasMore }`，按 `createdAt` 倒序。

### GET /tasks/:id/result

仅已完成任务可获取。响应为 `TaskResult`；文章和图集没有时间戳，文稿段落只有 `text`。

## 4. 本机设置、存储与统计

- `UserSettings` 保存在 `vvt:settings`，不调用远端设置接口。
- Android 任务、文稿段落和转写状态保存在本地 SQLite；WorkManager 使用 `link_resolve_serial` 与 `link_transcribe_serial` 两条唯一串行链，重任务在进程内还通过 `SerialTaskGate` 串行执行。
- Android 模型 API 配置保存在 `model_config_secure` SharedPreferences，API Key 使用 Android Keystore AES/GCM 加密；桥接层只返回 `hasApiKey`，不把明文 Key 返回 WebView。保存时留空表示保留原 Key。
- `getLocalStats()` 读取 `/user/stats`；H5 由 Mock 计算，Android 读取本地 SQLite 统计。
- 清除应用数据会同时删除任务、设置、安全配置和缓存。

## 5. 应用内容

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/app/config` | 内置应用配置 |
| GET | `/faqs` | 常见问题，可按 `scene=link` 筛选 |
| GET | `/agreements/privacy` | 隐私说明 |

不提供版本检查、意见反馈、截图上传、客服或账号接口。

## 6. Android 原生桥

TypeScript 通过 `src/services/platform.ts` 选择实现：

- H5：`mockLinkExtractor`。
- Android：`nativeLinkExtractor`，调用 Capacitor `LinkExtractor` 插件。

桥接层只传任务 ID、URI、起止毫秒、图片序号等小数据，不传视频字节或 Base64。真实解析、下载、MediaStore、播放裁剪和转写能力在 Kotlin 插件中实现。

### 6.1 任务与历史

| 方法 | 参数 | 返回 |
|---|---|---|
| `resolveLink` | `{ input }` | `{ work }`，仅供调试和兼容调用 |
| `createLinkTask` | `{ input }` | `{ task }` |
| `getTask` | `{ id }` | `{ task }` |
| `listTasks` | `{ page?, pageSize?, status? }` | `{ list, total, page, pageSize, hasMore }` |
| `cancelTask` | `{ id }` | `{ task }` |
| `retryTask` | `{ id }` | `{ task }` |
| `deleteTask` | `{ id }` | `{}` |
| `deleteTasks` | `{ ids: string[] }` | `{}` |
| `getTaskResult` | `{ id }` | `TaskResult` |
| `getLocalStats` | 无 | `{ taskCount, totalDurationSec, totalWords }` |

任务状态与 Mock 一致；转写状态独立于任务状态，因此转写过程中任务仍为 `completed`，历史记录不会消失。

### 6.2 媒体保存、预览与音频提取

| 方法 | 参数 | 返回/行为 |
|---|---|---|
| `saveMedia` | `{ taskId, assetIds?, imageIndexes? }` | `{ saved: SavedMedia[], folder }` |
| `openMediaPreview` | `{ taskId, assetId }` | `{ opened: true }`，打开 ExoPlayer 原生预览页 |
| `openMediaClip` | `{ taskId, assetId }` | `{ opened: true }`，打开 0.1 秒精度裁剪页 |
| `openImagePreview` | `{ taskId, imageIndexes? }` | `{ opened: true }`，打开 Coil 原生图集页 |
| `extractAudio` | `{ taskId, assetId }` | `SavedMedia`，音轨保存到 `Music/链接提取/` |

```ts
interface SavedMedia {
  id: string;
  kind: "video" | "audio" | "image";
  title: string;
  uri: string;
  mime: string;
  size: number;
}
```

视频与片段保存到 `Movies/链接提取/`，图片保存到 `Pictures/链接提取/`。发布通过 MediaStore 完成，不申请全局存储权限。

### 6.3 转写

| 方法 | 参数 | 返回 |
|---|---|---|
| `startTranscription` | `{ taskId, assetId }` | `{ task }`，状态为 `transcribeStatus: "processing"` |

- Android 13+ 首次转写会请求通知权限；拒绝后仍可继续后台转写。
- OpenAI 兼容接口使用 `POST {baseUrl}/audio/transcriptions`，详细时间戳不受支持时回退到 JSON。
- 超过 20 MB 的音频按 8 分钟切片，时间戳按切片偏移合并。
- 无人声时返回空段落，不按失败处理。
- 转写进度通过 `getTask` 轮询；完成或失败后分别更新 `transcribeStatus` 与 `transcribeFailReason`。

### 6.4 文稿导出

| 方法 | 参数 | 返回 |
|---|---|---|
| `exportDocument` | `{ id, format: "txt" \| "srt" \| "docx" }` | `ExportedDocument` |

```ts
interface ExportedDocument {
  uri: string;
  fileName: string;
  mime: string;
  size: number;
}
```

文件发布到 `Download/链接提取/`。TXT 保存段落文本，SRT 保存毫秒级时间戳，DOCX 为最小 Office Open XML 文档。

### 6.5 模型 API 配置

| 方法 | 参数 | 返回 |
|---|---|---|
| `getModelApiConfig` | 无 | `ModelApiPublicConfig` |
| `saveModelApiConfig` | `{ provider, baseUrl, apiKey?, transcribeModel, visionModel?, textModel? }` | `ModelApiPublicConfig` |

```ts
interface ModelApiPublicConfig {
  provider: ModelProvider;
  baseUrl: string;
  transcribeModel: string;
  visionModel: string;
  textModel: string;
  hasApiKey: boolean;
}
```

`saveModelApiConfig` 校验 Base URL 与转写模型；`apiKey` 为空时保留已有密钥。原生实现不会把密钥写入日志或返回 WebView。

接口验收记录保存在 `evidence/`。

## 7. Mock 演示规则

| 输入 | 结果 |
|---|---|
| 链接中包含 `unsupported` | 创建任务返回 `50301` |
| 链接中包含 `fail` | 任务进行到约 40% 后失败 |
| 分享文本中没有合法 URL | 首页原位提示，不发请求 |

Mock 数据使用本地存储 `vvt:mock_db` 持久化；在设置里“清除缓存”会恢复初始演示数据。极端长文稿样例为 `t_demo_long_text_1`，用于验证长字数、长时长和标题省略。
