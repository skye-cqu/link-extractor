/**
 * 请求封装：拼接地址、解包响应、映射错误码。
 * 页面和 store 只通过 api/ 下的函数访问服务，不直接调用 uni.request。
 */
import { API_BASE_URL, REQUEST_TIMEOUT, USE_MOCK } from "@/config";
import type { ApiResponse } from "@/types/common";
import { ApiError } from "./errors";
import { mockRequest } from "@/mock";

export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";

export type QueryParams = Record<string, string | number | boolean | undefined>;

export interface RequestOptions {
  /** 以 / 开头，不含基础地址 */
  url: string;
  method?: HttpMethod;
  /** 请求体 */
  data?: unknown;
  /** 查询参数 */
  params?: QueryParams;
}

function buildQuery(params?: QueryParams): string {
  if (!params) return "";
  const parts = Object.keys(params)
    .filter((key) => {
      const value = params[key];
      return value !== undefined && value !== null && value !== "";
    })
    .map((key) => `${encodeURIComponent(key)}=${encodeURIComponent(String(params[key]))}`);
  return parts.length ? `?${parts.join("&")}` : "";
}

function send(
  options: UniApp.RequestOptions
): Promise<UniApp.RequestSuccessCallbackResult> {
  return new Promise((resolve, reject) => {
    uni.request({ ...options, success: resolve, fail: reject });
  });
}

export async function request<T>(options: RequestOptions): Promise<T> {
  const method = options.method || "GET";
  const url = options.url + buildQuery(options.params);

  if (USE_MOCK) {
    return mockRequest<T>({ url, method, data: options.data });
  }

  let response: UniApp.RequestSuccessCallbackResult;
  try {
    response = await send({
      url: API_BASE_URL + url,
      method,
      data: options.data as UniApp.RequestOptions["data"],
      timeout: REQUEST_TIMEOUT,
      header: { "Content-Type": "application/json" },
    });
  } catch {
    throw new ApiError(50000, "网络连接失败，请检查网络后重试");
  }

  const body = response.data as ApiResponse<T> | undefined;
  if (!body || typeof body.code !== "number") {
    throw new ApiError(50000, "服务异常，请稍后重试");
  }
  if (body.code !== 0) {
    throw new ApiError(body.code, body.message || "请求失败，请稍后重试");
  }
  return body.data;
}
