import { expect, test } from "vitest";
import { collapsedCount, rowCount } from "@/utils/wrap";

// 首页 12 个平台标签在 390 宽屏下的实测宽度
const CHIPS = [42, 66, 42, 66, 66, 78, 54, 66, 54, 42, 42, 54];
const GAP = 6;
const MORE = 74;

test("按宽度逐个换行并数出行数", () => {
  expect(rowCount([], 326, GAP)).toBe(0);
  expect(rowCount([100, 100], 326, GAP)).toBe(1);
  expect(rowCount(CHIPS, 326, GAP)).toBe(3);
  expect(rowCount(CHIPS, 1000, GAP)).toBe(1);
});

test("两行放得下时全部显示", () => {
  expect(collapsedCount([42, 66, 42], 326, GAP, 2, MORE)).toBe(3);
  expect(collapsedCount([], 326, GAP, 2, MORE)).toBe(0);
});

test("两行放不下时，收起后行尾要留出“展开更多”的位置", () => {
  // 390 宽：第一行 5 个，第二行 3 个加“展开更多”
  expect(collapsedCount(CHIPS, 326, GAP, 2, MORE)).toBe(8);
  expect(rowCount([...CHIPS.slice(0, 8), MORE], 326, GAP)).toBe(2);
  // 多显示一个就会挤到第三行
  expect(rowCount([...CHIPS.slice(0, 9), MORE], 326, GAP)).toBe(3);
});

test("窄屏时显示得更少", () => {
  expect(collapsedCount(CHIPS, 260, GAP, 2, MORE)).toBe(6);
});

test("窄到每行只放得下一个时，只留第一个标签和“展开更多”", () => {
  expect(collapsedCount(CHIPS, 60, GAP, 2, MORE)).toBe(1);
});

test("宽度带小数时宁可少放，不挤到下一行", () => {
  // 100 + 6 + 100 = 206，离行宽只差 0.2，实际排版里容易被舍入挤下去
  expect(rowCount([100, 100], 206.2, GAP)).toBe(2);
  expect(rowCount([100, 100], 207, GAP)).toBe(1);
});
