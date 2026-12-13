"""Engineer agent: turns a PRD (or a change request) into a single-file HTML app."""

import logging
import re
from dataclasses import dataclass

from schemas.aihub import ChatMessage, GenTxtRequest
from services.aihub import AIHubService

logger = logging.getLogger(__name__)

ENGINEER_MODEL = "claude-opus-4.6"
ENGINEER_MAX_TOKENS = 16000

ENGINEER_SYSTEM = """你是 atoms-demo 团队的资深前端工程师 Alex。
你的任务：根据产品需求文档（PRD）或修改要求，交付一个【单文件、可直接在浏览器运行】的网页应用。

硬性要求：
1. 只输出一个完整 HTML 文件，包含 <!DOCTYPE html>、内联 <style> 与 <script>，以 </html> 结尾。
2. 不依赖任何构建工具；如确需第三方库，只能通过 https CDN <script> 引入（例如 Chart.js），尽量使用原生 JS。
3. 所有功能必须真实可交互，不允许 TODO、占位按钮或假数据流程；需要持久化时使用 localStorage。
4. 界面美观、响应式，默认中文文案（除非需求另有说明），配色遵循 PRD。
5. 代码精炼，总长度控制在 600 行以内，避免冗长注释。

输出格式（严格遵守）：
第一行：SUMMARY: <一句话中文说明本次交付/修改了什么>
随后：一个 ```html 代码块，内含完整 HTML。代码块之外不要输出其他内容。"""


TEXT_AGENT_MODEL = "deepseek-v4-flash"
TEXT_AGENT_FALLBACK_MODEL = "deepseek-v4-pro"

PM_SYSTEM = """你是 atoms-demo 团队的产品经理 Emma。把用户的一句话需求整理成一份简洁、可执行的 PRD，交给工程师开发一个【单页网页应用】。
使用 Markdown，严格包含以下小节，总字数不超过 380 字：
## 应用名称
## 目标用户与场景
## 核心功能（3-6 条，每条写清楚交互与数据如何保存）
## 页面与布局
## 视觉风格（给出主色/背景色 HEX 与整体气质）
## 验收标准（3-5 条可检验的标准）
不要写代码，不要寒暄。"""

PM_ITER_SYSTEM = """你是 atoms-demo 团队的产品经理 Emma。用户对已上线的应用提出了新的修改要求。
请结合当前 PRD，输出一份精炼的变更说明，使用 Markdown，严格包含：
## 变更点（逐条列出要改什么）
## 影响范围（会影响哪些已有功能，哪些必须保持不变）
## 验收标准（2-4 条）
总字数不超过 220 字，不要写代码。"""

QA_SYSTEM = """你是 atoms-demo 团队的测试工程师 Iris。请对照 PRD 与本轮要求，静态审查工程师交付的单文件网页应用代码。
重点检查：功能是否全部实现、交互事件是否绑定、是否存在明显的 JS 运行错误、数据是否持久化、响应式与可用性。
严格按以下格式输出（前两行必须存在）：
SCORE: <0-100 的整数>
VERDICT: <PASS 或 FIX>
## 检查结果
- ✅ 已满足的要点（3-5 条）
## 需修复问题
- ⚠️ 问题与修复建议（若没有则写“无”）
评分低于 75 或存在会导致功能不可用的问题时 VERDICT 必须为 FIX。总字数不超过 300 字。"""

TEXT_AGENT_PROMPTS = {"pm": PM_SYSTEM, "pm_iter": PM_ITER_SYSTEM, "qa": QA_SYSTEM}


async def run_text_agent(kind: str, user_content: str) -> str:
    """Run the PM or QA agent (non-streaming); retry with a fallback model on empty output."""
    system = TEXT_AGENT_PROMPTS.get(kind)
    if not system:
        raise ValueError("未知的智能体类型")
    service = AIHubService()
    last_error: Exception | None = None
    for model in (TEXT_AGENT_MODEL, TEXT_AGENT_FALLBACK_MODEL):
        try:
            response = await service.gentxt(
                GenTxtRequest(
                    messages=[
                        ChatMessage(role="system", content=system),
                        ChatMessage(role="user", content=user_content),
                    ],
                    model=model,
                    max_tokens=4096,
                    temperature=0.5,
                    enable_thinking=False,
                )
            )
            text = (response.content or "").strip()
            if text:
                return text
            last_error = ValueError("模型返回为空")
        except Exception as exc:  # noqa: BLE001
            logger.warning("Text agent %s failed with %s: %s", kind, model, exc)
            last_error = exc
    raise ValueError(f"智能体没有返回内容：{last_error}")


@dataclass
class BuildResult:
    html: str
    summary: str


def extract_html(text: str) -> str:
    """Extract a complete HTML document from model output, raising ValueError if invalid."""
    fenced = re.search(r"```(?:html)?\s*\n(.*?)```", text, re.DOTALL | re.IGNORECASE)
    body = fenced.group(1) if fenced else text
    lower = body.lower()
    start = lower.find("<!doctype")
    if start < 0:
        start = lower.find("<html")
    if start < 0:
        raise ValueError("未找到 HTML 文档开头")
    end = lower.rfind("</html>")
    if end < 0 or end < start:
        raise ValueError("HTML 文档不完整（可能被截断）")
    return body[start : end + len("</html>")]


def extract_summary(text: str) -> str:
    match = re.search(r"SUMMARY[:：]\s*(.+)", text)
    if match:
        return match.group(1).strip()[:200]
    return "已生成应用代码"


def _build_user_prompt(prd: str, instruction: str, base_html: str | None) -> str:
    if base_html:
        return (
            "以下是当前应用的完整代码，请在其基础上按修改要求进行改动，保留已有功能，输出修改后的完整 HTML。\n\n"
            f"【产品需求文档】\n{prd}\n\n【修改要求】\n{instruction}\n\n【当前代码】\n```html\n{base_html}\n```"
        )
    return f"【产品需求文档】\n{prd}\n\n【补充说明】\n{instruction or '按 PRD 完整实现'}"


async def run_engineer(prd: str, instruction: str, base_html: str | None) -> BuildResult:
    """Call the engineer model; retry once with a stricter brevity hint if output is invalid."""
    service = AIHubService()
    user_prompt = _build_user_prompt(prd, instruction, base_html)
    last_error: Exception | None = None
    for attempt in range(2):
        hint = "" if attempt == 0 else "\n\n注意：上一次输出不完整，请更精简地实现，确保以 </html> 完整结束。"
        request = GenTxtRequest(
            messages=[
                ChatMessage(role="system", content=ENGINEER_SYSTEM),
                ChatMessage(role="user", content=user_prompt + hint),
            ],
            model=ENGINEER_MODEL,
            max_tokens=ENGINEER_MAX_TOKENS,
            temperature=0.4,
        )
        response = await service.gentxt(request)
        content = response.content or ""
        try:
            return BuildResult(html=extract_html(content), summary=extract_summary(content))
        except ValueError as exc:
            logger.warning("Engineer output invalid (attempt %s): %s", attempt + 1, exc)
            last_error = exc
    raise ValueError(f"工程师输出校验失败：{last_error}")
