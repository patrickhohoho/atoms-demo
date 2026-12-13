# Architecture

## Overview
atoms-demo：一个轻量的多智能体应用生成平台。FuncSea 全栈项目，前端是 React + Vite（目录 app/frontend），后端是 FastAPI（目录 app/backend）。没有注册功能：用户身份是一个存在 localStorage 里的匿名访客 ID（键名 `atoms-demo-visitor`），所有请求都带上它。

## Agent pipeline
- 编排逻辑在前端 `src/lib/pipeline.ts`：产品经理 Emma → 工程师 Alex → 测试 Iris → （判定 FIX 时）自动修复一轮 → 保存版本。每一步都单独调用，便于显示进度、出错后重试。
- Emma 和 Iris：前端用 `client.ai.gentxt` 流式调用（模型 deepseek-v4-flash），每条消息生成完成后写入后端。
- Alex：调用后端 `POST /api/v1/studio/projects/{id}/build`（services/studio_agents.py，模型 claude-opus-4.6，非流式）。后端校验返回的是否为完整 HTML，不合格自动重试一次。前端请求超时设为 600 秒。

## Backend API (routers/studio.py, prefix /api/v1/studio)
- 项目：list/create/get/delete，以及 status、messages、build、versions（提交新版本）、restore（恢复版本）、share（开关分享）。
- 公开分享：GET /share/{slug}，只在项目已公开时返回当前版本的 HTML。
- 所有权校验：项目的 visitor_id 必须与请求中的一致，否则按“不存在”返回 404。

## Data
- 数据表：projects（visitor_id、title、prompt、status、current_version、is_public、share_slug）、messages（project_id、role 取值 user/pm/engineer/qa/system、content、version_no）、versions（project_id、version_no、summary、html、prd、qa_report、qa_score）。

## Frontend routes
- `/` 落地页 + 我的项目；`/project/:id` 工作台（左侧对话，右侧标签页：预览/代码/PRD/版本）；`/share/:slug` 全屏分享页。
- 生成的应用放在沙箱 iframe（srcDoc）中运行；由于沙箱禁用了浏览器存储，注入一段脚本用内存模拟 localStorage（src/lib/sandbox.ts）。
