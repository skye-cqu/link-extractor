import type { OutputFormat } from "./task";

export interface UserStats {
  taskCount: number;
  totalDurationSec: number;
  totalWords: number;
}

export interface UserSettings {
  language: string;
  outputFormat: OutputFormat;
  speakerSeparation: boolean;
  clipboardDetect: boolean;
}
