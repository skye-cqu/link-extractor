# 链接提取 Android 实际功能设计

日期：2026-12-14  
状态：方向已确认，进入实施。当前交付目标是可编译、可桌面验证的 Android APK；不包含真机验收。

## 1. 目标

在现有 uni-app 3 + Vue 3 UI 基础上，接入真实能力：

- 用户粘贴分享链接，手动开始识别；首页不提前判定作品类型。
- 识别后按实际资源展示视频、音频、图集或正文。
- 多视频独立预览、保存和裁剪；图集支持部分保存。
- 视频预览与 0.1 秒级片段裁剪。
- 下载支持断点续传，默认保存到系统媒体库的独立文件夹。
- 媒体资源由用户主动发起转写；无人声时显示“没有识别到文字”。
- 已识别、未转写、未保存的作品保留在历史记录中。
- 本地优先，不搭自建服务器，不引入账号体系。
- 最终通过 GitHub Release 分发 APK，不上架应用商店。

## 2. 已确认决策

- 最低系统：Android 10（API 29）。
- 架构：保留现有 uni-app H5 UI，Android 宿主使用 Capacitor + Kotlin 原生插件承担媒体、下载、存储和后台任务。
- 平台：有成熟方案且能在现有约束下验证打通的，尽量一起接入；不为追求覆盖率绕过登录、签名、验证码或 DRM。
- 真机：本期不配置真机验收，以 JVM/Robolectric、接口实测、H5 截图和 APK 编译为验收依据。
- 裁剪精度：0.1 秒。
- API Key：由用户后续在手机端填写；开发过程不索取、不读取真实 Key。
- 分发：GitHub Release，侧载 APK。

## 3. 非目标

- 自建后端、账号、登录、云同步、客服、反馈、广告、会员。
- 验证码破解、登录墙绕过、DRM 绕过、Cookie 账号导入、TLS 指纹伪装、代理池。
- 保证互联网上任意链接都能解析。
- 真机性能、耗电和不同厂商 ROM 的实测结论。
- 应用商店政策审核。

## 4. 总体架构

```text
uni-app H5 UI（Vue3）
  ├─ 本地任务 Store / 状态机
  ├─ H5 Mock（仅浏览器预览）
  └─ Capacitor Android Host
       ├─ TypeScript ↔ Kotlin Plugin Bridge
       ├─ LinkResolver + PlatformAdapter
       ├─ DownloadManager（OkHttp / Range / .part）
       ├─ MediaRepository（Room / DataStore）
       ├─ MediaStoreExporter（相册独立文件夹）
       ├─ PlayerController（Media3 ExoPlayer）
       ├─ ClipExporter（Media3 Transformer，0.1 秒）
       ├─ TranscriptionEngine（分段 / 重试 / 合并）
       └─ WorkScheduler（WorkManager，串行任务）
```

### 4.1 为什么保留 uni-app H5

现有 UI、路由、交互和三档尺寸截图已经验收。Capacitor 可以直接承载现有 H5 构建，避免重写已稳定的 Vue UI，也不依赖 DCloud appid 或云打包账号。

### 4.2 为什么解析器不直接绑定 Python 下载器

yt-dlp 等项目适合作为桌面对照工具和解析规则参考，但不是成熟的 Android 原生运行时。直接嵌入 Python 会显著增加包体积、启动成本和维护风险。Android 运行时使用薄的原生平台适配器，复用 OkHttp、Jsoup、kotlinx.serialization 等成熟组件。

## 5. 平台适配矩阵

以下结论以 `evidence/feasibility/2026-12-13/` 的匿名实测为依据。

| 平台 | 目标能力 | 当前证据 | 产品边界 |
| --- | --- | --- | --- |
| 抖音 | 标题、简介、标签、多视频、图集、音频 | 详情接口可匿名取元数据和媒体地址；视频直链需要 Referer；图集样本只有 1 张 | 多图完整性需要更多样本；媒体地址短时有效，需重新解析 |
| 哔哩哔哩 | 标题、简介、标签、视频、音频 | `view`、`tags`、无签名 `playurl` 可用；最高实测 480p；直链需要 Referer | 不实现 WBI 伪造；清晰度以匿名实际返回为准 |
| 快手 | 标题、时长、视频、封面 | 手机 UA 的 `INIT_STATE` 可拿视频直链 | 图集和 App 短码落地作品需补样本 |
| 红果短剧 | 剧名、简介、标签、封面、公开单集 | 第 1 集 SSR 直出 360p MP4 | 第 2 集起需要设备签名，本期不绕过；仅支持页面公开直出的内容 |
| 网易云音乐 | 免费歌曲信息、歌词、音频 | 免费歌曲可匿名取得外链音频 | 会员/付费内容不支持 |
| 汽水音乐 | 歌曲信息、歌词、公开试听片段 | 元数据和逐句歌词可用；页面标明匿名仅试听 | 不绕过 `playable_range`；只保存平台允许的试听片段，不承诺整曲下载 |
| 小红书 | 笔记标题、正文、标签、图片/视频 | 当前缺少 App 分享样本，匿名首页进入登录墙 | 适配器先实现，真实链接验收待样本；未验证前不宣称支持 |
| 微信公众号（扩展） | 标题、正文、图片 | 1 篇公开文章可解析，另 1 篇被安全验证拦截 | 仅公开可读文章；遇到验证页停止 |
| 小宇宙（扩展） | 单集标题、shownotes、音频 | 公开单集页 `og:audio` 和 `NEXT_DATA` 可用 | 付费/私密单集不支持 |
| 喜马拉雅（扩展） | 免费声音标题、简介、音频 | 免费声音 `tracks.json` 可用 | 付费声音不支持 |

平台适配器统一实现：

```ts
interface ResolveRequest {
  input: string;
}

interface ResolvedWork {
  platform: string;
  title: string;
  description: string;
  tags: string[];
  assets: ResolvedAsset[];
  images: ResolvedImage[];
}

interface ResolvedAsset {
  id: string;
  kind: "video" | "audio";
  title: string;
  url: string;
  headers: Record<string, string>;
  mime: string;
  quality: string;
  size?: number;
  durationMs?: number;
  width?: number;
  height?: number;
  expiresAt?: number;
}
```

URL、Headers 和过期时间属于临时解析结果，不长期写入历史记录；再次下载时重新解析。

## 6. 本地数据模型

### 6.1 Work

```ts
type WorkStatus =
  | "resolving"
  | "ready"
  | "downloading"
  | "downloaded"
  | "transcribing"
  | "completed"
  | "failed"
  | "canceled";

interface Work {
  id: string;
  input: string;
  platform: string;
  title: string;
  status: WorkStatus;
  stage?: "resolve" | "download" | "transcribe" | "export";
  progress: number;
  errorCode?: string;
  errorMessage?: string;
  createdAt: number;
  updatedAt: number;
}
```

### 6.2 Asset

```ts
interface Asset {
  id: string;
  workId: string;
  kind: "video" | "audio" | "image";
  title: string;
  mime: string;
  quality: string;
  size?: number;
  durationMs?: number;
  width?: number;
  height?: number;
  localPath?: string;
  exportedUri?: string;
  checksum?: string;
}
```

### 6.3 Transcript

```ts
interface TranscriptSegment {
  id: string;
  workId: string;
  assetId: string;
  index: number;
  startMs: number;
  endMs: number;
  text: string;
  speaker?: string;
}

interface TranscriptSummary {
  workId: string;
  assetId: string;
  segmentCount: number;
  wordCount: number;
  language?: string;
  model?: string;
}
```

长文稿按段存入 Room，页面分页/虚拟列表读取，不把全部段落放进单个响应对象。

## 7. 任务状态机

```text
resolving → ready → downloading → downloaded → transcribing → completed
                 ↘ failed ↗          ↘ failed ↗          ↘ failed ↗
任何进行中状态 → canceled
```

约束：

- 同一时刻最多一个下载或转写任务。
- 识别完成后立即写入历史记录，不等待转写或保存。
- 下载和转写使用 WorkManager 持久化；进程被杀后恢复。
- 取消不删除已完成的识别结果。
- 重试从失败阶段继续，不重复已完成的分段。

## 8. UI 调整

### 8.1 首页

- 保留固定 144px 输入框和“开始识别”。
- 删除 `detectLinkContent()` 对作品类型的预判。
- 只做 URL 提取和平台识别；平台识别失败不阻止提交，由解析器返回明确错误。
- 任务接口只接收原始分享文本/URL。

### 8.2 作品页

- `imageCount` 升级为真实图片列表。
- 多视频继续逐条展示。
- 元数据采用标签/双行布局，长数字不挤压操作区。
- 字数使用紧凑格式：`15.2 万字`、`1.2 亿字`；完整值可点击查看。
- `.file__text` 增加 `min-width: 0`；状态区 `flex-shrink: 0`。
- `.asset__meta` 增加换行/省略保护。
- 长文稿使用分段渲染，不一次性创建十万级节点。

### 8.3 片段面板

- 保留仿剪映时间轴和左右手柄。
- 手柄步进 0.1 秒。
- 时间轴缩略图改为真实低分辨率帧图，原生异步生成。
- 预览使用原生 ExoPlayer，不使用 Mock 定时器。

## 9. 下载与保存

### 9.1 下载

- OkHttp 单连接下载，支持 HTTP Range 续传。
- 临时文件：应用私有缓存目录 `<assetId>.part`。
- 下载前检查剩余空间、Content-Length、MIME 和最大时长/大小限制。
- 成功后校验大小/哈希，原子移动到正式缓存文件。
- 429 遵循 `Retry-After`；网络错误指数退避，最多自动重试 2 次。
- 长任务显示前台服务通知。

### 9.2 保存位置

```text
Movies/链接提取/
Pictures/链接提取/
Music/链接提取/
Documents/链接提取/
Download/链接提取/
```

- 媒体文件通过 MediaStore 发布。
- 文档通过 Storage Access Framework 或 Downloads 集合发布。
- 文件名包含标题、日期和短 ID，避免覆盖。
- 用户无需每次选择目录；设置页后续可提供默认位置选项。

### 9.3 权限

- Android 10+：写入自己创建的 MediaStore 媒体不申请存储权限。
- Android 13+：仅在读取其他应用媒体时申请 `READ_MEDIA_*`。
- Android 13+：长任务需要通知时申请 `POST_NOTIFICATIONS`。
- 前台服务按需声明 `FOREGROUND_SERVICE`、`FOREGROUND_SERVICE_DATA_SYNC`、`FOREGROUND_SERVICE_MEDIA_PROCESSING`。
- 不在启动时批量申请权限。

## 10. 播放与裁剪

- ExoPlayer 负责本地/在线播放、硬解、缓冲、拖动和音轨。
- 多个视频复用一个播放器，切换时释放。
- 时间轴帧图使用 `MediaMetadataRetriever` 或 Media3 能力，在后台生成有限数量的低分辨率图片。
- Media3 Transformer 配置 `startPositionMs` / `endPositionMs`，步进 100ms。
- 优先 transmux；不支持时自动回退转码。
- 输出先写临时文件，成功后再发布到 MediaStore。
- 对隐私敏感裁剪提供“彻底移除”模式，允许重新编码，避免 edit list 保留不可见原始数据。

## 11. 转写

- 用户点击“转写文字”后才开始。
- 音频统一转换为 16kHz 单声道。
- 按静音或 20–30 秒分段，段间保留少量重叠。
- 每段请求独立落盘；失败只重试失败段。
- 支持 OpenAI 兼容的 `/audio/transcriptions` 接口，也保留服务商适配层。
- 401：提示检查 Key；429：退避；5xx/超时：有限重试。
- 合并时校正时间戳并去重重叠文字。
- 无人声：空结果，状态仍为完成，UI 显示“没有识别到文字”。
- API Key 使用 Android Keystore 加密，不明文写入 SharedPreferences。

## 12. 安全与风控

- 串行执行、解析缓存、文件大小/时长上限。
- 遇到验证页、登录墙、签名门槛或 DRM 立即停止，不自动变通。
- 不实现代理池、Cookie 导入、签名伪造、验证码识别、TLS 指纹伪装。
- 不记录 API Key、完整媒体 URL 或用户文稿到日志。
- 下载内容视为不可信数据，不执行其中代码。
- 仅支持用户有权保存的公开内容。

## 13. 测试与验收

### 13.1 自动化测试

- Vitest：URL 提取、平台路由、状态机、长数字格式、UI 范围。
- JVM/Robolectric：Room、WorkManager、下载续传、MediaStore 写入、Transformer 参数。
- Fixture：脱敏公开页面/JSON，验证解析器。
- H5 Playwright：390×844、320×568、430×932 全流程截图。
- 编译：`npm run type-check`、`npx vitest run`、`npm run build:h5`、Android assembleDebug/Release。

### 13.2 真实链接验收

- 每个平台维护公开链接验收集，低频率运行。
- 验收集覆盖正例和负例，要求结果符合平台边界。
- 真实链接测试不进入每次提交的 CI。
- 小红书缺少 App 分享样本前，验收状态为“未验证”。

### 13.3 性能预算

- 首页冷启动不因原生媒体库初始化阻塞。
- 本地视频首帧目标小于 800ms（桌面/JVM 无法证明，仅作为真机后续指标）。
- 拖动时间轴不触发全量列表渲染。
- 1 分钟片段导出目标小于 30 秒（取决于设备编码器，真机待测）。
- 长文稿分页后页面节点数不随总字数线性增长。

## 14. 构建与发布

- Windows 安装 Microsoft OpenJDK 21、Android SDK Platform 37 与 Build Tools；AGP 9 已内置 Kotlin 支持，不再应用 `kotlin-android` 插件。
- 使用 Capacitor 9.2.0 生成标准 Android Gradle 工程。
- H5 构建产物同步到 `android/app/src/main/assets/public`。
- 原生能力放在 `android/app/src/main/java/...` 或独立 Kotlin library，便于 JVM/Robolectric 测试。
- 生成 debug APK 和 release APK。
- release 使用本地签名，不提交签名密钥到仓库。
- GitHub Actions 执行类型检查、Vitest、JVM 测试和 `assembleRelease`。
- GitHub Release 上传 APK、SHA-256 和简短说明。
- 仓库名称、可见性和 Release 标签在发布前确认。

## 15. 当前未验证项

- 小红书真实 App 分享链接。
- 抖音真正多图作品、快手图集和 App 短码作品。
- 红果第 2 集以后内容。
- 汽水整曲下载的平台规则边界。
- 真机上的播放、裁剪、耗电和厂商 ROM 兼容性。
