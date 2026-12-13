# atoms-demo 使用文档

atoms-demo 是一个轻量的多智能体应用生成平台：你用一句话描述想要的网页应用，产品经理 Emma、工程师 Alex、测试工程师 Iris 三位智能体分工协作，生成可以直接运行的单页网页应用，并在页面中实时预览。

## 1. 核心能力

| 能力 | 说明 |
|---|---|
| 多智能体协作 | Emma 写需求文档（PRD）→ Alex 写代码 → Iris 审查打分；判定需要修复时，自动退回 Alex 修复一轮 |
| 实时预览 | 生成的应用在隔离的沙箱里直接运行，可以查看源码、PRD 和测试报告 |
| 迭代修改 | 在同一个项目里继续对话提出修改，Alex 会在现有代码基础上增量改动 |
| 版本历史 | 每次交付都会保存为新版本，可以预览任意历史版本，也可以一键恢复 |
| 分享与导出 | 开启公开分享后得到独立访问链接，访客无需登录；也可以下载 HTML 文件 |
| 数据持久化 | 项目、对话和版本都保存在云端数据库，绑定当前浏览器的匿名身份，无需注册 |

## 2. 快速开始

1. 打开首页，在“描述你想要的应用”输入框中写下需求，或者点击示例标签（例如“做一个番茄钟，带每周专注时长柱状图”）。
2. 按 Enter（或点击珊瑚色发送按钮）提交，系统会创建项目并进入工作台。
3. 左侧对话区会依次显示：
   - **需求分析**：Emma 输出 PRD（应用名称、目标用户、核心功能、布局、配色、验收标准）；
   - **编码**：Alex 生成单文件应用，通常需要 1–2 分钟；
   - **测试**：Iris 给出评分（SCORE）和结论（PASS / FIX）；
   - **修复**（仅在判定为 FIX 时出现）：Alex 根据问题清单自动修复；
   - **保存**：保存为新版本 v1、v2……
4. 完成后，右侧“预览”标签页会显示生成的应用，可以直接操作。

> 提示：生成过程中请不要关闭页面；如果某一轮中断，对话区会出现“重新运行本轮”按钮。

## 3. 工作台说明

- **预览**：在沙箱中运行当前版本。应用内的 localStorage 数据只保存在当前预览会话的内存中。
- **代码**：查看完整的 HTML 源码，点击“复制代码”即可复制。
- **PRD**：查看需求文档和 Iris 的测试报告。
- **版本**：列出所有版本（版本号、说明、QA 评分、时间）。点击“预览 vN”查看历史版本，点击“恢复 vN”把它设为当前版本。
- **继续修改**：在左下角输入框写修改要求（例如“加一个暗色模式切换”），会基于当前版本走一遍完整流程，生成新版本。
- **分享**：点击右上角“分享”，打开“公开分享当前版本”开关，即可复制链接，格式为 `/share/<随机码>`。关闭开关后链接立即失效。
- **下载 HTML**：把当前查看的版本下载为单个 HTML 文件，双击即可在浏览器中打开。

## 4. 首页“我的项目”

- 首页底部列出当前浏览器身份下的所有项目，显示状态（生成中 / 已就绪 / 生成失败）、版本号、是否公开和更新时间。
- 点击“打开工作台”继续构建；点击垃圾桶图标删除项目及其全部版本。
- 身份保存在浏览器 localStorage 中。换浏览器或清除站点数据后，将看不到之前的项目。

## 5. 使用的模型与费用

| 角色 | 模型 |
|---|---|
| 产品经理 Emma | deepseek-v4-flash（失败时自动改用 deepseek-v4-pro） |
| 测试工程师 Iris | deepseek-v4-flash（失败时自动改用 deepseek-v4-pro） |
| 工程师 Alex | claude-opus-4.6 |

模型调用会从应用拥有者 Atoms 账户的 **Cloud & AI 钱包** 中扣费，与套餐积分分开计算。余额不足时会提示 `insufficient_ai_balance`，需要到 https://atoms.dev/dashboard?settings=cloudAiBalance 充值（免费版需先升级到 Pro 或 Max）。钱包说明见 https://help.atoms.dev/en/articles/12129567-ai-and-cloud-wallet 。

## 6. 部署与获取测试链接

1. 在 Atoms 中打开本项目的 **Preview（预览）** 面板。
2. 点击右上角的 **Publish（发布）** 按钮，在下拉框中可以修改链接名称，然后点击 Publish。
3. 发布成功后会得到一个公网可访问的链接，这就是可分享的测试链接。
4. 以后修改代码，再次点击 Publish 即可更新线上版本。

> 发布后的线上应用与预览共用同一个 Atoms Cloud 后端（数据库与 AI），AI 调用同样从你的 Cloud & AI 钱包扣费。线上环境为无服务器运行方式，每个智能体步骤会在单次请求内完成；如果线上出现“工程师生成”超时，可以重新运行本轮，或在需求中要求“更精简的实现”。

## 7. 上传代码到 GitHub

Atoms 支持导出全部代码，然后用 git 推送到你自己的 GitHub 仓库：

1. 在 Atoms 聊天页面右上角点击 **Share（分享）→ Export（导出）**，下载代码压缩包并解压。
2. 在 GitHub 上新建一个空仓库（例如 `atoms-demo`），不要勾选自动生成 README。
3. 在解压后的目录中执行：

```bash
git init
git add .
git commit -m "feat: atoms-demo multi-agent app builder"
git branch -M main
git remote add origin https://github.com/<你的用户名>/atoms-demo.git
git push -u origin main
```

4. 建议在推送前确认根目录有 `.gitignore`，并且忽略 `node_modules/`、`dist/`、`.env`、`*.log` 等文件。代码中没有写入任何密钥，运行时配置由 Atoms Cloud 注入。

## 8. 技术架构与数据持久化

### 8.1 技术栈

| 层 | 技术 | 作用 |
|---|---|---|
| 前端 | React 18 + TypeScript + Vite 5 | 单页应用框架、类型检查、构建打包 |
| 前端 UI | Tailwind CSS 3 + shadcn/ui（基于 Radix UI） | 样式系统与组件（标签页、弹出层、开关等） |
| 前端路由与动效 | React Router 6、GSAP（ScrollTrigger） | 页面路由（首页 / 工作台 / 分享页）、首屏与滚动动效 |
| 前端内容渲染 | markdown-to-jsx、沙箱 iframe（srcDoc） | 渲染 PRD 与测试报告；隔离运行生成的应用 |
| 前后端通信 | @metagptx/web-sdk（`client.apiCall.invoke`） | 统一调用后端 `/api/v1/*` 接口 |
| 后端 | Python + FastAPI + Pydantic v2 | REST 接口、请求校验、智能体编排接口 |
| 后端运行方式 | 预览环境：Uvicorn；发布后：无服务器函数（Mangum 适配） | 预览时用后台任务加轮询，线上在一次请求内完成每一步 |
| 数据库访问 | SQLAlchemy 2.0（异步）+ asyncpg、Alembic | ORM、异步数据库驱动、表结构迁移 |
| 数据库 | PostgreSQL（由 Atoms Cloud 托管） | 持久化项目、对话、版本 |
| AI 能力 | Atoms Cloud AI Hub（兼容 OpenAI 接口） | 调用 deepseek-v4-flash / deepseek-v4-pro / claude-opus-4.6 |
| 托管与部署 | Atoms Cloud | 前端静态资源、后端接口、数据库、密钥统一托管 |

### 8.2 整体架构

```
 浏览器
 ┌──────────────────────────────────────────────────────────┐
 │ React 前端                                                │
 │  首页 / 工作台 / 分享页                                    │
 │  lib/pipeline.ts：编排 Emma → Alex → Iris → 修复 → 保存     │
 │  localStorage：仅保存匿名访客 ID（atoms-demo-visitor）     │
 │  沙箱 iframe：运行生成的应用（内存存储模拟 localStorage）    │
 └───────────────┬──────────────────────────────────────────┘
                 │ HTTPS  /api/v1/studio/*（每个请求都携带 visitor_id）
 ┌───────────────▼──────────────────────────────────────────┐
 │ FastAPI 后端（Atoms Cloud）                               │
 │  routers/studio.py：项目 / 消息 / 版本 / 分享 / 智能体任务  │
 │  services/studio_agents.py：提示词、模型调用、HTML 校验     │
 │  services/studio_jobs.py：后台任务（仅预览环境使用）         │
 └───────┬───────────────────────────────┬──────────────────┘
         │ SQLAlchemy + asyncpg          │ AI Hub
 ┌───────▼────────────┐          ┌───────▼────────────────────┐
 │ PostgreSQL          │          │ 大模型                      │
 │ projects / messages │          │ deepseek-v4-flash / -pro    │
 │ / versions          │          │ claude-opus-4.6             │
 └────────────────────┘          └────────────────────────────┘
```

### 8.3 数据持久化方案

本项目的数据分为四层，只有第一层是长期持久化的业务数据：

**① 云端数据库（PostgreSQL）：长期保存所有业务数据**

| 表 | 主要字段 | 说明 |
|---|---|---|
| `projects` | id、visitor_id、title、prompt、status、current_version、is_public、share_slug、created_at、updated_at | 项目本身；status 取值为 building / ready / failed；share_slug 为唯一的随机分享码 |
| `messages` | id、project_id、role、content、version_no、created_at | 对话时间线；role 取值为 user / pm / engineer / qa / system |
| `versions` | id、project_id、version_no、summary、html、prd、qa_report、qa_score、created_at | 每次交付的完整快照：应用源码、PRD、测试报告和评分 |

写入时机：

- 创建项目时：写入 `projects`，并把用户的需求作为第一条 `messages` 记录。
- 每位智能体完成一步：把它的输出写成一条 `messages` 记录，刷新页面后仍能看到完整的协作过程。
- 测试与修复结束：在 `versions` 中新增一行（版本号自动递增），并更新 `projects.current_version`。
- 恢复历史版本：只修改 `projects.current_version`，不删除任何版本，并记录一条系统消息。
- 开启或关闭分享：修改 `projects.is_public`；分享页只读取公开项目的当前版本。

长文本字段（需求、PRD、HTML 源码、测试报告）使用 PostgreSQL 的 `text` 类型，不限长度。表结构由 Alembic 迁移管理。

**② 浏览器 localStorage：只保存匿名身份**

- 第一次访问时生成一个随机 UUID，保存在键 `atoms-demo-visitor` 中，用来代替注册登录。
- 后端所有查询都按 visitor_id 过滤；访问不属于自己的项目时返回 404。
- 注意：这是演示用的轻量身份方案，不是安全认证。换浏览器或清除站点数据后，将看不到原来的项目（数据仍在数据库中）。

**③ 生成应用自身的数据**

- Alex 生成的应用用 localStorage 保存自己的数据（例如待办、记账记录）。
- 在工作台预览和分享页中，应用运行在禁止访问存储的沙箱 iframe 里，系统会注入一段脚本，用内存模拟 localStorage，所以刷新后这些数据会清空。
- 下载 HTML 文件在本地打开后，应用会使用浏览器真实的 localStorage，数据能长期保存。

**④ 后台任务状态（临时，不持久化）**

- 在预览环境中，智能体每一步都作为后台任务运行，任务状态保存在后端进程内存中，1 小时后自动清理；前端每 2.5 秒查询一次结果。
- 任务的最终结果会写入数据库（第 ① 层）。如果后端在生成中途重启，本轮任务会丢失，界面会提示“重新运行本轮”。

### 8.4 项目结构

```
app/
├─ frontend/                 # React + Vite + Tailwind + shadcn/ui
│  └─ src/
│     ├─ pages/Index.tsx         # 首页（落地页 + 我的项目）
│     ├─ pages/Workspace.tsx     # 工作台：对话 / 预览 / 代码 / PRD / 版本
│     ├─ pages/SharePage.tsx     # 公开分享页 /share/:slug
│     ├─ lib/pipeline.ts         # 多智能体编排：PM → Engineer → QA → 修复 → 保存
│     ├─ lib/studio.ts           # 接口封装、匿名访客 ID、后台任务轮询
│     └─ lib/sandbox.ts          # 沙箱 iframe 与 HTML 下载
└─ backend/                  # FastAPI
   ├─ routers/studio.py          # /api/v1/studio/* 项目、消息、版本、分享、智能体任务
   ├─ services/studio_agents.py  # 三个智能体的提示词与模型调用、HTML 校验
   ├─ services/studio_jobs.py    # 后台任务（预览环境使用）
   └─ models/                    # projects / messages / versions 数据表
```

### 8.5 主要接口

| 方法 | 路径 | 用途 |
|---|---|---|
| GET/POST | `/api/v1/studio/projects` | 列出 / 创建项目 |
| GET/DELETE | `/api/v1/studio/projects/{id}` | 项目详情（含消息与版本）/ 删除 |
| POST | `/api/v1/studio/projects/{id}/agent` | 运行 Emma 或 Iris |
| POST | `/api/v1/studio/projects/{id}/build` | 运行 Alex 生成或修改代码 |
| GET | `/api/v1/studio/jobs/{job_id}` | 查询后台任务结果 |
| POST | `/api/v1/studio/projects/{id}/versions` | 保存新版本 |
| POST | `/api/v1/studio/projects/{id}/restore` | 恢复历史版本 |
| POST | `/api/v1/studio/projects/{id}/share` | 开关公开分享 |
| GET | `/api/v1/studio/share/{slug}` | 获取公开分享内容 |

## 9. 常见问题

- **提示“智能体没有返回内容”或 403 余额不足**：Cloud & AI 钱包余额不足，充值后点击“重新运行本轮”。
- **刷新后看不到项目**：项目绑定浏览器的匿名身份，请使用同一浏览器访问，不要清除站点数据。
- **生成的应用刷新后数据丢失**：沙箱预览使用内存存储；下载 HTML 后在本地打开，数据会正常保存到浏览器 localStorage。
- **分享链接打不开**：确认工作台中“公开分享”开关已打开，并且项目至少有一个版本。
