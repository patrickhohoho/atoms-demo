import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { toast } from 'sonner';
import { ArrowRight, Code2, FileText, GitBranch, Share2, ShieldCheck } from 'lucide-react';
import SiteHeader from '@/components/studio/SiteHeader';
import PromptComposer from '@/components/studio/PromptComposer';
import HeroWorkspaceMock from '@/components/studio/HeroWorkspaceMock';
import ProjectList from '@/components/studio/ProjectList';
import AgentBadge from '@/components/studio/AgentBadge';
import { AGENTS, ASSETS, SHOWCASE, TEAM } from '@/lib/agents';
import { errorDetail, studioApi } from '@/lib/studio';

gsap.registerPlugin(ScrollTrigger);

const WORKFLOW = [
  {
    no: '01',
    role: 'pm' as const,
    title: '需求分析',
    text: 'Emma 把一句话需求展开成 PRD：目标用户、3–6 个核心功能、页面布局、配色 HEX 与验收标准。输出实时流式呈现。',
  },
  {
    no: '02',
    role: 'engineer' as const,
    title: '编码交付',
    text: 'Alex 依据 PRD 写出单文件 HTML/CSS/JS 应用，并在服务端校验结构完整性；不完整时自动重写一次。',
  },
  {
    no: '03',
    role: 'qa' as const,
    title: '测试与修复',
    text: 'Iris 对照验收标准审查代码并打分。判定 FIX 时把问题清单交回 Alex 自动修复，再落库为新版本。',
  },
];

const CAPABILITIES = [
  { icon: FileText, title: '实时预览与源码', text: '沙箱 iframe 即时渲染生成结果，代码与 PRD 可随时查看、复制。' },
  { icon: GitBranch, title: '迭代与版本回滚', text: '继续对话即可修改应用；每次交付都是新版本，可预览任意历史并一键恢复。' },
  { icon: Share2, title: '公开分享与导出', text: '开启分享即得到独立访问链接，访客无需登录；也可下载 HTML 文件。' },
];

const METRICS = [
  { value: 3, suffix: '位', label: '协作智能体' },
  { value: 4, suffix: '步', label: '需求 → 编码 → 测试 → 保存' },
  { value: 1, suffix: '轮', label: '测试驱动的自动修复' },
];

export default function Index() {
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mm = gsap.matchMedia();
    const ctx = gsap.context(() => {
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
        tl.from('.hero-eyebrow', { y: 16, autoAlpha: 0, duration: 0.6 })
          .from('.hero-title', { y: 24, autoAlpha: 0, duration: 0.7 }, '-=0.4')
          .from('.hero-copy', { y: 16, autoAlpha: 0, duration: 0.6 }, '-=0.4')
          .from('.hero-composer', { y: 20, autoAlpha: 0, duration: 0.7 }, '-=0.4')
          .from('.hero-mock', { y: 28, autoAlpha: 0, duration: 0.8 }, '-=0.5');

        ScrollTrigger.batch('.reveal', {
          start: 'top 80%',
          once: true,
          onEnter: (batch) => gsap.from(batch, { y: 24, autoAlpha: 0, duration: 0.6, ease: 'power2.out' }),
        });
        ScrollTrigger.batch('.reveal-card', {
          start: 'top 85%',
          once: true,
          onEnter: (batch) =>
            gsap.from(batch, { y: 20, autoAlpha: 0, duration: 0.6, stagger: 0.1, ease: 'power2.out' }),
        });
        gsap.utils.toArray<HTMLElement>('.metric-value').forEach((el) => {
          const target = Number(el.dataset.value || 0);
          const counter = { v: 0 };
          gsap.to(counter, {
            v: target,
            duration: 1,
            ease: 'power1.out',
            scrollTrigger: { trigger: el, start: 'top 85%', once: true },
            onUpdate: () => {
              el.textContent = String(Math.round(counter.v));
            },
          });
        });
        gsap.to('.marquee-a', { xPercent: -50, duration: 60, ease: 'none', repeat: -1 });
        gsap.fromTo('.marquee-b', { xPercent: -50 }, { xPercent: 0, duration: 80, ease: 'none', repeat: -1 });
      });
    }, root);
    return () => {
      ctx.revert();
      mm.revert();
    };
  }, []);

  const createProject = async (prompt: string) => {
    setCreating(true);
    try {
      const project = await studioApi.createProject(prompt);
      navigate(`/project/${project.id}?run=1`);
    } catch (e) {
      toast.error('项目创建失败', { description: errorDetail(e) });
      setCreating(false);
    }
  };

  const rowA = [...SHOWCASE.slice(0, 4), ...SHOWCASE.slice(0, 4)];
  const rowB = [...SHOWCASE.slice(4), ...SHOWCASE.slice(4)];

  return (
    <div ref={root} className="min-h-screen bg-background">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        跳到主要内容
      </a>
      <SiteHeader />

      <main id="main">
        {/* Hero */}
        <section id="start" className="px-3 pt-3 md:px-5 md:pt-5">
          <div className="dark mx-auto max-w-[1400px] rounded-[28px] bg-background text-foreground">
            <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-6 py-16 md:grid-cols-[0.9fr_1.1fr] md:px-8 md:py-24">
              <div>
                <p className="hero-eyebrow eyebrow inline-flex items-center gap-2 rounded-full border border-border px-3 py-1 text-muted-foreground">
                  <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                  多智能体应用构建 · 轻量演示版
                </p>
                <h1 className="hero-title text-balance mt-6 text-[44px] font-bold leading-[1.04] tracking-[-0.035em] md:text-[58px] lg:text-[68px]">
                  描述想法，
                  <br />
                  三位智能体协作交付可运行应用
                </h1>
                <p className="hero-copy mt-6 max-w-[460px] text-[15px] leading-relaxed text-muted-foreground">
                  产品经理写 PRD，工程师写代码，测试工程师审查并推动修复。全过程实时可见，每个版本都自动保存，可以预览、回滚和分享。
                </p>
                <div className="hero-composer mt-8 max-w-[520px] text-foreground [&_.composer]:bg-[hsl(80_20%_96%)] [&_.composer]:text-[hsl(0_0%_8%)] [&_textarea::placeholder]:text-[hsl(40_4%_40%)]">
                  <div className="light-composer">
                    <PromptComposer id="hero-prompt" onSubmit={createProject} loading={creating} tone="dark" />
                  </div>
                </div>
                <div className="mt-6 flex items-center gap-3">
                  <div className="flex -space-x-2">
                    {(['pm', 'engineer', 'qa'] as const).map((role) => (
                      <span key={role} className="rounded-full ring-2 ring-background">
                        <AgentBadge role={role} />
                      </span>
                    ))}
                  </div>
                  <p className="text-sm text-muted-foreground">Emma、Alex、Iris 已就位</p>
                </div>
              </div>
              <HeroWorkspaceMock />
            </div>
          </div>
        </section>

        {/* Team */}
        <section id="team" className="mx-auto max-w-[1200px] px-6 py-24 md:px-8">
          <div className="reveal max-w-[640px]">
            <p className="eyebrow text-muted-foreground">智能体团队</p>
            <h2 className="mt-3 text-[32px] font-bold leading-tight tracking-[-0.03em] md:text-[42px]">
              三个角色，各司其职，像真实团队一样交接
            </h2>
          </div>
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {TEAM.map((member) => {
              const agent = AGENTS[member.role];
              return (
                <article key={member.role} className="reveal-card overflow-hidden rounded-2xl border border-border bg-card">
                  <div className="overflow-hidden">
                    <img
                      src={member.image}
                      alt={member.alt}
                      loading="lazy"
                      className="aspect-[4/3] w-full object-cover transition-transform duration-700 motion-safe:hover:scale-105"
                    />
                  </div>
                  <div className="p-6">
                    <div className="flex items-center gap-3">
                      <AgentBadge role={member.role} />
                      <div>
                        <h3 className="text-[20px] font-semibold leading-tight">{agent.name}</h3>
                        <p className="text-sm text-muted-foreground">{agent.title}</p>
                      </div>
                    </div>
                    <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">{member.duty}</p>
                    <p className="mt-4 inline-block rounded-full bg-background px-3 py-1 font-mono text-xs text-muted-foreground">
                      {member.model}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Workflow */}
        <section id="workflow" className="border-y border-border bg-card/50">
          <div className="mx-auto grid max-w-[1200px] gap-12 px-6 py-24 md:grid-cols-2 md:px-8">
            <div className="reveal">
              <p className="eyebrow text-muted-foreground">协作流程</p>
              <h2 className="mt-3 text-[32px] font-bold leading-tight tracking-[-0.03em] md:text-[42px]">
                从一句话到新版本，只需一次提交
              </h2>
              <ol className="mt-10 divide-y divide-border border-y border-border">
                {WORKFLOW.map((step, i) => (
                  <li key={step.no} className="flex gap-5 py-6">
                    <span className={`tabular pt-0.5 font-mono text-sm ${i === 0 ? 'text-accent' : 'text-muted-foreground'}`}>
                      {step.no}
                    </span>
                    <div>
                      <h3 className="flex items-center gap-2 text-[20px] font-semibold">
                        {step.title}
                        <span className="text-sm font-normal text-muted-foreground">· {AGENTS[step.role].name}</span>
                      </h3>
                      <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{step.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
            <div className="reveal grid content-center gap-5">
              {CAPABILITIES.map(({ icon: Icon, title, text }) => (
                <div key={title} className="reveal-card flex gap-4 rounded-2xl border border-border bg-card p-6">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-background">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="text-[18px] font-semibold">{title}</h3>
                    <p className="mt-1.5 text-[15px] leading-relaxed text-muted-foreground">{text}</p>
                  </div>
                </div>
              ))}
              <div className="grid grid-cols-3 gap-3">
                {METRICS.map((m) => (
                  <div key={m.label} className="rounded-2xl bg-primary p-5 text-primary-foreground">
                    <p className="tabular text-[32px] font-bold leading-none">
                      <span className="metric-value" data-value={m.value}>
                        {m.value}
                      </span>
                      <span className="ml-0.5 text-base font-medium">{m.suffix}</span>
                    </p>
                    <p className="mt-2 text-xs leading-snug opacity-75">{m.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Showcase */}
        <section id="showcase" className="py-24" aria-labelledby="showcase-title">
          <div className="reveal mx-auto max-w-[1200px] px-6 md:px-8">
            <p className="eyebrow text-muted-foreground">应用案例</p>
            <h2 id="showcase-title" className="mt-3 max-w-[680px] text-[32px] font-bold leading-tight tracking-[-0.03em] md:text-[42px]">
              这些都可以由一句话生成
            </h2>
          </div>
          <div className="mt-12 space-y-5 overflow-hidden">
            {[rowA, rowB].map((row, r) => (
              <div key={r} className="overflow-x-auto scrollbar-thin" tabIndex={0} aria-label={`应用案例第 ${r + 1} 行，可横向滚动`}>
                <ul className={`${r === 0 ? 'marquee-a' : 'marquee-b'} flex w-max gap-5 px-5`}>
                  {row.map((item, i) => (
                    <li key={`${item.label}-${i}`} className="w-[300px] shrink-0 md:w-[380px]" aria-hidden={i >= row.length / 2}>
                      <div className="overflow-hidden rounded-2xl border border-border bg-card">
                        <img src={item.src} alt={i >= row.length / 2 ? '' : item.alt} loading="lazy" className="aspect-[16/10] w-full object-cover" />
                      </div>
                      <p className="mt-2 text-sm text-muted-foreground">{item.label}</p>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* Projects */}
        <section id="projects" className="mx-auto max-w-[1200px] px-6 pb-24 md:px-8">
          <div className="reveal flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow text-muted-foreground">我的项目</p>
              <h2 className="mt-3 text-[32px] font-bold leading-tight tracking-[-0.03em] md:text-[42px]">继续你的构建</h2>
            </div>
            <p className="max-w-[360px] text-sm text-muted-foreground">
              项目、对话与所有版本都持久化保存在云端数据库，绑定当前浏览器的匿名身份。
            </p>
          </div>
          <div className="mt-10">
            <ProjectList />
          </div>
        </section>

        {/* Closing CTA */}
        <section className="px-3 pb-5 md:px-5">
          <div className="dark mx-auto max-w-[1400px] rounded-[28px] bg-background text-foreground">
            <div className="mx-auto max-w-[720px] px-6 py-20 text-center">
              <ShieldCheck className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden="true" />
              <h2 className="reveal mt-5 text-[32px] font-bold leading-tight tracking-[-0.03em] md:text-[44px]">
                下一个应用，从这里开始
              </h2>
              <p className="mt-4 text-[15px] text-muted-foreground">
                写下需求，看 Emma 拆解、Alex 编码、Iris 验收。不满意就继续说，团队会在新版本里修改。
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <a
                  href="#start"
                  onClick={() => setTimeout(() => document.getElementById('hero-prompt')?.focus(), 400)}
                  className="inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-medium text-accent-foreground transition-opacity hover:opacity-90"
                >
                  描述我的应用 <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
                <a
                  href="#projects"
                  className="inline-flex items-center gap-2 rounded-full border border-border px-6 py-3 text-sm font-medium transition-colors hover:border-foreground/50"
                >
                  <Code2 className="h-4 w-4" aria-hidden="true" /> 查看我的项目
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-6 py-10 text-sm text-muted-foreground md:px-8">
        <span className="flex items-center gap-2">
          <img src={ASSETS.logo} alt="" className="h-6 w-6 object-contain" />
          atoms-demo · 多智能体应用构建演示
        </span>
        <span>生成的应用运行在隔离沙箱中</span>
      </footer>
    </div>
  );
}
