---
title: Mizuki 简明指南
published: 2024-04-01
description: "如何使用这个博客模板。"
image: "./cover.webp"
tags: ["Mizuki", "博客", "自定义"]
category: 指南
draft: false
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
| `pinned` | 是否将这篇文章固定到文章列表顶部。 |
| `priority` | 置顶文章的优先级，数值越小优先级越高，例如 `0`、`1`、`2`。 |
| `description` | 文章简短描述，会显示在首页等列表页。 |
| `image` | 文章封面图路径。<br/>1. 以 `http://` 或 `https://` 开头：使用网络图片<br/>2. 以 `/` 开头：引用 `public` 目录中的图片<br/>3. 无此前缀：相对于当前 Markdown 文件的路径 |
| `tags` | 文章标签。 |
| `category` | 文章分类。 |
| `licenseName` | 文章内容使用的许可名称。 |
| `author` | 文章作者。 |
| `sourceLink` | 文章来源或参考链接。 |
| `draft` | 是否仍处于草稿状态。草稿不会显示。 |

## 文章文件放哪里

你的文章文件应该放在 `src/content/posts/` 目录下。你也可以建立子目录，更方便地整理文章和配套资源。

```text
src/content/posts/
├── post-1.md
└── post-2/
    ├── cover.webp
    └── index.md
```
