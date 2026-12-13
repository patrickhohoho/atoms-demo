import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Globe, Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { errorDetail, formatTime, studioApi, type Project } from '@/lib/studio';

const STATUS_LABEL: Record<string, string> = { building: '生成中', ready: '已就绪', failed: '生成失败' };

export default function ProjectList() {
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setProjects(await studioApi.listProjects());
    } catch (e) {
      setError(errorDetail(e));
      setProjects([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const remove = async (project: Project) => {
    if (!window.confirm(`确定删除「${project.title}」及其全部版本吗？`)) return;
    try {
      await studioApi.deleteProject(project.id);
      setProjects((list) => (list ?? []).filter((p) => p.id !== project.id));
      toast.success('项目已删除');
    } catch (e) {
      toast.error('删除失败', { description: errorDetail(e) });
    }
  };

  if (projects === null) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-36 animate-pulse rounded-2xl bg-card" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-destructive/40 bg-card p-6 text-sm">
        <p>项目列表加载失败：{error}</p>
        <button type="button" onClick={load} className="mt-3 font-medium underline underline-offset-4">
          重新加载项目
        </button>
      </div>
    );
  }

  if (projects.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card/60 p-10 text-center">
        <p className="text-lg font-semibold">还没有项目</p>
        <p className="mt-2 text-sm text-muted-foreground">在上方输入一句话需求，三位智能体会为你搭建第一个应用。</p>
      </div>
    );
  }

  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {projects.map((project) => (
        <li key={project.id} className="group relative flex flex-col rounded-2xl border border-border bg-card p-5 transition-colors hover:border-foreground/30">
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span
                className={
                  project.status === 'ready'
                    ? 'h-1.5 w-1.5 rounded-full bg-foreground'
                    : project.status === 'failed'
                      ? 'h-1.5 w-1.5 rounded-full bg-destructive'
                      : 'h-1.5 w-1.5 rounded-full bg-accent'
                }
              />
              {STATUS_LABEL[project.status] ?? project.status}
              {project.current_version > 0 && <span className="tabular">· v{project.current_version}</span>}
              {project.is_public && <Globe className="h-3.5 w-3.5" aria-label="已公开分享" />}
            </span>
            <span className="tabular">{formatTime(project.updated_at)}</span>
          </div>
          <h3 className="mt-3 line-clamp-2 text-[17px] font-semibold leading-snug">{project.title}</h3>
          <p className="mt-1.5 line-clamp-2 text-sm text-muted-foreground">{project.prompt}</p>
          <div className="mt-auto flex items-center justify-between pt-4">
            <Link
              to={`/project/${project.id}`}
              className="inline-flex items-center gap-1 text-sm font-medium transition-colors hover:text-accent"
            >
              打开工作台 <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={() => remove(project)}
              aria-label={`删除项目 ${project.title}`}
              className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-background hover:text-destructive"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function ProjectListLoading() {
  return <Loader2 className="h-5 w-5 animate-spin" aria-label="加载中" />;
}
