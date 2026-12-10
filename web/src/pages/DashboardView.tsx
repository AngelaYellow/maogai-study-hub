import { useMemo } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookMarked,
  CheckCircle2,
  ClipboardCheck,
  Flame,
  History,
  Layers,
  Sparkles,
  Target,
} from 'lucide-react';
import type { OverviewResponse, StudyBookmark } from '../types';
import { MindMapCanvas, type MindMapBranch } from '../components/MindMapCanvas';

interface DashboardViewProps {
  overview: OverviewResponse;
  bookmark: StudyBookmark | null;
  onResumeBookmark: () => void;
  onOpenChapter: (chapterId: string) => void;
  onStartWeaknessDrill: () => void;
  onStartMockExam: () => void;
  onOpenTopics: () => void;
}

export function DashboardView({
  overview,
  bookmark,
  onResumeBookmark,
  onOpenChapter,
  onStartWeaknessDrill,
  onStartMockExam,
  onOpenTopics,
}: DashboardViewProps) {
  const { summary, chapters, recent_exams, book_mindmap } = overview;

  const readyChapterIds = useMemo(
    () => new Set(chapters.filter((c) => c.structured_ready).map((c) => c.id)),
    [chapters]
  );

  const chapterById = useMemo(() => {
    const m: Record<string, (typeof chapters)[number]> = {};
    for (const c of chapters) m[c.id] = c;
    return m;
  }, [chapters]);

  const rootMindmap: MindMapBranch | null = useMemo(() => {
    if (!book_mindmap) return null;
    const mapNode = (node: typeof book_mindmap): MindMapBranch => {
      const ch = node.chapterId ? chapterById[node.chapterId] : undefined;
      return {
        label: node.label,
        badge: ch
          ? ch.structured_ready
            ? '已开放'
            : node.badge
          : node.badge,
        sublabel: ch && ch.structured_ready ? `${ch.total_questions}题` : node.sublabel,
        chapterId: node.chapterId,
        weakCount: ch?.weak_count || 0,
        disabled: node.chapterId ? !readyChapterIds.has(node.chapterId) : false,
        children: node.children?.map(mapNode),
      };
    };
    return mapNode(book_mindmap);
  }, [book_mindmap, chapterById, readyChapterIds]);

  const part1 = chapters.filter((c) => c.part === 'part1_mao');
  const part2 = chapters.filter((c) => c.part === 'part2_tese');

  const overallMasteryPct = summary.total_questions
    ? Math.round(((summary.mastered_count + 0.5 * summary.learning_count) / summary.total_questions) * 100)
    : 0;

  return (
    <div className="max-w-7xl mx-auto space-y-7 pb-12">
      {/* Header Hero */}
      <header className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}>
              <Sparkles className="w-3.5 h-3.5" />
              2023 版教材原话 · 李卫华老师四题型降维打击系统
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight" style={{ color: 'var(--ink)' }}>
              毛概期末 100 分知识图谱工作台
            </h1>
            <p className="text-sm" style={{ color: 'var(--ink-secondary)' }}>
              全书双螺旋总框架 → 章宏观逻辑 → 节关系图谱 → 教材原话一键挖空 → 单选 / 判断 / 填空 / 五选不定项全闭环
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onStartWeaknessDrill}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
              style={{
                backgroundColor: summary.weak_count > 0 ? 'var(--danger-soft)' : 'var(--bg-surface)',
                border: `1px solid ${summary.weak_count > 0 ? 'var(--danger)' : 'var(--border)'}`,
                color: summary.weak_count > 0 ? 'var(--danger)' : 'var(--ink)',
              }}
            >
              <Flame className="w-3.5 h-3.5" />
              错题歼灭（{summary.weak_count}）
            </button>
            <button
              type="button"
              onClick={onOpenTopics}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
              style={{
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border)',
                color: 'var(--ink)',
              }}
            >
              <Layers className="w-3.5 h-3.5" style={{ color: 'var(--logic-blue)' }} />
              横向专题总表（{summary.topics_total}）
            </button>
            <button
              type="button"
              onClick={onStartMockExam}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-white cursor-pointer inline-flex items-center gap-1.5"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              开启模拟考场
            </button>
          </div>
        </div>

        {/* Continue Learning Bookmark Banner */}
        {bookmark && (
          <div
            className="rounded-xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-strong)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              <div
                className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
              >
                <History className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold" style={{ color: 'var(--accent)' }}>
                    上次学到这里
                  </span>
                  <span style={{ color: 'var(--ink-muted)' }}>
                    {new Date(bookmark.updated_at).toLocaleString('zh-CN', {
                      month: 'numeric',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <div className="text-sm font-bold truncate mt-0.5" style={{ color: 'var(--ink)' }}>
                  {bookmark.chapter_title}
                  {bookmark.node_title ? ` · ${bookmark.node_title}` : ' · 全章宏观导图'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onResumeBookmark}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-white cursor-pointer shrink-0 inline-flex items-center justify-center gap-1.5"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              一键回到上次位置
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div
            className="rounded-xl p-4 space-y-1"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}
          >
            <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>
              已开放精编题库（{summary.ready_chapters}/{summary.total_chapters} 章）
            </div>
            <div className="text-2xl font-bold tabular-nums" style={{ color: 'var(--ink)' }}>
              {summary.total_questions}
              <span className="text-xs font-normal ml-1.5" style={{ color: 'var(--ink-muted)' }}>
                题
              </span>
            </div>
            <div className="text-[11px] tabular-nums" style={{ color: 'var(--ink-secondary)' }}>
              单选 {summary.single_total} · 判断 {summary.tf_total} · 填空 {summary.blank_total} · 五选 {summary.indefinite_total}
            </div>
          </div>

          <div
            className="rounded-xl p-4 space-y-1"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}
          >
            <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>
              老师靶心原题覆盖
            </div>
            <div className="text-2xl font-bold tabular-nums" style={{ color: 'var(--accent)' }}>
              {summary.exam_real_total + summary.rain_classroom_total}
              <span className="text-xs font-normal ml-1.5" style={{ color: 'var(--ink-muted)' }}>
                道原题已入库
              </span>
            </div>
            <div className="text-[11px] tabular-nums" style={{ color: 'var(--ink-secondary)' }}>
              去年真题 {summary.exam_real_total} · 雨课堂 {summary.rain_classroom_total} · 教材精编 {summary.authored_2023_total}
            </div>
          </div>

          <div
            className="rounded-xl p-4 space-y-1"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}
          >
            <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>
              已上线章节综合掌握度
            </div>
            <div className="text-2xl font-bold tabular-nums" style={{ color: 'var(--success)' }}>
              {overallMasteryPct}%
            </div>
            <div className="text-[11px] tabular-nums" style={{ color: 'var(--ink-secondary)' }}>
              已掌握 {summary.mastered_count} · 巩固中 {summary.learning_count} · 未刷 {summary.unseen_count}
            </div>
          </div>

          <div
            className="rounded-xl p-4 space-y-1"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}
          >
            <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>
              当前薄弱错题 / 今日作答
            </div>
            <div className="text-2xl font-bold tabular-nums" style={{ color: summary.weak_count > 0 ? 'var(--danger)' : 'var(--success)' }}>
              {summary.weak_count}
              <span className="text-xs font-normal ml-1.5" style={{ color: 'var(--ink-muted)' }}>
                错题 / 今日 {summary.attempts_today} 次
              </span>
            </div>
            <div className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
              严格执行“连续答对 2 次消错”机制
            </div>
          </div>
        </div>
      </header>

      {/* L0 Full-Book Double-Helix Mind Map */}
      {rootMindmap && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold flex items-center gap-2" style={{ color: 'var(--ink)' }}>
              <Target className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              L0 全书双螺旋宏观逻辑图谱（点击已开放章节直达精学）
            </h2>
            <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
              全书 {summary.ready_chapters}/{summary.total_chapters} 章已全部上线
            </span>
          </div>
          <MindMapCanvas
            root={rootMindmap}
            onSelectNode={(cid) => {
              if (readyChapterIds.has(cid)) onOpenChapter(cid);
            }}
            hintText="全书分为“毛泽东思想（总—分—延）”与“中特理论体系（总—分）”两大主线；点击已开放章节卡片进入本章精学"
          />
        </section>
      )}

      {/* Chapter Grid: Part 1 & Part 2 */}
      {[
        { title: '上半部 · 毛泽东思想（导论 + 第一～四章：革命、改造与初步探索）', list: part1 },
        { title: '下半部 · 中国特色社会主义理论体系（第五～八章 + 结束语）', list: part2 },
      ].map((group) => (
        <section key={group.title} className="space-y-3">
          <h2 className="text-base font-bold flex items-center gap-2" style={{ color: 'var(--ink)' }}>
            <BookMarked className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            {group.title}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {group.list.map((ch) => (
              <div
                key={ch.id}
                onClick={() => ch.structured_ready && onOpenChapter(ch.id)}
                className={`rounded-xl p-4 space-y-3 transition-all ${
                  ch.structured_ready ? 'cursor-pointer hover:-translate-y-0.5' : 'opacity-60'
                }`}
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  border: `1px solid ${ch.structured_ready ? 'var(--border-strong)' : 'var(--border)'}`,
                  boxShadow: ch.structured_ready ? 'var(--shadow-card)' : 'none',
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span
                        className="px-2 py-0.5 rounded font-semibold"
                        style={{
                          backgroundColor: ch.structured_ready ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                          color: ch.structured_ready ? 'var(--accent)' : 'var(--ink-muted)',
                        }}
                      >
                        {ch.module_group}
                      </span>
                      <span style={{ color: 'var(--ink-muted)' }}>{ch.pages}</span>
                      {ch.structured_ready ? (
                        <span className="inline-flex items-center gap-0.5 font-medium" style={{ color: 'var(--success)' }}>
                          <CheckCircle2 className="w-3 h-3" />
                          已上线
                        </span>
                      ) : (
                        <span style={{ color: 'var(--ink-muted)' }}>待下一阶段上线</span>
                      )}
                      {bookmark?.chapter_id === ch.id && (
                        <span
                          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded font-semibold"
                          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                        >
                          <Bookmark className="w-2.5 h-2.5" fill="currentColor" />
                          上次停在这里
                        </span>
                      )}
                    </div>
                    <h3 className="font-bold text-[15px]" style={{ color: 'var(--ink)' }}>
                      {ch.short} · {ch.title}
                    </h3>
                  </div>
                  {ch.structured_ready && (
                    <ArrowRight className="w-4 h-4 shrink-0 mt-1" style={{ color: 'var(--accent)' }} />
                  )}
                </div>

                <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                  {ch.macro_role}
                </p>

                {ch.structured_ready && (
                  <div className="space-y-2 pt-1" style={{ borderTop: '1px solid var(--border)' }}>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                      <span>
                        {ch.node_count} 个目 · {ch.total_questions} 题（单{ch.single_total}/判{ch.tf_total}/填{ch.blank_total}/五选{ch.indefinite_total}）
                      </span>
                      <span className="font-semibold" style={{ color: ch.weak_count > 0 ? 'var(--danger)' : 'var(--success)' }}>
                        {ch.weak_count > 0 ? `错题 ${ch.weak_count}` : `掌握 ${ch.mastery_pct}%`}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.min(100, ch.mastery_pct)}%`,
                          backgroundColor: 'var(--success)',
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      ))}

      {/* Recent Mock Exams */}
      {recent_exams.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-bold" style={{ color: 'var(--ink)' }}>
            近期模拟考战绩
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {recent_exams.map((ex) => (
              <div
                key={ex.id}
                className="rounded-xl p-4 space-y-1.5 text-xs"
                style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}
              >
                <div className="font-semibold text-sm" style={{ color: 'var(--ink)' }}>
                  {ex.title}
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-xl font-bold tabular-nums" style={{ color: 'var(--accent)' }}>
                    {ex.score}
                  </span>
                  <span style={{ color: 'var(--ink-muted)' }}>/ {ex.max_score} 分</span>
                  <span style={{ color: 'var(--ink-secondary)' }}>
                    （对 {ex.correct_count}/{ex.total_questions}）
                  </span>
                </div>
                <div style={{ color: 'var(--ink-muted)' }}>
                  {new Date(ex.created_at).toLocaleString('zh-CN')}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
