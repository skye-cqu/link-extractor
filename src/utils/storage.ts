/** 本地存储的统一入口。键名都加前缀，避免和其他数据冲突 */

const PREFIX = "vvt:";

export const STORAGE_KEYS = {
  settings: "settings",
  modelApi: "model_api",
  mockDb: "mock_db",
} as const;

export function storageGet<T>(key: string, fallback: T): T {
  try {
    const value = uni.getStorageSync(PREFIX + key);
    return value === "" || value === null || value === undefined
      ? fallback
      : (value as T);
  } catch {
    return fallback;
  }
}

export function storageSet(key: string, value: unknown): void {
  try {
    uni.setStorageSync(PREFIX + key, value);
  } catch {
    // 存储不可用时不阻断业务
  }
}

export function storageRemove(key: string): void {
  try {
    uni.removeStorageSync(PREFIX + key);
  } catch {
    // 忽略
  }
}

/** 只清本应用自己的数据 */
export function clearAppStorage(): void {
  Object.values(STORAGE_KEYS).forEach((key) => storageRemove(key));
}

/** 已占用空间，单位 KB */
export function storageUsageKb(): number {
  try {
    return uni.getStorageInfoSync().currentSize || 0;
  } catch {
    return 0;
  }
}
