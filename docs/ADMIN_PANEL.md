# Mizuki Admin Panel

后台地址：`/admin`

这个后台部署在 Vercel 上时不会直接修改服务器文件。所有发布、编辑、删除都会通过 GitHub API 提交到仓库，然后由 Vercel 自动重新部署。

## 1. 创建 GitHub OAuth App

进入 GitHub `Settings -> Developer settings -> OAuth Apps -> New OAuth App`。

填写：

- `Homepage URL`: `https://你的域名`
- `Authorization callback URL`: `https://你的域名/api/admin/auth/callback/`

创建后复制 `Client ID`，再生成并复制 `Client Secret`。

本地开发时 callback 可以临时使用：

```txt
http://localhost:3000/api/admin/auth/callback/
```

## 2. 配置 Vercel 环境变量

在 Vercel 项目的 `Settings -> Environment Variables` 添加：

```env
GITHUB_CLIENT_ID=你的 GitHub OAuth Client ID
GITHUB_CLIENT_SECRET=你的 GitHub OAuth Client Secret
ADMIN_ALLOWED_GITHUB_USERS=允许登录的 GitHub 用户名
ADMIN_REPO_OWNER=仓库 owner
ADMIN_REPO_NAME=fuwari-blog
ADMIN_REPO_BRANCH=main

# 可选：pnpm dev 默认 local，Vercel 生产默认 github
ADMIN_CONTENT_SOURCE=local

ADMIN_SESSION_SECRET=一个足够长的随机字符串
ADMIN_GITHUB_SCOPES=repo read:user

# 本地开发无法直连 GitHub 时可填，Vercel 线上通常不要填
ADMIN_HTTP_PROXY=http://127.0.0.1:7892
```

如果仓库是公开仓库，可以把权限收窄为：

```env
ADMIN_GITHUB_SCOPES=public_repo read:user
```

生成 `ADMIN_SESSION_SECRET` 的 PowerShell 命令：

```powershell
[Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48))
```

## 3. 内容规则

新文章会保存为：

```txt
src/content/posts/文件夹名/index.md
```

插入的图片会先上传到 R2 图床，Markdown 中保存公开图片 URL：

```txt
https://img.example.com/blog/username/2026-06-29/image-a1b2c3d4e5f6.png
```

图片宽度使用本模板已有的 Markdown 规则：

```md
![图片说明 w-70%](https://img.example.com/blog/username/2026-06-29/image-a1b2c3d4e5f6.png)
```

`w-70%` 会被模板转换为居中显示的 70% 宽度图片。

## 4. 安全说明

- `/admin` 页面本身可以被访问，但所有数据接口都需要登录会话。
- 只有 `ADMIN_ALLOWED_GITHUB_USERS` 中的 GitHub 用户能登录成功。
- 会话 Cookie 是 `httpOnly`，前端脚本不能直接读取。
- GitHub token 只保存在服务端签名会话中，并用于调用 GitHub API。
- 删除目录会逐个删除目录下的文件，并提交到 GitHub。
