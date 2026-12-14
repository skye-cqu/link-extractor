import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { ICON_PATHS, iconSvgDataUrl, type IconName } from "@/components/icons";

type Shape = [tag: string, attrs: Record<string, string>];
const lucide = JSON.parse(
  readFileSync(path.resolve(__dirname, "../node_modules/lucide-static/icon-nodes.json"), "utf8")
) as Record<string, Shape[]>;

function decodeSvg(name: IconName): string {
  return Buffer.from(iconSvgDataUrl(name, "#1A1A1A").split(",")[1], "base64").toString("utf8");
}

test("图标数据与 Lucide 原始数据逐段一致", () => {
  const names = Object.keys(ICON_PATHS) as IconName[];
  expect(names.length).toBeGreaterThan(50);

  // 项目名与 Lucide 名相同的图标直接比对;改过名的只检查结构
  let compared = 0;
  names.forEach((name) => {
    const paths = ICON_PATHS[name];
    expect(Array.isArray(paths), name).toBe(true);
    expect(paths.length, name).toBeGreaterThan(0);

    const source = lucide[name];
    if (!source) return;
    compared += 1;
    expect(paths.length, name).toBe(source.length);
    // path 节点的 d 属性原样保留;圆、线等形状转成了等价的 path,不逐字比对
    source.forEach(([tag, attrs], index) => {
      if (tag === "path") expect(paths[index], `${name} 第 ${index + 1} 段`).toBe(attrs.d);
    });
  });
  expect(compared).toBeGreaterThan(50);
});

test("多段路径各自输出一个 path,相对起点不会跑位", () => {
  const svg = decodeSvg("x");
  expect(svg.match(/<path /g)).toHaveLength(2);
  // 第二段以相对坐标 m 开头,独立成一个 path 时以原点为起点才是对的
  expect(svg).toContain('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>');
});
