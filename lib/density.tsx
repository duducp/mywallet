'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type Density = 'confortavel' | 'compacto' | 'enxuto';

const DENSITY_KEY = 'mywallet:densidade';

export const DENSITIES: { value: Density; label: string; description: string }[] = [
  { value: 'confortavel', label: 'Confortável', description: 'Mais espaço entre cards, controles e seções.' },
  { value: 'compacto', label: 'Compacto', description: 'Mais conteúdo por tela, com espaçamento e gráfico menores.' },
  { value: 'enxuto', label: 'Enxuto', description: 'Máximo de conteúdo por tela; ideal para telas pequenas.' },
];

const DEFAULT_DENSITY: Density = 'enxuto';

function readDensity(): Density {
  if (typeof window === 'undefined') return DEFAULT_DENSITY;
  try {
    const savedValue = localStorage.getItem(DENSITY_KEY);
    // Migra o valor antigo de "Padrão" (agora "Confortável").
    if (savedValue === 'padrao') return 'confortavel';
    if (savedValue === 'confortavel' || savedValue === 'compacto' || savedValue === 'enxuto') return savedValue;
    return DEFAULT_DENSITY;
  } catch {
    return DEFAULT_DENSITY;
  }
}

// O CSS lê data-density no <html> e escala a base de espaçamento do site.
function applyToDocument(density: Density) {
  if (typeof document === 'undefined') return;
  if (density === 'confortavel') delete document.documentElement.dataset.density;
  else document.documentElement.dataset.density = density;
}

type ContextValue = {
  density: Density;
  define: (density: Density) => void;
};

const Ctx = createContext<ContextValue>({ density: DEFAULT_DENSITY, define: () => {} });

export function DensityProvider({ children }: { children: ReactNode }) {
  const [density, setDensidade] = useState<Density>(DEFAULT_DENSITY);

  useEffect(() => {
    const initial = readDensity();
    setDensidade(initial);
    applyToDocument(initial);
    const onChanged = (e: StorageEvent) => {
      if (e.key === DENSITY_KEY || e.key === null) {
        const nextItem = readDensity();
        setDensidade(nextItem);
        applyToDocument(nextItem);
      }
    };
    window.addEventListener('storage', onChanged);
    return () => window.removeEventListener('storage', onChanged);
  }, []);

  const define = useCallback((nextItem: Density) => {
    setDensidade(nextItem);
    applyToDocument(nextItem);
    try {
      localStorage.setItem(DENSITY_KEY, nextItem);
    } catch {
      // Storage bloqueado: mantém apenas nesta sessão.
    }
  }, []);

  const value = useMemo(() => ({ density, define }), [density, define]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDensity(): ContextValue {
  return useContext(Ctx);
}
