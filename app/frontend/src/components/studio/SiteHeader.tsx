import { Link } from 'react-router-dom';
import { ASSETS } from '@/lib/agents';

const NAV = [
  { href: '#team', label: '智能体团队' },
  { href: '#workflow', label: '协作流程' },
  { href: '#showcase', label: '应用案例' },
  { href: '#projects', label: '我的项目' },
];

export default function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-6 px-5 md:px-8">
        <Link to="/" className="flex items-center gap-2.5" aria-label="atoms-demo 首页">
          <img src={ASSETS.logo} alt="" className="h-8 w-8 object-contain" />
          <span className="text-[15px] font-bold tracking-tight">atoms-demo</span>
        </Link>
        <nav aria-label="主导航" className="hidden items-center gap-7 md:flex">
          {NAV.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="whitespace-nowrap text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              {item.label}
            </a>
          ))}
        </nav>
        <a
          href="#start"
          className="whitespace-nowrap rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
        >
          开始构建应用
        </a>
      </div>
    </header>
  );
}
