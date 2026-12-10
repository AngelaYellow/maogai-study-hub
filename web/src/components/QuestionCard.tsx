import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  CloudCheck,
  CloudOff,
  CornerDownLeft,
  Eye,
  Navigation,
  X,
  XCircle,
} from 'lucide-react';
import type { QuestionProgress, StudyQuestion } from '../types';
import { submitAttempt, toggleStar } from '../lib/api';
import { getSourceMeta, getTypeLabel, gradeBlankInputs } from '../lib/grading';

interface QuestionCardProps {
  question: StudyQuestion;
  indexLabel?: string;
  mode: 'study' | 'practice' | 'weakness';
  enableKeyboard?: boolean;
  onProgressUpdated?: (qId: string, progress: QuestionProgress) => void;
  onJumpToNode?: (chapterId: string, nodeId: string) => void;
  onNext?: () => void;
}

export function QuestionCard({
  question,
  indexLabel,
  mode,
  enableKeyboard = false,
  onProgressUpdated,
  onJumpToNode,
  onNext,
}: QuestionCardProps) {
  const blankCount =
    question.type === 'blank'
      ? Math.max(1, question.blanks?.length || question.answer.split('|').length)
      : 0;

  const [selected, setSelected] = useState<string[]>([]);
  const [blankInputs, setBlankInputs] = useState<string[]>(() => Array(blankCount).fill(''));
  const [blankSlotResults, setBlankSlotResults] = useState<boolean[]>([]);
  const [blankPeeked, setBlankPeeked] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [syncState, setSyncState] = useState<'idle' | 'synced' | 'offline'>('idle');
  const [starred, setStarred] = useState(Boolean(question.progress?.starred));
  const [startedAt, setStartedAt] = useState<number>(() => Date.now());

  useEffect(() => {
    const cnt =
      question.type === 'blank'
        ? Math.max(1, question.blanks?.length || question.answer.split('|').length)
        : 0;
    setSelected([]);
    setBlankInputs(Array(cnt).fill(''));
    setBlankSlotResults([]);
    setBlankPeeked(false);
    setSubmitted(false);
    setIsCorrect(false);
    setSyncState('idle');
    setStarred(Boolean(question.progress?.starred));
    setStartedAt(Date.now());
  }, [question.id, question.type, question.blanks, question.answer]);

  const optionEntries =
    question.type === 'tf'
      ? [
          ['T', '正确'],
          ['F', '错误'],
        ]
      : Object.entries(question.options || {});

  const normalizedRightAns =
    question.type === 'blank'
      ? question.answer
      : question.answer.split('').sort().join('');

  const persistResult = async (userAnsStr: string, ok: boolean) => {
    setSubmitted(true);
    setIsCorrect(ok);
    const res = await submitAttempt({
      question_id: question.id,
      chapter_id: question.chapter_id,
      node_id: question.node_id,
      q_type: question.type,
      mode,
      user_answer: userAnsStr,
      is_correct: ok,
      duration_ms: Math.max(0, Date.now() - startedAt),
    });
    setSyncState(res.synced ? 'synced' : 'offline');
    if (res.progress && onProgressUpdated) {
      onProgressUpdated(question.id, res.progress);
    }
  };

  const handleToggleOption = (key: string) => {
    if (submitted) return;
    if (question.type === 'indefinite') {
      setSelected((prev) =>
        prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
      );
    } else {
      setSelected([key]);
    }
  };

  const handleSubmitChoice = async (directChoice?: string[]) => {
    const choice = directChoice ?? selected;
    if (submitted || choice.length === 0) return;
    const ansStr = [...choice].sort().join('');
    const ok = ansStr === normalizedRightAns;
    setSelected(choice);
    await persistResult(ansStr, ok);
  };

  const handleSubmitBlank = async (manualOverride?: boolean) => {
    if (submitted) return;
    const { allCorrect, slotResults } = gradeBlankInputs(question, blankInputs);
    setBlankSlotResults(slotResults);
    const finalOk = typeof manualOverride === 'boolean' ? manualOverride : allCorrect;
    const joined = blankInputs.map((s) => s.trim() || '（未填）').join(' | ');
    await persistResult(joined, finalOk);
  };

  const handleStar = async () => {
    const next = !starred;
    setStarred(next);
    try {
      await toggleStar({
        question_id: question.id,
        chapter_id: question.chapter_id,
        q_type: question.type,
        node_id: question.node_id,
        starred: next,
      });
    } catch {
      setStarred(!next);
    }
  };

  useEffect(() => {
    if (!enableKeyboard) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      const key = e.key.toUpperCase();
      if (!submitted) {
        if (question.type === 'tf') {
          if (key === 'T' || key === '1') {
            e.preventDefault();
            handleSubmitChoice(['T']);
          } else if (key === 'F' || key === '2') {
            e.preventDefault();
            handleSubmitChoice(['F']);
          }
        } else if (question.type === 'single' || question.type === 'indefinite') {
          if (['A', 'B', 'C', 'D', 'E'].includes(key) && question.options?.[key]) {
            e.preventDefault();
            if (question.type === 'single') {
              handleSubmitChoice([key]);
            } else {
              handleToggleOption(key);
            }
          } else if (key === 'ENTER' && selected.length > 0) {
            e.preventDefault();
            handleSubmitChoice();
          }
        }
      } else if ((key === 'ENTER' || key === 'ARROWRIGHT') && onNext) {
        e.preventDefault();
        onNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const srcMeta = getSourceMeta(question.source);
  const stdBlanks =
    question.blanks && question.blanks.length > 0
      ? question.blanks
      : question.answer.split('|').map((s) => s.trim());

  return (
    <article
      className="rounded-xl p-5 sm:p-6 space-y-4"
      style={{
        backgroundColor: 'var(--bg-surface)',
        border: '1px solid var(--border)',
        boxShadow: 'var(--shadow-card)',
      }}
    >
      {/* Top Badges */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {indexLabel && (
            <span className="font-semibold tabular-nums" style={{ color: 'var(--ink-muted)' }}>
              {indexLabel}
            </span>
          )}
          <span
            className="px-2 py-0.5 rounded font-semibold"
            style={{
              backgroundColor:
                question.type === 'indefinite'
                  ? 'var(--accent-soft)'
                  : question.type === 'blank'
                  ? 'var(--amber-soft)'
                  : question.type === 'tf'
                  ? 'var(--success-soft)'
                  : 'var(--logic-blue-soft)',
              color:
                question.type === 'indefinite'
                  ? 'var(--accent)'
                  : question.type === 'blank'
                  ? 'var(--amber)'
                  : question.type === 'tf'
                  ? 'var(--success)'
                  : 'var(--logic-blue)',
            }}
          >
            {getTypeLabel(question.type)}
            {question.type === 'indefinite' && ' · 错漏0分'}
          </span>
          <span
            className="px-2 py-0.5 rounded font-medium"
            style={{ backgroundColor: srcMeta.bg, color: srcMeta.fg }}
          >
            {question.source_label || srcMeta.label}
          </span>
          {question.trap_type && (
            <span
              className="px-2 py-0.5 rounded font-medium"
              style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--ink-secondary)' }}
            >
              考法：{question.trap_type}
            </span>
          )}
          {question.progress?.status === 'weak' && (
            <span
              className="px-2 py-0.5 rounded font-semibold"
              style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
            >
              薄弱错题（连对 {question.progress.streak}/2 消错）
            </span>
          )}
          {question.progress?.status === 'mastered' && (
            <span
              className="px-2 py-0.5 rounded font-semibold"
              style={{ backgroundColor: 'var(--success-soft)', color: 'var(--success)' }}
            >
              已掌握
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {syncState === 'synced' && (
            <span className="inline-flex items-center gap-1 text-xs" style={{ color: 'var(--success)' }}>
              <CloudCheck className="w-3.5 h-3.5" />
              已存库
            </span>
          )}
          {syncState === 'offline' && (
            <span className="inline-flex items-center gap-1 text-xs" style={{ color: 'var(--amber)' }}>
              <CloudOff className="w-3.5 h-3.5" />
              待同步
            </span>
          )}
          <button
            type="button"
            onClick={handleStar}
            className="p-1.5 rounded-lg cursor-pointer transition-colors"
            style={{
              backgroundColor: starred ? 'var(--amber-soft)' : 'var(--bg-subtle)',
              color: starred ? 'var(--amber)' : 'var(--ink-muted)',
            }}
            title={starred ? '取消收藏' : '收藏此题'}
          >
            <Bookmark className="w-4 h-4" fill={starred ? 'currentColor' : 'none'} />
          </button>
        </div>
      </div>

      {/* Stem */}
      <div className="text-[15.5px] font-medium leading-relaxed" style={{ color: 'var(--ink)' }}>
        {question.stem}
      </div>

      {/* Choice / TF Options */}
      {question.type !== 'blank' && (
        <div className="space-y-2.5">
          {optionEntries.map(([key, text]) => {
            const isPicked = selected.includes(key);
            const isAnswerKey = question.answer.includes(key);

            let bg = 'var(--bg-paper)';
            let border = 'var(--border)';
            let badgeBg = 'var(--bg-subtle)';
            let badgeFg = 'var(--ink-secondary)';

            if (!submitted && isPicked) {
              bg = 'var(--accent-soft)';
              border = 'var(--accent)';
              badgeBg = 'var(--accent)';
              badgeFg = '#FFFFFF';
            } else if (submitted) {
              if (isAnswerKey && isPicked) {
                bg = 'var(--success-soft)';
                border = 'var(--success)';
                badgeBg = 'var(--success)';
                badgeFg = '#FFFFFF';
              } else if (isAnswerKey && !isPicked) {
                bg = 'var(--amber-soft)';
                border = 'var(--amber)';
                badgeBg = 'var(--amber)';
                badgeFg = '#FFFFFF';
              } else if (!isAnswerKey && isPicked) {
                bg = 'var(--danger-soft)';
                border = 'var(--danger)';
                badgeBg = 'var(--danger)';
                badgeFg = '#FFFFFF';
              }
            }

            return (
              <button
                key={key}
                type="button"
                disabled={submitted}
                onClick={() => {
                  if (question.type === 'single' || question.type === 'tf') {
                    handleSubmitChoice([key]);
                  } else {
                    handleToggleOption(key);
                  }
                }}
                className="w-full text-left rounded-lg px-3.5 py-2.5 flex items-start gap-3 transition-all cursor-pointer disabled:cursor-default"
                style={{ backgroundColor: bg, border: `1.5px solid ${border}` }}
              >
                <span
                  className="w-6 h-6 rounded-md text-xs font-bold flex items-center justify-center shrink-0 mt-0.5"
                  style={{ backgroundColor: badgeBg, color: badgeFg }}
                >
                  {key}
                </span>
                <span className="flex-1 text-sm leading-relaxed" style={{ color: 'var(--ink)' }}>
                  {text}
                </span>
                {submitted && isAnswerKey && isPicked && (
                  <Check className="w-4 h-4 shrink-0 mt-1" style={{ color: 'var(--success)' }} />
                )}
                {submitted && isAnswerKey && !isPicked && (
                  <span className="text-[11px] font-semibold shrink-0 mt-1" style={{ color: 'var(--amber)' }}>
                    漏选
                  </span>
                )}
                {submitted && !isAnswerKey && isPicked && (
                  <X className="w-4 h-4 shrink-0 mt-1" style={{ color: 'var(--danger)' }} />
                )}
              </button>
            );
          })}

          {!submitted && question.type === 'indefinite' && (
            <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                不定项可能为 1～5 项（含全选），请选完所有正确项后提交（支持键盘 A–E + Enter）
              </span>
              <button
                type="button"
                disabled={selected.length === 0}
                onClick={() => handleSubmitChoice()}
                className="px-4 py-2 rounded-lg text-sm font-semibold text-white cursor-pointer disabled:opacity-40 inline-flex items-center gap-1.5"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <CornerDownLeft className="w-3.5 h-3.5" />
                提交答案（已选 {selected.sort().join('') || '无'}）
              </button>
            </div>
          )}
        </div>
      )}

      {/* Blank Input Area */}
      {question.type === 'blank' && (
        <div className="space-y-3">
          <div className="space-y-2.5">
            {stdBlanks.map((std, idx) => {
              const slotOk = submitted ? blankSlotResults[idx] : null;
              return (
                <div key={idx} className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span
                      className="text-xs font-semibold px-2 py-0.5 rounded shrink-0"
                      style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--ink-secondary)' }}
                    >
                      填空 {idx + 1}
                    </span>
                    <input
                      type="text"
                      disabled={submitted}
                      value={blankInputs[idx] || ''}
                      onChange={(e) => {
                        const next = [...blankInputs];
                        next[idx] = e.target.value;
                        setBlankInputs(next);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !submitted) {
                          e.preventDefault();
                          handleSubmitBlank();
                        }
                      }}
                      placeholder="输入教材精准原话关键词..."
                      className="flex-1 rounded-lg px-3 py-2 text-sm outline-none transition-colors"
                      style={{
                        backgroundColor: submitted
                          ? slotOk
                            ? 'var(--success-soft)'
                            : 'var(--danger-soft)'
                          : 'var(--bg-paper)',
                        border: `1.5px solid ${
                          submitted
                            ? slotOk
                              ? 'var(--success)'
                              : 'var(--danger)'
                            : 'var(--border-strong)'
                        }`,
                        color: 'var(--ink)',
                      }}
                    />
                  </div>
                  {(submitted || blankPeeked) && (
                    <div className="text-xs pl-14" style={{ color: 'var(--success)' }}>
                      标准原话：<strong className="font-semibold">{std}</strong>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {!submitted && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => setBlankPeeked((p) => !p)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer inline-flex items-center gap-1"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  border: '1px solid var(--border)',
                  color: 'var(--ink-secondary)',
                }}
              >
                <Eye className="w-3.5 h-3.5" />
                {blankPeeked ? '隐藏答案' : '偷看答案（手机自评）'}
              </button>

              <div className="flex items-center gap-2">
                {blankPeeked && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleSubmitBlank(false)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                      style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
                    >
                      没背出（记错）
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSubmitBlank(true)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                      style={{ backgroundColor: 'var(--success-soft)', color: 'var(--success)' }}
                    >
                      口头背出（记对）
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => handleSubmitBlank()}
                  className="px-4 py-1.5 rounded-lg text-sm font-semibold text-white cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  自动判分提交
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Result & Verbatim Explanation */}
      {submitted && (
        <div
          className="rounded-xl p-4 space-y-3 text-sm"
          style={{
            backgroundColor: isCorrect ? 'var(--success-soft)' : 'var(--danger-soft)',
            border: `1px solid ${isCorrect ? 'var(--success)' : 'var(--danger)'}`,
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold">
              {isCorrect ? (
                <>
                  <CheckCircle2 className="w-4 h-4" style={{ color: 'var(--success)' }} />
                  <span style={{ color: 'var(--success)' }}>回答正确</span>
                </>
              ) : (
                <>
                  <XCircle className="w-4 h-4" style={{ color: 'var(--danger)' }} />
                  <span style={{ color: 'var(--danger)' }}>
                    回答有误 · 标准答案：
                    {question.type === 'tf'
                      ? question.answer === 'T'
                        ? '正确'
                        : '错误'
                      : question.answer}
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2">
              {onJumpToNode && question.node_id && (
                <button
                  type="button"
                  onClick={() => onJumpToNode(question.chapter_id, question.node_id)}
                  className="px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer inline-flex items-center gap-1"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    border: '1px solid var(--border)',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  <Navigation className="w-3 h-3" />
                  回到导图节点
                </button>
              )}
              {onNext && (
                <button
                  type="button"
                  onClick={onNext}
                  className="px-3 py-1 rounded-md text-xs font-semibold text-white cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  下一题 →
                </button>
              )}
            </div>
          </div>

          {/* Verbatim textbook reference */}
          <div
            className="rounded-lg p-3 space-y-1"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}
          >
            <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--accent)' }}>
              <BookOpen className="w-3.5 h-3.5" />
              教材原话依据 {question.page_ref ? `（${question.page_ref}）` : ''}
            </div>
            <p className="font-serif-quote text-[13.5px] leading-relaxed" style={{ color: 'var(--ink)' }}>
              {question.verbatim_ref}
            </p>
          </div>

          {/* Trap breakdown */}
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
              <AlertTriangle className="w-3.5 h-3.5" style={{ color: 'var(--amber)' }} />
              命题拆解与避坑解析
            </div>
            <p className="text-[13.5px] leading-relaxed" style={{ color: 'var(--ink)' }}>
              {question.explanation}
            </p>
          </div>
        </div>
      )}
    </article>
  );
}
