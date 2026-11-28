'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type Densidade = 'confortavel' | 'compacto' | 'enxuto';

export const CHAVE_DENSIDADE = 'mywallet:densidade';

export const DENSIDADES: { valor: Densidade; rotulo: string; descricao: string }[] = [
  { valor: 'confortavel', rotulo: 'Confortável', descricao: 'Mais espaço entre cards, controles e seções.' },
  { valor: 'compacto', rotulo: 'Compacto', descricao: 'Mais conteúdo por tela, com espaçamento e gráfico menores.' },
  { valor: 'enxuto', rotulo: 'Enxuto', descricao: 'Máximo de conteúdo por tela; ideal para telas pequenas.' },
];

export const DENSIDADE_PADRAO: Densidade = 'enxuto';

function lerDensidade(): Densidade {
  if (typeof window === 'undefined') return DENSIDADE_PADRAO;
  try {
    const salvo = localStorage.getItem(CHAVE_DENSIDADE);
    // Migra o valor antigo de "Padrão" (agora "Confortável").
    if (salvo === 'padrao') return 'confortavel';
    if (salvo === 'confortavel' || salvo === 'compacto' || salvo === 'enxuto') return salvo;
    return DENSIDADE_PADRAO;
  } catch {
    return DENSIDADE_PADRAO;
  }
}

// O CSS lê data-densidade no <html> e escala a base de espaçamento do site.
function aplicarNoDocumento(densidade: Densidade) {
  if (typeof document === 'undefined') return;
  if (densidade === 'confortavel') delete document.documentElement.dataset.densidade;
  else document.documentElement.dataset.densidade = densidade;
}

type Contexto = {
  densidade: Densidade;
  definir: (densidade: Densidade) => void;
};

const Ctx = createContext<Contexto>({ densidade: DENSIDADE_PADRAO, definir: () => {} });

export function DensidadeProvider({ children }: { children: ReactNode }) {
  const [densidade, setDensidade] = useState<Densidade>(DENSIDADE_PADRAO);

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
