/** 把宽度不一的标签排进有限宽度的行里 */

/** 浏览器排版会舍入小数，留一点余量：宁可少放一个，也不挤到下一行 */
const SAFETY = 0.5;

/** 依次换行后共占几行 */
export function rowCount(widths: number[], rowWidth: number, gap: number): number {
  if (!widths.length) return 0;
  let rows = 1;
  let used = -gap;
  for (const width of widths) {
    // 每行第一个总是放得下，哪怕它比一行还宽
    if (used >= 0 && used + gap + width > rowWidth - SAFETY) {
      rows += 1;
      used = width;
    } else {
      used += gap + width;
    }
  }
  return rows;
}

/**
 * 折叠时显示几个标签：全部放得下就是全部；
 * 放不下时，行尾还要留出“展开更多”的位置
 */
export function collapsedCount(
  widths: number[],
  rowWidth: number,
  gap: number,
  maxRows: number,
  moreWidth: number
): number {
  if (rowCount(widths, rowWidth, gap) <= maxRows) return widths.length;
  for (let count = widths.length - 1; count >= 1; count--) {
    if (rowCount([...widths.slice(0, count), moreWidth], rowWidth, gap) <= maxRows) return count;
  }
  return 0;
}
