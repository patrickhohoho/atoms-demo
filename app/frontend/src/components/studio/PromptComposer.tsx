import { useState } from 'react';
import { ArrowUp, Loader2 } from 'lucide-react';
import { EXAMPLE_PROMPTS } from '@/lib/agents';
import { cn } from '@/lib/utils';

interface PromptComposerProps {
  onSubmit: (prompt: string) => void | Promise<void>;
  loading?: boolean;
  tone?: 'light' | 'dark';
  id?: string;
}

export default function PromptComposer({ onSubmit, loading = false, tone = 'light', id }: PromptComposerProps) {
  const [value, setValue] = useState('');
  const canSubmit = value.trim().length >= 2 && !loading;

  const submit = () => {
    if (canSubmit) void onSubmit(value.trim());
  };

  return (
    <div className="w-full">
      <div className="composer rounded-[20px] border border-border/70 bg-card p-3 text-card-foreground shadow-xl ring-1 ring-black/5 transition-colors focus-within:border-foreground/40">
        <label htmlFor={id} className="sr-only">
          描述你想要的应用
        </label>
        <textarea
          id={id}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
          rows={3}
          maxLength={4000}
          placeholder="描述你想要的应用，例如：做一个记账本，按分类统计每月支出，并用环形图展示……"
          className="w-full resize-none bg-transparent px-2 py-1.5 text-[15px] leading-relaxed placeholder:text-muted-foreground focus:outline-none"
        />
        <div className="flex items-end justify-between gap-3 px-1">
          <div className="flex flex-wrap gap-1.5">
            {EXAMPLE_PROMPTS.slice(0, 3).map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => setValue(example)}
                className="rounded-full border border-border bg-background/70 px-3 py-1 text-xs text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground"
              >
                {example}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={submit}
            disabled={!canSubmit}
            aria-label="交给智能体团队开始搭建"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUp className="h-4 w-4" />}
          </button>
        </div>
      </div>
      <p className={cn('mt-3 text-xs', tone === 'dark' ? 'text-white/60' : 'text-muted-foreground')}>
        Enter 发送 · Shift + Enter 换行 · 无需注册，项目自动保存在当前浏览器身份下
      </p>
    </div>
  );
}
