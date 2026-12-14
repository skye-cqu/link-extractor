# 视频语音转文字 App UI 实施计划

> 执行方式:本会话内由主线程按任务顺序实施(页面间视觉一致性要求高,拆给多个子代理反而增加对齐成本)。每个任务完成后按"检查"一栏验证,全部任务的截图与命令日志存入 `evidence/`。

**目标:** 按 `docs/superpowers/specs/2026-12-13-app-ui-design.md` 交付可运行的 uni-app UI 工程与接口层。

**架构:** 页面只经 `src/api/` 取数;`request()` 在 `USE_MOCK` 时交给 `src/mock/` 处理。设计令牌用 CSS 变量,通用组件只依赖令牌。

**技术栈:** uni-app 3.0.0-5030920261208003、Vue 3.5、TypeScript、Vite 5.2、Pinia 3、Lucide 图标。

## 文件职责

| 路径 | 职责 |
|---|---|
| `src/config/index.ts` | 应用名、接口地址、Mock 开关 |
| `src/styles/tokens.css` | 设计令牌 |
| `src/styles/base.css` | 重置与通用类 |
| `src/types/*.ts` | 接口类型 |
| `src/api/request.ts` | 请求封装:地址拼接、token、响应解包、错误码映射 |
| `src/api/{auth,task,user,misc}.ts` | 按业务域分组的接口函数 |
| `src/mock/{db,handlers,index}.ts` | 演示数据、接口模拟、持久化 |
| `src/stores/{app,user,task}.ts` | 配置、登录态、任务与轮询 |
| `src/utils/*.ts` | 系统信息、格式化、剪贴板、校验、文件选择、提示 |
| `src/components/*` | 通用组件 |
| `src/pages/**` | 14 个页面 |
| `scripts/gen-icons.mjs` | 从 Lucide 生成图标数据表与页签栏 PNG |
| `tests/*.test.ts` | 接口层、校验、格式化、Mock 的单元测试 |
| `docs/API.md` | 接口文档 |

## 任务清单

### 任务 1:工程基座

- [x] 复制官方 `uni-preset-vue#vite-ts` 模板,改 `package.json`
- [ ] `pages.json`(14 个页面路由 + tabBar)、`manifest.json`(名称、沉浸式、权限)
- [ ] `main.ts` 接入 Pinia;`App.vue` 启动时加载配置与全局样式
- [ ] `styles/tokens.css`、`styles/base.css`
- 检查:`npm run dev:h5` 能打开空白首页,无控制台报错

### 任务 2:接口层与 Mock

- [ ] `types/`、`config/`、`api/request.ts`、`api/*`、`mock/*`
- [ ] `utils/validate.ts`、`utils/format.ts`
- [ ] `tests/`:响应解包与错误码映射、URL 校验、格式化、Mock 任务推进
- 检查:`npx vitest run` 全绿

### 任务 3:设计系统

- [ ] `scripts/gen-icons.mjs` 生成 `components/icons.ts` 与页签栏 PNG
- [ ] 组件:AppIcon、AppLogo、AppNavbar、AppButton、AppCell、AppSection、TaskItem、AppSheet、AppDialog、ProgressRing、EmptyState、Segmented、PreviewChrome
- [ ] `stores/`、`utils/feedback.ts`、`utils/clipboard.ts`、`utils/picker.ts`
- 检查:构建通过;图标表无缺项

### 任务 4:首页与链接提取页

- [ ] `pages/home/index.vue`、`pages/link/index.vue`
- 检查:390×844 截图与参考图同尺寸对比

### 任务 5:任务流程

- [ ] `pages/task/{confirm,progress,result}.vue`
- 检查:走通"链接提取 → 进度 → 结果 → 复制"与"选文件 → 确认 → 进度 → 结果"

### 任务 6:历史记录与我的

- [ ] `pages/history/index.vue`、`pages/mine/index.vue`
- 检查:筛选、编辑删除、空状态、未登录与已登录两种头部

### 任务 7:辅助页

- [ ] 登录、常见问题、意见反馈、设置、关于、联系客服、协议详情
- 检查:逐页截图,表单校验与提交反馈正确

### 任务 8:文档

- [ ] `README.md`(运行、目录、接后端、打包)、核对 `docs/API.md`

### 任务 9:验收

- [ ] `npm run type-check`、`npm run build:h5`
- [ ] 14 页截图逐张查看
- [ ] 前后对比图
- [ ] 证据归档到 `evidence/`
