"""In-process background jobs so long AI steps never hold an HTTP request open."""

import asyncio
import logging
import secrets
import time
from typing import Any, Awaitable, Callable

logger = logging.getLogger(__name__)

JOB_TTL_SECONDS = 3600
_jobs: dict[str, dict[str, Any]] = {}
_tasks: set[asyncio.Task] = set()


def _cleanup() -> None:
    now = time.time()
    for job_id in [k for k, v in _jobs.items() if now - v["created"] > JOB_TTL_SECONDS]:
        _jobs.pop(job_id, None)


def start_job(owner: str, factory: Callable[[], Awaitable[dict]]) -> str:
    """Schedule `factory()` in the background and return a job id."""
    _cleanup()
    job_id = secrets.token_urlsafe(12)
    _jobs[job_id] = {"owner": owner, "status": "running", "result": None, "error": None, "created": time.time()}

    async def runner() -> None:
        try:
            _jobs[job_id]["result"] = await factory()
            _jobs[job_id]["status"] = "done"
        except Exception as exc:  # noqa: BLE001
            logger.error("Studio job %s failed: %s", job_id, exc)
            _jobs[job_id]["error"] = str(exc) or "生成失败"
            _jobs[job_id]["status"] = "failed"

    task = asyncio.create_task(runner())
    _tasks.add(task)
    task.add_done_callback(_tasks.discard)
    return job_id


def get_job(job_id: str, owner: str) -> dict | None:
    job = _jobs.get(job_id)
    if not job or job["owner"] != owner:
        return None
    return {"status": job["status"], "result": job["result"], "error": job["error"]}
