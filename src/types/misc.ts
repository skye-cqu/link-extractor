import type { OutputFormat, TaskSource } from "./task";

export interface AppConfig {
  appName: string;
  pcSiteUrl?: string;
  service: {
    hours: string;
    phone?: string;
    email?: string;
    onlineUrl?: string;
  };
  link: {
    placeholder: string;
    platforms: string[];
  };
  options: {
    languages: { label: string; value: string }[];
    outputFormats: {
      label: string;
      value: OutputFormat;
      sources: TaskSource[];
    }[];
  };
  limits: {
    maxFileSize: number;
    maxDurationSec: number;
    maxImages: number;
  };
}

export interface Faq {
  id: string;
  category: string;
  question: string;
  answer: string;
}

export type FaqScene = "link" | "general";

export type AgreementType = "terms" | "privacy";

export interface Agreement {
  title: string;
  content: string;
}
