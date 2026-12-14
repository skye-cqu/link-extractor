/**
 * Mock 入口：USE_MOCK 为 true 时，api/request.ts 把请求交给这里处理。
 * 延迟模拟网络耗时；按"方法 + 路径"匹配 handlers.ts 里的路由。
 */
import { ApiError } from "@/api/errors";
import type { HttpMethod, QueryParams } from "@/api/request";
import { parseQuery, routes } from "./handlers";

export interface MockRequestInput {
  /** 带查询字符串的路径，如 /tasks?page=1 */
  url: string;
  method?: HttpMethod;
  data?: unknown;
  params?: QueryParams;
}

/** 模拟网络耗时 */
let delayMs = 280;

const compiled = routes.map((route) => ({
  route,
  regex: new RegExp(`^${route.path.replace(/:[^/]+/g, "([^/]+)")}$`),
  keys: Array.from(route.path.matchAll(/:([^/]+)/g)).map((match) => match[1]),
}));

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** 单元测试里把延迟设为 0 */
export function setMockDelay(ms: number): void {
  delayMs = ms;
}

export async function mockRequest<T>(input: MockRequestInput): Promise<T> {
  await sleep(delayMs);
  const method = (input.method || "GET").toUpperCase() as HttpMethod;
  const [path, searchString] = input.url.split("?");
  const hit = compiled.find(
    ({ route, regex }) => route.method === method && regex.test(path)
  );
  if (!hit) throw new ApiError(50000, `Mock 未实现：${method} ${path}`);

  const values = hit.regex.exec(path)?.slice(1) ?? [];
  const params: Record<string, string> = {};
  hit.keys.forEach((key, index) => {
    params[key] = decodeURIComponent(values[index] ?? "");
  });
  const query: Record<string, string> = { ...parseQuery(input.params) };
  new URLSearchParams(searchString || "").forEach((value, key) => {
    query[key] = value;
  });

  // 和真实接口一样返回序列化后的快照：调用方拿不到内部对象，也感知不到它的原地变化
  const result = await hit.route.handler({ method, params, query, data: input.data });
  return JSON.parse(JSON.stringify(result)) as T;
}
