import { useState } from 'react';
import { Flame, Layers, Navigation, PlayCircle } from 'lucide-react';
import type { CrossTopicsResponse, StudyQuestion } from '../types';
import type { FullBankResponse } from '../lib/api';
import { getTypeLabel } from '../lib/grading';

interface WeaknessTopicsViewProps {
  fullBank: FullBankResponse | null;
  topics: CrossTopicsResponse | null;
  initialTab?: 'weakness' | 'topics';
  onStartWeakDrill: () => void;
  onJumpToNode: (chapterId: string, nodeId: string) => void;
}

export function WeaknessTopicsView({
  fullBank,
  topics,
  initialTab = 'weakness',
  onStartWeakDrill,
  onJumpToNode,
}: WeaknessTopicsViewProps) {
  const [subTab, setSubTab] = useState<'weakness' | 'topics'>(initialTab);
  const [activeTopicId, setActiveTopicId] = useState<string>(topics?.topics[0]?.id || '');

  const weakQuestions: StudyQuestion[] = (fullBank?.questions || []).filter(
    (q) => q.progress.status === 'weak'
  );

  const selectedTopic =
    topics?.topics.find((t) => t.id === activeTopicId) || topics?.topics[0] || null;

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-16">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4" style={{ borderBottom: '1px solid var(--border)' }}>
        <div className="space-y-1">
          <h1 className="text-2xl font-bold" style={{ color: 'var(--ink)' }}>
            错题歼灭站 &amp; 全书横向专题总表
          </h1>
          <p className="text-sm" style={{ color: 'var(--ink-secondary)' }}>
            所有做错的题自动沉淀在此，连续答对 2 次才会彻底消错；横向专题表帮你打通跨章易混考点。
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('weakness')}
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
            style={{
              backgroundColor: subTab === 'weakness' ? 'var(--accent)' : 'var(--bg-surface)',
              color: subTab === 'weakness' ? '#FFFFFF' : 'var(--ink-secondary)',
              border: `1px solid ${subTab === 'weakness' ? 'var(--accent)' : 'var(--border)'}`,
            }}
          >
            <Flame className="w-3.5 h-3.5" />
            错题歼灭（{weakQuestions.length}）
          </button>
          <button
            type="button"
            onClick={() => setSubTab('topics')}
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
            style={{
              backgroundColor: subTab === 'topics' ? 'var(--accent)' : 'var(--bg-surface)',
              color: subTab === 'topics' ? '#FFFFFF' : 'var(--ink-secondary)',
              border: `1px solid ${subTab === 'topics' ? 'var(--accent)' : 'var(--border)'}`,
            }}
          >
            <Layers className="w-3.5 h-3.5" />
            横向专题总表（{topics?.topics.length || 0}）
          </button>
        </div>
      </header>

      {subTab === 'weakness' && (
        <div className="space-y-4">
          {weakQuestions.length === 0 ? (
            <div
              className="rounded-xl p-10 text-center space-y-2"
              style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}
            >
              <div className="font-bold text-base" style={{ color: 'var(--success)' }}>
                当前错题池已清空！
              </div>
              <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                去“专注刷题”或“模拟考场”做题，任何错漏都会实时同步到这里。
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                  共 {weakQuestions.length} 道待歼灭错题（连对 2 次自动移出）
                </div>
                <button
                  type="button"
                  onClick={onStartWeakDrill}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-white cursor-pointer inline-flex items-center gap-1.5"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <PlayCircle className="w-3.5 h-3.5" />
                  一键集中刷完所有错题
                </button>
              </div>

              <div className="space-y-3">
                {weakQuestions.map((q) => (
                  <div
                    key={q.id}
                    className="rounded-xl p-4 space-y-2"
                    style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="px-2 py-0.5 rounded font-semibold"
                          style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
                        >
                          错 {q.progress.wrong_count} 次 · 连对 {q.progress.streak}/2
                        </span>
                        <span
                          className="px-2 py-0.5 rounded font-medium"
                          style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--ink-secondary)' }}
                        >
                          {getTypeLabel(q.type)}
                        </span>
                        <span style={{ color: 'var(--ink-muted)' }}>
                          {fullBank?.node_titles[q.node_id] || q.chapter_id}
                        </span>
                      </div>
                      {q.node_id && (
                        <button
                          type="button"
                          onClick={() => onJumpToNode(q.chapter_id, q.node_id)}
                          className="px-2.5 py-1 rounded text-xs font-medium cursor-pointer inline-flex items-center gap-1"
                          style={{ backgroundColor: 'var(--bg-paper)', border: '1px solid var(--border)', color: 'var(--ink-secondary)' }}
                        >
                          <Navigation className="w-3 h-3" />
                          回导图精讲
                        </button>
                      )}
                    </div>
                    <div className="text-sm font-medium" style={{ color: 'var(--ink)' }}>
                      {q.stem}
                    </div>
                    <div className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                      <strong style={{ color: 'var(--success)' }}>
                        标答：{q.type === 'tf' ? (q.answer === 'T' ? '正确' : '错误') : q.answer}
                      </strong>
                      {' ｜ '}上次作答：{q.progress.last_user_answer || '—'}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {subTab === 'topics' && topics && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {topics.topics.map((t) => {
              const active = selectedTopic?.id === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTopicId(t.id)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface)',
                    color: active ? '#FFFFFF' : 'var(--ink-secondary)',
                    border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
                  }}
                >
                  {t.title}
                </button>
              );
            })}
          </div>

          {selectedTopic && (
            <div
              className="rounded-xl overflow-hidden"
              style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}
            >
              <div className="p-4 space-y-1" style={{ backgroundColor: 'var(--bg-subtle)', borderBottom: '1px solid var(--border)' }}>
                <div className="flex items-center gap-2">
                  <span
                    className="text-[11px] font-semibold px-2 py-0.5 rounded"
                    style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                  >
                    {selectedTopic.tag}
                  </span>
                  <h2 className="font-bold text-base" style={{ color: 'var(--ink)' }}>
                    {selectedTopic.title}
                  </h2>
                </div>
                <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                  {selectedTopic.subtitle}
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr style={{ backgroundColor: 'var(--bg-paper)', borderBottom: '1px solid var(--border)' }}>
                      {selectedTopic.columns.map((col, i) => (
                        <th key={i} className="px-4 py-2.5 font-bold" style={{ color: 'var(--ink)' }}>
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {selectedTopic.rows.map((row, rIdx) => (
                      <tr
                        key={rIdx}
                        style={{ borderBottom: '1px solid var(--border)' }}
                      >
                        {row.cells.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className="px-4 py-3 align-top leading-relaxed"
                            style={{
                              color: cIdx === 0 ? 'var(--ink)' : 'var(--ink-secondary)',
                              fontWeight: cIdx === 0 ? 600 : 400,
                            }}
                          >
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
