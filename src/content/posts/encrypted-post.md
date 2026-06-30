---
title: 加密文章
published: 2024-01-15
description: 这是一篇用于测试页面加密功能的文章
encrypted: true
pinned: true
password: "123456"
passwordHint: "123456"
hideHomeContent: true
alias: "encrypted-example"
tags: ["测试", "加密"]
category: "技术"
---

这个博客模板基于 [Astro](https://astro.build/) 构建。本文没有提到的内容，通常都可以在 [Astro 文档](https://docs.astro.build/) 里找到答案。

## 文章 Frontmatter

```yaml
---
title: 我的第一篇博客文章
published: 2023-09-09
description: 这是我全新 Astro 博客的第一篇文章。
image: ./cover.jpg
tags: [前端, Astro]
category: 前端
draft: false
---
```

| 属性 | 说明 |
|------|------|
| `title` | 文章标题。 |
| `published` | 文章发布日期。 |
| `pinned` | 是否将这篇文章置顶到文章列表顶部。 |
| `description` | 文章的简短描述，会显示在首页等列表页面。 |
| `image` | 文章封面图路径。<br/>1. 以 `http://` 或 `https://` 开头：使用网络图片<br/>2. 以 `/` 开头：引用 `public` 目录中的图片<br/>3. 无此前缀：相对于当前 Markdown 文件的相对路径 |
| `tags` | 文章标签。 |
| `category` | 文章分类。 |
| `alias` | 文章别名。设置后文章可通过 `/posts/{alias}/` 访问，例如 `my-special-article` 会对应 `/posts/my-special-article/`。 |
| `licenseName` | 文章内容使用的许可名称。 |
| `author` | 文章作者。 |
| `sourceLink` | 文章来源或参考链接。 |
| `draft` | 是否仍为草稿。草稿不会显示。 |
| `encrypted` | 是否启用密码保护。 |
| `password` | 解锁加密文章所需的密码。 |
| `passwordHint` | 显示在密码输入框下方的提示，帮助用户回忆密码。 |
| `hideHomeContent` | 是否隐藏公开摘要，包括首页、meta 标签、feed/API 摘要和分享预览。当设置了 `password` 时默认是 `true`。 |

## 文章文件放哪里

你的文章文件应该放在 `src/content/posts/` 目录下。你也可以创建子目录，更方便地组织文章和配套资源。

```text
src/content/posts/
├── post-1.md
└── post-2/
    ├── cover.png
    └── index.md
```

## 文章别名

你可以在 Frontmatter 中增加 `alias` 字段，为任意文章设置自定义别名：

```yaml
---
title: 我的特别文章
published: 2024-01-15
alias: "my-special-article"
tags: ["示例"]
category: "技术"
---
```

设置别名后：

- 文章会通过自定义 URL 访问，例如 `/posts/my-special-article/`
- 默认的 `/posts/{slug}/` 地址仍然可以使用
- RSS/Atom 订阅源会使用这个自定义别名
- 站内生成的内部链接也会自动使用该别名

**注意：**

- `alias` 不要包含 `/posts/` 前缀，系统会自动补上
- 避免在别名里使用空格和特殊字符
- 为了 SEO，建议使用小写字母和连字符
- 确保所有文章的别名唯一
- 不要在开头或结尾添加斜杠

## 工作原理

```mermaid
graph LR
    A[用户输入密码] --> B[直接进行 AES 解密]
    B --> C{检查前缀?}
    C -- "发现 MIZUKI-VERIFY:" --> D[成功：渲染内容]
    C -- 随机乱码 --> E[失败：密码错误]
```

## 页面加密

你可以在 Frontmatter 中设置 `encrypted: true`，并提供 `password`，来为任意文章启用密码保护：

```yaml
---
title: 我的私密文章
published: 2024-01-15
encrypted: true
password: "my-secret-password"
passwordHint: "提示：密码是我家狗的名字"
hideHomeContent: true
---
```

### 字段说明

| 字段 | 必填 | 说明 |
|------|------|------|
| `encrypted` | 是 | 设为 `true` 以启用密码保护 |
| `password` | 是 | 用于解锁文章的密码 |
| `passwordHint` | 否 | 显示在输入框下方的提示 |
| `hideHomeContent` | 否 | 隐藏公开摘要，显示为 `该文章已加密`。设置了 `password` 时默认为 `true`。如果设为 `false`，则继续显示普通摘要。 |

### 解锁框的样式

解锁框会显示：

- 主题主色的锁图标
- “密码保护”标题
- 请求输入密码的说明文字
- 密码提示（如果设置了 `passwordHint`）
- 密码输入框和解锁按钮

输入正确密码后，内容会被解密并显示。密码会保存在会话存储中，因此在同一次会话里刷新页面时，不需要重复输入。
