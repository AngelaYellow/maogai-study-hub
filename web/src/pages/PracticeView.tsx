import { useMemo, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Shuffle } from 'lucide-react';
import type { ChapterDetail, QuestionProgress, QuestionType, StudyQuestion } from '../types';
import type { FullBankResponse } from '../lib/api';
import { QuestionCard } from '../components/QuestionCard';

export type PracticeFilter = 'all' | 'weak' | 'unseen' | 'starred' | QuestionType;
export type PracticeScope = 'chapter' | 'all_chapters';
export type SourceFilter = 'all' | 'teacher_core' | 'gdut_past' | 'authored_2023';

interface PracticeViewProps {
  chapter: ChapterDetail;
  fullBank: FullBankResponse | null;
  initialFilter?: PracticeFilter;
  initialScope?: PracticeScope;
  onProgressUpdated: (qId: string, progress: QuestionProgress) => void;
  onJumpToNode: (chapterId: string, nodeId: string) => void;
  onBackToStudy: () => void;
}

export function PracticeView({
  chapter,
  fullBank,
  initialFilter = 'all',
  initialScope = 'chapter',
  onProgressUpdated,
  onJumpToNode,
  onBackToStudy,
}: PracticeViewProps) {
  const [scope, setScope] = useState<PracticeScope>(initialScope);
  const [filter, setFilter] = useState<PracticeFilter>(initialFilter);
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [currentIdx, setCurrentIdx] = useState(0);

  const pool: StudyQuestion[] = useMemo(() => {
    const base =
      scope === 'all_chapters' && fullBank
        ? fullBank.questions
        : chapter.questions;

    const filtered = base.filter((q) => {
      if (sourceFilter === 'teacher_core' && q.source === 'authored_2023') return false;
      if (sourceFilter === 'gdut_past' && q.source !== 'gdut_past') return false;
      if (sourceFilter === 'authored_2023' && q.source !== 'authored_2023') return false;

      if (filter === 'all') return true;
      if (filter === 'weak') return q.progress.status === 'weak';
      if (filter === 'unseen') return q.progress.status === 'unseen';
      if (filter === 'starred') return Boolean(q.progress.starred);
      return q.type === filter;
    });

    if (shuffleSeed === 0) return filtered;
    const copy = [...filtered];
    // Deterministic Fisher-Yates using shuffleSeed
    let s = shuffleSeed * 9301 + 49297;
    for (let i = copy.length - 1; i > 0; i--) {
      s = (s * 9301 + 49297) % 233280;
      const j = s % (i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }, [scope, fullBank, chapter.questions, filter, sourceFilter, shuffleSeed]);

  const safeIdx = Math.min(currentIdx, Math.max(0, pool.length - 1));
  const currentQ = pool[safeIdx];

  const resetIdx = () => setCurrentIdx(0);

  return (
    <div className="max-w-4xl mx-auto space-y-5 pb-16">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBackToStudy}
            className="p-2 rounded-lg cursor-pointer"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)', color: 'var(--ink)' }}
            title="返回章节精讲"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-xl font-bold" style={{ color: 'var(--ink)' }}>
              专注四题型训练舱
            </h1>
            <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>
              {scope === 'chapter' ? `当前范围：${chapter.title}` : '当前范围：已上线全章跨章混刷（破除章节滤镜）'}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setShuffleSeed((s) => s + 1);
            resetIdx();
          }}
          className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
          style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)', color: 'var(--ink)' }}
        >
          <Shuffle className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
          乱序洗牌
        </button>
      </div>

      {/* Filter Bar */}
      <div
        className="rounded-xl p-4 space-y-3"
        style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}
      >
        {/* Scope + Source */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {(
              [
                { key: 'chapter', label: '本章精练' },
                { key: 'all_chapters', label: '跨章乱序混刷' },
              ] as const
            ).map((sc) => (
              <button
                key={sc.key}
                type="button"
                onClick={() => {
                  setScope(sc.key);
                  if (sc.key === 'all_chapters' && shuffleSeed === 0) setShuffleSeed(1);
                  resetIdx();
                }}
                className="px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: scope === sc.key ? 'var(--accent)' : 'var(--bg-subtle)',
                  color: scope === sc.key ? '#FFFFFF' : 'var(--ink-secondary)',
                }}
              >
                {sc.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {(
              [
                { key: 'all', label: '全部来源' },
                { key: 'teacher_core', label: '仅真题与雨课堂' },
                { key: 'gdut_past', label: '仅广工历年真题' },
                { key: 'authored_2023', label: '仅教材精编' },
              ] as const
            ).map((sf) => (
              <button
                key={sf.key}
                type="button"
                onClick={() => {
                  setSourceFilter(sf.key);
                  resetIdx();
                }}
                className="px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer"
                style={{
                  backgroundColor: sourceFilter === sf.key ? 'var(--logic-blue-soft)' : 'transparent',
                  color: sourceFilter === sf.key ? 'var(--logic-blue)' : 'var(--ink-muted)',
                  border: `1px solid ${sourceFilter === sf.key ? 'var(--logic-blue)' : 'var(--border)'}`,
                }}
              >
                {sf.label}
              </button>
            ))}
          </div>
        </div>

        {/* Type / Status Filters */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: 'all', label: '全部题目' },
              { key: 'single', label: '单选题' },
              { key: 'tf', label: '判断题' },
              { key: 'blank', label: '填空题' },
              { key: 'indefinite', label: '五选不定项' },
              { key: 'weak', label: '薄弱错题' },
              { key: 'unseen', label: '未刷题' },
              { key: 'starred', label: '已收藏' },
            ] as const
          ).map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => {
                setFilter(f.key);
                resetIdx();
              }}
              className="px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: filter === f.key ? 'var(--accent-soft)' : 'var(--bg-paper)',
                color: filter === f.key ? 'var(--accent)' : 'var(--ink-secondary)',
                border: `1px solid ${filter === f.key ? 'var(--accent)' : 'var(--border)'}`,
              }}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Question Stage */}
      {pool.length === 0 ? (
        <div
          className="rounded-xl p-10 text-center space-y-2"
          style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}
        >
          <div className="font-semibold" style={{ color: 'var(--ink)' }}>
            当前筛选条件下暂无题目
          </div>
          <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>
            {filter === 'weak' ? '太棒了！当前范围薄弱错题已经清空。' : '请切换其他筛选条件继续练习。'}
          </div>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between text-xs tabular-nums" style={{ color: 'var(--ink-muted)' }}>
            <span>
              第 {safeIdx + 1} / {pool.length} 题
              {scope === 'all_chapters' && fullBank?.node_titles[currentQ.node_id]
                ? ` · ${fullBank.node_titles[currentQ.node_id]}`
                : ''}
            </span>
            <span>快捷键：单选/五选按 A–E，判断按 T/F，回车提交或下一题</span>
          </div>

          <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-subtle)' }}>
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${((safeIdx + 1) / pool.length) * 100}%`,
                backgroundColor: 'var(--accent)',
              }}
            />
          </div>

          <QuestionCard
            question={currentQ}
            indexLabel={`#${safeIdx + 1}`}
            mode={filter === 'weak' ? 'weakness' : 'practice'}
            enableKeyboard
            onProgressUpdated={onProgressUpdated}
            onJumpToNode={onJumpToNode}
            onNext={
              safeIdx < pool.length - 1
                ? () => setCurrentIdx((i) => Math.min(pool.length - 1, i + 1))
                : undefined
            }
          />

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              disabled={safeIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              className="px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-40 inline-flex items-center gap-1"
              style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)', color: 'var(--ink)' }}
            >
              <ChevronLeft className="w-4 h-4" />
              上一题
            </button>
            <button
              type="button"
              disabled={safeIdx >= pool.length - 1}
              onClick={() => setCurrentIdx((i) => Math.min(pool.length - 1, i + 1))}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-white cursor-pointer disabled:opacity-40 inline-flex items-center gap-1"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              下一题
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
