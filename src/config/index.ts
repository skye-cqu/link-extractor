/**
 * 应用级常量与环境配置。
 * 接通后端时只需要改 .env 里的两个值，不要改这里。
 */
export const APP_NAME = "链接提取";
export const APP_VERSION = "1.0.0";

/** 后端接口基础地址 */
export const API_BASE_URL: string =
  import.meta.env.VITE_API_BASE_URL || "https://example.com/api/v1";

/** 是否使用内置 Mock 数据；后端就绪后在 .env 里设为 false */
export const USE_MOCK: boolean = import.meta.env.VITE_USE_MOCK !== "false";

export const REQUEST_TIMEOUT = 15000;
