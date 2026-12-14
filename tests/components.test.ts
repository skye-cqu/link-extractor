import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";

const src = path.resolve(__dirname, "../src");
const componentsDir = path.join(src, "components");

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

const vueFiles = walk(src).filter((file) => file.endsWith(".vue"));
/** 项目自己的组件:components 目录下的 .vue 文件 */
const ownComponents = readdirSync(componentsDir)
  .filter((name) => name.endsWith(".vue"))
  .map((name) => name.replace(/\.vue$/, ""));

test("模板里用到的项目组件都必须显式引入", () => {
  const missing: string[] = [];
  vueFiles.forEach((file) => {
    const source = readFileSync(file, "utf8");
    const template = source.slice(0, source.indexOf("<script"));
    const script = source.slice(source.indexOf("<script"));
    ownComponents.forEach((component) => {
      const used = new RegExp(`<${component}\\b`).test(template);
      const imported = new RegExp(`import ${component} from`).test(script);
      if (used && !imported) {
        missing.push(`${path.relative(src, file)} 用到了 ${component} 但没有引入`);
      }
    });
  });
  expect(missing).toEqual([]);
});
