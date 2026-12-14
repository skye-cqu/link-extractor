import { afterEach, beforeEach, expect, test, vi } from "vitest";

interface SentRequest {
  url: string;
  method?: string;
  header?: Record<string, string>;
  success?: (res: unknown) => void;
  fail?: (err: unknown) => void;
}

interface UniStub {
  request: ReturnType<typeof vi.fn>;
  navigateTo: ReturnType<typeof vi.fn>;
  showToast: ReturnType<typeof vi.fn>;
}

function stub(): UniStub {
  return (globalThis as unknown as { uni: UniStub }).uni;
}

beforeEach(() => {
  stub().request.mockReset();
});

/** 每个用例重新加载模块,让环境变量的取值生效 */
async function loadRequest(useMock: boolean) {
  vi.resetModules();
  vi.stubEnv("VITE_USE_MOCK", useMock ? "true" : "false");
  vi.stubEnv("VITE_API_BASE_URL", "https://api.test/api/v1");
  return import("@/api/request");
}

function replyWith(statusCode: number, body: unknown) {
  stub().request.mockReset();
  stub().request.mockImplementation((options: SentRequest) => {
    options.success?.({ statusCode, data: body });
  });
}

interface RequestError {
  name: string;
  code: number;
  message: string;
}

async function rejected(promise: Promise<unknown>): Promise<RequestError> {
  try {
    await promise;
  } catch (error) {
    return error as RequestError;
  }
  throw new Error("应当抛出错误");
}

afterEach(() => {
  vi.unstubAllEnvs();
});

test("真实模式:拼接基础地址与查询参数,解包 data", async () => {
  const { request } = await loadRequest(false);
  replyWith(200, { code: 0, message: "ok", data: { list: [1, 2] } });

  const data = await request<{ list: number[] }>({
    url: "/tasks",
    params: { page: 2, status: undefined, empty: "" },
  });

  expect(data).toEqual({ list: [1, 2] });
  const sent = stub().request.mock.calls[0][0] as SentRequest;
  expect(sent.url).toBe("https://api.test/api/v1/tasks?page=2");
  expect(sent.method).toBe("GET");
});

test("真实模式:请求体原样发送,查询参数做编码", async () => {
  const { request } = await loadRequest(false);
  replyWith(200, { code: 0, message: "ok", data: {} });

  await request({
    url: "/tasks/link",
    method: "POST",
    data: { input: "https://v.douyin.com/a?b=1", extract: "all" },
    params: { q: "中 文&x" },
  });

  const sent = stub().request.mock.calls[0][0] as SentRequest & { data: unknown };
  expect(sent.method).toBe("POST");
  expect(sent.data).toEqual({ input: "https://v.douyin.com/a?b=1", extract: "all" });
  expect(sent.url).toBe(`https://api.test/api/v1/tasks/link?q=${encodeURIComponent("中 文&x")}`);
});

test("真实模式:不再携带账号 token 或设备标识", async () => {
  const { request } = await loadRequest(false);
  replyWith(200, { code: 0, message: "ok", data: {} });
  uni.setStorageSync("vvt:token", "legacy-token");

  await request({ url: "/app/config" });

  const sent = stub().request.mock.calls[0][0] as SentRequest;
  expect(sent.header).toEqual({ "Content-Type": "application/json" });
});

test("真实模式:业务码非 0 时抛出 ApiError 并保留后端文案", async () => {
  const { request } = await loadRequest(false);
  replyWith(200, { code: 50301, message: "暂不支持该平台的链接", data: null });

  const error = await rejected(request({ url: "/tasks/link", method: "POST" }));
  // 模块在每个用例里重新加载,类身份会变,所以按名称和业务码判断
  expect(error.name).toBe("ApiError");
  expect(error.code).toBe(50301);
  expect(error.message).toBe("暂不支持该平台的链接");
});

test("真实模式:响应结构异常时按服务异常处理", async () => {
  const { request } = await loadRequest(false);
  replyWith(200, "<html>502 Bad Gateway</html>");

  const error = await rejected(request({ url: "/app/config" }));
  expect(error.code).toBe(50000);
});

test("真实模式:401 按普通错误返回，不跳转登录页", async () => {
  const { request } = await loadRequest(false);
  replyWith(401, { code: 40101, message: "请求未授权", data: null });

  const error = await rejected(request({ url: "/app/config" }));

  expect(error.code).toBe(40101);
  expect(error.message).toBe("请求未授权");
  expect(stub().navigateTo).not.toHaveBeenCalled();
});

test("真实模式:网络失败时给出可读的错误", async () => {
  const { request } = await loadRequest(false);
  stub().request.mockReset();
  stub().request.mockImplementation((options: SentRequest) => {
    options.fail?.({ errMsg: "request:fail timeout" });
  });

  const error = await rejected(request({ url: "/app/config" }));
  expect(error.code).toBe(50000);
  expect(error.message).toBe("网络连接失败，请检查网络后重试");
});

test("Mock 模式:请求交给内置 Mock 处理", async () => {
  const { request } = await loadRequest(true);
  const { setMockDelay } = await import("@/mock");
  setMockDelay(0);

  const config = await request<{ appName: string }>({ url: "/app/config" });
  expect(config.appName).toBe("链接提取");
  expect(stub().request).not.toHaveBeenCalled();
});
