import { vi } from "vitest";

/**
 * 单元测试跑在 Node 里,没有 uni-app 运行时。
 * 这里提供一个最小的 uni 对象:内存存储 + 记录调用的占位方法。
 */
const memory = new Map<string, unknown>();
export const calls: Record<string, unknown[]> = {};

function record(name: string, args: unknown[]): void {
  (calls[name] ||= []).push(args);
}

const uniStub = {
  getStorageSync: (key: string) => (memory.has(key) ? memory.get(key) : ""),
  setStorageSync: (key: string, value: unknown) => {
    memory.set(key, value);
  },
  removeStorageSync: (key: string) => {
    memory.delete(key);
  },
  getStorageInfoSync: () => ({ currentSize: 12, limitSize: 10240, keys: [...memory.keys()] }),
  request: vi.fn((options: { success?: (res: unknown) => void }) => {
    record("request", [options]);
    options.success?.({ statusCode: 200, data: { code: 0, message: "ok", data: null } });
  }),
  navigateTo: vi.fn((options: unknown) => record("navigateTo", [options])),
  showToast: vi.fn((options: unknown) => record("showToast", [options])),
  $emit: vi.fn((...args: unknown[]) => record("$emit", args)),
};

Object.defineProperty(globalThis, "uni", {
  value: uniStub,
  writable: true,
  configurable: true,
});

export function storageMemory(): Map<string, unknown> {
  return memory;
}
