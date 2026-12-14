/**
 * Mock 数据：演示任务、样例文稿和任务推进逻辑。
 * 链接任务按时间自动推进：解析 → 获取信息 → 下载 / 转写 → 整理 → 完成。
 * 文件任务（界面上已无入口）仍是 排队 → 上传 → 转写 → 整理 → 完成。
 */
import type {
  ContentDetail,
  CreateFileTaskPayload,
  ExtractKind,
  LinkTaskType,
  Paragraph,
  Task,
  TaskSource,
  TaskOptions,
  TaskStage,
  TaskStatus,
  UploadToken,
} from "@/types";
import { STORAGE_KEYS, storageGet, storageRemove, storageSet } from "@/utils/storage";
import { extractKindOfTask, linkTypeOfSource } from "@/utils/taskMeta";
import { detectLinkContent } from "@/utils/validate";

const DB_VERSION = 6;
const PENDING_MS = 600;
const UPLOAD_MS = 2500;
const TRANSCRIBE_MS = 9000;
const POLISH_MS = 1500;

/** 链接任务各阶段的时长（毫秒） */
export const LINK_STAGE_MS = {
  resolve: 900,
  fetch: 700,
  video: 4500,
  audio: 3500,
  images: 3000,
  transcribe: 6000,
  polish: 1000,
};

/** 需要上传阶段的来源（链接类任务没有上传） */
const FILE_SOURCES: TaskSource[] = ["album_video", "audio_file", "wechat_media", "album_image"];

export interface MockTaskRecord {
  task: Task;
  /** 开始处理的时间戳；文件任务在此之前为排队中 */
  startedAt: number;
  /** 进行到这个进度后失败，用于演示失败态 */
  failAtProgress?: number;
}

export interface MockDb {
  version: number;
  records: MockTaskRecord[];
}

export type SampleKind = "meeting" | "review" | "interview" | "video" | "article" | "ocr";

/** 样例文稿的原始写法：[开始秒， 结束秒， 说话人， 文本] */
type SampleLineSec = [number, number, string, string];

/** 接口返回的文稿段落：[开始毫秒， 结束毫秒， 说话人， 文本] */
type SampleLine = [number, number, string, string];

const SAMPLE_LINES_SEC: Record<SampleKind, SampleLineSec[]> = {
  meeting: [
    [0, 24, "说话人 1", "大家好，今天周会主要有三件事：先同步各条线的进度，再过一下需要协调的问题，最后确认下周的安排。每个人控制在三分钟左右。"],
    [24, 51, "说话人 2", "我先说客户端。转写结果页本周完成了初稿，复制和导出两个主操作已经接上，剩下的时间戳视图下周二之前可以提测。"],
    [51, 78, "说话人 2", "有一个问题需要确认，超过一百兆的文件是走分片上传还是先压缩再传，这个会影响上传页的进度展示，希望今天能定下来。"],
    [78, 104, "说话人 1", "建议走分片，压缩会损失音质，识别率会下降。这个我来对接后端，你这边先把分片进度的展示做好。"],
    [104, 132, "说话人 3", "服务端这边，链接解析接口已经上线，抖音和快手两家平台的成功率都在九成以上，B站的还有一部分长视频超时，正在排查。"],
    [132, 158, "说话人 3", "另外提醒一下，转写任务是异步的，前端轮询间隔建议不要低于两秒，高峰期我们会有限流。"],
    [158, 186, "说话人 2", "收到，现在就是两秒一次。失败重试是放在用户手动点，还是后台自动重试一次？"],
    [186, 211, "说话人 3", "后台自动重试一次就够了，连续两次失败再标成失败，这样用户看到失败的时候基本就是真的有问题。"],
    [211, 239, "说话人 1", "可以。设计这边，首页和链接提取页的视觉稿已经更新，图标统一成线性图标，按钮颜色加深了一档，保证白字的对比度达标。"],
    [239, 266, "说话人 1", "测试这边下周一开始回归，重点看三块：大文件上传、链接提取的各种异常，还有历史记录的删除和筛选。"],
    [266, 296, "说话人 2", "明白。那我把提测时间提前到周一晚上，周二留给测试完整跑一天。分片上传的接口文档我今天发群里。"],
    [296, 332, "说话人 1", "好，今天先到这里。总结一下：分片上传今天定方案，客户端周二前提测，服务端排查长视频超时，下周一测试介入。散会。"],
  ],
  review: [
    [0, 26, "说话人 1", "三季度整体目标是四项，完成了三项半。转写成功率从百分之八十六提升到九十二，平均等待时间从四分钟压到一分半。"],
    [26, 52, "说话人 1", "没完成的是新用户次日留存，目标是百分之三十，实际做到百分之二十七，差距主要在首次转写失败这部分用户。"],
    [52, 78, "说话人 2", "首次失败里，有一大半是链接粘贴不完整导致的。我们统计过，直接粘贴整段分享文案的用户接近四成。"],
    [78, 104, "说话人 2", "所以四季度第一件事，是在输入框里自动识别并提取链接，用户不需要自己删掉多余的文案。这个改动不大，但预计能把首次成功率拉高六个点。"],
    [104, 130, "说话人 1", "同意。另外转写中的等待页，现在只有一行文字，用户不知道要等多久，流失比较明显。"],
    [130, 156, "说话人 2", "会改成进度环加阶段提示，上传、转写、整理三步，再告诉用户可以离开页面。参考了几个同类产品，这样做之后退出率大概能降一半。"],
    [156, 182, "说话人 1", "结果页也要调整，现在复制按钮藏得比较深。主操作改成复制文案，导出放到次级位置，和同类产品保持一致。"],
    [182, 206, "说话人 2", "对，底部固定操作栏，拇指够得到。另外会补上时间戳视图，方便做字幕的用户直接导出字幕文件。"],
    [206, 228, "说话人 1", "好，这两件事排进四季度前四周的排期，下周五之前出方案评审。"],
  ],
  interview: [
    [0, 30, "采访者", "想先请教一下，您平时会用到语音转文字吗？一般在什么场景下用？"],
    [30, 60, "受访者", "用得挺多的。主要是开会和做访谈，以前是边听边记，经常漏掉重点，现在都是录下来回头转成文字，再整理成纪要。"],
    [60, 88, "采访者", "转出来之后，您一般还会做哪些处理？是直接用，还是要改很多？"],
    [88, 120, "受访者", "基本都要改一遍。口语里重复和语气词特别多，我会先按说话人分段，再把每段的要点提炼出来，一小时的录音大概要花四十分钟整理。"],
    [120, 148, "采访者", "如果工具能自动把重复和语气词去掉，甚至直接生成摘要，对您有帮助吗？"],
    [148, 180, "受访者", "那肯定有帮助，尤其是分说话人这一块，现在很多工具分不准，两个人一起说的时候全混在一起。摘要我觉得是锦上添花，准确率才是最重要的。"],
    [180, 212, "采访者", "您能接受转写需要等待多久？比如一小时的录音。"],
    [212, 250, "受访者", "十分钟以内都能接受，反正我一般不会守在那儿等。但一定要有通知，或者至少让我知道进度，不然我会以为它卡死了。"],
  ],
  video: [
    [0, 14, "", "三分钟，带你看完这次更新的四个重点。"],
    [14, 29, "", "第一，首页只保留分享链接入口。复制抖音、小红书、B站等平台的分享口令，回到首页粘贴即可。"],
    [29, 44, "", "第二，视频、音频、文章和图集都能识别。系统会自动判断内容类型，不需要你再手动选择。"],
    [44, 58, "", "第三，提取过程有实时进度。解析、识别、整理三个阶段一目了然，中途可以放心离开。"],
    [58, 72, "", "第四，结果页可以复制文案，也可以下载视频、提取音频或保存图集。历史记录会显示来源平台。"],
  ],
  article: [
    [0, 0, "", "本周，多家内容平台相继开放了视频字幕的公开接口，第三方工具可以在用户授权后直接获取字幕文本，不必再对音频做识别。"],
    [0, 0, "", "对转写类产品来说，这是一把双刃剑。有字幕的视频提取速度会明显加快，但对没有字幕的存量内容，语音识别依然是唯一可行的方案。"],
    [0, 0, "", "另一个值得关注的变化是端侧模型的普及。新一季的中高端手机已经可以离线完成十几分钟的会议转写，弱网环境下的可用性大幅提升。"],
    [0, 0, "", "不过端侧方案在长音频和多人对话上的表现仍有差距，行业里比较一致的判断是：短期内云端的识别准确率和端侧的响应速度会并存，由产品按场景调度。"],
    [0, 0, "", "监管层面，个人信息保护的要求进一步细化。录音、影像这类敏感内容在上传前必须取得明确同意，并在任务结束后按约定时长清理。"],
    [0, 0, "", "对开发者的建议是：尽早把上传告知、留存周期和删除入口做进产品流程，而不是等到上架审核时再补。"],
  ],
  ocr: [
    [0, 0, "", "第三章 需求分析：需求 = 用户目标 + 使用场景 + 约束条件；区分“用户说的”和“用户真正需要的”。"],
    [0, 0, "", "需求优先级：影响面 × 紧急度 × 实现成本；先用最小方案验证，再决定是否加大投入。"],
    [0, 0, "", "常见误区：只访谈一类用户；把方案当需求；忽略异常流程。"],
    [0, 0, "", "作业：选取一个常用功能，列出它的三个异常场景，并给出对应的提示文案。"],
  ],
};

/** 接口约定时间是毫秒，这里统一换算 */
const SAMPLES: Record<SampleKind, SampleLine[]> = Object.fromEntries(
  (Object.keys(SAMPLE_LINES_SEC) as SampleKind[]).map((kind) => [
    kind,
    SAMPLE_LINES_SEC[kind].map(([start, end, speaker, text]) => [
      start * 1000,
      end * 1000,
      speaker,
      text,
    ]),
  ])
) as Record<SampleKind, SampleLine[]>;

/** 各样例对应的音视频时长（秒），没有时长的文稿为 0 */
const SAMPLE_DURATION: Record<SampleKind, number> = {
  meeting: 332,
  review: 228,
  interview: 250,
  video: 72,
  article: 0,
  ocr: 0,
};

/** 各平台的演示标题、简介、时长与视频画幅（宽高比） */
const PLATFORM_DEMO: Record<
  string,
  { title: string; description: string; tags: string[]; durationSec: number; ratio?: number }
> = {
  抖音: {
    title: "三分钟看懂产品更新",
    description:
      "三分钟，带你看完这次更新的四个重点：首页只留一个入口，粘贴即识别；视频、音频、文字随你选；标题、简介、标签一并带出。",
    tags: ["产品更新", "效率工具", "独立开发"],
    durationSec: 72,
    ratio: 9 / 16,
  },
  哔哩哔哩: {
    title: "三季度复盘：三分半讲完四个目标",
    description:
      "三季度整体目标是四项，完成了三项半。本期聊首次提取失败的原因：链接粘贴不完整、等待过程没有反馈，以及四季度的改进方案。",
    tags: ["产品复盘", "数据驱动", "三季度"],
    durationSec: 228,
    ratio: 16 / 9,
  },
  快手: {
    title: "周末去哪儿：三块钱的快乐",
    description: "周末两个人、三块钱的公交票，从城西坐到海边。不赶时间，随手拍了一路。",
    tags: ["生活记录", "周末去哪儿", "日常"],
    durationSec: 58,
    ratio: 9 / 16,
  },
  红果短剧: {
    title: "第 12 集：迟到十年的道歉",
    description: "他终于说出了那句迟到十年的道歉。每周三、周六更新，全集免费看。",
    tags: ["短剧", "都市情感", "全集免费"],
    durationSec: 126,
    ratio: 9 / 16,
  },
  小红书: {
    title: "需求分析课堂笔记",
    description:
      "需求分析课堂笔记：需求 = 用户目标 + 使用场景 + 约束条件。区分“用户说的”和“用户真正需要的”。",
    tags: ["课堂笔记", "产品经理", "学习方法"],
    durationSec: 0,
  },
  西瓜视频: {
    title: "三分钟看懂产品更新",
    description: "用三个真实场景，讲清楚这次更新解决了什么问题。",
    tags: ["产品更新", "效率工具"],
    durationSec: 72,
    ratio: 16 / 9,
  },
  小宇宙: {
    title: "产品复盘：怎么做才不流于形式",
    description:
      "本期我们聊了怎样做一次不流于形式的产品复盘：先看数据，再看原因，最后只定三件要做的事。",
    tags: ["播客", "产品复盘", "方法论"],
    durationSec: 332,
  },
  喜马拉雅: {
    title: "睡前故事 · 第一百期",
    description: "一百期的晚上，谢谢你还在。今晚讲一个小镇灯塔守护人的故事。",
    tags: ["睡前故事", "助眠", "晚安电台"],
    durationSec: 900,
  },
  汽水音乐: {
    title: "晚风入海",
    description:
      "《晚风入海》· 陈屿\n专辑《潮汐》\n晚风把黄昏吹进海里，我在岸边等你。\n潮水带走的名字，又被月光送回来。\n如果明天不再有风，就把今晚唱给你听。",
    tags: ["华语流行", "治愈", "夜晚"],
    durationSec: 214,
  },
  网易云音乐: {
    title: "晚风入海",
    description:
      "《晚风入海》· 陈屿\n专辑《潮汐》\n晚风把黄昏吹进海里，我在岸边等你。\n潮水带走的名字，又被月光送回来。\n如果明天不再有风，就把今晚唱给你听。",
    tags: ["华语流行", "治愈", "夜晚"],
    durationSec: 214,
  },
};

function platformOf(url: string): string {
  return detectLinkContent(url)?.platform ?? "其他平台";
}

/** 旧本地文件来源对应的样例文稿 */
export function sampleFor(source: TaskSource): SampleKind {
  switch (source) {
    case "album_video":
      return "review";
    case "wechat_media":
      return "interview";
    default:
      return "meeting";
  }
}

/** 这条任务产出的文稿用哪份样例；只拿视频或音频时没有文稿 */
function transcriptKind(task: Pick<Task, "source" | "extract" | "fileUrl">): SampleKind | null {
  const type = linkTypeOfSource(task.source);
  if (!type) return sampleFor(task.source);
  if (type === "gallery") return "ocr";
  if (type === "article") return "article";
  if (extractKindOfTask(task) !== "text") return null;
  const host = hostOf(task.fileUrl || "");
  if (type === "audio") return "meeting";
  return host.includes("bilibili") || host.includes("b23.tv") ? "review" : "video";
}

export function countWords(text: string): number {
  return text.replace(/\s/g, "").length;
}

/** 某类样例文稿的总字数 */
export function sampleWordCount(kind: SampleKind): number {
  return SAMPLES[kind].reduce((sum, line) => sum + countWords(line[3]), 0);
}

function sampleLines(
  taskId: string,
  kind: SampleKind,
  withSpeaker: boolean
): Paragraph[] {
  return SAMPLES[kind].map(([startMs, endMs, speaker, text], index) => ({
    id: `${taskId}-p${index + 1}`,
    text,
    ...(endMs > 0 ? { startMs, endMs } : {}),
    ...(withSpeaker && speaker ? { speaker } : {}),
  }));
}

let persistEnabled = true;
let db: MockDb | null = null;

/** 单元测试里关闭持久化 */
export function configureMock(options: { persist?: boolean }): void {
  persistEnabled = options.persist ?? true;
  db = null;
}

export function saveMockDb(): void {
  if (persistEnabled && db) storageSet(STORAGE_KEYS.mockDb, db);
}

function seed(now: number): MockDb {
  const iso = (daysAgo: number, hour: number, minute: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() - daysAgo);
    d.setHours(hour, minute, 0, 0);
    // 不能晚于当前时间：把"今天"的时间点压到 20 分钟前
    return d.getTime() < now ? d.getTime() : now - 20 * 60 * 1000;
  };

  const done: Pick<Task, "status" | "progress"> = { status: "completed", progress: 100 };
  /** 默认的转写设置 */
  const defaultOptions = (): TaskOptions => ({
    language: "zh",
    outputFormat: "text",
    speakerSeparation: false,
  });

  const records: MockTaskRecord[] = [
    {
      task: {
        ...done,
        id: "t_demo_video_1",
        options: defaultOptions(),
        source: "link_video",
        extract: "video",
        title: "三分钟看懂产品更新",
        fileUrl: "https://v.douyin.com/iDemoVideo/",
        durationSec: 72,
        fileSize: 13_230_602,
        createdAt: new Date(iso(0, 14, 20)).toISOString(),
      },
      startedAt: 0,
    },
    {
      task: {
        ...done,
        id: "t_demo_multi_1",
        options: defaultOptions(),
        source: "link_video",
        extract: "all",
        title: "一次旅行，两段独立视频",
        fileUrl: "https://v.douyin.com/iDemoMulti/",
        durationSec: 156,
        fileSize: 24_680_000,
        createdAt: new Date(iso(0, 13, 5)).toISOString(),
      },
      startedAt: 0,
    },
    {
      task: {
        ...done,
        id: "t_demo_bgm_1",
        source: "link_audio",
        extract: "all",
        title: "雨夜自习室 · 纯音乐",
        fileUrl: "https://music.163.com/song?id=demoBgm",
        durationSec: 185,
        fileSize: 4_420_000,
        createdAt: new Date(iso(1, 9, 15)).toISOString(),
      },
      startedAt: 0,
    },
    {
      task: {
        ...done,
        id: "t_demo_text_1",
        options: { language: "zh", outputFormat: "timestamp", speakerSeparation: false },
        source: "link_video",
        extract: "text",
        title: "三季度复盘：三分半讲完四个目标",
        fileUrl: "https://www.bilibili.com/video/BVdemo",
        durationSec: SAMPLE_DURATION.review,
        wordCount: sampleWordCount("review"),
        createdAt: new Date(iso(1, 20, 55)).toISOString(),
      },
      startedAt: 0,
    },
    {
      task: {
        ...done,
        id: "t_demo_audio_1",
        source: "link_audio",
        extract: "audio",
        title: "晚风入海",
        fileUrl: "https://qishui.douyin.com/s/iDemoTrack",
        durationSec: 214,
        fileSize: 5_348_019,
        createdAt: new Date(iso(1, 11, 30)).toISOString(),
      },
      startedAt: 0,
    },
    {
      task: {
        ...done,
        id: "t_demo_image_1",
        options: defaultOptions(),
        source: "link_gallery",
        extract: "images",
        title: "需求分析课堂笔记",
        fileUrl: "https://www.xiaohongshu.com/explore/demoGallery",
        pageCount: 9,
        wordCount: sampleWordCount("ocr"),
        createdAt: new Date(iso(2, 16, 5)).toISOString(),
      },
      startedAt: 0,
    },
    {
      task: {
        id: "t_demo_article_1",
        options: defaultOptions(),
        source: "link_article",
        extract: "text",
        title: "一周行业动态",
        status: "failed",
        progress: 38,
        failReason: "文章无法访问，可能已被删除或设为私密",
        fileUrl: "https://mp.weixin.qq.com/s/demoArticle",
        createdAt: new Date(iso(3, 10, 12)).toISOString(),
      },
      startedAt: 0,
    },
    {
      task: {
        ...done,
        id: "t_demo_podcast_1",
        source: "link_audio",
        extract: "text",
        title: "产品复盘：怎么做才不流于形式",
        fileUrl: "https://www.xiaoyuzhoufm.com/episode/demo",
        durationSec: SAMPLE_DURATION.meeting,
        wordCount: sampleWordCount("meeting"),
        options: { language: "zh", outputFormat: "text", speakerSeparation: true },
        createdAt: new Date(iso(4, 9, 40)).toISOString(),
      },
      startedAt: 0,
    },
    {
      task: {
        ...done,
        id: "t_demo_long_text_1",
        options: { language: "zh", outputFormat: "timestamp", speakerSeparation: false },
        source: "link_video",
        extract: "text",
        title: "超长课程转写：数字布局验收样例",
        fileUrl: "https://www.bilibili.com/video/BVLongText",
        durationSec: 999_999,
        wordCount: 123_456_789,
        createdAt: new Date(iso(5, 8, 30)).toISOString(),
      },
      startedAt: 0,
    },
  ];

  return { version: DB_VERSION, records };
}

function load(): MockDb {
  if (!persistEnabled) return seed(Date.now());
  const saved = storageGet<MockDb | null>(STORAGE_KEYS.mockDb, null);
  if (saved && saved.version === DB_VERSION && Array.isArray(saved.records)) return saved;
  return seed(Date.now());
}

export function getMockDb(): MockDb {
  if (!db) db = load();
  return db;
}

/** 恢复初始演示数据 */
export function resetMockDb(now = Date.now()): MockDb {
  db = seed(now);
  if (persistEnabled) storageRemove(STORAGE_KEYS.mockDb);
  return db;
}

function isActive(status: TaskStatus): boolean {
  return status === "pending" || status === "uploading" || status === "processing";
}

interface ProgressState {
  status: TaskStatus;
  stage?: TaskStage;
  progress: number;
}

const WORK_MS: Record<"video" | "audio" | "images", number> = {
  video: LINK_STAGE_MS.video,
  audio: LINK_STAGE_MS.audio,
  images: LINK_STAGE_MS.images,
};

/** 链接任务：解析 0-25，获取信息 25-45，之后按提取内容走下载或转写 */
function linkProgress(record: MockTaskRecord, now: number): ProgressState {
  const { resolve, fetch, transcribe, polish } = LINK_STAGE_MS;
  const task = record.task;
  const elapsed = now - record.startedAt;
  const finished: ProgressState = { status: "completed", progress: 100 };

  if (elapsed < resolve) {
    return { status: "processing", stage: "resolve", progress: (25 * elapsed) / resolve };
  }
  if (elapsed < resolve + fetch) {
    return {
      status: "processing",
      stage: "fetch",
      progress: 25 + (20 * (elapsed - resolve)) / fetch,
    };
  }

  const rest = elapsed - resolve - fetch;
  const kind = extractKindOfTask(task);
  if (kind === "all") {
    if (rest < polish) {
      return { status: "processing", stage: "polish", progress: 45 + (55 * rest) / polish };
    }
    return finished;
  }
  if (kind === "video" || kind === "audio" || kind === "images") {
    const total = WORK_MS[kind];
    if (rest < total) {
      return { status: "processing", stage: "download", progress: 45 + (55 * rest) / total };
    }
    return finished;
  }
  if (linkTypeOfSource(task.source) === "article") return finished;

  if (rest < transcribe) {
    return {
      status: "processing",
      stage: "transcribe",
      progress: 45 + (47 * rest) / transcribe,
    };
  }
  const waited = rest - transcribe;
  if (waited < polish) {
    return { status: "processing", stage: "polish", progress: 92 + (8 * waited) / polish };
  }
  return finished;
}

function computeProgress(record: MockTaskRecord, now: number): ProgressState {
  if (record.task.source.startsWith("link")) return linkProgress(record, now);

  const elapsed = now - record.startedAt;
  if (elapsed < 0) return { status: "pending", progress: 0 };

  const hasUpload = FILE_SOURCES.includes(record.task.source);
  let rest = elapsed;
  if (hasUpload) {
    if (elapsed < UPLOAD_MS) {
      return { status: "uploading", stage: "upload", progress: (30 * elapsed) / UPLOAD_MS };
    }
    rest = elapsed - UPLOAD_MS;
  }

  const start = hasUpload ? 30 : 5;
  if (rest < TRANSCRIBE_MS) {
    return {
      status: "processing",
      stage: "transcribe",
      progress: start + ((95 - start) * rest) / TRANSCRIBE_MS,
    };
  }
  const polish = rest - TRANSCRIBE_MS;
  if (polish < POLISH_MS) {
    return { status: "processing", stage: "polish", progress: 95 + (5 * polish) / POLISH_MS };
  }
  return { status: "completed", progress: 100 };
}

/** 推进所有进行中的任务，有变化时落盘 */
export function advanceAll(now = Date.now()): void {
  const current = getMockDb();
  let changed = false;
  for (const record of current.records) {
    if (!isActive(record.task.status)) continue;
    const state = computeProgress(record, now);
    const task = record.task;
    let next: ProgressState = state;
    if (
      record.failAtProgress !== undefined &&
      state.progress >= record.failAtProgress &&
      state.status !== "completed"
    ) {
      next = { status: "failed", progress: Math.floor(record.failAtProgress) };
    }
    const sameProgress = Math.floor(next.progress) === task.progress;
    if (next.status === task.status && next.stage === task.stage && sameProgress) continue;

    task.status = next.status;
    task.progress = Math.floor(next.progress);
    if (next.stage) task.stage = next.stage;
    else delete task.stage;

    if (task.status === "failed") {
      task.failReason = task.source.startsWith("link")
        ? "链接解析超时，请稍后重试"
        : "转写失败，请重试";
    }

    if (task.status === "completed") {
      task.completedAt = new Date(now).toISOString();
      const kind = transcriptKind(task);
      if (kind) task.wordCount = sampleWordCount(kind);
      const detail = buildDetail(task);
      const media = detail?.media ?? detail?.assets?.[0];
      if (!task.durationSec) {
        task.durationSec =
          kind && SAMPLE_DURATION[kind] ? SAMPLE_DURATION[kind] : demoDuration(task);
      }
      if (media && !task.fileSize) task.fileSize = media.size;
      if (detail?.imageCount && !task.pageCount) task.pageCount = detail.imageCount;
    }
    changed = true;
  }
  if (changed) saveMockDb();
}

let sequence = 0;

function nextId(prefix: string): string {
  sequence += 1;
  return `${prefix}_${Date.now().toString(36)}${sequence}`;
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function linkTitle(url: string, type: LinkTaskType): string {
  if (type === "article") return "一周行业动态";
  return PLATFORM_DEMO[platformOf(url)]?.title || (type === "gallery" ? "图文笔记" : "视频");
}

/** 创建链接提取任务；链接含 fail 时在 40% 处失败 */
export function createLinkRecord(
  url: string,
  type: LinkTaskType,
  extract: ExtractKind,
  now = Date.now()
): MockTaskRecord {
  const source: TaskSource =
    type === "article"
      ? "link_article"
      : type === "audio"
        ? "link_audio"
        : type === "gallery"
          ? "link_gallery"
          : "link_video";
  const task: Task = {
    id: nextId("t_link"),
    source,
    extract,
    title: linkTitle(url, type),
    status: "processing",
    stage: "resolve",
    progress: 0,
    fileUrl: url,
    options: { language: "zh", outputFormat: "text", speakerSeparation: false },
    createdAt: new Date(now).toISOString(),
  };
  const record: MockTaskRecord = { task, startedAt: now };
  if (url.includes("fail")) record.failAtProgress = 40;
  const current = getMockDb();
  current.records.unshift(record);
  saveMockDb();
  return record;
}

/** 用选好的文件创建任务 */
export function createFileRecord(payload: CreateFileTaskPayload, now = Date.now()): MockTaskRecord {
  const kind = sampleFor(payload.source);
  const durationSec = payload.durationSec || SAMPLE_DURATION[kind] || undefined;
  const task: Task = {
    id: nextId("t_file"),
    source: payload.source,
    title: payload.fileName,
    status: "pending",
    progress: 0,
    fileName: payload.fileName,
    fileSize: payload.fileSize,
    durationSec,
    pageCount: payload.pageCount,
    options: payload.options,
    createdAt: new Date(now).toISOString(),
  };
  const record: MockTaskRecord = { task, startedAt: now + PENDING_MS };
  const current = getMockDb();
  current.records.unshift(record);
  saveMockDb();
  return record;
}

export function findRecord(id: string): MockTaskRecord | undefined {
  return getMockDb().records.find((record) => record.task.id === id);
}

/** 生成文稿 */
export function buildParagraphs(task: Task): Paragraph[] {
  const kind = transcriptKind(task);
  if (!kind) return [];
  const withSpeaker = Boolean(task.options?.speakerSeparation) && kind !== "ocr";
  return sampleLines(task.id, kind, withSpeaker);
}

/** 平台给出的标题、简介、标签等；文章没有这些信息 */
export function buildDetail(task: Task): ContentDetail | undefined {
  const type = linkTypeOfSource(task.source);
  if (!type || type === "article" || !task.fileUrl) return undefined;
  const demo = PLATFORM_DEMO[platformOf(task.fileUrl)];
  if (!demo) return undefined;
  const { description, tags } = demo;

  // 一个作品可以包含多段独立视频，保存时不会拼接
  if (task.id === "t_demo_multi_1") {
    return {
      description: "一段从城西到海边的周末记录。两段视频独立上传，分别记录出发和到达时的风景。",
      tags: ["旅行", "海边", "生活记录"],
      assets: [
        {
          id: `${task.id}-v1`,
          kind: "video",
          title: "出发：城西到海边",
          quality: "1080P",
          size: 8_420_000,
          durationSec: 48,
          ratio: 9 / 16,
        },
        {
          id: `${task.id}-v2`,
          kind: "video",
          title: "到达：海边日落",
          quality: "1080P",
          size: 7_260_000,
          durationSec: 42,
          ratio: 9 / 16,
        },
      ],
    };
  }

  // 纯音乐只给出音频资源；是否有人声由用户发起转写后才知道
  if (task.id === "t_demo_bgm_1") {
    return {
      description: "《雨夜自习室》· 纯音乐\n无歌词，适合专注、阅读和睡前放松。",
      tags: ["纯音乐", "专注", "睡前"],
      assets: [
        {
          id: `${task.id}-a1`,
          kind: "audio",
          title: "雨夜自习室",
          quality: "320kbps",
          size: 4_420_000,
          durationSec: 185,
        },
      ],
    };
  }

  const kind = extractKindOfTask(task);
  if (kind === "all") {
    if (type === "gallery") return { description, tags, imageCount: task.pageCount || 9 };
    if (type === "audio") {
      return {
        description,
        tags,
        assets: [
          {
            id: `${task.id}-a1`,
            kind: "audio",
            title: demo.title,
            quality: "320kbps",
            size: 5_348_019,
            durationSec: demo.durationSec,
          },
        ],
      };
    }
    return {
      description,
      tags,
      assets: [
        {
          id: `${task.id}-v1`,
          kind: "video",
          title: demo.title,
          quality: "1080P",
          size: 13_230_602,
          durationSec: demo.durationSec,
          ratio: demo.ratio,
        },
      ],
    };
  }

  switch (kind) {
    case "video":
      return {
        description,
        tags,
        media: { quality: "1080P", size: 13_230_602, ratio: demo.ratio },
        assets: [
          {
            id: `${task.id}-v1`,
            kind: "video",
            title: demo.title,
            quality: "1080P",
            size: 13_230_602,
            durationSec: demo.durationSec,
            ratio: demo.ratio,
          },
        ],
      };
    case "audio":
      return {
        description,
        tags,
        media: { quality: type === "audio" ? "320kbps" : "192kbps", size: 5_348_019 },
        assets: [
          {
            id: `${task.id}-a1`,
            kind: "audio",
            title: demo.title,
            quality: type === "audio" ? "320kbps" : "192kbps",
            size: 5_348_019,
            durationSec: demo.durationSec,
          },
        ],
      };
    case "images":
      return { description, tags, imageCount: task.pageCount || 9 };
    default:
      return { description, tags };
  }
}

/** 平台演示数据的时长，用来给只拿视频或音频的任务补时长 */
function demoDuration(task: Task): number | undefined {
  return task.fileUrl ? PLATFORM_DEMO[platformOf(task.fileUrl)]?.durationSec || undefined : undefined;
}

/** 文件直传凭据的示例：Mock 里不真的上传 */
export function fakeUploadToken(fileName: string): UploadToken {
  const fileId = nextId("f");
  return {
    uploadUrl: "https://upload.example.com/",
    fileId,
    formData: {
      key: `upload/${fileId}/${fileName}`,
      success_action_status: "200",
    },
  };
}
