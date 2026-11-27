import type { ReactNode } from 'react';

// Markdown mínimo e seguro: negrito, itálico, código e listas.
// Nunca usa HTML do modelo; todo texto vira nós React (escapados).
function inline(texto: string): ReactNode[] {
  const partes = texto.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g).filter(Boolean);
  return partes.map((parte, i) => {
    if (parte.startsWith('**') && parte.endsWith('**')) {
      return <strong key={i}>{parte.slice(2, -2)}</strong>;
    }
    if (parte.startsWith('`') && parte.endsWith('`')) {
      return <code key={i} className='rounded bg-background-tertiary-default px-1 py-0.5 text-[0.9em]'>{parte.slice(1, -1)}</code>;
    }
    if (parte.startsWith('*') && parte.endsWith('*') && parte.length > 2) {
      return <em key={i}>{parte.slice(1, -1)}</em>;
    }
    return <span key={i}>{parte}</span>;
  });
}

export function TextoRico({ texto }: { texto: string }) {
  const linhas = texto.replace(/\r\n/g, '\n').split('\n');
  const blocos: ReactNode[] = [];
  let lista: { tipo: 'ul' | 'ol'; itens: string[] } | null = null;

  const fecharLista = () => {
    if (!lista) return;
    const itens = lista.itens.map((item, i) => <li key={i}>{inline(item)}</li>);
    blocos.push(
      lista.tipo === 'ul'
        ? <ul key={`l${blocos.length}`} className='list-disc space-y-1 ps-5'>{itens}</ul>
        : <ol key={`l${blocos.length}`} className='list-decimal space-y-1 ps-5'>{itens}</ol>,
    );
    lista = null;
  };

  for (const linha of linhas) {
    const marcador = linha.match(/^\s*(?:[-*•]|\d+\.)\s+(.*)$/);
    if (marcador) {
      const tipo = /^\s*\d+\./.test(linha) ? 'ol' : 'ul';
      if (lista && lista.tipo !== tipo) fecharLista();
      if (!lista) lista = { tipo, itens: [] };
      lista.itens.push(marcador[1]);
      continue;
    }
    fecharLista();
    if (linha.trim()) blocos.push(<p key={`p${blocos.length}`}>{inline(linha)}</p>);
    else blocos.push(<span key={`b${blocos.length}`} className='block h-1' />);
  }
  fecharLista();

  return <div className='space-y-1.5'>{blocos}</div>;
}
