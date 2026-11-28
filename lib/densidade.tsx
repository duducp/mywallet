'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type Densidade = 'padrao' | 'compacto' | 'enxuto';

export const CHAVE_DENSIDADE = 'mywallet:densidade';

export const DENSIDADES: { valor: Densidade; rotulo: string; descricao: string }[] = [
  { valor: 'padrao', rotulo: 'Padrão', descricao: 'Mais respiro entre cards, gráfico e seções.' },
  { valor: 'compacto', rotulo: 'Compacto', descricao: 'Menos espaçamento e gráfico mais baixo.' },
  { valor: 'enxuto', rotulo: 'Enxuto', descricao: 'Prioriza a quantidade de conteúdo visível.' },
];

function lerDensidade(): Densidade {
  if (typeof window === 'undefined') return 'padrao';
  try {
    const salvo = localStorage.getItem(CHAVE_DENSIDADE);
    return salvo === 'compacto' || salvo === 'enxuto' ? salvo : 'padrao';
  } catch {
    return 'padrao';
  }
}

type Contexto = {
  densidade: Densidade;
  definir: (densidade: Densidade) => void;
};

const Ctx = createContext<Contexto>({ densidade: 'padrao', definir: () => {} });

export function DensidadeProvider({ children }: { children: ReactNode }) {
  const [densidade, setDensidade] = useState<Densidade>('padrao');

  useEffect(() => {
    setDensidade(lerDensidade());
    const aoMudar = (e: StorageEvent) => {
      if (e.key === CHAVE_DENSIDADE || e.key === null) setDensidade(lerDensidade());
    };
    window.addEventListener('storage', aoMudar);
    return () => window.removeEventListener('storage', aoMudar);
  }, []);

  const definir = useCallback((proxima: Densidade) => {
    setDensidade(proxima);
    try {
      localStorage.setItem(CHAVE_DENSIDADE, proxima);
    } catch {
      // Storage bloqueado: mantém apenas nesta sessão.
    }
  }, []);

  const valor = useMemo(() => ({ densidade, definir }), [densidade, definir]);
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useDensidade(): Contexto {
  return useContext(Ctx);
}
