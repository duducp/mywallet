import type { ReactNode } from 'react';

// Markdown mínimo e seguro: negrito, itálico, código e listas.
// Nunca usa HTML do modelo; todo texto vira nós React (escapados).
function inline(text: string): ReactNode[] {
  const pieces = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g).filter(Boolean);
  return pieces.map((piece, i) => {
    if (piece.startsWith('**') && piece.endsWith('**')) {
      return <strong key={i}>{piece.slice(2, -2)}</strong>;
    }
    if (piece.startsWith('`') && piece.endsWith('`')) {
      return <code key={i} className='rounded bg-background-tertiary-default px-1 py-0.5 text-[0.9em]'>{piece.slice(1, -1)}</code>;
    }
    if (piece.startsWith('*') && piece.endsWith('*') && piece.length > 2) {
      return <em key={i}>{piece.slice(1, -1)}</em>;
    }
    return <span key={i}>{piece}</span>;
  });
}

export function RichText({ text }: { text: string }) {
  const rows = text.replace(/\r\n/g, '\n').split('\n');
  const blocks: ReactNode[] = [];
  let list: { kind: 'ul' | 'ol'; items: string[] } | null = null;

  const closeList = () => {
    if (!list) return;
    const items = list.items.map((item, i) => <li key={i}>{inline(item)}</li>);
    blocks.push(
      list.kind === 'ul'
        ? <ul key={`l${blocks.length}`} className='list-disc space-y-1 ps-5'>{items}</ul>
        : <ol key={`l${blocks.length}`} className='list-decimal space-y-1 ps-5'>{items}</ol>,
    );
    list = null;
  };

  for (const row of rows) {
    const marker = row.match(/^\s*(?:[-*•]|\d+\.)\s+(.*)$/);
    if (marker) {
      const kind = /^\s*\d+\./.test(row) ? 'ol' : 'ul';
      if (list && list.kind !== kind) closeList();
      if (!list) list = { kind, items: [] };
      list.items.push(marker[1]);
      continue;
    }
    closeList();
    if (row.trim()) blocks.push(<p key={`p${blocks.length}`}>{inline(row)}</p>);
    else blocks.push(<span key={`b${blocks.length}`} className='block h-1' />);
  }
  closeList();

  return <div className='space-y-1.5'>{blocks}</div>;
}
