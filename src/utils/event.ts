/**
 * 取组件事件里 detail 的值。
 * uni 组件事件的类型在各端不完全一致，页面里统一在运行时取值。
 */
export function detailOf<T = Record<string, unknown>>(event: unknown): T {
  const detail = (event as { detail?: T } | null)?.detail;
  return (detail ?? {}) as T;
}
