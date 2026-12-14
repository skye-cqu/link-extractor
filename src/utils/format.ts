/** 时间、大小、数量的格式化 */

export type DateInput = string | number | Date;

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function toDate(input: DateInput): Date {
  return input instanceof Date ? input : new Date(input);
}

/** 时长（秒）→ 32:10 / 1:02:05 */
export function formatClock(totalSec: number): string {
  const sec = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return h > 0 ? `${h}:${pad2(m)}:${pad2(s)}` : `${pad2(m)}:${pad2(s)}`;
}

/** 毫秒 → 00:12 / 01:02:05，用于时间戳标记 */
export function formatMs(ms: number): string {
  const sec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return h > 0 ? `${pad2(h)}:${pad2(m)}:${pad2(s)}` : `${pad2(m)}:${pad2(s)}`;
}

/** 毫秒 → 00:00:12,340，用于 SRT 字幕 */
export function formatSrtTime(ms: number): string {
  const value = Math.max(0, Math.floor(ms));
  const sec = Math.floor(value / 1000);
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${pad2(h)}:${pad2(m)}:${pad2(s)},${String(value % 1000).padStart(3, "0")}`;
}

/** 时长（秒）→ 45秒 / 32分钟 / 1小时2分 */
export function formatDurationText(totalSec: number): string {
  const sec = Math.max(0, Math.round(totalSec));
  if (sec < 60) return `${sec}秒`;
  const h = Math.floor(sec / 3600);
  const m = Math.round((sec % 3600) / 60);
  if (h === 0) return m === 60 ? "1小时" : `${m}分钟`;
  return m === 0 ? `${h}小时` : m === 60 ? `${h + 1}小时` : `${h}小时${m}分`;
}

/** 较长的累计时长（秒）→ 2.6 小时 / 35 分钟 */
export function formatHoursText(totalSec: number): string {
  const sec = Math.max(0, Math.round(totalSec));
  if (sec < 3600) return `${Math.round(sec / 60)} 分钟`;
  return `${(sec / 3600).toFixed(1).replace(/\.0$/, "")} 小时`;
}

/** 字节 → 12.5 MB */
export function formatBytes(bytes: number): string {
  const n = Math.max(0, bytes);
  if (n < 1024) return `${Math.round(n)} B`;
  const kb = n / 1024;
  if (kb < 1024) return `${kb >= 100 ? Math.round(kb) : kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb >= 100 ? Math.round(mb) : mb.toFixed(1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

/** 数量 → 6,842 / 3.2 万 / 1.2 亿 */
export function formatCount(n: number): string {
  const v = Math.max(0, Math.round(n));
  if (v < 10000) return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  if (v < 100000000) return `${(v / 10000).toFixed(1).replace(/\.0$/, "")} 万`;
  return `${(v / 100000000).toFixed(1).replace(/\.0$/, "")} 亿`;
}

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** 今天 14:20 / 昨天 09:30 / 12月10日 / 2025年12月10日 */
export function formatRelativeTime(input: DateInput, now: Date = new Date()): string {
  const d = toDate(input);
  if (Number.isNaN(d.getTime())) return "";
  const hm = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  if (sameDay(d, now)) return `今天 ${hm}`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(d, yesterday)) return `昨天 ${hm}`;
  if (d.getFullYear() === now.getFullYear()) return `${d.getMonth() + 1}月${d.getDate()}日`;
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

/** 2026-12-13 14:20 */
export function formatDateTime(input: DateInput): string {
  const d = toDate(input);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(
    d.getHours()
  )}:${pad2(d.getMinutes())}`;
}
