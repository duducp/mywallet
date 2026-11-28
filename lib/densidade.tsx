'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type Densidade = 'padrao' | 'compacto' | 'enxuto';

export const CHAVE_DENSIDADE = 'mywallet:densidade';

export const DENSIDADES: { valor: Densidade; rotulo: string; descricao: string }[] = [
  { valor: 'padrao', rotulo: 'Padrão', descricao: 'Espaçamento confortável em todas as telas.' },
  { valor: 'compacto', rotulo: 'Compacto', descricao: 'Mais conteúdo por tela, com espaçamento e gráfico menores.' },
  { valor: 'enxuto', rotulo: 'Enxuto', descricao: 'Máximo de conteúdo por tela; ideal para telas pequenas.' },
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

// O CSS lê data-densidade no <html> e escala a base de espaçamento do site.
function aplicarNoDocumento(densidade: Densidade) {
  if (typeof document === 'undefined') return;
  if (densidade === 'padrao') delete document.documentElement.dataset.densidade;
  else document.documentElement.dataset.densidade = densidade;
}

type Contexto = {
  densidade: Densidade;
  definir: (densidade: Densidade) => void;
};

const Ctx = createContext<Contexto>({ densidade: 'padrao', definir: () => {} });

export function DensidadeProvider({ children }: { children: ReactNode }) {
  const [densidade, setDensidade] = useState<Densidade>('padrao');

  useEffect(() => {
    const inicial = lerDensidade();
    setDensidade(inicial);
    aplicarNoDocumento(inicial);
    const aoMudar = (e: StorageEvent) => {
      if (e.key === CHAVE_DENSIDADE || e.key === null) {
        const proxima = lerDensidade();
        setDensidade(proxima);
        aplicarNoDocumento(proxima);
      }
    };
    window.addEventListener('storage', aoMudar);
    return () => window.removeEventListener('storage', aoMudar);
  }, []);

  const definir = useCallback((proxima: Densidade) => {
    setDensidade(proxima);
    aplicarNoDocumento(proxima);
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
