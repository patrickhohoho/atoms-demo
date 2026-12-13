import type { Role } from '@/lib/studio';

const CDN = 'https://mgx-backend-cdn.metadl.com/generate/images/1688882/2026-12-12';

export const ASSETS = {
  logo: `${CDN}/4g2djvacaneq/logo-mark.png`,
  pm: `${CDN}/4g2tpkycanfq/agent-pm-emma.png`,
  engineer: `${CDN}/4g2tpxycanfa/agent-engineer-alex.png`,
  qa: `${CDN}/4g2tqeycaneq/agent-qa-iris.png`,
};

export const SHOWCASE = [
  { src: `${CDN}/4g2tqrycanea/showcase-pomodoro.png`, alt: '番茄钟专注应用界面，带倒计时与每周统计图', label: '番茄钟 + 专注统计' },
  { src: `${CDN}/4g2tq6qcandq/showcase-kanban.png`, alt: '三栏看板任务管理应用界面', label: '团队看板' },
  { src: `${CDN}/4g2trlqcanga/showcase-weather.png`, alt: '天气仪表盘应用界面，含七日预报与小时曲线', label: '天气仪表盘' },
  { src: `${CDN}/4g2tryicanfq/showcase-expense.png`, alt: '深色主题记账应用界面，含分类环形图', label: '个人记账本' },
  { src: `${CDN}/4g2tsficanfa/showcase-recipes.png`, alt: '菜谱浏览网站界面，含食物照片卡片', label: '菜谱灵感站' },
  { src: `${CDN}/4g2tssicaneq/showcase-snake.png`, alt: '网页贪吃蛇游戏界面，带分数面板', label: '贪吃蛇小游戏' },
  { src: `${CDN}/4g2ts7acanea/showcase-habits.png`, alt: '习惯打卡应用界面，含月度打卡网格', label: '习惯打卡' },
  { src: `${CDN}/4g2ttmacandq/showcase-notes.png`, alt: 'Markdown 笔记应用界面，左侧列表右侧实时预览', label: 'Markdown 笔记' },
];

export interface AgentProfile {
  name: string;
  title: string;
  dot: string;
  initial: string;
}

export const AGENTS: Record<Role, AgentProfile> = {
  user: { name: '你', title: '需求方', dot: 'bg-secondary text-foreground', initial: '你' },
  pm: { name: 'Emma', title: '产品经理', dot: 'bg-accent text-accent-foreground', initial: 'E' },
  engineer: { name: 'Alex', title: '工程师', dot: 'bg-primary text-primary-foreground', initial: 'A' },
  qa: { name: 'Iris', title: '测试工程师', dot: 'bg-[#6E7347] text-white', initial: 'I' },
  system: { name: 'atoms-demo', title: '系统', dot: 'bg-card text-foreground border', initial: '·' },
};

export const TEAM = [
  {
    role: 'pm' as Role,
    image: ASSETS.pm,
    alt: '产品经理在木桌前用便利贴梳理用户流程',
    model: 'deepseek-v4-flash',
    duty: '把一句话需求拆成 PRD：目标用户、核心功能、页面布局、配色与可检验的验收标准。迭代时只写变更点与影响范围。',
  },
  {
    role: 'engineer' as Role,
    image: ASSETS.engineer,
    alt: '工程师在安静的工作室里专注写代码',
    model: 'claude-opus-4.6',
    duty: '依据 PRD 交付单文件 HTML/CSS/JS 应用，数据用 localStorage 持久化；迭代时在现有代码上增量修改。',
  },
  {
    role: 'qa' as Role,
    image: ASSETS.qa,
    alt: '测试工程师对比手机和平板上的应用界面',
    model: 'deepseek-v4-flash',
    duty: '对照验收标准审查代码并打分；发现阻断问题时退回 Alex 自动修复一轮，再保存为新版本。',
  },
];

export const EXAMPLE_PROMPTS = [
  '做一个番茄钟，带每周专注时长柱状图',
  '记账本：收入支出分类，月度环形图统计',
  '可拖拽的三栏看板，任务能新建和删除',
  '贪吃蛇小游戏，支持方向键和最高分记录',
];
