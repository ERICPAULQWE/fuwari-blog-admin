---
title: Markdown 扩展功能
published: 2024-05-01
updated: 2024-11-29
description: '了解 Mizuki 中更多 Markdown 功能'
image: ''
tags: [示例, Markdown, Mizuki]
category: '示例'
draft: false 
---

## GitHub 仓库卡片

你可以插入动态的 GitHub 仓库卡片。页面加载时，仓库信息会通过 GitHub API 自动获取。

::github{repo="LyraVoid/Mizuki"}

使用 `::github{repo="LyraVoid/Mizuki"}` 这段代码就能创建 GitHub 仓库卡片。

```markdown
::github{repo="LyraVoid/Mizuki"}
```

## 提示块

支持以下类型的提示块：`note` `tip` `important` `warning` `caution`

:::note
即使只是快速浏览，也建议留意这类信息。
:::

:::tip
这类可选信息通常能帮助用户更顺利地完成操作。
:::

:::important
这类关键信息通常是成功完成操作所必需的。
:::

:::warning
这类内容提示可能存在风险，需要立即关注。
:::

:::caution
这类内容强调某个操作可能带来的负面后果。
:::

### 基本语法

```markdown
:::note
即使只是快速浏览，也建议留意这类信息。
:::

:::tip
这类可选信息通常能帮助用户更顺利地完成操作。
:::
```

### 自定义标题

提示块的标题可以自定义。

:::note[我的自定义标题]
这是一条带有自定义标题的 note 提示。
:::

```markdown
:::note[我的自定义标题]
这是一条带有自定义标题的 note 提示。
:::
```

### GitHub 语法

> [!TIP]
> 这里同样支持 [GitHub 提示块语法](https://github.com/orgs/community/discussions/16925)。

```text
> [!NOTE]
> 这里同样支持 GitHub 提示块语法。

> [!TIP]
> 这里同样支持 GitHub 提示块语法。
```

### 剧透文本

你可以在正文里加入剧透文本，而且其中同样支持 **Markdown** 语法。

这段内容 :spoiler[被隐藏起来了 **哎呀**]！

```markdown
这段内容 :spoiler[被隐藏起来了 **哎呀**]！
```
