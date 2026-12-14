/** 任务来源 */
import type { Paged, TaskListStatus } from "./common";

export type TaskSource =
  | "link_video"
  | "link_audio"
  | "link_article"
  | "link_gallery"
  | "album_video"
  | "audio_file"
  | "wechat_media"
  | "album_image";

/** 任务状态 */
export type TaskStatus =
  | "pending"
  | "uploading"
  | "processing"
  | "completed"
  | "failed"
  | "canceled";

/** 用户想从链接里拿到什么；all 表示先解析作品，再按实际资源处理 */
export type ExtractKind = "all" | "video" | "audio" | "text" | "images";

/** 进行中的阶段 */
export type TaskStage =
  | "resolve"
  | "fetch"
  | "download"
  | "transcribe"
  | "polish"
  | "upload";

/** 作品里的独立媒体资源；一个作品可以包含多个视频 */
export interface MediaAsset {
  id: string;
  kind: "video" | "audio";
  title: string;
  quality: string;
  size: number;
  durationSec?: number;
  /** 视频宽高比，小于 1 为竖屏 */
  ratio?: number;
}

/** 平台给出的内容信息，随结果一并返回 */
export interface ContentDetail {
  /** 简介、文案或歌词 */
  description: string;
  tags: string[];
  /** 匿名能力边界或平台提示 */
  notice?: string;
  /** 单个视频或音频文件的信息；兼容旧记录 */
  media?: { quality: string; size: number; ratio?: number };
  /** 作品里的全部独立媒体资源 */
  assets?: MediaAsset[];
  imageCount?: number;
}

/** 输出格式 */
export type OutputFormat = "text" | "timestamp" | "srt";

export interface TaskOptions {
  language: string;
  outputFormat: OutputFormat;
  speakerSeparation: boolean;
}

export interface Task {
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
  /** 这次提取的是什么；旧记录没有，按链接类型推断 */
  extract?: ExtractKind;
  options?: TaskOptions;
  createdAt: string;
  completedAt?: string;
  transcribeStatus?: "processing" | "completed" | "failed";
  transcribeProgress?: number;
  transcribeFailReason?: string;
}

export interface Paragraph {
  id: string;
  text: string;
  startMs?: number;
  endMs?: number;
  speaker?: string;
}

export interface TaskResult {
  task: Task;
  paragraphs: Paragraph[];
  detail?: ContentDetail;
}

export type LinkTaskType = "video" | "audio" | "article" | "gallery";

export interface CreateLinkTaskPayload {
  input: string;
  extract: "all";
}

export interface UploadTokenPayload {
  fileName: string;
  fileSize: number;
  mime: string;
}

export interface UploadToken {
  uploadUrl: string;
  fileId: string;
  /** 直传时随文件一起提交的表单字段 */
  formData?: Record<string, string>;
}

export interface CreateFileTaskPayload {
  fileId: string;
  fileName: string;
  fileSize: number;
  mime: string;
  source: TaskSource;
  durationSec?: number;
  pageCount?: number;
  options: TaskOptions;
}

export type ExportFormat = "txt" | "docx" | "srt";

export interface SaveMediaPayload {
  taskId: string;
  assetIds?: string[];
  /** 图集界面使用从 1 开始的序号 */
  imageIndexes?: number[];
}

export interface SavedMedia {
  id: string;
  kind: "video" | "audio" | "image";
  title: string;
  uri: string;
  mime: string;
  size: number;
}

export interface SaveMediaResult {
  saved: SavedMedia[];
  folder: string;
}

export interface OpenMediaPayload {
  taskId: string;
  assetId: string;
}

export interface OpenMediaResult {
  opened: boolean;
}

export interface OpenImagePreviewPayload {
  taskId: string;
  imageIndexes?: number[];
}

export interface ExtractAudioPayload {
  taskId: string;
  assetId: string;
}

export interface StartTranscriptionPayload {
  taskId: string;
  assetId: string;
}

export interface ExportDocumentPayload {
  id: string;
  format: ExportFormat;
}

export interface ExportedDocument {
  uri: string;
  fileName: string;
  mime: string;
  size: number;
}

/** Android 本地任务服务；参数和返回值都通过 Capacitor 桥传递 */
export interface NativeTaskService {
  createLinkTask(payload: CreateLinkTaskPayload): Promise<{ task: Task }>;
  getTask(options: { id: string }): Promise<{ task: Task }>;
  listTasks(options: {
    page?: number;
    pageSize?: number;
    status?: TaskListStatus;
  }): Promise<Paged<Task>>;
  cancelTask(options: { id: string }): Promise<{ task: Task }>;
  retryTask(options: { id: string }): Promise<{ task: Task }>;
  deleteTask(options: { id: string }): Promise<Record<string, never>>;
  deleteTasks(options: { ids: string[] }): Promise<Record<string, never>>;
  getTaskResult(options: { id: string }): Promise<TaskResult>;
  saveMedia(payload: SaveMediaPayload): Promise<SaveMediaResult>;
  openMediaPreview(payload: OpenMediaPayload): Promise<OpenMediaResult>;
  openMediaClip(payload: OpenMediaPayload): Promise<OpenMediaResult>;
  openImagePreview(payload: OpenImagePreviewPayload): Promise<OpenMediaResult>;
  extractAudio(payload: ExtractAudioPayload): Promise<SavedMedia>;
  startTranscription(payload: StartTranscriptionPayload): Promise<{ task: Task }>;
  exportDocument(payload: ExportDocumentPayload): Promise<ExportedDocument>;
  getLocalStats(): Promise<{
    taskCount: number;
    totalDurationSec: number;
    totalWords: number;
  }>;
}
