import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { ASSETS } from '@/lib/agents';
import { SANDBOX_PERMISSIONS, withStorageShim } from '@/lib/sandbox';
import { errorDetail, studioApi } from '@/lib/studio';

export default function SharePage() {
  const { slug = '' } = useParams();
  const [data, setData] = useState<{ title: string; version_no: number; html: string } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    studioApi
      .getShared(slug)
      .then((res) => {
        setData(res);
        document.title = `${res.title} · atoms-demo`;
      })
      .catch((e) => setError(errorDetail(e)));
  }, [slug]);

  if (error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
        <img src={ASSETS.logo} alt="" className="h-10 w-10 object-contain" />
        <p className="text-lg font-semibold">无法打开分享</p>
        <p className="text-sm text-muted-foreground">{error}</p>
        <Link to="/" className="mt-2 rounded-full bg-primary px-4 py-2 text-sm text-primary-foreground">
          用 atoms-demo 构建自己的应用
        </Link>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin" aria-label="加载中" />
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col bg-background">
      <header className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-border px-4 text-sm">
        <span className="flex min-w-0 items-center gap-2">
          <img src={ASSETS.logo} alt="" className="h-6 w-6 object-contain" />
          <span className="truncate font-medium">{data.title}</span>
          <span className="tabular text-xs text-muted-foreground">v{data.version_no}</span>
        </span>
        <Link to="/" className="whitespace-nowrap text-xs text-muted-foreground hover:text-accent">
          由 atoms-demo 智能体团队生成 · 我也要做一个
        </Link>
      </header>
      <iframe
        title={data.title}
        srcDoc={withStorageShim(data.html)}
        sandbox={SANDBOX_PERMISSIONS}
        className="w-full flex-1 bg-white"
      />
    </div>
  );
}
