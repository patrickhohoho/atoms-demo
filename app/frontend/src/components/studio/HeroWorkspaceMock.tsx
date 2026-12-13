import { Check } from 'lucide-react';
import AgentBadge from '@/components/studio/AgentBadge';
import { AGENTS, SHOWCASE } from '@/lib/agents';
import type { Role } from '@/lib/studio';

const LINES: { role: Role; text: string; status: string }[] = [
  { role: 'user', text: '做一个番茄钟，带每周专注时长柱状图', status: '' },
  { role: 'pm', text: 'PRD 已完成：计时器、任务标签、周统计、本地保存，共 5 条验收标准。', status: '完成' },
  { role: 'engineer', text: '已交付单文件应用（412 行），交给 Iris 测试。', status: '完成' },
  { role: 'qa', text: 'SCORE 92 · 计时、暂停、统计图均可用，通过验收。', status: '通过' },
];

const STAGES = ['需求分析', '编码', '测试', '已保存 v1'];

export default function HeroWorkspaceMock() {
  return (
    <div className="hero-mock overflow-hidden rounded-2xl border border-white/10 bg-card text-card-foreground shadow-2xl">
      <div className="flex items-center gap-1.5 border-b border-border px-4 py-2.5">
        <span className="h-2.5 w-2.5 rounded-full bg-muted" />
        <span className="h-2.5 w-2.5 rounded-full bg-muted" />
        <span className="h-2.5 w-2.5 rounded-full bg-muted" />
        <span className="ml-3 truncate text-xs text-muted-foreground">番茄钟专注助手 · 工作台</span>
      </div>
      <div className="grid grid-cols-[0.95fr_1.05fr]">
        <div className="space-y-3 border-r border-border p-4">
          <ol className="flex flex-wrap gap-1.5" aria-label="流程阶段">
            {STAGES.map((stage, i) => (
              <li
                key={stage}
                className="flex items-center gap-1 rounded-full bg-background px-2 py-0.5 text-[10px] text-muted-foreground"
              >
                <span className={i === 3 ? 'h-1.5 w-1.5 rounded-full bg-accent' : 'h-1.5 w-1.5 rounded-full bg-foreground/40'} />
                {stage}
              </li>
            ))}
          </ol>
          {LINES.map((line) => (
            <div key={line.role} className="flex gap-2">
              <AgentBadge role={line.role} size="sm" />
              <div className="min-w-0">
                <p className="text-[11px] font-medium">
                  {AGENTS[line.role].name}
                  <span className="ml-1 font-normal text-muted-foreground">{AGENTS[line.role].title}</span>
                  {line.status && (
                    <span className="ml-1.5 inline-flex items-center gap-0.5 text-[10px] text-muted-foreground">
                      <Check className="h-3 w-3" aria-hidden="true" />
                      {line.status}
                    </span>
                  )}
                </p>
                <p className="mt-0.5 text-[12px] leading-snug text-foreground/80">{line.text}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="bg-background p-3">
          <div className="mb-2 flex gap-1 text-[10px]">
            <span className="rounded-full bg-primary px-2 py-0.5 text-primary-foreground">预览</span>
            <span className="rounded-full px-2 py-0.5 text-muted-foreground">代码</span>
            <span className="rounded-full px-2 py-0.5 text-muted-foreground">PRD</span>
            <span className="rounded-full px-2 py-0.5 text-muted-foreground">版本</span>
          </div>
          <img
            src={SHOWCASE[0].src}
            alt="智能体生成的番茄钟应用实时预览"
            className="aspect-[16/11] w-full rounded-xl object-cover"
          />
        </div>
      </div>
    </div>
  );
}
