# AGENTS.md

本文件是本仓库给 Codex / AI 编程代理的项目级工作说明。开始任何修改前先阅读并遵守这里的规则；若用户在对话中给出更新的明确要求，以用户最新要求为准。

## 隐私安全保护

- 禁止读取用户的 .env 文件

## 项目概览

- 这是一个基于 Astro 和 Mizuki 模板的个人博客项目，目标部署在 Vercel 免费版。
- 内容主要位于 `src/content/posts`，特殊页面内容位于 `src/content/spec`。
- 后台管理页位于 `src/pages/admin/`，主要 Svelte 组件是 `src/components/admin/AdminApp.svelte`。
- 管理后台通过 GitHub OAuth 登录；本地调试默认读取本地内容，生产部署默认读取 GitHub 仓库内容。
- 站点配置启用了 `trailingSlash: "always"`，API 和页面链接需要注意尾部 `/`，例如 `/admin/`、`/api/admin/session/`。

## 常用命令

- 优先使用 `pnpm`，除非用户明确要求 npm。
- 本地开发：

```powershell
pnpm dev
```

- 类型和 Astro/Svelte 检查：

```powershell
pnpm check
```

- 需要验证完整构建时，优先让用户在本地终端运行并粘贴完整输出：

```powershell
npm run build
```

原因：当前执行通道在某些长时间前端构建场景下可能无法稳定返回完整输出。若只是做快速静态验证，先运行 `pnpm check`。

## 网络与代理

- 用户允许临时使用代理 `127.0.0.1:7892`。
- Git/GitHub/npm 请求需要代理时，优先使用单次命令配置，避免把本机代理硬编码进项目逻辑：

```powershell
git -c http.proxy=http://127.0.0.1:7892 -c https.proxy=http://127.0.0.1:7892 push
```

- 管理后台本地 `.env` 可以使用：

```env
ADMIN_HTTP_PROXY=http://127.0.0.1:7892
```

- 不要把真实 `.env`、GitHub Client Secret、Session Secret 或用户 token 提交到仓库。
- 如果需要网络搜索和网页抓取，优先使用 Tavily MCP；如果当前环境没有 Tavily MCP 工具，再使用可用的官方/可信来源搜索能力。

## 文件与编辑规则

- 搜索文本和文件优先使用 `rg` / `rg --files`。
- 手工修改文件使用 `apply_patch`，不要用 shell 重定向或临时脚本直接写文件。
- 仓库可能有用户已有改动。不要回滚、覆盖或清理用户未要求处理的改动。
- 不要执行破坏性命令，例如 `git reset --hard`、`git checkout -- <file>`、递归删除不确定路径。
- 对 Windows 路径执行删除或移动前，必须确认目标路径在预期目录内。
- 不要提交日志、临时文件、真实环境变量文件。

## Astro / Svelte 兼容性注意

- Svelte dev 编译器在本项目里对某些 TypeScript 可选参数写法不稳定，尤其是在 `.svelte` 文件内的函数参数中。
- 不要在 Svelte 组件脚本里写这种形式：

```ts
function formatBytes(size?) {}
const ensureNode = (targetPath, type = "tree", size?) => {};
```

- 需要可选参数时，改成显式类型加默认值：

```ts
function formatBytes(size: number | undefined = undefined) {}
const ensureNode = (
  targetPath: string,
  type: TreeItem["type"] = "tree",
  size: number | undefined = undefined,
) => {};
```

- 这条规则来自实际 dev 报错：`Parse failure: Unexpected token`，位置指向 `size?`。即使某些检查命令未报错，也要按显式默认值写法处理。
- Svelte 中给普通 `div` 添加鼠标/键盘交互时，要补语义角色或把事件挂到已有交互元素上，避免 a11y 警告。
- `role="treeitem"` 必须提供 `aria-selected`；目录树节点展开状态用 `aria-expanded`。
- 修改 `AdminApp.svelte` 后至少运行 `pnpm check`。

## 内容边界

- `src/content/posts` 是博客文章和资源的主目录。
- 新建博客文章时，使用目录结构：

```text
src/content/posts/<english-file-name>/index.md
```

- 图片资源放在对应文章目录中，Markdown 中优先使用相对路径：

```md
![alt w-70%](./image.png)
```

- `src/content/spec` 是特殊页面内容集合，例如 `about.md`、`friends.md`。
- 后台可以展示和编辑 `src/content/spec` 中已有文件，但不能在 `spec` 中新建博客文章目录。
- 删除资源和批量删除默认只允许作用于 `src/content/posts`，不要让后台误删 `src/content/spec`。

## 管理后台约束

- 本地开发时，`ADMIN_CONTENT_SOURCE` 默认应为 `local`，读取 `src/content/posts` / `src/content/spec` 本地文件。
- 生产部署时默认应为 `github`，通过 GitHub API 管理仓库内容。
- 后台 API route 必须设置 `prerender = false`。
- 所有后台接口需要登录态校验，不能把未授权用户暴露给文件读写接口。
- GitHub 登录只允许 `ADMIN_ALLOWED_GITHUB_USERS` 中的用户进入后台。
- 对路径输入必须做归一化和目录边界检查，禁止 `../` 路径穿越。
- Vercel 免费版是无持久本地文件系统的部署环境，生产写入必须走 GitHub API，而不是写服务器本地文件。

## Markdown 与预览

- 博客支持 Markdown、GFM、代码高亮、Mermaid、KaTeX/LaTeX。
- LaTeX 约定：

```md
$E = mc^2$

$$
\int_0^1 x^2 dx = \frac{1}{3}
$$
```

- 后台实时预览应尽量复用博客已有 Markdown 渲染管线，而不是手写简陋 Markdown 渲染器。
- 如果修改 Markdown 渲染插件、预览 API 或 KaTeX/Mermaid 配置，需检查普通文章、公式、表格、代码块和图片宽度。

## UI 与样式

- 后台 UI 需要与站点风格一致，支持浅色和深色模式。
- 工具栏按钮优先使用图标，表格按钮必须有明确表格图标。
- Markdown 编辑区保持白底黑字，保证文本可选中，不要让工具栏弹层或拖拽行为抢走选择区。
- 弹层操作完成后可以自动收起；点击弹层外部也应收起。
- 资源视图应按 `src/content/posts` 文件夹树展示，可以逐级展开、删除和多选删除。
- 左侧文章列表可展示 `posts` 和 `spec`，并明确标记来源和可发布边界。

## Git 注意事项

- 默认分支为 `main`。
- 推送前确认远程仓库：

```powershell
git remote -v
git branch --show-current
```

- 如果用户要推送到自己的 GitHub 仓库，确保 `origin` 指向用户仓库，而不是模板仓库。
- 不要替用户创建提交，除非用户明确要求。
- 不要把 `.env`、本地日志、测试文章或临时生成内容加入提交，除非用户明确说明要保留。

## 验证清单

常规代码改动后：

```powershell
pnpm check
```

前端后台改动后，确认：

- `/admin/` 可以打开，不是 `/admin`。
- 登录态接口 `/api/admin/session/` 正常。
- Svelte dev 控制台没有 parse failure。
- Markdown 编辑器可以正常选中文字并应用工具栏格式。
- 资源树可以展开、搜索、单删和多选删除。
- `posts` 可新建发布，`spec` 只能编辑已有内容。
- 深色模式下文字、按钮、边框和预览区域可读。

完整部署或构建验证时，让用户本地运行 `npm run build` 并反馈完整输出。
