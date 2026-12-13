import { studioApi, type Message, type Project, type Role, type Version } from '@/lib/studio';

export type Stage = 'idle' | 'pm' | 'engineer' | 'qa' | 'fix' | 'saving' | 'done' | 'error';

export interface StreamDraft {
  role: Role;
  content: string;
}

export interface PipelineCallbacks {
  onStage: (stage: Stage) => void;
  onDraft: (draft: StreamDraft | null) => void;
  onMessage: (message: Message) => void;
  onVersion: (project: Project, version: Version) => void;
}

export interface PipelineInput {
  projectId: number;
  instruction: string;
  baseVersion: Version | null;
}

const QA_CODE_LIMIT = 24_000;

export interface QaParsed {
  score: number | null;
  verdict: 'PASS' | 'FIX' | null;
  body: string;
}

export function parseQa(text: string): QaParsed {
  const scoreMatch = text.match(/SCORE[:：]\s*(\d{1,3})/i);
  const verdictMatch = text.match(/VERDICT[:：]\s*(PASS|FIX)/i);
  const score = scoreMatch ? Math.min(100, Number(scoreMatch[1])) : null;
  const body = text
    .replace(/^\s*SCORE[:：].*$/im, '')
    .replace(/^\s*VERDICT[:：].*$/im, '')
    .trim();
  return { score, verdict: verdictMatch ? (verdictMatch[1].toUpperCase() as 'PASS' | 'FIX') : null, body };
}

/** Runs PM → Engineer → QA (→ one automatic fix round) and saves a new version. */
export async function runPipeline(input: PipelineInput, cb: PipelineCallbacks): Promise<void> {
  const { projectId, instruction, baseVersion } = input;
  const isIteration = Boolean(baseVersion);

  cb.onStage('pm');
  cb.onDraft({ role: 'pm', content: '' });
  const pmOut = await studioApi.runAgent(
    projectId,
    isIteration ? 'pm_iter' : 'pm',
    isIteration ? `【当前 PRD】\n${baseVersion!.prd}\n\n【用户新要求】\n${instruction}` : `用户需求：${instruction}`,
  );
  cb.onDraft(null);
  cb.onMessage(await studioApi.addMessage(projectId, 'pm', pmOut));

  const prd = isIteration
    ? `${baseVersion!.prd}\n\n---\n\n### 迭代变更：${instruction.slice(0, 40)}\n\n${pmOut}`
    : pmOut;

  cb.onStage('engineer');
  cb.onDraft({ role: 'engineer', content: '' });
  const build = await studioApi.build(projectId, {
    prd,
    instruction,
    ...(isIteration ? { base_version: baseVersion!.version_no } : {}),
  });
  const lineCount = build.html.split('\n').length;
  cb.onDraft(null);
  cb.onMessage(
    await studioApi.addMessage(
      projectId,
      'engineer',
      `**${build.summary}**\n\n已产出单文件应用（${lineCount} 行代码），交给 Iris 测试。`,
    ),
  );

  cb.onStage('qa');
  cb.onDraft({ role: 'qa', content: '' });
  const qaOut = await studioApi.runAgent(
    projectId,
    'qa',
    `【PRD】\n${prd}\n\n【本轮要求】\n${instruction}\n\n【代码】\n${build.html.slice(0, QA_CODE_LIMIT)}`,
  );
  cb.onDraft(null);
  cb.onMessage(await studioApi.addMessage(projectId, 'qa', qaOut));

  const qa = parseQa(qaOut);
  const score = qa.score ?? 80;
  let html = build.html;
  let summary = build.summary;
  let report = qaOut;

  if (qa.verdict === 'FIX' || score < 75) {
    cb.onStage('fix');
    cb.onDraft({ role: 'engineer', content: '' });
    try {
      const fixed = await studioApi.build(projectId, {
        prd,
        instruction: `请修复测试工程师 Iris 反馈的以下问题，其余功能保持不变：\n${qa.body}`,
        base_html: html,
      });
      html = fixed.html;
      summary = `${summary}（已按测试反馈修复）`;
      report = `${qaOut}\n\n> ✅ Alex 已根据以上问题完成一轮自动修复。`;
      cb.onDraft(null);
      cb.onMessage(
        await studioApi.addMessage(projectId, 'engineer', `**已根据 Iris 的反馈完成修复**\n\n${fixed.summary}`),
      );
    } catch (error) {
      const reason = error instanceof Error ? error.message : '未知错误';
      cb.onDraft(null);
      cb.onMessage(await studioApi.addMessage(projectId, 'system', `自动修复未完成（${reason}），已保留修复前的版本。`));
    }
  }

  cb.onStage('saving');
  const { project, version } = await studioApi.commitVersion(projectId, {
    summary,
    html,
    prd,
    qa_report: report,
    qa_score: score,
  });
  cb.onMessage(
    await studioApi.addMessage(projectId, 'system', `已保存版本 v${version.version_no} · ${summary}`, version.version_no),
  );
  cb.onVersion(project, version);
  cb.onStage('done');
}
