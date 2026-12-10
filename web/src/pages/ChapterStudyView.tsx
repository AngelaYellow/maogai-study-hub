import { useMemo, useState } from 'react';
import {
  AlertOctagon,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Eye,
  EyeOff,
  ListChecks,
  Network,
  PlayCircle,
  Scale,
  Sparkles,
} from 'lucide-react';
import type { ChapterDetail, KnowledgeNode, QuestionProgress, QuestionType, StudyBookmark, StudyQuestion } from '../types';
import { ClozeText } from '../components/ClozeText';
import { MindMapCanvas, type MindMapBranch } from '../components/MindMapCanvas';
import { QuestionCard } from '../components/QuestionCard';
import { saveNodeState } from '../lib/api';

interface ChapterStudyViewProps {
  chapter: ChapterDetail;
  focusNodeId?: string | null;
  bookmark: StudyBookmark | null;
  onSaveBookmark: (payload: {
    tab: 'study' | 'practice';
    chapter_id: string;
    chapter_title: string;
    view_mode: 'overview' | 'node';
    node_id: string;
    node_title: string;
  }) => void;
  onStartChapterPractice: (filter?: 'all' | 'weak' | QuestionType) => void;
  onStartMockExam: () => void;
  onProgressUpdated: (qId: string, progress: QuestionProgress) => void;
  onNodeStateUpdated: (nodeId: string, clozeMastered: number, note: string) => void;
}

export function ChapterStudyView({
  chapter,
  focusNodeId,
  bookmark,
  onSaveBookmark,
  onStartChapterPractice,
  onStartMockExam,
  onProgressUpdated,
  onNodeStateUpdated,
}: ChapterStudyViewProps) {
  const initialIdx = focusNodeId
    ? Math.max(0, chapter.knowledge_nodes.findIndex((n) => n.node_id === focusNodeId))
    : 0;
  const [viewMode, setViewMode] = useState<'overview' | 'node'>(focusNodeId ? 'node' : 'overview');
  const [activeNodeIdx, setActiveNodeIdx] = useState(initialIdx);
  const [clozeMode, setClozeMode] = useState(false);
  const [hideDirHats, setHideDirHats] = useState(false);
  const [revealedDirIds, setRevealedDirIds] = useState<Record<string, boolean>>({});
  const [expandedFullPara, setExpandedFullPara] = useState<Record<string, boolean>>({});
  const [drillTab, setDrillTab] = useState<QuestionType | null>(null);
  const [noteDraft, setNoteDraft] = useState<Record<string, string>>({});

  const questionsByNode = useMemo(() => {
    const map: Record<string, StudyQuestion[]> = {};
    for (const q of chapter.questions) {
      if (!map[q.node_id]) map[q.node_id] = [];
      map[q.node_id].push(q);
    }
    return map;
  }, [chapter.questions]);

  const questionsByKp = useMemo(() => {
    const map: Record<string, StudyQuestion[]> = {};
    for (const q of chapter.questions) {
      if (q.kp_id) {
        if (!map[q.kp_id]) map[q.kp_id] = [];
        map[q.kp_id].push(q);
      }
    }
    return map;
  }, [chapter.questions]);

  const nodeStatsById = useMemo(() => {
    const map: Record<string, KnowledgeNode> = {};
    for (const n of chapter.knowledge_nodes) map[n.node_id] = n;
    return map;
  }, [chapter.knowledge_nodes]);

  const fullChapterMindmap: MindMapBranch = useMemo(() => {
    return {
      label: chapter.title,
      sublabel: chapter.pages,
      children: chapter.overview.mindmap_tree.map((sec) => ({
        label: sec.title,
        badge: sec.stage,
        sublabel: sec.pages,
        children: sec.children.map((child) => {
          const n = nodeStatsById[child.node_id];
          return {
            label: child.title,
            badge: child.relation,
            sublabel: child.pages,
            nodeId: child.node_id,
            weakCount: n?.stats.weak || 0,
            children: (child.branches || []).map((b) => ({
              label: b,
              nodeId: child.node_id,
            })),
          };
        }),
      })),
    };
  }, [chapter, nodeStatsById]);

  const openNodeById = (nodeId: string) => {
    const idx = chapter.knowledge_nodes.findIndex((n) => n.node_id === nodeId);
    if (idx >= 0) {
      setActiveNodeIdx(idx);
      setViewMode('node');
      setDrillTab(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSetNodeMastery = async (node: KnowledgeNode, level: number) => {
    const note = noteDraft[node.node_id] ?? node.study_state.user_note;
    onNodeStateUpdated(node.node_id, level, note);
    if (level > 0) {
      onSaveBookmark({
        tab: 'study',
        chapter_id: chapter.chapter_id,
        chapter_title: chapter.title,
        view_mode: 'node',
        node_id: node.node_id,
        node_title: node.subsection_title,
      });
    }
    await saveNodeState(node.node_id, {
      chapter_id: chapter.chapter_id,
      cloze_mastered: level,
      user_note: note,
    }).catch(() => {});
  };

  const handleSaveNote = async (node: KnowledgeNode) => {
    const note = noteDraft[node.node_id] ?? node.study_state.user_note;
    onNodeStateUpdated(node.node_id, node.study_state.cloze_mastered, note);
    await saveNodeState(node.node_id, {
      chapter_id: chapter.chapter_id,
      cloze_mastered: node.study_state.cloze_mastered,
      user_note: note,
    }).catch(() => {});
  };

  const activeNode = chapter.knowledge_nodes[activeNodeIdx];
  const isCurrentBookmarked = Boolean(
    bookmark &&
      bookmark.chapter_id === chapter.chapter_id &&
      bookmark.view_mode === viewMode &&
      (viewMode === 'overview' || bookmark.node_id === activeNode?.node_id)
  );

  const handlePinHere = () => {
    onSaveBookmark({
      tab: 'study',
      chapter_id: chapter.chapter_id,
      chapter_title: chapter.title,
      view_mode: viewMode,
      node_id: viewMode === 'node' && activeNode ? activeNode.node_id : '',
      node_title: viewMode === 'node' && activeNode ? activeNode.subsection_title : '',
    });
  };
  const activeNodeQs = activeNode ? questionsByNode[activeNode.node_id] || [] : [];
  const singles = activeNodeQs.filter((q) => q.type === 'single');
  const indefinites = activeNodeQs.filter((q) => q.type === 'indefinite');
  const tfs = activeNodeQs.filter((q) => q.type === 'tf');
  const blanks = activeNodeQs.filter((q) => q.type === 'blank');

  const activeDrillList =
    drillTab === 'single'
      ? singles
      : drillTab === 'indefinite'
      ? indefinites
      : drillTab === 'tf'
      ? tfs
      : drillTab === 'blank'
      ? blanks
      : [];

  const totalWeak = chapter.questions.filter((q) => q.progress.status === 'weak').length;

  const getPriorityStyle = (priority?: string) => {
    if (priority === '必考重点' || priority === '考研雷区') {
      return { bg: 'var(--danger-soft)', fg: 'var(--highlight-red)' };
    }
    if (priority === '五选排比') {
      return { bg: 'var(--amber-soft)', fg: 'var(--amber)' };
    }
    if (priority === '高频考点') {
      return { bg: 'var(--logic-blue-soft)', fg: 'var(--logic-blue)' };
    }
    return { bg: 'var(--bg-subtle)', fg: 'var(--ink-muted)' };
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-16">
      {/* Chapter Top Header */}
      <header className="space-y-4 pb-4" style={{ borderBottom: '1px solid var(--border)' }}>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs mb-1.5 tabular-nums" style={{ color: 'var(--ink-muted)' }}>
              <span>2023 版教材 {chapter.pages}</span>
              <span>· 共 {chapter.stats.nodes} 个目</span>
              <span>
                · {chapter.stats.total} 题（单选 {chapter.stats.single} · 判断 {chapter.stats.tf} · 填空 {chapter.stats.blank} · 五选不定项 {chapter.stats.indefinite}）
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--ink)' }}>
              {chapter.title}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onStartChapterPractice('all')}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold text-white cursor-pointer inline-flex items-center gap-1.5"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <PlayCircle className="w-3.5 h-3.5" />
              本章四题型全刷
            </button>
            {totalWeak > 0 && (
              <button
                type="button"
                onClick={() => onStartChapterPractice('weak')}
                className="px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--danger-soft)',
                  border: '1px solid var(--danger)',
                  color: 'var(--danger)',
                }}
              >
                专攻错题 ({totalWeak})
              </button>
            )}
            <button
              type="button"
              onClick={onStartMockExam}
              className="px-3 py-2 rounded-lg text-xs font-medium cursor-pointer inline-flex items-center gap-1"
              style={{
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border)',
                color: 'var(--ink)',
              }}
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              本章模拟卷
            </button>
          </div>
        </div>

        {/* Mode Switcher + Pin Here Bookmark */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode('overview')}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
              style={{
                backgroundColor: viewMode === 'overview' ? 'var(--accent)' : 'var(--bg-surface)',
                color: viewMode === 'overview' ? '#FFFFFF' : 'var(--ink-secondary)',
                border: `1px solid ${viewMode === 'overview' ? 'var(--accent)' : 'var(--border)'}`,
              }}
            >
              <Network className="w-3.5 h-3.5" />
              L1 本章宏观框架 &amp; 定性金句
            </button>
            <button
              type="button"
              onClick={() => setViewMode('node')}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
              style={{
                backgroundColor: viewMode === 'node' ? 'var(--accent)' : 'var(--bg-surface)',
                color: viewMode === 'node' ? '#FFFFFF' : 'var(--ink-secondary)',
                border: `1px solid ${viewMode === 'node' ? 'var(--accent)' : 'var(--border)'}`,
              }}
            >
              <BookOpen className="w-3.5 h-3.5" />
              L2–L4 分目原话精讲 &amp; 挖空验收（{activeNodeIdx + 1}/{chapter.knowledge_nodes.length}）
            </button>
          </div>

          <button
            type="button"
            onClick={handlePinHere}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 transition-colors"
            style={{
              backgroundColor: isCurrentBookmarked ? 'var(--success-soft)' : 'var(--bg-surface)',
              color: isCurrentBookmarked ? 'var(--success)' : 'var(--accent)',
              border: `1px solid ${isCurrentBookmarked ? 'var(--success)' : 'var(--accent)'}`,
            }}
            title="把当前章/目记为上次学习位置，下次一键直达"
          >
            {isCurrentBookmarked ? (
              <>
                <BookmarkCheck className="w-3.5 h-3.5" />
                已标记：上次停在这里
              </>
            ) : (
              <>
                <Bookmark className="w-3.5 h-3.5" />
                标记学到这里
              </>
            )}
          </button>
        </div>
      </header>

      {/* ================= VIEW 1: MACRO OVERVIEW ================= */}
      {viewMode === 'overview' && (
        <div className="space-y-6">
          {/* Chapter Thesis Lines */}
          <section
            className="rounded-xl p-5 space-y-3"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}
          >
            <div className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--ink)' }}>
              <Sparkles className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              一、本章宏观逻辑脉络（先懂“为什么这样排章节”，再记细节）
            </div>
            <div className="space-y-2">
              {chapter.overview.chapter_thesis_lines.map((line, i) => (
                <div
                  key={i}
                  className="rounded-lg px-3.5 py-2.5 text-sm leading-relaxed flex items-start gap-2.5"
                  style={{ backgroundColor: 'var(--bg-paper)', border: '1px solid var(--border)' }}
                >
                  <span
                    className="w-5 h-5 rounded-full text-xs font-bold flex items-center justify-center shrink-0 mt-0.5"
                    style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                  >
                    {i + 1}
                  </span>
                  <span style={{ color: 'var(--ink)' }}>{line}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Expandable Full-Chapter Mind Map */}
          <section className="space-y-2.5">
            <h2 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--ink)' }}>
              <Network className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              二、整章交互思维导图（章 → 节 → 目 → 核心支点）
            </h2>
            <MindMapCanvas root={fullChapterMindmap} onSelectNode={openNodeById} />
          </section>

          {/* Core Qualitative Judgments & Redlines */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--ink)' }}>
                <Scale className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                三、本章核心定性帽子 &amp; 防混淆红线（专克单选 / 判断 / 填空）
              </h2>
              <button
                type="button"
                onClick={() => {
                  setHideDirHats((h) => !h);
                  setRevealedDirIds({});
                }}
                className="px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                style={{
                  backgroundColor: hideDirHats ? 'var(--accent)' : 'var(--bg-surface)',
                  color: hideDirHats ? '#FFFFFF' : 'var(--ink)',
                  border: `1px solid ${hideDirHats ? 'var(--accent)' : 'var(--border)'}`,
                }}
              >
                {hideDirHats ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                {hideDirHats ? '已开启背诵遮罩（点卡片翻开）' : '遮住定性帽子自测'}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {chapter.overview.directory_judgments.map((dj) => {
                const isRevealed = !hideDirHats || !!revealedDirIds[dj.id];
                return (
                  <div
                    key={dj.id}
                    onClick={() =>
                      hideDirHats &&
                      setRevealedDirIds((prev) => ({ ...prev, [dj.id]: !prev[dj.id] }))
                    }
                    className={`rounded-xl p-4 space-y-2.5 ${hideDirHats ? 'cursor-pointer' : ''}`}
                    style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm" style={{ color: 'var(--ink)' }}>
                        {dj.subject}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openNodeById(dj.node_id);
                        }}
                        className="text-[11px] px-2 py-0.5 rounded cursor-pointer"
                        style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--ink-muted)' }}
                      >
                        {dj.page_ref} →
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {dj.hats.map((hat, idx) => (
                        <span
                          key={idx}
                          className="text-xs px-2.5 py-1 rounded-md font-semibold transition-all"
                          style={{
                            backgroundColor: isRevealed ? 'var(--accent-soft)' : 'var(--border)',
                            color: isRevealed ? 'var(--accent)' : 'transparent',
                            userSelect: isRevealed ? 'auto' : 'none',
                          }}
                        >
                          {hat}
                        </span>
                      ))}
                    </div>

                    {isRevealed && (
                      <div className="text-xs space-y-1 pt-1" style={{ borderTop: '1px dashed var(--border)' }}>
                        <div style={{ color: 'var(--success)' }}>✓ 抓手：{dj.remember}</div>
                        <div style={{ color: 'var(--danger)' }}>✗ 防雷：{dj.dont_confuse}</div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <div className="flex justify-center pt-2">
            <button
              type="button"
              onClick={() => {
                setActiveNodeIdx(0);
                setViewMode('node');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white cursor-pointer inline-flex items-center gap-2"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              进入第一目原话精讲
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ================= VIEW 2: NODE DEEP STUDY ================= */}
      {viewMode === 'node' && activeNode && (
        <div className="space-y-6">
          {/* Subsection Horizontal Pill Navigator */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {chapter.knowledge_nodes.map((n, idx) => {
              const isCurrent = idx === activeNodeIdx;
              const isMastered = n.study_state.cloze_mastered === 2;
              return (
                <button
                  key={n.node_id}
                  type="button"
                  onClick={() => {
                    setActiveNodeIdx(idx);
                    setDrillTab(null);
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium shrink-0 cursor-pointer inline-flex items-center gap-1.5"
                  style={{
                    backgroundColor: isCurrent ? 'var(--accent)' : 'var(--bg-surface)',
                    color: isCurrent ? '#FFFFFF' : 'var(--ink-secondary)',
                    border: `1px solid ${isCurrent ? 'var(--accent)' : 'var(--border)'}`,
                  }}
                >
                  {isMastered && (
                    <CheckCircle2 className="w-3.5 h-3.5" style={{ color: isCurrent ? '#FFFFFF' : 'var(--success)' }} />
                  )}
                  {bookmark?.node_id === n.node_id && (
                    <Bookmark className="w-3 h-3" style={{ color: isCurrent ? '#FFFFFF' : 'var(--accent)' }} fill="currentColor" />
                  )}
                  <span>{n.subsection_title}</span>
                  {n.stats.weak > 0 && (
                    <span
                      className="px-1.5 rounded-full text-[10px] font-bold"
                      style={{
                        backgroundColor: isCurrent ? 'rgba(255,255,255,0.22)' : 'var(--danger-soft)',
                        color: isCurrent ? '#FFFFFF' : 'var(--danger)',
                      }}
                    >
                      错{n.stats.weak}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Node Title + Mastery Controls */}
          <section
            className="rounded-xl p-5 space-y-4"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}
          >
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
                  {activeNode.section_title} · {activeNode.pages}
                </div>
                <h2 className="text-xl font-bold" style={{ color: 'var(--ink)' }}>
                  {activeNode.subsection_title}
                </h2>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                  <strong style={{ color: 'var(--accent)' }}>本目逻辑定位：</strong>
                  {activeNode.logic_role}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setClozeMode((c) => !c)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                  style={{
                    backgroundColor: clozeMode ? 'var(--accent)' : 'var(--accent-soft)',
                    color: clozeMode ? '#FFFFFF' : 'var(--accent)',
                  }}
                >
                  {clozeMode ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  {clozeMode ? '挖空背诵模式（开）' : '一键原话挖空'}
                </button>

                {[
                  { lvl: 1, label: '模糊', activeBg: 'var(--amber-soft)', activeFg: 'var(--amber)' },
                  { lvl: 2, label: '已熟背', activeBg: 'var(--success-soft)', activeFg: 'var(--success)' },
                ].map((st) => {
                  const active = activeNode.study_state.cloze_mastered === st.lvl;
                  return (
                    <button
                      key={st.lvl}
                      type="button"
                      onClick={() => handleSetNodeMastery(activeNode, active ? 0 : st.lvl)}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                      style={{
                        backgroundColor: active ? st.activeBg : 'var(--bg-subtle)',
                        color: active ? st.activeFg : 'var(--ink-muted)',
                        border: `1px solid ${active ? st.activeFg : 'var(--border)'}`,
                      }}
                    >
                      {st.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sub Mind Map (Section-level relationship tree) */}
            <MindMapCanvas root={activeNode.sub_mindmap} compact />
          </section>

          {/* Verbatim Knowledge Points */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--ink)' }}>
                <BookOpen className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                本目 2023 教材原话精讲（逐点关系 + 零篡改原话）
              </h3>
              <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                共 {activeNode.knowledge_points.length} 个核心知识点
              </span>
            </div>

            {activeNode.knowledge_points.map((kp, idx) => {
              const pStyle = getPriorityStyle(kp.priority);
              const kpQs = questionsByKp[kp.kp_id] || [];
              const showFull = !!expandedFullPara[kp.kp_id];
              return (
                <article
                  key={kp.kp_id}
                  className="rounded-xl p-5 space-y-3.5"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    border: '1px solid var(--border)',
                    boxShadow: 'var(--shadow-card)',
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="text-xs font-bold tabular-nums px-2 py-0.5 rounded"
                        style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--ink-secondary)' }}
                      >
                        {idx + 1}
                      </span>
                      {kp.priority && (
                        <span
                          className="text-xs font-semibold px-2 py-0.5 rounded"
                          style={{ backgroundColor: pStyle.bg, color: pStyle.fg }}
                        >
                          {kp.priority}
                        </span>
                      )}
                      {kp.logic_step && (
                        <span
                          className="text-xs px-2 py-0.5 rounded"
                          style={{ backgroundColor: 'var(--logic-blue-soft)', color: 'var(--logic-blue)' }}
                        >
                          {kp.logic_step}
                        </span>
                      )}
                      <h4 className="font-bold text-[15.5px]" style={{ color: 'var(--ink)' }}>
                        {kp.kp_title}
                      </h4>
                    </div>
                    <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--ink-muted)' }}>
                      <span>{kp.textbook_loc}</span>
                      {kpQs.length > 0 && (
                        <span
                          className="px-2 py-0.5 rounded font-medium"
                          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                        >
                          关联 {kpQs.length} 题
                        </span>
                      )}
                    </div>
                  </div>

                  {kp.relation_note && (
                    <div
                      className="text-xs px-3 py-1.5 rounded-lg"
                      style={{ backgroundColor: 'var(--logic-blue-soft)', color: 'var(--logic-blue)' }}
                    >
                      <strong>知识点关系：</strong>
                      {kp.relation_note}
                    </div>
                  )}

                  {/* Key Points Bullets */}
                  {kp.key_points.length > 0 && (
                    <ul className="space-y-1.5 text-sm">
                      {kp.key_points.map((pt, pIdx) => (
                        <li key={pIdx} className="flex items-start gap-2 leading-relaxed">
                          {typeof pt === 'string' ? (
                            <span style={{ color: 'var(--ink-secondary)' }}>• {pt}</span>
                          ) : (
                            <>
                              <span
                                className="text-[11px] font-semibold px-1.5 py-0.5 rounded shrink-0 mt-0.5"
                                style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--accent)' }}
                              >
                                {pt.tag}
                              </span>
                              <span style={{ color: 'var(--ink)' }}>
                                <ClozeText text={pt.text} clozeMode={clozeMode} />
                              </span>
                            </>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}

                  {/* Verbatim Textbook Quote */}
                  <div
                    className="rounded-lg p-3.5 space-y-1.5"
                    style={{
                      backgroundColor: 'var(--bg-paper)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <div className="flex items-center justify-between text-[11px] font-semibold" style={{ color: 'var(--ink-muted)' }}>
                      <span>
                        2023 版教材原话{clozeMode ? '（点击高亮遮罩翻开核对）' : ''}
                      </span>
                      {kp.priority === '五选排比' && (
                        <span style={{ color: 'var(--amber)' }}>★ 高危五选不定项并列句，务必逐项记全</span>
                      )}
                    </div>
                    <p className="font-serif-quote text-[14.5px] leading-7" style={{ color: 'var(--ink)' }}>
                      <ClozeText text={kp.verbatim_quote} clozeMode={clozeMode} />
                    </p>
                    {kp.full_paragraph && (
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedFullPara((prev) => ({ ...prev, [kp.kp_id]: !prev[kp.kp_id] }))
                          }
                          className="text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                          style={{ color: 'var(--logic-blue)' }}
                        >
                          {showFull ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          {showFull ? '收起教材完整原段' : '展开教材完整原段溯源'}
                        </button>
                        {showFull && (
                          <p
                            className="mt-2 pt-2 text-xs font-serif-quote leading-relaxed whitespace-pre-line"
                            style={{ color: 'var(--ink-secondary)', borderTop: '1px dashed var(--border)' }}
                          >
                            {kp.full_paragraph}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </section>

          {/* Confusion Pairs Matrix */}
          {activeNode.confusion_pairs.length > 0 && (
            <section
              className="rounded-xl p-5 space-y-3"
              style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}
            >
              <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--danger)' }}>
                <AlertOctagon className="w-4 h-4" />
                本目考研级易混辨析矩阵（专防概念偷换与孪生混淆）
              </h3>
              <div className="space-y-2.5">
                {activeNode.confusion_pairs.map((cp, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg p-3.5 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs"
                    style={{ backgroundColor: 'var(--bg-paper)', border: '1px solid var(--border)' }}
                  >
                    <div className="md:col-span-2 font-semibold" style={{ color: 'var(--accent)' }}>
                      辨析维度：{cp.dimension}
                    </div>
                    <div className="rounded-md p-2.5 space-y-1" style={{ backgroundColor: 'var(--bg-surface)' }}>
                      <div className="font-bold text-sm" style={{ color: 'var(--ink)' }}>
                        {cp.left_term}
                      </div>
                      <div className="leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                        {cp.left_desc}
                      </div>
                    </div>
                    <div className="rounded-md p-2.5 space-y-1" style={{ backgroundColor: 'var(--bg-surface)' }}>
                      <div className="font-bold text-sm" style={{ color: 'var(--ink)' }}>
                        {cp.right_term}
                      </div>
                      <div className="leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                        {cp.right_desc}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Personal Note Box */}
          <section
            className="rounded-xl p-4 space-y-2"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}
          >
            <div className="flex items-center justify-between text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
              <span>本目个人复习笔记（实时存入 SQLite 数据库）</span>
              <button
                type="button"
                onClick={() => handleSaveNote(activeNode)}
                className="px-2.5 py-1 rounded text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                保存笔记
              </button>
            </div>
            <textarea
              rows={2}
              value={noteDraft[activeNode.node_id] ?? activeNode.study_state.user_note}
              onChange={(e) =>
                setNoteDraft((prev) => ({ ...prev, [activeNode.node_id]: e.target.value }))
              }
              placeholder="记下老师课上强调的口诀、你的易错点..."
              className="w-full rounded-lg p-2.5 text-sm outline-none resize-y"
              style={{
                backgroundColor: 'var(--bg-paper)',
                border: '1px solid var(--border)',
                color: 'var(--ink)',
              }}
            />
          </section>

          {/* Inline 4-Type Node Drill */}
          <section
            className="rounded-xl p-5 space-y-4"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-strong)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--ink)' }}>
                <ListChecks className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                本目即时四题型验收（共 {activeNodeQs.length} 题）
              </h3>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { key: 'single', label: `单选 (${singles.length})` },
                    { key: 'tf', label: `判断 (${tfs.length})` },
                    { key: 'blank', label: `填空 (${blanks.length})` },
                    { key: 'indefinite', label: `五选不定项 (${indefinites.length})` },
                  ] as const
                ).map((t) => {
                  const active = drillTab === t.key;
                  return (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setDrillTab(active ? null : t.key)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--accent)' : 'var(--bg-subtle)',
                        color: active ? '#FFFFFF' : 'var(--ink)',
                      }}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {drillTab === null ? (
              <div className="text-xs py-2" style={{ color: 'var(--ink-muted)' }}>
                点击上方任意题型按钮，立即在本页做完本目对应的验收题；做错的题将自动进入错题歼灭池。
              </div>
            ) : activeDrillList.length === 0 ? (
              <div className="text-xs py-2" style={{ color: 'var(--ink-muted)' }}>
                本目暂无该题型题目，可切换其他题型或点击顶部“本章四题型全刷”。
              </div>
            ) : (
              <div className="space-y-4">
                {activeDrillList.map((q, i) => (
                  <QuestionCard
                    key={q.id}
                    question={q}
                    indexLabel={`#${i + 1}`}
                    mode="study"
                    onProgressUpdated={onProgressUpdated}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Prev / Next Node Footer */}
          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              disabled={activeNodeIdx === 0}
              onClick={() => {
                setActiveNodeIdx((i) => Math.max(0, i - 1));
                setDrillTab(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-40 inline-flex items-center gap-1.5"
              style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)', color: 'var(--ink)' }}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              上一目
            </button>
            <button
              type="button"
              onClick={() => setViewMode('overview')}
              className="px-3 py-2 rounded-lg text-xs font-medium cursor-pointer"
              style={{ color: 'var(--ink-muted)' }}
            >
              返回本章宏观导图
            </button>
            <button
              type="button"
              disabled={activeNodeIdx >= chapter.knowledge_nodes.length - 1}
              onClick={() => {
                setActiveNodeIdx((i) => Math.min(chapter.knowledge_nodes.length - 1, i + 1));
                setDrillTab(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-white cursor-pointer disabled:opacity-40 inline-flex items-center gap-1.5"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              下一目
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
