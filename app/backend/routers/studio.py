"""atoms-demo studio API: visitor-scoped projects, agent messages, versions and sharing."""

import logging
import os
import secrets
from datetime import datetime
from typing import Optional

from core.database import get_db
from fastapi import APIRouter, Depends, HTTPException, Query
from models.messages import Messages
from models.projects import Projects
from models.versions import Versions
from pydantic import BaseModel, Field
from services.studio_agents import run_engineer, run_text_agent
from services.studio_jobs import get_job, start_job
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/studio", tags=["studio"])

ALLOWED_ROLES = {"user", "pm", "engineer", "qa", "system"}


def _iso(value: Optional[datetime]) -> Optional[str]:
    return value.isoformat() if value else None


def _project_dict(p: Projects) -> dict:
    return {
        "id": p.id,
        "title": p.title,
        "prompt": p.prompt,
        "status": p.status,
        "current_version": p.current_version,
        "is_public": p.is_public,
        "share_slug": p.share_slug,
        "created_at": _iso(p.created_at),
        "updated_at": _iso(p.updated_at),
    }


def _message_dict(m: Messages) -> dict:
    return {
        "id": m.id,
        "project_id": m.project_id,
        "role": m.role,
        "content": m.content,
        "version_no": m.version_no,
        "created_at": _iso(m.created_at),
    }


def _version_dict(v: Versions, include_html: bool = True) -> dict:
    data = {
        "id": v.id,
        "version_no": v.version_no,
        "summary": v.summary,
        "prd": v.prd,
        "qa_report": v.qa_report,
        "qa_score": v.qa_score,
        "created_at": _iso(v.created_at),
    }
    if include_html:
        data["html"] = v.html
    return data


async def _owned_project(db: AsyncSession, project_id: int, visitor_id: str) -> Projects:
    project = await db.get(Projects, project_id)
    if not project or project.visitor_id != visitor_id:
        raise HTTPException(status_code=404, detail="项目不存在")
    return project


def _require_visitor(visitor_id: str) -> str:
    visitor_id = (visitor_id or "").strip()
    if len(visitor_id) < 8:
        raise HTTPException(status_code=400, detail="缺少访客标识")
    return visitor_id


class CreateProjectRequest(BaseModel):
    visitor_id: str
    prompt: str = Field(..., min_length=2, max_length=4000)


class VisitorRequest(BaseModel):
    visitor_id: str


class AddMessageRequest(BaseModel):
    visitor_id: str
    role: str
    content: str
    version_no: Optional[int] = None


class BuildRequest(BaseModel):
    visitor_id: str
    prd: str
    instruction: str = ""
    base_version: Optional[int] = None
    base_html: Optional[str] = None


class CommitVersionRequest(BaseModel):
    visitor_id: str
    summary: str
    html: str
    prd: str
    qa_report: Optional[str] = None
    qa_score: Optional[int] = None


class RestoreRequest(BaseModel):
    visitor_id: str
    version_no: int


class ShareRequest(BaseModel):
    visitor_id: str
    is_public: bool


class StatusRequest(BaseModel):
    visitor_id: str
    status: str


@router.get("/projects")
async def list_projects(visitor_id: str = Query(...), db: AsyncSession = Depends(get_db)):
    visitor_id = _require_visitor(visitor_id)
    result = await db.scalars(
        select(Projects).where(Projects.visitor_id == visitor_id).order_by(Projects.updated_at.desc()).limit(60)
    )
    return {"items": [_project_dict(p) for p in result.all()]}


@router.post("/projects")
async def create_project(data: CreateProjectRequest, db: AsyncSession = Depends(get_db)):
    visitor_id = _require_visitor(data.visitor_id)
    prompt = data.prompt.strip()
    title = prompt.replace("\n", " ")[:28] + ("…" if len(prompt) > 28 else "")
    project = Projects(
        visitor_id=visitor_id,
        title=title,
        prompt=prompt,
        status="building",
        current_version=0,
        is_public=False,
        share_slug=secrets.token_urlsafe(8),
    )
    db.add(project)
    await db.commit()
    db.add(Messages(project_id=project.id, role="user", content=prompt, version_no=None))
    await db.commit()
    return _project_dict(project)


@router.get("/projects/{project_id}")
async def get_project(project_id: int, visitor_id: str = Query(...), db: AsyncSession = Depends(get_db)):
    project = await _owned_project(db, project_id, _require_visitor(visitor_id))
    messages = await db.scalars(
        select(Messages).where(Messages.project_id == project_id).order_by(Messages.id.asc())
    )
    versions = await db.scalars(
        select(Versions).where(Versions.project_id == project_id).order_by(Versions.version_no.asc())
    )
    return {
        "project": _project_dict(project),
        "messages": [_message_dict(m) for m in messages.all()],
        "versions": [_version_dict(v) for v in versions.all()],
    }


@router.delete("/projects/{project_id}")
async def delete_project(project_id: int, visitor_id: str = Query(...), db: AsyncSession = Depends(get_db)):
    project = await _owned_project(db, project_id, _require_visitor(visitor_id))
    for model in (Messages, Versions):
        rows = await db.scalars(select(model).where(model.project_id == project_id))
        for row in rows.all():
            await db.delete(row)
    await db.delete(project)
    await db.commit()
    return {"ok": True}


@router.post("/projects/{project_id}/messages")
async def add_message(project_id: int, data: AddMessageRequest, db: AsyncSession = Depends(get_db)):
    project = await _owned_project(db, project_id, _require_visitor(data.visitor_id))
    if data.role not in ALLOWED_ROLES:
        raise HTTPException(status_code=400, detail="未知的消息角色")
    message = Messages(project_id=project_id, role=data.role, content=data.content, version_no=data.version_no)
    db.add(message)
    if data.role == "user":
        project.status = "building"
    await db.commit()
    return _message_dict(message)


@router.post("/projects/{project_id}/status")
async def set_status(project_id: int, data: StatusRequest, db: AsyncSession = Depends(get_db)):
    if data.status not in {"building", "ready", "failed"}:
        raise HTTPException(status_code=400, detail="无效状态")
    project = await _owned_project(db, project_id, _require_visitor(data.visitor_id))
    project.status = data.status
    await db.commit()
    return _project_dict(project)


def _is_serverless() -> bool:
    return os.environ.get("IS_LAMBDA", "").strip().lower() in {"1", "true", "yes"}


async def _dispatch(visitor_id: str, work) -> dict:
    """Serverless runtimes freeze after responding, so run inline there; otherwise use a background job."""
    if _is_serverless():
        try:
            return {"job_id": None, "status": "done", "result": await work(), "error": None}
        except Exception as exc:  # noqa: BLE001
            logger.error("Inline studio job failed: %s", exc)
            raise HTTPException(status_code=502, detail=str(exc) or "生成失败") from exc
    return {"job_id": start_job(visitor_id, work)}


class AgentRequest(BaseModel):
    visitor_id: str
    kind: str
    content: str = Field(..., min_length=1, max_length=60000)


@router.post("/projects/{project_id}/agent")
async def run_agent(project_id: int, data: AgentRequest, db: AsyncSession = Depends(get_db)):
    """PM / QA agent step, started as a background job; poll /jobs/{job_id} for the text."""
    visitor_id = _require_visitor(data.visitor_id)
    await _owned_project(db, project_id, visitor_id)
    await db.commit()
    if data.kind not in {"pm", "pm_iter", "qa"}:
        raise HTTPException(status_code=400, detail="未知的智能体类型")
    kind, content = data.kind, data.content

    async def work() -> dict:
        return {"text": await run_text_agent(kind, content)}

    return await _dispatch(visitor_id, work)


@router.post("/projects/{project_id}/build")
async def build_app(project_id: int, data: BuildRequest, db: AsyncSession = Depends(get_db)):
    """Engineer agent step, started as a background job; poll /jobs/{job_id} for html/summary."""
    visitor_id = _require_visitor(data.visitor_id)
    await _owned_project(db, project_id, visitor_id)
    base_html = data.base_html
    if not base_html and data.base_version:
        version = await db.scalar(
            select(Versions).where(Versions.project_id == project_id, Versions.version_no == data.base_version)
        )
        base_html = version.html if version else None
    await db.commit()
    prd, instruction = data.prd, data.instruction

    async def work() -> dict:
        result = await run_engineer(prd, instruction, base_html)
        return {"html": result.html, "summary": result.summary}

    return await _dispatch(visitor_id, work)


@router.get("/jobs/{job_id}")
async def poll_job(job_id: str, visitor_id: str = Query(...)):
    job = get_job(job_id, _require_visitor(visitor_id))
    if not job:
        raise HTTPException(status_code=404, detail="任务不存在或服务已重启，请重新运行本轮")
    return job


@router.post("/projects/{project_id}/versions")
async def commit_version(project_id: int, data: CommitVersionRequest, db: AsyncSession = Depends(get_db)):
    project = await _owned_project(db, project_id, _require_visitor(data.visitor_id))
    if "</html>" not in data.html.lower():
        raise HTTPException(status_code=400, detail="HTML 不完整，无法保存版本")
    existing = await db.scalars(select(Versions.version_no).where(Versions.project_id == project_id))
    next_no = max(existing.all(), default=0) + 1
    version = Versions(
        project_id=project_id,
        version_no=next_no,
        summary=data.summary[:240],
        html=data.html,
        prd=data.prd,
        qa_report=data.qa_report,
        qa_score=data.qa_score,
    )
    db.add(version)
    project.current_version = next_no
    project.status = "ready"
    await db.commit()
    return {"project": _project_dict(project), "version": _version_dict(version)}


@router.post("/projects/{project_id}/restore")
async def restore_version(project_id: int, data: RestoreRequest, db: AsyncSession = Depends(get_db)):
    project = await _owned_project(db, project_id, _require_visitor(data.visitor_id))
    version = await db.scalar(
        select(Versions).where(Versions.project_id == project_id, Versions.version_no == data.version_no)
    )
    if not version:
        raise HTTPException(status_code=404, detail="版本不存在")
    project.current_version = data.version_no
    project.status = "ready"
    db.add(
        Messages(
            project_id=project_id,
            role="system",
            content=f"已将当前版本恢复为 v{data.version_no}：{version.summary}",
            version_no=data.version_no,
        )
    )
    await db.commit()
    return _project_dict(project)


@router.post("/projects/{project_id}/share")
async def set_share(project_id: int, data: ShareRequest, db: AsyncSession = Depends(get_db)):
    project = await _owned_project(db, project_id, _require_visitor(data.visitor_id))
    project.is_public = data.is_public
    await db.commit()
    return _project_dict(project)


@router.get("/share/{slug}")
async def get_shared(slug: str, db: AsyncSession = Depends(get_db)):
    project = await db.scalar(select(Projects).where(Projects.share_slug == slug))
    if not project or not project.is_public or project.current_version < 1:
        raise HTTPException(status_code=404, detail="分享链接无效或已关闭")
    version = await db.scalar(
        select(Versions).where(Versions.project_id == project.id, Versions.version_no == project.current_version)
    )
    if not version:
        raise HTTPException(status_code=404, detail="分享内容不存在")
    return {"title": project.title, "version_no": version.version_no, "html": version.html}
