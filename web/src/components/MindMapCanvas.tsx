import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronRight, ChevronsDownUp, ChevronsUpDown, Maximize2, Minus, Plus, RotateCcw } from 'lucide-react';

export interface MindMapBranch {
  id?: string;
  label: string;
  sublabel?: string;
  badge?: string;
  nodeId?: string;
  chapterId?: string;
  weakCount?: number;
  mastered?: boolean;
  disabled?: boolean;
  children?: MindMapBranch[];
}

interface MindMapCanvasProps {
  root: MindMapBranch;
  onSelectNode?: (id: string) => void;
  activeNodeId?: string;
  compact?: boolean;
  hintText?: string;
  defaultCollapseDepth?: number;
}

const LEVEL_STYLES: Record<
  number,
  { bg: string; border: string; text: string; fontWeight: number; fontSize: string }
> = {
  0: {
    bg: 'var(--accent)',
    border: 'var(--accent)',
    text: '#FFFFFF',
    fontWeight: 700,
    fontSize: '13.5px',
  },
  1: {
    bg: 'var(--accent-soft)',
    border: 'var(--accent)',
    text: 'var(--accent)',
    fontWeight: 600,
    fontSize: '12.5px',
  },
  2: {
    bg: 'var(--bg-surface)',
    border: 'var(--border-strong)',
    text: 'var(--ink)',
    fontWeight: 500,
    fontSize: '12px',
  },
  3: {
    bg: 'var(--bg-paper)',
    border: 'var(--border)',
    text: 'var(--ink-secondary)',
    fontWeight: 400,
    fontSize: '11.5px',
  },
};

const BADGE_COLORS: Record<string, { bg: string; fg: string }> = {
  定性: { bg: 'var(--danger-soft)', fg: 'var(--highlight-red)' },
  高频: { bg: 'var(--danger-soft)', fg: 'var(--highlight-red)' },
  雷区: { bg: 'var(--danger-soft)', fg: 'var(--highlight-red)' },
  排比: { bg: 'var(--amber-soft)', fg: 'var(--amber)' },
  五选: { bg: 'var(--amber-soft)', fg: 'var(--amber)' },
  时间: { bg: 'var(--amber-soft)', fg: 'var(--amber)' },
  依据: { bg: 'var(--logic-blue-soft)', fg: 'var(--logic-blue)' },
  为什么: { bg: 'var(--logic-blue-soft)', fg: 'var(--logic-blue)' },
  总纲: { bg: 'var(--accent-soft)', fg: 'var(--accent)' },
  是什么: { bg: 'var(--accent-soft)', fg: 'var(--accent)' },
  内容: { bg: 'var(--accent-soft)', fg: 'var(--accent)' },
  怎么做: { bg: 'var(--success-soft)', fg: 'var(--success)' },
  道路: { bg: 'var(--success-soft)', fg: 'var(--success)' },
  法宝: { bg: 'var(--success-soft)', fg: 'var(--success)' },
  地位: { bg: 'var(--success-soft)', fg: 'var(--success)' },
  对比: { bg: 'var(--logic-blue-soft)', fg: 'var(--logic-blue)' },
  关系: { bg: 'var(--logic-blue-soft)', fg: 'var(--logic-blue)' },
  条件: { bg: 'var(--amber-soft)', fg: 'var(--amber)' },
  上半部: { bg: 'var(--accent-soft)', fg: 'var(--accent)' },
  下半部: { bg: 'var(--logic-blue-soft)', fg: 'var(--logic-blue)' },
  已开放: { bg: 'var(--success-soft)', fg: 'var(--success)' },
};

function collectAllKeys(
  node: MindMapBranch,
  pathKey: string,
  depth: number,
  minDepth: number,
  out: Record<string, boolean>
) {
  if (node.children && node.children.length > 0) {
    if (depth >= minDepth) {
      out[pathKey] = true;
    }
    node.children.forEach((child, idx) => {
      collectAllKeys(child, `${pathKey}-${idx}`, depth + 1, minDepth, out);
    });
  }
}

function TreeBranch({
  node,
  depth,
  collapsedMap,
  onToggleCollapse,
  onSelectNode,
  activeNodeId,
  pathKey,
}: {
  node: MindMapBranch;
  depth: number;
  collapsedMap: Record<string, boolean>;
  onToggleCollapse: (key: string) => void;
  onSelectNode?: (id: string) => void;
  activeNodeId?: string;
  pathKey: string;
}) {
  const hasChildren = Boolean(node.children && node.children.length > 0);
  const isCollapsed = !!collapsedMap[pathKey];
  const st = LEVEL_STYLES[Math.min(depth, 3)];
  const targetId = node.nodeId || node.chapterId;
  const isActive = Boolean(targetId && targetId === activeNodeId);
  const badgeStyle = node.badge
    ? BADGE_COLORS[node.badge] || { bg: 'var(--bg-subtle)', fg: 'var(--ink-muted)' }
    : null;

  return (
    <div className="flex items-center">
      <div className="flex items-center shrink-0">
        <div
          onClick={() => {
            if (targetId && onSelectNode && !node.disabled) {
              onSelectNode(targetId);
            } else if (hasChildren) {
              onToggleCollapse(pathKey);
            }
          }}
          className={`rounded-lg px-2.5 py-1.5 transition-all select-none flex items-center gap-1.5 ${
            node.disabled
              ? 'opacity-50 cursor-default'
              : targetId && onSelectNode
              ? 'cursor-pointer hover:brightness-95'
              : hasChildren
              ? 'cursor-pointer'
              : ''
          }`}
          style={{
            backgroundColor: isActive ? 'var(--accent)' : st.bg,
            border: `1.5px solid ${isActive ? 'var(--accent)' : st.border}`,
            color: isActive ? '#FFFFFF' : st.text,
            fontWeight: st.fontWeight,
            fontSize: st.fontSize,
            maxWidth: depth === 0 ? '200px' : depth === 1 ? '225px' : depth === 2 ? '235px' : '270px',
            lineHeight: 1.38,
            boxShadow: depth <= 1 ? '0 1px 3px rgba(0,0,0,0.06)' : 'none',
          }}
        >
          {node.badge && badgeStyle && (
            <span
              className="text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0"
              style={{
                backgroundColor: isActive ? 'rgba(255,255,255,0.22)' : badgeStyle.bg,
                color: isActive ? '#FFFFFF' : badgeStyle.fg,
              }}
            >
              {node.badge}
            </span>
          )}
          <span className="whitespace-normal break-words">{node.label}</span>
          {node.sublabel && (
            <span className="text-[10px] tabular-nums shrink-0 opacity-75">
              {node.sublabel}
            </span>
          )}
          {typeof node.weakCount === 'number' && node.weakCount > 0 && (
            <span
              className="text-[10px] font-semibold px-1.5 rounded-full tabular-nums shrink-0"
              style={{
                backgroundColor: isActive ? '#FFFFFF' : 'var(--danger-soft)',
                color: 'var(--highlight-red)',
              }}
            >
              错{node.weakCount}
            </span>
          )}
        </div>

        {hasChildren && depth >= 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleCollapse(pathKey);
            }}
            className="w-4 h-4 -ml-2 z-10 rounded-full flex items-center justify-center text-[10px] cursor-pointer shrink-0"
            style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-strong)',
              color: 'var(--ink-muted)',
            }}
            title={isCollapsed ? '展开分支' : '收起分支'}
          >
            {isCollapsed ? '+' : '−'}
          </button>
        )}
      </div>

      {hasChildren && !isCollapsed && (
        <div className="flex items-center">
          <div
            className="w-4 shrink-0"
            style={{ height: '1.5px', backgroundColor: 'var(--branch-line)' }}
          />
          <div className="flex flex-col">
            {node.children!.map((child, idx) => {
              const total = node.children!.length;
              const isFirst = idx === 0;
              const isLast = idx === total - 1;
              const isOnly = total === 1;

              return (
                <div key={`${pathKey}-${idx}`} className="flex items-center relative py-1">
                  {!isOnly && (
                    <div
                      className="absolute left-0"
                      style={{
                        width: '1.5px',
                        backgroundColor: 'var(--branch-line)',
                        top: isFirst ? '50%' : 0,
                        bottom: isLast ? '50%' : 0,
                      }}
                    />
                  )}
                  <svg
                    width="18"
                    height="16"
                    viewBox="0 0 18 16"
                    className="shrink-0 overflow-visible"
                    aria-hidden="true"
                  >
                    <path
                      d={
                        isOnly
                          ? 'M 0 8 L 18 8'
                          : isFirst
                          ? 'M 0 13 Q 0 8, 7 8 L 18 8'
                          : isLast
                          ? 'M 0 3 Q 0 8, 7 8 L 18 8'
                          : 'M 0 8 L 18 8'
                      }
                      fill="none"
                      stroke="var(--branch-line)"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </svg>
                  <TreeBranch
                    node={child}
                    depth={depth + 1}
                    collapsedMap={collapsedMap}
                    onToggleCollapse={onToggleCollapse}
                    onSelectNode={onSelectNode}
                    activeNodeId={activeNodeId}
                    pathKey={`${pathKey}-${idx}`}
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function MindMapCanvas({
  root,
  onSelectNode,
  activeNodeId,
  compact = false,
  hintText,
  defaultCollapseDepth,
}: MindMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [autoFit, setAutoFit] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [scaledHeight, setScaledHeight] = useState<number | undefined>(undefined);
  const [collapsedMap, setCollapsedMap] = useState<Record<string, boolean>>(() => {
    if (typeof defaultCollapseDepth === 'number') {
      const init: Record<string, boolean> = {};
      collectAllKeys(root, 'root', 0, defaultCollapseDepth, init);
      return init;
    }
    return {};
  });

  const recomputeFit = useCallback(() => {
    const container = containerRef.current;
    const content = contentRef.current;
    if (!container || !content) return;
    const availW = container.clientWidth - (compact ? 32 : 40);
    const naturalW = content.scrollWidth;
    const naturalH = content.scrollHeight;
    if (naturalW <= 0 || availW <= 0) return;

    // On desktop (>= 768px) with autoFit enabled, fit entire tree cleanly without horizontal scroll
    let nextZoom = zoom;
    if (autoFit && window.innerWidth >= 768) {
      nextZoom = naturalW > availW ? Math.max(0.62, Number((availW / naturalW).toFixed(3))) : 1;
      setZoom(nextZoom);
    }
    setScaledHeight(Math.ceil(naturalH * nextZoom));
  }, [autoFit, compact, zoom]);

  useLayoutEffect(() => {
    recomputeFit();
  }, [root, collapsedMap, autoFit, recomputeFit]);

  useEffect(() => {
    const container = containerRef.current;
    const content = contentRef.current;
    if (!container || !content) return;
    const ro = new ResizeObserver(() => recomputeFit());
    ro.observe(container);
    ro.observe(content);
    return () => ro.disconnect();
  }, [recomputeFit]);

  const handleToggle = (key: string) => {
    setCollapsedMap((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const collapseToSections = () => {
    const map: Record<string, boolean> = {};
    collectAllKeys(root, 'root', 0, 2, map);
    setCollapsedMap(map);
  };

  const handleManualZoom = (delta: number) => {
    setAutoFit(false);
    setZoom((z) => {
      const next = Math.min(1.25, Math.max(0.55, Number((z + delta).toFixed(2))));
      const content = contentRef.current;
      if (content) setScaledHeight(Math.ceil(content.scrollHeight * next));
      return next;
    });
  };

  return (
    <div
      className="rounded-xl overflow-hidden"
      style={{
        backgroundColor: 'var(--bg-surface)',
        border: '1px solid var(--border)',
      }}
    >
      <div
        className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
        style={{
          backgroundColor: 'var(--bg-subtle)',
          borderBottom: '1px solid var(--border)',
          color: 'var(--ink-muted)',
        }}
      >
        <span className="inline-flex items-center gap-1">
          <ChevronRight className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
          {hintText ||
            (onSelectNode
              ? '点击节点直达对应精讲，点“+ / −”可逐层折叠展开思维导图'
              : '节内知识点关系图谱，点“+ / −”可逐层折叠展开')}
        </span>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setAutoFit((f) => !f)}
            className="px-2 py-0.5 rounded cursor-pointer hover:opacity-80 inline-flex items-center gap-1"
            style={{
              backgroundColor: autoFit ? 'var(--accent-soft)' : 'var(--bg-surface)',
              border: `1px solid ${autoFit ? 'var(--accent)' : 'var(--border)'}`,
              color: autoFit ? 'var(--accent)' : 'var(--ink-muted)',
            }}
            title="电脑端自动适配宽度，无需左右拖动"
          >
            <Maximize2 className="w-3 h-3" />
            <span>{autoFit ? '已适配全览' : '适配全览'}</span>
          </button>
          <button
            type="button"
            onClick={() => setCollapsedMap({})}
            className="px-2 py-0.5 rounded cursor-pointer hover:opacity-80 inline-flex items-center gap-1"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}
            title="全部展开"
          >
            <ChevronsUpDown className="w-3 h-3" />
            <span>展开</span>
          </button>
          <button
            type="button"
            onClick={collapseToSections}
            className="px-2 py-0.5 rounded cursor-pointer hover:opacity-80 inline-flex items-center gap-1"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}
            title="收起末级"
          >
            <ChevronsDownUp className="w-3 h-3" />
            <span>收起</span>
          </button>
          <button
            type="button"
            onClick={() => handleManualZoom(-0.1)}
            className="p-1 rounded cursor-pointer hover:opacity-80"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}
            title="缩小"
          >
            <Minus className="w-3 h-3" />
          </button>
          <span className="tabular-nums w-9 text-center">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            onClick={() => handleManualZoom(0.1)}
            className="p-1 rounded cursor-pointer hover:opacity-80"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}
            title="放大"
          >
            <Plus className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => {
              setAutoFit(true);
              setCollapsedMap({});
            }}
            className="p-1 rounded cursor-pointer hover:opacity-80 ml-0.5"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}
            title="重置视图"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
        </div>
      </div>

      <div ref={containerRef} className={`overflow-x-auto ${compact ? 'p-4' : 'p-5'}`}>
        <div
          style={{
            height: scaledHeight ? `${scaledHeight}px` : undefined,
            width: autoFit && typeof window !== 'undefined' && window.innerWidth >= 768 ? '100%' : 'max-content',
          }}
        >
          <div
            ref={contentRef}
            style={{
              transform: `scale(${zoom})`,
              transformOrigin: 'top left',
              width: 'max-content',
            }}
          >
            <TreeBranch
              node={root}
              depth={0}
              collapsedMap={collapsedMap}
              onToggleCollapse={handleToggle}
              onSelectNode={onSelectNode}
              activeNodeId={activeNodeId}
              pathKey="root"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
