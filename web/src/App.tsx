import { useCallback, useEffect, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  ClipboardCheck,
  CloudCheck,
  Download,
  Flame,
  History,
  LayoutDashboard,
  Moon,
  PlayCircle,
  Sun,
} from 'lucide-react';
import type {
  ChapterDetail,
  CrossTopicsResponse,
  OverviewResponse,
  QuestionProgress,
  StudyBookmark,
} from './types';
import {
  exportBackup,
  getChapterDetail,
  getFullBank,
  getOverview,
  getTopics,
  readLocalBookmark,
  saveBookmark,
  type FullBankResponse,
} from './lib/api';
import { DashboardView } from './pages/DashboardView';
import { ChapterStudyView } from './pages/ChapterStudyView';
import { PracticeView, type PracticeFilter, type PracticeScope } from './pages/PracticeView';
import { MockExamView } from './pages/MockExamView';
import { WeaknessTopicsView } from './pages/WeaknessTopicsView';

type AppTab = 'dashboard' | 'study' | 'practice' | 'exam' | 'weakness';

export default function App() {
  const [dark, setDark] = useState<boolean>(() => localStorage.getItem('maogai_theme') === 'dark');
  const [tab, setTab] = useState<AppTab>('dashboard');
  const [activeChapterId, setActiveChapterId] = useState('ch00');
  const [focusNodeId, setFocusNodeId] = useState<string | null>(null);
  const [bookmark, setBookmark] = useState<StudyBookmark | null>(() => readLocalBookmark());
  const [practiceFilter, setPracticeFilter] = useState<PracticeFilter>('all');
  const [practiceScope, setPracticeScope] = useState<PracticeScope>('chapter');
  const [weaknessInitialTab, setWeaknessInitialTab] = useState<'weakness' | 'topics'>('weakness');

  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [chapter, setChapter] = useState<ChapterDetail | null>(null);
  const [chapterCache, setChapterCache] = useState<Record<string, ChapterDetail>>({});
  const [fullBank, setFullBank] = useState<FullBankResponse | null>(null);
  const [topics, setTopics] = useState<CrossTopicsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [chapterSwitching, setChapterSwitching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    localStorage.setItem('maogai_theme', dark ? 'dark' : 'light');
  }, [dark]);

  // Initial fast boot: only block on overview + first chapter; load topics & fullBank lazily in background
  const loadInitial = useCallback(async (cid: string) => {
    setLoading(true);
    setError(null);
    try {
      const [ov, ch] = await Promise.all([getOverview(), getChapterDetail(cid)]);
      setOverview(ov);
      if (ov.bookmark) setBookmark(ov.bookmark);
      setChapter(ch);
      setChapterCache((prev) => ({ ...prev, [cid]: ch }));
      setLoading(false);

      // Non-blocking background prefetch of topics + fullBank
      getTopics().then(setTopics).catch(() => {});
      getFullBank().then(setFullBank).catch(() => {});
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载数据失败，请确认本地后端已启动（端口 8001）');
      setLoading(false);
    }
  }, []);

  // Fast chapter switch: show cached chapter instantly if available, never re-fetch fullBank/topics
  const loadChapterOnly = useCallback(async (cid: string) => {
    setChapterSwitching(true);
    try {
      const ch = await getChapterDetail(cid);
      setChapter(ch);
      setChapterCache((prev) => ({ ...prev, [cid]: ch }));
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载章节失败');
    } finally {
      setChapterSwitching(false);
    }
  }, []);

  useEffect(() => {
    if (!overview) {
      loadInitial(activeChapterId);
    } else {
      const cached = chapterCache[activeChapterId];
      if (cached) {
        setChapter(cached);
        // Silent background refresh to keep progress fresh without showing skeleton
        getChapterDetail(activeChapterId)
          .then((fresh) => {
            setChapter((cur) => (cur?.chapter_id === activeChapterId ? fresh : cur));
            setChapterCache((prev) => ({ ...prev, [activeChapterId]: fresh }));
          })
          .catch(() => {});
      } else {
        loadChapterOnly(activeChapterId);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeChapterId]);

  const loadData = useCallback(
    async (cid: string) => {
      await loadInitial(cid);
    },
    [loadInitial]
  );

  const handleProgressUpdated = (qId: string, progress: QuestionProgress) => {
    setChapter((prev) => {
      if (!prev) return prev;
      const updatedQs = prev.questions.map((q) => (q.id === qId ? { ...q, progress } : q));
      const updatedNodes = prev.knowledge_nodes.map((n) => {
        const nqs = updatedQs.filter((q) => q.node_id === n.node_id);
        return {
          ...n,
          stats: {
            ...n.stats,
            weak: nqs.filter((x) => x.progress.status === 'weak').length,
            learning: nqs.filter((x) => x.progress.status === 'learning').length,
            mastered: nqs.filter((x) => x.progress.status === 'mastered').length,
          },
        };
      });
      return { ...prev, questions: updatedQs, knowledge_nodes: updatedNodes };
    });
    setFullBank((prev) =>
      prev
        ? {
            ...prev,
            questions: prev.questions.map((q) => (q.id === qId ? { ...q, progress } : q)),
          }
        : prev
    );
    getOverview().then(setOverview).catch(() => {});
  };

  const handleNodeStateUpdated = (nodeId: string, clozeMastered: number, userNote: string) => {
    setChapter((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        knowledge_nodes: prev.knowledge_nodes.map((n) =>
          n.node_id === nodeId
            ? { ...n, study_state: { ...n.study_state, cloze_mastered: clozeMastered, user_note: userNote } }
            : n
        ),
      };
    });
  };

  const handleSaveBookmark = useCallback(
    async (payload: {
      tab: 'study' | 'practice';
      chapter_id: string;
      chapter_title: string;
      view_mode: 'overview' | 'node';
      node_id: string;
      node_title: string;
    }) => {
      const saved = await saveBookmark(payload);
      setBookmark(saved);
    },
    []
  );

  const handleResumeBookmark = useCallback(() => {
    if (!bookmark) return;
    setActiveChapterId(bookmark.chapter_id);
    setFocusNodeId(bookmark.view_mode === 'node' && bookmark.node_id ? bookmark.node_id : null);
    setTab(bookmark.tab === 'practice' ? 'practice' : 'study');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [bookmark]);

  const handleDownloadBackup = async () => {
    try {
      const data = await exportBackup();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `maogai_progress_backup_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  };

  const navItems: { key: AppTab; label: string; icon: typeof BookOpen }[] = [
    { key: 'dashboard', label: '全景总览', icon: LayoutDashboard },
    { key: 'study', label: '图谱精学', icon: BookOpen },
    { key: 'practice', label: '四题刷题', icon: PlayCircle },
    { key: 'exam', label: '模拟考场', icon: ClipboardCheck },
    { key: 'weakness', label: '错题专题', icon: Flame },
  ];

  return (
    <div className="min-h-screen flex flex-col md:flex-row" style={{ backgroundColor: 'var(--bg-paper)' }}>
      {/* Desktop Left Sidebar */}
      <aside
        className="hidden md:flex md:w-64 shrink-0 flex-col justify-between sticky top-0 h-screen overflow-y-auto p-4"
        style={{ backgroundColor: 'var(--bg-sidebar)', borderRight: '1px solid var(--border)' }}
      >
        <div className="space-y-5">
          <div className="px-2 pt-1">
            <div className="text-base font-bold tracking-tight" style={{ color: 'var(--ink)' }}>
              毛概 2023 满分知识库
            </div>
            <div className="text-xs mt-0.5 flex items-center gap-1" style={{ color: 'var(--success)' }}>
              <CloudCheck className="w-3.5 h-3.5" strokeWidth={1.75} />
              SQLite 实时同步已连接
            </div>
          </div>

          {bookmark && (
            <button
              type="button"
              onClick={handleResumeBookmark}
              className="w-full text-left px-3 py-2 rounded-lg text-xs cursor-pointer transition-colors space-y-0.5"
              style={{
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-strong)',
                color: 'var(--ink)',
              }}
              title="一键回到上次标记的学习位置"
            >
              <div className="flex items-center justify-between gap-1 font-semibold" style={{ color: 'var(--accent)' }}>
                <span className="inline-flex items-center gap-1">
                  <History className="w-3.5 h-3.5" />
                  回到上次学习
                </span>
                <span>→</span>
              </div>
              <div className="truncate text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                {bookmark.chapter_title}
                {bookmark.node_title ? ` · ${bookmark.node_title}` : ''}
              </div>
            </button>
          )}

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setTab(item.key)}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                    color: active ? 'var(--accent)' : 'var(--ink-secondary)',
                  }}
                >
                  <Icon className="w-4 h-4" strokeWidth={1.75} />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* 10 Chapters Quick Navigator */}
          {overview && (
            <div className="space-y-1.5 pt-2" style={{ borderTop: '1px solid var(--border)' }}>
              <div className="px-2 text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
                全书 10 单元导航
              </div>
              <div className="space-y-0.5 max-h-[44vh] overflow-y-auto pr-1">
                {overview.chapters.map((ch) => {
                  const isActive = ch.id === activeChapterId;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      disabled={!ch.structured_ready}
                      onClick={() => {
                        setActiveChapterId(ch.id);
                        setFocusNodeId(null);
                        setTab('study');
                      }}
                      className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-xs text-left cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                      style={{
                        backgroundColor: isActive && ch.structured_ready ? 'var(--bg-surface)' : 'transparent',
                        color: isActive ? 'var(--accent)' : 'var(--ink-secondary)',
                        fontWeight: isActive ? 600 : 400,
                      }}
                    >
                      <span className="truncate">
                        {ch.short} {ch.title}
                      </span>
                      <span className="inline-flex items-center gap-1 shrink-0">
                        {bookmark?.chapter_id === ch.id && (
                          <Bookmark className="w-3 h-3" style={{ color: 'var(--accent)' }} fill="currentColor" />
                        )}
                        {ch.structured_ready && (
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: ch.weak_count > 0 ? 'var(--danger)' : 'var(--success)' }}
                          />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="pt-3 flex items-center justify-between px-2" style={{ borderTop: '1px solid var(--border)' }}>
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="text-xs inline-flex items-center gap-1 cursor-pointer hover:underline"
            style={{ color: 'var(--ink-muted)' }}
            title="导出进度 JSON 备份"
          >
            <Download className="w-3.5 h-3.5" />
            备份进度
          </button>
          <button
            type="button"
            onClick={() => setDark((d) => !d)}
            className="p-1.5 rounded-lg cursor-pointer"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)', color: 'var(--ink)' }}
            aria-label="切换明暗主题"
          >
            {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header
        className="md:hidden sticky top-0 z-30 px-4 py-3 flex items-center justify-between gap-2"
        style={{ backgroundColor: 'var(--bg-sidebar)', borderBottom: '1px solid var(--border)' }}
      >
        <div className="font-bold text-sm truncate" style={{ color: 'var(--ink)' }}>
          毛概 2023 满分知识库
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {bookmark && (
            <button
              type="button"
              onClick={handleResumeBookmark}
              className="px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <History className="w-3.5 h-3.5" />
              回到上次
            </button>
          )}
          <button
            type="button"
            onClick={() => setDark((d) => !d)}
            className="p-1.5 rounded-lg cursor-pointer"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)', color: 'var(--ink)' }}
            aria-label="切换主题"
          >
            {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8 pb-24 md:pb-10 overflow-x-hidden relative">
        {chapterSwitching && (
          <div
            className="fixed top-0 left-0 right-0 h-0.5 z-50 animate-pulse"
            style={{ backgroundColor: 'var(--accent)' }}
          />
        )}
        {loading && (
          <div className="max-w-3xl mx-auto space-y-4 py-8">
            <div className="h-7 w-56 rounded-lg animate-pulse" style={{ backgroundColor: 'var(--border)' }} />
            <div className="h-32 w-full rounded-xl animate-pulse" style={{ backgroundColor: 'var(--bg-subtle)' }} />
            <div className="h-48 w-full rounded-xl animate-pulse" style={{ backgroundColor: 'var(--bg-subtle)' }} />
          </div>
        )}

        {!loading && error && (
          <div
            className="max-w-xl mx-auto rounded-xl p-6 space-y-3 text-sm"
            style={{ backgroundColor: 'var(--danger-soft)', border: '1px solid var(--danger)', color: 'var(--danger)' }}
          >
            <div className="font-semibold">连接后端服务失败</div>
            <div>{error}</div>
            <button
              type="button"
              onClick={() => loadData(activeChapterId)}
              className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-white cursor-pointer"
              style={{ backgroundColor: 'var(--danger)' }}
            >
              重新连接
            </button>
          </div>
        )}

        {!loading && !error && overview && chapter && (
          <>
            {tab === 'dashboard' && (
              <DashboardView
                overview={overview}
                bookmark={bookmark}
                onResumeBookmark={handleResumeBookmark}
                onOpenChapter={(cid) => {
                  setActiveChapterId(cid);
                  setFocusNodeId(null);
                  setTab('study');
                }}
                onStartWeaknessDrill={() => {
                  setPracticeScope('all_chapters');
                  setPracticeFilter('weak');
                  setTab('practice');
                }}
                onStartMockExam={() => setTab('exam')}
                onOpenTopics={() => {
                  setWeaknessInitialTab('topics');
                  setTab('weakness');
                }}
              />
            )}

            {tab === 'study' && (
              <ChapterStudyView
                key={`${chapter.chapter_id}-${focusNodeId || 'ov'}`}
                chapter={chapter}
                focusNodeId={focusNodeId}
                bookmark={bookmark}
                onSaveBookmark={handleSaveBookmark}
                onStartChapterPractice={(f = 'all') => {
                  setPracticeScope('chapter');
                  setPracticeFilter(f);
                  setTab('practice');
                }}
                onStartMockExam={() => setTab('exam')}
                onProgressUpdated={handleProgressUpdated}
                onNodeStateUpdated={handleNodeStateUpdated}
              />
            )}

            {tab === 'practice' && (
              <PracticeView
                chapter={chapter}
                fullBank={fullBank}
                initialFilter={practiceFilter}
                initialScope={practiceScope}
                onProgressUpdated={handleProgressUpdated}
                onJumpToNode={(cid, nid) => {
                  setActiveChapterId(cid);
                  setFocusNodeId(nid);
                  setTab('study');
                }}
                onBackToStudy={() => setTab('study')}
              />
            )}

            {tab === 'exam' && (
              <MockExamView
                chapter={chapter}
                fullBank={fullBank}
                onExamCompleted={() => loadData(activeChapterId)}
              />
            )}

            {tab === 'weakness' && (
              <WeaknessTopicsView
                fullBank={fullBank}
                topics={topics}
                initialTab={weaknessInitialTab}
                onStartWeakDrill={() => {
                  setPracticeScope('all_chapters');
                  setPracticeFilter('weak');
                  setTab('practice');
                }}
                onJumpToNode={(cid, nid) => {
                  setActiveChapterId(cid);
                  setFocusNodeId(nid);
                  setTab('study');
                }}
              />
            )}
          </>
        )}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 grid grid-cols-5 h-14"
        style={{ backgroundColor: 'var(--bg-surface)', borderTop: '1px solid var(--border)' }}
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className="flex flex-col items-center justify-center gap-0.5 text-[11px] cursor-pointer"
              style={{ color: active ? 'var(--accent)' : 'var(--ink-muted)', fontWeight: active ? 600 : 400 }}
            >
              <Icon className="w-4 h-4" strokeWidth={1.75} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
