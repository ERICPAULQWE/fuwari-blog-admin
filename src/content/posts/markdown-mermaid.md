---
title: Markdown Mermaid
published: 2023-10-01
pinned: false
description: 一篇演示如何在 Markdown 中使用 Mermaid 的示例文章。
tags: [Markdown, 博客, Mermaid]
category: 示例
draft: false
---
# Markdown 与 Mermaid 图表完整指南

这篇文章演示了如何在 Markdown 文档中使用 Mermaid 创建多种复杂图表，包括流程图、时序图、甘特图、类图、状态图和饼图。

## 流程图示例

流程图非常适合表示业务流程或算法步骤。

```mermaid
graph TD
    A[开始] --> B{条件检查}
    B -->|是| C[处理步骤 1]
    B -->|否| D[处理步骤 2]
    C --> E[子流程]
    D --> E
    subgraph E [子流程详情]
        E1[子步骤 1] --> E2[子步骤 2]
        E2 --> E3[子步骤 3]
    end
    E --> F{另一项判断}
    F -->|选项 1| G[结果 1]
    F -->|选项 2| H[结果 2]
    F -->|选项 3| I[结果 3]
    G --> J[结束]
    H --> J
    I --> J
```

## 时序图示例

时序图用于展示对象之间随时间推进而发生的交互。

```mermaid
sequenceDiagram
    participant User as 用户
    participant WebApp as Web 应用
    participant Server as 服务器
    participant Database as 数据库

    User->>WebApp: 提交登录请求
    WebApp->>Server: 发送认证请求
    Server->>Database: 查询用户凭据
    Database-->>Server: 返回用户数据
    Server-->>WebApp: 返回认证结果
    
    alt 认证成功
        WebApp->>User: 显示欢迎页面
        WebApp->>Server: 请求用户资料
        Server->>Database: 获取用户偏好设置
        Database-->>Server: 返回偏好设置
        Server-->>WebApp: 返回用户资料
        WebApp->>User: 加载个性化界面
    else 认证失败
        WebApp->>User: 显示错误信息
        WebApp->>User: 提示重新输入
    end
```

## 甘特图示例

甘特图很适合用来展示项目排期和时间线。

```mermaid
gantt
    title 网站开发项目时间线
    dateFormat  YYYY-MM-DD
    axisFormat  %m/%d
    
    section 设计阶段
    需求分析                :a1, 2023-10-01, 7d
    UI 设计                :a2, after a1, 10d
    原型制作                :a3, after a2, 5d
    
    section 开发阶段
    前端开发                :b1, 2023-10-20, 15d
    后端开发                :b2, after a2, 18d
    数据库设计              :b3, after a1, 12d
    
    section 测试阶段
    单元测试                :c1, after b1, 8d
    集成测试                :c2, after b2, 10d
    用户验收测试            :c3, after c2, 7d
    
    section 部署阶段
    生产环境部署            :d1, after c3, 3d
    正式上线                :milestone, after d1, 0d
```

## 类图示例

类图用于展示系统的静态结构，包括类、属性、方法以及它们之间的关系。

```mermaid
classDiagram
    class User {
        +String username
        +String password
        +String email
        +Boolean active
        +login()
        +logout()
        +updateProfile()
    }
    
    class Article {
        +String title
        +String content
        +Date publishDate
        +Boolean published
        +publish()
        +edit()
        +delete()
    }
    
    class Comment {
        +String content
        +Date commentDate
        +addComment()
        +deleteComment()
    }
    
    class Category {
        +String name
        +String description
        +addArticle()
        +removeArticle()
    }
    
    User "1" -- "*" Article : 撰写
    User "1" -- "*" Comment : 发布
    Article "1" -- "*" Comment : 拥有
    Article "1" -- "*" Category : 属于
```

## 状态图示例

状态图用于展示对象在生命周期中经历的状态变化。

```mermaid
stateDiagram-v2
    [*] --> Draft
    
    Draft --> UnderReview : 提交
    UnderReview --> Draft : 驳回
    UnderReview --> Approved : 通过
    Approved --> Published : 发布
    Published --> Archived : 归档
    Published --> Draft : 撤回
    
    state Published {
        [*] --> Active
        Active --> Hidden : 临时隐藏
        Hidden --> Active : 恢复显示
        Active --> [*]
        Hidden --> [*]
    }
    
    Archived --> [*]
```

## 饼图示例

饼图非常适合展示占比和百分比数据。

```mermaid
pie title 网站流量来源分析
    "搜索引擎" : 45.6
    "直接访问" : 30.1
    "社交媒体" : 15.3
    "外部引荐" : 6.4
    "其他来源" : 2.6
```

## 总结

Mermaid 是一个非常强大的工具，可以在 Markdown 文档中创建多种图表。本文展示了流程图、时序图、甘特图、类图、状态图和饼图的基本写法。这些图表能帮助你更清晰地表达复杂概念、流程和数据结构。

使用 Mermaid 时，只需要在代码块中指定 `mermaid` 语言，并用简洁的文本语法描述图表内容，Mermaid 就会自动把它渲染成直观的可视化图形。

下次写技术博客或项目文档时，不妨试试 Mermaid，它会让你的内容看起来更专业，也更容易理解。
