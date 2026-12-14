import { expect, test } from "vitest";
import {
  formatBytes,
  formatClock,
  formatCount,
  formatDateTime,
  formatDurationText,
  formatHoursText,
  formatMs,
  formatRelativeTime,
} from "@/utils/format";

test("时长格式化为 分:秒 或 时:分:秒", () => {
  expect(formatClock(1930)).toBe("32:10");
  expect(formatClock(3725)).toBe("1:02:05");
  expect(formatClock(5)).toBe("00:05");
  expect(formatClock(-3)).toBe("00:00");
});

test("时间戳格式化为两位补齐", () => {
  expect(formatMs(12000)).toBe("00:12");
  expect(formatMs(3725000)).toBe("01:02:05");
});

test("时长的文字表达", () => {
  expect(formatDurationText(45)).toBe("45秒");
  expect(formatDurationText(1930)).toBe("32分钟");
  expect(formatDurationText(3570)).toBe("1小时");
  expect(formatDurationText(3720)).toBe("1小时2分");
  // 四舍五入到 60 分钟时进位到小时
  expect(formatDurationText(3595)).toBe("1小时");
  expect(formatDurationText(3569)).toBe("59分钟");
  expect(formatDurationText(7170)).toBe("2小时");
});

test("累计时长的文字表达", () => {
  expect(formatHoursText(1200)).toBe("20 分钟");
  expect(formatHoursText(9360)).toBe("2.6 小时");
  expect(formatHoursText(7200)).toBe("2 小时");
});

test("文件大小", () => {
  expect(formatBytes(512)).toBe("512 B");
  expect(formatBytes(5_240_000)).toBe("5.0 MB");
  expect(formatBytes(486_200_000)).toBe("464 MB");
  expect(formatBytes(3_221_225_472)).toBe("3.00 GB");
});

test("数量加千分位,过万用万,过亿用亿", () => {
  expect(formatCount(812)).toBe("812");
  expect(formatCount(6842)).toBe("6,842");
  expect(formatCount(32000)).toBe("3.2 万");
  expect(formatCount(10000)).toBe("1 万");
  expect(formatCount(123456789)).toBe("1.2 亿");
  expect(formatCount(100000000)).toBe("1 亿");
});

test("相对时间", () => {
  const now = new Date(2026, 11, 13, 15, 0);
  expect(formatRelativeTime(new Date(2026, 11, 13, 14, 20), now)).toBe("今天 14:20");
  expect(formatRelativeTime(new Date(2026, 11, 12, 20, 55), now)).toBe("昨天 20:55");
  expect(formatRelativeTime(new Date(2026, 11, 10, 9, 30), now)).toBe("12月10日");
  expect(formatRelativeTime(new Date(2025, 0, 2, 9, 30), now)).toBe("2025年1月2日");
  expect(formatRelativeTime("not a date", now)).toBe("");
});

test("完整日期时间", () => {
  expect(formatDateTime(new Date(2026, 11, 13, 9, 5))).toBe("2026-12-13 09:05");
});
