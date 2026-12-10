import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  RotateCcw,
  Trophy,
  XCircle,
} from 'lucide-react';
import type { ChapterDetail, QuestionType, StudyQuestion } from '../types';
import { saveMockExam, submitAttempt, type FullBankResponse } from '../lib/api';
import { getTypeLabel, gradeBlankInputs } from '../lib/grading';

interface MockExamViewProps {
  chapter: ChapterDetail;
  fullBank: FullBankResponse | null;
  onExamCompleted: () => void;
}

type ExamPreset = 'chapter_full' | 'global_100' | 'indefinite_hell';

interface ExamConfig {
  id: ExamPreset;
  title: string;
  desc: string;
  scope: 'chapter' | 'all';
  counts: Record<QuestionType, number>;
  points: Record<QuestionType, number>;
  minutes: number;
}

function sampleRandom<T>(arr: T[], count: number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.min(count, copy.length));
}

export function MockExamView({ chapter, fullBank, onExamCompleted }: MockExamViewProps) {
  const [phase, setPhase] = useState<'setup' | 'running' | 'result'>('setup');
  const [activeTitle, setActiveTitle] = useState('');
  const [activeScope, setActiveScope] = useState('');
  const [questions, setQuestions] = useState<StudyQuestion[]>([]);
  const [pointsMap, setPointsMap] = useState<Record<QuestionType, number>>({
    single: 1,
    tf: 1,
    blank: 2,
    indefinite: 2,
  });
  const [choiceAns, setChoiceAns] = useState<Record<string, string[]>>({});
  const [blankAns, setBlankAns] = useState<Record<string, string[]>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [startedAt, setStartedAt] = useState(0);
  const [resultData, setResultData] = useState<{
    score: number;
    maxScore: number;
    correctCount: number;
    breakdown: Record<QuestionType, { total: number; correct: number; score: number; maxScore: number }>;
    wrongIds: string[];
  } | null>(null);

  const presets: ExamConfig[] = [
    {
      id: 'global_100',
      title: '毛概期末 100 分全真高压模拟卷（跨章乱序）',
      desc: '严格仿照去年期末试卷与四题型：单选 20×1 + 判断 10×1 + 填空 10×2 + A–E 五选不定项 25×2 = 100 分（当前已开放题库自动组卷）',
      scope: 'all',
      counts: { single: 20, tf: 10, blank: 10, indefinite: 25 },
      points: { single: 1, tf: 1, blank: 2, indefinite: 2 },
      minutes: 60,
    },
    {
      id: 'chapter_full',
      title: `${chapter.title} · 本章全真验收卷`,
      desc: '抽取本章单选、判断、填空、五选不定项全覆盖验收，检验本章是否达到 100 分水平',
      scope: 'chapter',
      counts: { single: 15, tf: 8, blank: 8, indefinite: 12 },
      points: { single: 1, tf: 1, blank: 2, indefinite: 2 },
      minutes: 35,
    },
    {
      id: 'indefinite_hell',
      title: 'A–E 五选不定项 25 题魔鬼压测（50 分专项）',
      desc: '专仿去年期末第二大题（25 题×2 分，错漏均 0 分），专治不定项多选漏选失分',
      scope: 'all',
      counts: { single: 0, tf: 0, blank: 0, indefinite: 25 },
      points: { single: 1, tf: 1, blank: 2, indefinite: 2 },
      minutes: 25,
    },
  ];

  useEffect(() => {
    if (phase !== 'running') return;
    if (secondsLeft <= 0) return;
    const t = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [phase, secondsLeft]);

  const startExam = (cfg: ExamConfig) => {
    const src = cfg.scope === 'all' && fullBank ? fullBank.questions : chapter.questions;
    const picked: StudyQuestion[] = [
      ...sampleRandom(src.filter((q) => q.type === 'single'), cfg.counts.single),
      ...sampleRandom(src.filter((q) => q.type === 'tf'), cfg.counts.tf),
      ...sampleRandom(src.filter((q) => q.type === 'blank'), cfg.counts.blank),
      ...sampleRandom(src.filter((q) => q.type === 'indefinite'), cfg.counts.indefinite),
    ];
    if (picked.length === 0) return;

    setActiveTitle(cfg.title);
    setActiveScope(cfg.scope === 'all' ? 'all_ready' : chapter.chapter_id);
    setQuestions(picked);
    setPointsMap(cfg.points);
    setChoiceAns({});
    setBlankAns({});
    setSecondsLeft(cfg.minutes * 60);
    setStartedAt(Date.now());
    setResultData(null);
    setPhase('running');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const evaluateQuestion = (q: StudyQuestion): { isCorrect: boolean; userStr: string } => {
    if (q.type === 'blank') {
      const inputs = blankAns[q.id] || [];
      const { allCorrect } = gradeBlankInputs(q, inputs);
      return {
        isCorrect: allCorrect,
        userStr: inputs.map((s) => s.trim() || '（未填）').join(' | '),
      };
    }
    const picked = [...(choiceAns[q.id] || [])].sort().join('');
    const right = q.answer.split('').sort().join('');
    return { isCorrect: picked.length > 0 && picked === right, userStr: picked || '（未答）' };
  };

  const submitExam = async () => {
    const breakdown: Record<
      QuestionType,
      { total: number; correct: number; score: number; maxScore: number }
    > = {
      single: { total: 0, correct: 0, score: 0, maxScore: 0 },
      tf: { total: 0, correct: 0, score: 0, maxScore: 0 },
      blank: { total: 0, correct: 0, score: 0, maxScore: 0 },
      indefinite: { total: 0, correct: 0, score: 0, maxScore: 0 },
    };

    let score = 0;
    let maxScore = 0;
    let correctCount = 0;
    const wrongIds: string[] = [];

    for (const q of questions) {
      const pts = pointsMap[q.type];
      const { isCorrect, userStr } = evaluateQuestion(q);
      breakdown[q.type].total += 1;
      breakdown[q.type].maxScore += pts;
      maxScore += pts;
      if (isCorrect) {
        breakdown[q.type].correct += 1;
        breakdown[q.type].score += pts;
        score += pts;
        correctCount += 1;
      } else {
        wrongIds.push(q.id);
      }

      // Sync every exam question into SQLite progress & attempt_logs
      submitAttempt({
        question_id: q.id,
        chapter_id: q.chapter_id,
        node_id: q.node_id,
        q_type: q.type,
        mode: 'exam',
        user_answer: userStr,
        is_correct: isCorrect,
      }).catch(() => {});
    }

    const durationSec = Math.round((Date.now() - startedAt) / 1000);
    await saveMockExam({
      title: activeTitle,
      chapter_scope: activeScope,
      total_questions: questions.length,
      correct_count: correctCount,
      score,
      max_score: maxScore,
      duration_sec: durationSec,
      breakdown: {
        single: { total: breakdown.single.total, correct: breakdown.single.correct },
        tf: { total: breakdown.tf.total, correct: breakdown.tf.correct },
        blank: { total: breakdown.blank.total, correct: breakdown.blank.correct },
        indefinite: { total: breakdown.indefinite.total, correct: breakdown.indefinite.correct },
      },
      wrong_ids: wrongIds,
    }).catch(() => {});

    setResultData({ score, maxScore, correctCount, breakdown, wrongIds });
    setPhase('result');
    onExamCompleted();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const fmtTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-16">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold flex items-center gap-2" style={{ color: 'var(--ink)' }}>
          <ClipboardCheck className="w-6 h-6" style={{ color: 'var(--accent)' }} />
          毛概全真模拟考场
        </h1>
        <p className="text-sm" style={{ color: 'var(--ink-secondary)' }}>
          倒计时闭卷作答，严格执行“五选不定项错漏 0 分”，交卷自动存档战绩并把全部错题送入错题歼灭池。
        </p>
      </header>

      {phase === 'setup' && (
        <div className="grid grid-cols-1 gap-4">
          {presets.map((p) => (
            <div
              key={p.id}
              className="rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              style={{
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-strong)',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <div className="space-y-1.5">
                <div className="font-bold text-base" style={{ color: 'var(--ink)' }}>
                  {p.title}
                </div>
                <div className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                  {p.desc}
                </div>
                <div className="text-xs tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                  时长 {p.minutes} 分钟 · 单选 {p.counts.single} / 判断 {p.counts.tf} / 填空 {p.counts.blank} / 五选不定项 {p.counts.indefinite}
                </div>
              </div>
              <button
                type="button"
                onClick={() => startExam(p)}
                className="px-4 py-2.5 rounded-lg text-sm font-semibold text-white shrink-0 cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                开始考试
              </button>
            </div>
          ))}
        </div>
      )}

      {phase === 'running' && (
        <div className="space-y-5">
          {/* Sticky Exam Bar */}
          <div
            className="sticky top-2 z-20 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3"
            style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1.5px solid var(--accent)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <div className="font-bold text-sm" style={{ color: 'var(--ink)' }}>
              {activeTitle}（共 {questions.length} 题）
            </div>
            <div className="flex items-center gap-3">
              <span
                className="inline-flex items-center gap-1 text-sm font-bold tabular-nums"
                style={{ color: secondsLeft < 300 ? 'var(--danger)' : 'var(--accent)' }}
              >
                <Clock className="w-4 h-4" />
                {fmtTime(secondsLeft)}
              </span>
              <button
                type="button"
                onClick={submitExam}
                className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                立即交卷判分
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {questions.map((q, idx) => {
              const stdBlanks =
                q.type === 'blank'
                  ? q.blanks && q.blanks.length > 0
                    ? q.blanks
                    : q.answer.split('|')
                  : [];
              const optEntries =
                q.type === 'tf'
                  ? [
                      ['T', '正确'],
                      ['F', '错误'],
                    ]
                  : Object.entries(q.options || {});

              return (
                <div
                  key={q.id}
                  className="rounded-xl p-5 space-y-3"
                  style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}
                >
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-bold tabular-nums" style={{ color: 'var(--accent)' }}>
                      第 {idx + 1} 题
                    </span>
                    <span
                      className="px-2 py-0.5 rounded font-semibold"
                      style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--ink-secondary)' }}
                    >
                      {getTypeLabel(q.type)} · {pointsMap[q.type]} 分
                    </span>
                  </div>
                  <div className="text-sm font-medium leading-relaxed" style={{ color: 'var(--ink)' }}>
                    {q.stem}
                  </div>

                  {q.type === 'blank' ? (
                    <div className="space-y-2">
                      {stdBlanks.map((_, bIdx) => (
                        <input
                          key={bIdx}
                          type="text"
                          value={blankAns[q.id]?.[bIdx] || ''}
                          onChange={(e) => {
                            const prev = blankAns[q.id] || Array(stdBlanks.length).fill('');
                            const next = [...prev];
                            next[bIdx] = e.target.value;
                            setBlankAns((m) => ({ ...m, [q.id]: next }));
                          }}
                          placeholder={`填空 ${bIdx + 1}（输入教材原话）`}
                          className="w-full rounded-lg px-3 py-2 text-sm outline-none"
                          style={{
                            backgroundColor: 'var(--bg-paper)',
                            border: '1px solid var(--border-strong)',
                            color: 'var(--ink)',
                          }}
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {optEntries.map(([k, txt]) => {
                        const picked = (choiceAns[q.id] || []).includes(k);
                        return (
                          <button
                            key={k}
                            type="button"
                            onClick={() => {
                              setChoiceAns((prev) => {
                                const cur = prev[q.id] || [];
                                if (q.type === 'indefinite') {
                                  return {
                                    ...prev,
                                    [q.id]: cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k],
                                  };
                                }
                                return { ...prev, [q.id]: [k] };
                              });
                            }}
                            className="w-full text-left rounded-lg px-3 py-2 text-sm flex items-start gap-2.5 cursor-pointer"
                            style={{
                              backgroundColor: picked ? 'var(--accent-soft)' : 'var(--bg-paper)',
                              border: `1.5px solid ${picked ? 'var(--accent)' : 'var(--border)'}`,
                              color: 'var(--ink)',
                            }}
                          >
                            <span
                              className="w-5 h-5 rounded text-xs font-bold flex items-center justify-center shrink-0 mt-0.5"
                              style={{
                                backgroundColor: picked ? 'var(--accent)' : 'var(--bg-subtle)',
                                color: picked ? '#FFFFFF' : 'var(--ink-secondary)',
                              }}
                            >
                              {k}
                            </span>
                            <span>{txt}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex justify-center pt-2">
            <button
              type="button"
              onClick={submitExam}
              className="px-6 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              确认交卷并查看逐题解析
            </button>
          </div>
        </div>
      )}

      {phase === 'result' && resultData && (
        <div className="space-y-6">
          <div
            className="rounded-xl p-6 space-y-4"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1.5px solid var(--accent)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Trophy className="w-9 h-9" style={{ color: 'var(--accent)' }} />
                <div>
                  <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                    {activeTitle}
                  </div>
                  <div className="text-3xl font-bold tabular-nums" style={{ color: 'var(--ink)' }}>
                    {resultData.score}
                    <span className="text-base font-normal ml-1" style={{ color: 'var(--ink-muted)' }}>
                      / {resultData.maxScore} 分（答对 {resultData.correctCount}/{questions.length} 题）
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPhase('setup')}
                className="px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                style={{ backgroundColor: 'var(--bg-subtle)', border: '1px solid var(--border)', color: 'var(--ink)' }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                再考一套
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              {(['single', 'tf', 'blank', 'indefinite'] as QuestionType[]).map((qt) => {
                const b = resultData.breakdown[qt];
                if (b.total === 0) return null;
                return (
                  <div
                    key={qt}
                    className="rounded-lg p-3 space-y-1"
                    style={{ backgroundColor: 'var(--bg-paper)', border: '1px solid var(--border)' }}
                  >
                    <div className="font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                      {getTypeLabel(qt)}
                    </div>
                    <div className="text-base font-bold tabular-nums" style={{ color: 'var(--ink)' }}>
                      {b.score}/{b.maxScore} 分
                    </div>
                    <div style={{ color: 'var(--ink-muted)' }}>
                      对 {b.correct}/{b.total} 题
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-base font-bold" style={{ color: 'var(--ink)' }}>
              逐题复盘（所有错题已自动入库错题池）
            </h2>
            {questions.map((q, idx) => {
              const { isCorrect, userStr } = evaluateQuestion(q);
              return (
                <div
                  key={q.id}
                  className="rounded-xl p-4 space-y-2 text-sm"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    border: `1px solid ${isCorrect ? 'var(--border)' : 'var(--danger)'}`,
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold">
                      第 {idx + 1} 题 · {getTypeLabel(q.type)}
                    </span>
                    <span
                      className="inline-flex items-center gap-1 font-semibold"
                      style={{ color: isCorrect ? 'var(--success)' : 'var(--danger)' }}
                    >
                      {isCorrect ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                      {isCorrect
                        ? '正确'
                        : `错误（你答：${userStr} ｜ 标答：${
                            q.type === 'tf' ? (q.answer === 'T' ? '正确' : '错误') : q.answer
                          }）`}
                    </span>
                  </div>
                  <div className="font-medium" style={{ color: 'var(--ink)' }}>
                    {q.stem}
                  </div>
                  <div className="text-xs font-serif-quote p-2.5 rounded-lg" style={{ backgroundColor: 'var(--bg-paper)', color: 'var(--ink-secondary)' }}>
                    <strong>教材原话：</strong>
                    {q.verbatim_ref}
                  </div>
                  <div className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                    <strong>避坑解析：</strong>
                    {q.explanation}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
