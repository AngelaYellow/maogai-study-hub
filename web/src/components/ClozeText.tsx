import { useEffect, useState } from 'react';

interface ClozeTextProps {
  text: string;
  clozeMode: boolean;
  forceRevealAll?: boolean;
}

export function ClozeText({ text, clozeMode, forceRevealAll = false }: ClozeTextProps) {
  const [revealedIdx, setRevealedIdx] = useState<Record<number, boolean>>({});
  const parts = text.split(/(\{\{.+?\}\})/g);

  useEffect(() => {
    setRevealedIdx({});
  }, [clozeMode, text]);

  return (
    <span>
      {parts.map((part, idx) => {
        const match = part.match(/^\{\{(.+?)\}\}$/);
        if (!match) {
          return <span key={idx}>{part}</span>;
        }
        const keyword = match[1];
        if (!clozeMode) {
          return (
            <strong
              key={idx}
              style={{
                color: 'var(--highlight-red)',
                fontWeight: 700,
              }}
            >
              {keyword}
            </strong>
          );
        }
        const isShown = forceRevealAll || !!revealedIdx[idx];
        return (
          <button
            key={idx}
            type="button"
            onClick={() =>
              setRevealedIdx((prev) => ({ ...prev, [idx]: !prev[idx] }))
            }
            className={isShown ? 'cloze-revealed' : 'cloze-blank'}
            style={
              isShown
                ? {
                    backgroundColor: 'var(--danger-soft)',
                    color: 'var(--highlight-red)',
                    fontWeight: 700,
                  }
                : undefined
            }
            title={isShown ? '点击重新遮盖' : '点击翻开核对教材原话'}
          >
            {keyword}
          </button>
        );
      })}
    </span>
  );
}
