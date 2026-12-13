import { AGENTS } from '@/lib/agents';
import type { Role } from '@/lib/studio';
import { cn } from '@/lib/utils';

export default function AgentBadge({ role, size = 'md' }: { role: Role; size?: 'sm' | 'md' }) {
  const agent = AGENTS[role];
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-bold',
        size === 'sm' ? 'h-6 w-6 text-[11px]' : 'h-8 w-8 text-xs',
        agent.dot,
      )}
    >
      {agent.initial}
    </span>
  );
}
