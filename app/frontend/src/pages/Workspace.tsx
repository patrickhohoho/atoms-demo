import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import Markdown from 'markdown-to-jsx';
import { toast } from 'sonner';
import {
  ArrowLeft,
  ArrowUp,
  Check,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  RotateCcw,
  Share2,
} from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Switch } from '@/components/ui/switch';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import MessageItem from '@/components/studio/MessageItem';
import { ASSETS } from '@/lib/agents';
import { runPipeline, type Stage, type StreamDraft } from '@/lib/pipeline';
import { SANDBOX_PERMISSIONS, downloadHtml, withStorageShim } from '@/lib/sandbox';
import { errorDetail, formatTime, studioApi, type Message, type Project, type Version } from '@/lib/studio';
import { cn } from '@/lib/utils';

const STAGES: { key: Stage; label: string }[] = [
  { key: 'pm', label: '需求分析' },
  { key: 'engineer', label: '编码' },
  { key: 'qa', label: '测试' },
  { key: 'fix', label: '修复' },
  { key: 'saving', label: '保存' },
];

const WAITING: Record<string, string> = {
  pm: 'Emma 正在撰写 PRD',
  engineer: 'Alex 正在编写代码，通常需要 1–2 分钟',
  qa: 'Iris 正在审查代码',
};

export default function Workspace() {
  const { id } = useParams();
  const projectId = Number(id);
  const [searchParams, setSearchParams] = useSearchParams();

  const [project, setProject] = useState<Project | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [versions, setVersions] = useState<Version[]>([]);
  const [loadError, setLoadError] = useState('');
  const [stage, setStage] = useState<Stage>('idle');
  const [draft, setDraft] = useState<StreamDraft | null>(null);
  const [runError, setRunError] = useState('');
  const [lastInstruction, setLastInstruction] = useState('');
  const [input, setInput] = useState('');
  const [viewVersion, setViewVersion] = useState<number | null>(null);
  const [tab, setTab] = useState('preview');
  const [mobilePane, setMobilePane] = useState<'chat' | 'output'>('chat');
  const [copied, setCopied] = useState(false);
  const chatEnd = useRef<HTMLDivElement>(null);
  const autoStarted = useRef(false);

  const running = !['idle', 'done', 'error'].includes(stage);

  const load = useCallback(async () => {
    setLoadError('');
    try {
      const detail = await studioApi.getProject(projectId);
      setProject(detail.project);
      setMessages(detail.messages);
      setVersions(detail.versions);
      return detail;
    } catch (e) {
      setLoadError(errorDetail(e));
      return null;
    }
  }, [projectId]);

  const currentVersion = useMemo(
    () => versions.find((v) => v.version_no === project?.current_version) ?? null,
    [versions, project?.current_version],
  );
  const shownVersion = useMemo(
    () => versions.find((v) => v.version_no === (viewVersion ?? project?.current_version)) ?? null,
    [versions, viewVersion, project?.current_version],
  );

  const start = useCallback(
    async (instruction: string, base: Version | null) => {
      setRunError('');
      setLastInstruction(instruction);
      setStage('pm');
      try {
        await runPipeline(
          { projectId, instruction, baseVersion: base },
          {
            onStage: setStage,
            onDraft: setDraft,
            onMessage: (m) => setMessages((list) => [...list, m]),
            onVersion: (p, v) => {
              setProject(p);
              setVersions((list) => [...list, v]);
              setViewVersion(null);
              setTab('preview');
              setMobilePane('output');
              toast.success(`v${v.version_no} 已生成`, { description: v.summary });
            },
          },
        );
      } catch (e) {
        const detail = errorDetail(e);
        setDraft(null);
        setStage('error');
        setRunError(detail);
        try {
          await studioApi.setStatus(projectId, 'failed');
          const m = await studioApi.addMessage(projectId, 'system', `本轮生成中断：${detail}`);
          setMessages((list) => [...list, m]);
        } catch {
          /* keep the visible error banner even if logging fails */
        }
      }
    },
    [projectId],
  );

  useEffect(() => {
    void (async () => {
      const detail = await load();
      if (!detail || autoStarted.current) return;
      const shouldRun = searchParams.get('run') === '1' && detail.versions.length === 0;
      if (shouldRun) {
        autoStarted.current = true;
        setSearchParams({}, { replace: true });
        void start(detail.project.prompt, null);
      } else if (detail.project.status === 'failed' || (detail.project.status === 'building' && detail.versions.length === 0)) {
        setRunError('上一轮生成未完成，可以重新运行。');
        setLastInstruction(detail.messages.filter((m) => m.role === 'user').at(-1)?.content ?? detail.project.prompt);
        setStage('error');
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  useEffect(() => {
    chatEnd.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, draft?.content, stage]);

  const sendIteration = async () => {
    const text = input.trim();
    if (!text || running) return;
    setInput('');
    try {
      const m = await studioApi.addMessage(projectId, 'user', text);
      setMessages((list) => [...list, m]);
      void start(text, currentVersion);
    } catch (e) {
      setInput(text);
      toast.error('发送失败', { description: errorDetail(e) });
    }
  };

  const retry = () => {
    if (!lastInstruction || running) return;
    void start(lastInstruction, currentVersion);
  };

  const restore = async (versionNo: number) => {
    try {
      const p = await studioApi.restore(projectId, versionNo);
      setProject(p);
      setViewVersion(null);
      const detail = await studioApi.getProject(projectId);
      setMessages(detail.messages);
      toast.success(`已恢复为 v${versionNo}`);
    } catch (e) {
      toast.error('恢复失败', { description: errorDetail(e) });
    }
  };

  const toggleShare = async (next: boolean) => {
    try {
      setProject(await studioApi.setShare(projectId, next));
      toast.success(next ? '已开启公开分享' : '已关闭分享');
    } catch (e) {
      toast.error('设置失败', { description: errorDetail(e) });
    }
  };

  const shareUrl = project ? `${window.location.origin}/share/${project.share_slug}` : '';

  const copyText = async (text: string, message: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error('复制失败，请手动选择复制');
    }
  };

  if (loadError && !project) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-lg font-semibold">无法打开项目</p>
        <p className="text-sm text-muted-foreground">{loadError}</p>
        <div className="flex gap-3">
          <button type="button" onClick={() => void load()} className="rounded-full bg-primary px-4 py-2 text-sm text-primary-foreground">
            重新加载
          </button>
          <Link to="/" className="rounded-full border border-border px-4 py-2 text-sm">
            返回首页
          </Link>
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin" aria-label="加载项目中" />
      </div>
    );
  }

  const stageIndex = STAGES.findIndex((s) => s.key === stage);
  const previewHtml = shownVersion ? withStorageShim(shownVersion.html) : '';

  return (
    <div className="flex h-screen flex-col bg-background">
      {/* Top bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border px-3 md:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <Link to="/" aria-label="返回首页" className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-card">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <img src={ASSETS.logo} alt="" className="hidden h-7 w-7 object-contain sm:block" />
          <h1 className="truncate text-[15px] font-semibold">{project.title}</h1>
          {project.current_version > 0 && (
            <span className="tabular hidden rounded-full bg-card px-2 py-0.5 text-xs text-muted-foreground sm:inline">
              v{project.current_version}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                disabled={!currentVersion}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-border px-3 py-1.5 text-sm transition-colors hover:border-foreground/50 disabled:opacity-50"
              >
                <Share2 className="h-4 w-4" aria-hidden="true" /> 分享
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80 rounded-2xl">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">公开分享当前版本</p>
                  <p className="text-xs text-muted-foreground">任何人都可以通过链接访问，无需登录</p>
                </div>
                <Switch checked={project.is_public} onCheckedChange={toggleShare} aria-label="公开分享开关" />
              </div>
              {project.is_public && (
                <div className="mt-4 space-y-2">
                  <div className="flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-2">
                    <span className="truncate font-mono text-xs">{shareUrl}</span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => copyText(shareUrl, '分享链接已复制')}
                      className="flex-1 rounded-full bg-primary px-3 py-1.5 text-sm text-primary-foreground"
                    >
                      复制链接
                    </button>
                    <a
                      href={`/share/${project.share_slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1.5 text-sm"
                    >
                      打开 <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              )}
            </PopoverContent>
          </Popover>
          <button
            type="button"
            disabled={!shownVersion}
            onClick={() => shownVersion && downloadHtml(project.title, shownVersion.html)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-primary px-3 py-1.5 text-sm text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" /> <span className="hidden sm:inline">下载 HTML</span>
          </button>
        </div>
      </header>

      {/* Mobile switch */}
      <div className="flex gap-1 border-b border-border p-2 md:hidden">
        {(['chat', 'output'] as const).map((pane) => (
          <button
            key={pane}
            type="button"
            onClick={() => setMobilePane(pane)}
            className={cn(
              'flex-1 rounded-full py-1.5 text-sm',
              mobilePane === pane ? 'bg-primary text-primary-foreground' : 'text-muted-foreground',
            )}
          >
            {pane === 'chat' ? '团队对话' : '预览与代码'}
          </button>
        ))}
      </div>

      <div className="flex min-h-0 flex-1">
        {/* Chat column */}
        <section
          aria-label="智能体团队对话"
          className={cn(
            'min-h-0 w-full flex-col border-r border-border md:flex md:w-[420px] md:shrink-0',
            mobilePane === 'chat' ? 'flex' : 'hidden',
          )}
        >
          <ol className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-border px-4 py-3" aria-label="流程阶段">
            {STAGES.map((s, i) => {
              const active = s.key === stage;
              const done = stage === 'done' || (stageIndex > i && running);
              return (
                <li
                  key={s.key}
                  className={cn(
                    'flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs',
                    active ? 'bg-card font-medium text-foreground shadow-xs' : 'text-muted-foreground',
                  )}
                >
                  {done ? (
                    <Check className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <span className={cn('h-1.5 w-1.5 rounded-full', active ? 'bg-accent' : 'bg-foreground/30')} />
                  )}
                  {s.label}
                </li>
              );
            })}
          </ol>

          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-5 scrollbar-thin" aria-live="polite">
            {messages.map((m) => (
              <MessageItem key={m.id} role={m.role} content={m.content} createdAt={m.created_at} />
            ))}
            {draft && <MessageItem role={draft.role} content={draft.content} streaming waitingText={stage === 'fix' ? 'Alex 正在根据测试反馈修复' : WAITING[draft.role]} />}
            {runError && !running && (
              <div role="alert" className="rounded-2xl border border-destructive/50 bg-card p-4 text-sm">
                <p className="font-medium">生成未完成</p>
                <p className="mt-1 text-muted-foreground">{runError}</p>
                <button
                  type="button"
                  onClick={retry}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-sm text-primary-foreground"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> 重新运行本轮
                </button>
              </div>
            )}
            <div ref={chatEnd} />
          </div>

          <div className="shrink-0 border-t border-border p-3">
            <div className="rounded-[18px] border border-border bg-card p-2 shadow-md focus-within:border-foreground/40">
              <label htmlFor="iterate" className="sr-only">
                继续提出修改要求
              </label>
              <textarea
                id="iterate"
                rows={2}
                value={input}
                disabled={running}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    void sendIteration();
                  }
                }}
                placeholder={
                  running ? '团队正在工作，请稍候…' : currentVersion ? '继续提出修改，例如：加一个暗色模式切换' : '等待首个版本生成…'
                }
                className="w-full resize-none bg-transparent px-2 py-1 text-sm placeholder:text-muted-foreground focus:outline-none disabled:cursor-not-allowed"
              />
              <div className="flex items-center justify-between px-1">
                <span className="text-xs text-muted-foreground">
                  {currentVersion ? `基于 v${currentVersion.version_no} 迭代` : '首轮构建'}
                </span>
                <button
                  type="button"
                  onClick={() => void sendIteration()}
                  disabled={running || !input.trim() || !currentVersion}
                  aria-label="发送修改要求"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-accent text-accent-foreground disabled:bg-muted disabled:text-muted-foreground"
                >
                  {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUp className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Output column */}
        <section
          aria-label="生成结果"
          className={cn('min-h-0 min-w-0 flex-1 flex-col md:flex', mobilePane === 'output' ? 'flex' : 'hidden')}
        >
          <Tabs value={tab} onValueChange={setTab} className="flex min-h-0 flex-1 flex-col">
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-2">
              <TabsList className="rounded-full bg-card">
                <TabsTrigger value="preview" className="rounded-full">预览</TabsTrigger>
                <TabsTrigger value="code" className="rounded-full">代码</TabsTrigger>
                <TabsTrigger value="prd" className="rounded-full">PRD</TabsTrigger>
                <TabsTrigger value="versions" className="rounded-full">
                  版本 <span className="tabular ml-1 text-xs opacity-70">{versions.length}</span>
                </TabsTrigger>
              </TabsList>
              {shownVersion && (
                <p className="hidden truncate text-xs text-muted-foreground lg:block">
                  正在查看 v{shownVersion.version_no}
                  {viewVersion && viewVersion !== project.current_version ? '（历史版本）' : '（当前版本）'}
                </p>
              )}
            </div>

            <TabsContent value="preview" className="m-0 min-h-0 flex-1 p-3">
              {shownVersion ? (
                <div className="flex h-full flex-col gap-2">
                  {viewVersion && viewVersion !== project.current_version && (
                    <div className="flex items-center justify-between gap-3 rounded-xl bg-card px-3 py-2 text-sm">
                      <span>你正在预览历史版本 v{viewVersion}</span>
                      <div className="flex gap-2">
                        <button type="button" onClick={() => setViewVersion(null)} className="text-muted-foreground underline underline-offset-4">
                          回到当前版本
                        </button>
                        <button type="button" onClick={() => restore(viewVersion)} className="font-medium underline underline-offset-4">
                          恢复为此版本
                        </button>
                      </div>
                    </div>
                  )}
                  <iframe
                    key={shownVersion.id}
                    title={`${project.title} v${shownVersion.version_no} 预览`}
                    srcDoc={previewHtml}
                    sandbox={SANDBOX_PERMISSIONS}
                    className="min-h-0 w-full flex-1 rounded-2xl border border-border bg-white"
                  />
                </div>
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border text-center">
                  {running ? (
                    <>
                      <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
                      <p className="font-medium">智能体团队正在搭建你的应用</p>
                      <p className="max-w-sm text-sm text-muted-foreground">完成测试后将在这里实时预览，你可以在左侧观看每位成员的工作过程。</p>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">还没有可预览的版本</p>
                  )}
                </div>
              )}
            </TabsContent>

            <TabsContent value="code" className="m-0 min-h-0 flex-1 p-3">
              {shownVersion ? (
                <div className="relative h-full overflow-hidden rounded-2xl border border-border bg-[hsl(0_0%_10%)]">
                  <button
                    type="button"
                    onClick={() => copyText(shownVersion.html, '代码已复制')}
                    className="absolute right-3 top-3 z-10 inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-xs text-white hover:bg-white/20"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} 复制代码
                  </button>
                  <pre className="h-full overflow-auto p-5 font-mono text-[12.5px] leading-relaxed text-[hsl(66_24%_88%)]">
                    <code>{shownVersion.html}</code>
                  </pre>
                </div>
              ) : (
                <p className="p-6 text-sm text-muted-foreground">代码将在工程师交付后显示。</p>
              )}
            </TabsContent>

            <TabsContent value="prd" className="m-0 min-h-0 flex-1 overflow-y-auto p-3">
              {shownVersion ? (
                <article className="mx-auto max-w-[760px] rounded-2xl border border-border bg-card p-6 md:p-8">
                  <div className="prose prose-sm max-w-none prose-headings:font-semibold prose-headings:text-foreground prose-p:text-foreground/85 prose-li:text-foreground/85">
                    <Markdown options={{ forceBlock: true }}>{shownVersion.prd}</Markdown>
                  </div>
                  {shownVersion.qa_report && (
                    <div className="mt-8 border-t border-border pt-6">
                      <p className="eyebrow text-muted-foreground">测试报告 · Iris</p>
                      <div className="prose prose-sm mt-3 max-w-none prose-headings:text-foreground">
                        <Markdown options={{ forceBlock: true }}>{shownVersion.qa_report}</Markdown>
                      </div>
                    </div>
                  )}
                </article>
              ) : (
                <p className="p-6 text-sm text-muted-foreground">PRD 将在首个版本保存后显示，生成过程可在左侧对话中查看。</p>
              )}
            </TabsContent>

            <TabsContent value="versions" className="m-0 min-h-0 flex-1 overflow-y-auto p-3">
              {versions.length === 0 ? (
                <p className="p-6 text-sm text-muted-foreground">还没有版本。每次团队完成交付都会生成一个新版本。</p>
              ) : (
                <ul className="mx-auto max-w-[760px] divide-y divide-border rounded-2xl border border-border bg-card">
                  {[...versions].reverse().map((v) => {
                    const isCurrent = v.version_no === project.current_version;
                    return (
                      <li key={v.id} className="flex flex-wrap items-center gap-4 p-4">
                        <span
                          className={cn(
                            'tabular flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold',
                            isCurrent ? 'bg-accent text-accent-foreground' : 'bg-background',
                          )}
                        >
                          v{v.version_no}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="line-clamp-2 text-sm font-medium">{v.summary}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {formatTime(v.created_at)}
                            {v.qa_score !== null && <span className="tabular"> · QA 评分 {v.qa_score}</span>}
                            {isCurrent && ' · 当前版本'}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setViewVersion(v.version_no);
                              setTab('preview');
                            }}
                            className="rounded-full border border-border px-3 py-1.5 text-xs hover:border-foreground/50"
                          >
                            预览 v{v.version_no}
                          </button>
                          {!isCurrent && (
                            <button
                              type="button"
                              disabled={running}
                              onClick={() => restore(v.version_no)}
                              className="rounded-full bg-primary px-3 py-1.5 text-xs text-primary-foreground disabled:opacity-50"
                            >
                              恢复 v{v.version_no}
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </TabsContent>
          </Tabs>
        </section>
      </div>
    </div>
  );
}
