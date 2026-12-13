import Markdown from 'markdown-to-jsx';
import AgentBadge from '@/components/studio/AgentBadge';
import { AGENTS } from '@/lib/agents';
import type { Role } from '@/lib/studio';
import { formatTime } from '@/lib/studio';

interface MessageItemProps {
  role: Role;
  content: string;
  createdAt?: string | null;
  streaming?: boolean;
  waitingText?: string;
}

const PROSE =
  'prose prose-sm max-w-none text-foreground/90 prose-headings:mb-1.5 prose-headings:mt-3 prose-headings:text-[14px] prose-headings:font-semibold prose-headings:text-foreground prose-p:my-1.5 prose-ul:my-1.5 prose-li:my-0.5 prose-strong:text-foreground prose-blockquote:border-accent prose-blockquote:text-foreground/80';

export default function MessageItem({ role, content, createdAt, streaming, waitingText }: MessageItemProps) {
  const agent = AGENTS[role];

  if (role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[88%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-[14px] leading-relaxed text-primary-foreground">
          {content}
        </div>
      </div>
    );
  }

  if (role === 'system') {
    return (
      <p className="mx-auto w-fit max-w-full rounded-full border border-border bg-card px-3 py-1 text-center text-xs text-muted-foreground">
        {content}
      </p>
    );
  }

  return (
    <div className="flex gap-3">
      <AgentBadge role={role} />
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium">
          {agent.name}
          <span className="ml-1.5 font-normal text-muted-foreground">{agent.title}</span>
          {streaming ? (
            <span className="ml-2 text-xs text-accent">工作中</span>
          ) : (
            createdAt && <span className="ml-2 text-xs font-normal text-muted-foreground">{formatTime(createdAt)}</span>
          )}
        </p>
        <div className="mt-1.5 rounded-2xl rounded-tl-md border border-border bg-card px-4 py-3">
          {content ? (
            <div className={PROSE}>
              <Markdown options={{ forceBlock: true }}>{content}</Markdown>
            </div>
          ) : (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              {waitingText ?? '思考中'}
              <span className="flex gap-1" aria-hidden="true">
                <span className="typing-dot h-1.5 w-1.5 rounded-full bg-foreground" />
                <span className="typing-dot h-1.5 w-1.5 rounded-full bg-foreground [animation-delay:0.2s]" />
                <span className="typing-dot h-1.5 w-1.5 rounded-full bg-foreground [animation-delay:0.4s]" />
              </span>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
