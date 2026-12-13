import { client } from '@/lib/api';

export type Role = 'user' | 'pm' | 'engineer' | 'qa' | 'system';
export type ProjectStatus = 'building' | 'ready' | 'failed';

export interface Project {
  id: number;
  title: string;
  prompt: string;
  status: ProjectStatus;
  current_version: number;
  is_public: boolean;
  share_slug: string;
  created_at: string | null;
  updated_at: string | null;
}

export interface Message {
  id: number;
  project_id: number;
  role: Role;
  content: string;
  version_no: number | null;
  created_at: string | null;
}

export interface Version {
  id: number;
  version_no: number;
  summary: string;
  prd: string;
  qa_report: string | null;
  qa_score: number | null;
  html: string;
  created_at: string | null;
}

export interface ProjectDetail {
  project: Project;
  messages: Message[];
  versions: Version[];
}

export interface BuildResult {
  html: string;
  summary: string;
}

const VISITOR_KEY = 'atoms-demo-visitor';

/** Anonymous, browser-scoped identity used instead of registration. */
export function getVisitorId(): string {
  let visitorId = localStorage.getItem(VISITOR_KEY);
  if (!visitorId) {
    visitorId =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(VISITOR_KEY, visitorId);
  }
  return visitorId;
}

export function errorDetail(error: unknown): string {
  const e = error as {
    data?: { detail?: string };
    response?: { data?: { detail?: string } };
    message?: string;
  };
  return e?.data?.detail || e?.response?.data?.detail || e?.message || '请求失败，请稍后重试';
}

const BASE = '/api/v1/studio';

async function call<T>(url: string, method: 'GET' | 'POST' | 'DELETE', data?: object, timeout?: number): Promise<T> {
  const response = await client.apiCall.invoke({
    url,
    method,
    data,
    ...(timeout ? { options: { timeout } } : {}),
  });
  return response.data as T;
}

const withVisitor = (path: string) => `${path}?visitor_id=${encodeURIComponent(getVisitorId())}`;
const body = (extra: object = {}) => ({ visitor_id: getVisitorId(), ...extra });

const POLL_INTERVAL_MS = 2500;
const JOB_DEADLINE_MS = 15 * 60_000;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

interface JobState<T> {
  status: 'running' | 'done' | 'failed';
  result: T | null;
  error: string | null;
}

/** Polls a background AI job; tolerates transient network errors between polls. */
async function waitForJob<T>(jobId: string): Promise<T> {
  const deadline = Date.now() + JOB_DEADLINE_MS;
  let transientFailures = 0;
  while (Date.now() < deadline) {
    await sleep(POLL_INTERVAL_MS);
    let job: JobState<T>;
    try {
      job = await call<JobState<T>>(withVisitor(`${BASE}/jobs/${jobId}`), 'GET');
      transientFailures = 0;
    } catch (error) {
      const status = (error as { response?: { status?: number }; status?: number })?.response?.status;
      if (status === 404 || ++transientFailures > 5) throw error;
      continue;
    }
    if (job.status === 'done' && job.result) return job.result;
    if (job.status === 'failed') throw new Error(job.error || '生成失败');
  }
  throw new Error('生成超时，请重新运行本轮');
}

/** Starts an AI step: uses the inline result when the server returns one, otherwise polls the job. */
async function startJob<T>(url: string, payload: object): Promise<T> {
  const res = await call<{ job_id: string | null; result?: T | null }>(url, 'POST', body(payload), 600_000);
  if (res.result) return res.result;
  if (!res.job_id) throw new Error('生成失败，请重新运行本轮');
  return waitForJob<T>(res.job_id);
}

export const studioApi = {
  listProjects: () => call<{ items: Project[] }>(withVisitor(`${BASE}/projects`), 'GET').then((r) => r.items),
  createProject: (prompt: string) => call<Project>(`${BASE}/projects`, 'POST', body({ prompt })),
  getProject: (id: number) => call<ProjectDetail>(withVisitor(`${BASE}/projects/${id}`), 'GET'),
  deleteProject: (id: number) => call<{ ok: boolean }>(withVisitor(`${BASE}/projects/${id}`), 'DELETE'),
  addMessage: (id: number, role: Role, content: string, versionNo?: number) =>
    call<Message>(`${BASE}/projects/${id}/messages`, 'POST', body({ role, content, version_no: versionNo ?? null })),
  setStatus: (id: number, status: ProjectStatus) =>
    call<Project>(`${BASE}/projects/${id}/status`, 'POST', body({ status })),
  runAgent: async (id: number, kind: 'pm' | 'pm_iter' | 'qa', content: string) =>
    (await startJob<{ text: string }>(`${BASE}/projects/${id}/agent`, { kind, content })).text,
  build: (id: number, payload: { prd: string; instruction: string; base_version?: number; base_html?: string }) =>
    startJob<BuildResult>(`${BASE}/projects/${id}/build`, payload),
  commitVersion: (
    id: number,
    payload: { summary: string; html: string; prd: string; qa_report: string; qa_score: number },
  ) => call<{ project: Project; version: Version }>(`${BASE}/projects/${id}/versions`, 'POST', body(payload)),
  restore: (id: number, versionNo: number) =>
    call<Project>(`${BASE}/projects/${id}/restore`, 'POST', body({ version_no: versionNo })),
  setShare: (id: number, isPublic: boolean) =>
    call<Project>(`${BASE}/projects/${id}/share`, 'POST', body({ is_public: isPublic })),
  getShared: (slug: string) =>
    call<{ title: string; version_no: number; html: string }>(`${BASE}/share/${encodeURIComponent(slug)}`, 'GET'),
};

export function formatTime(value: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  return date.toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}
