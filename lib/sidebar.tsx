'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

export const CHAVE_SIDEBAR = 'mywallet:sidebar';
export const LARGURA_PADRAO = 272;
export const LARGURA_MIN = 216;
export const LARGURA_MAX = 360;
export const LARGURA_TRILHO = 80;

export type EstadoSidebar = { largura: number; recolhida: boolean };

export const SIDEBAR_PADRAO: EstadoSidebar = { largura: LARGURA_PADRAO, recolhida: false };

// O teto de 40% da viewport só encolhe a exibição; a largura preferida salva
// não muda. Abaixo de ~900px o teto é menor que 360, mas a sidebar só existe
// a partir de lg (1024px), onde o teto nunca corta a preferência.
export function limitarLargura(
  largura: number,
  viewport: number = typeof window === 'undefined' ? 0 : document.documentElement.clientWidth,
): number {
  const tetoViewport = viewport > 0 ? Math.round(viewport * 0.4) : LARGURA_MAX;
  const teto = Math.max(LARGURA_MIN, Math.min(LARGURA_MAX, tetoViewport));
  const numero = Number.isFinite(largura) ? Math.round(largura) : LARGURA_PADRAO;
  return Math.min(teto, Math.max(LARGURA_MIN, numero));
}

function larguraValida(largura: unknown): number {
  if (typeof largura !== 'number' || !Number.isFinite(largura)) return LARGURA_PADRAO;
  return Math.min(LARGURA_MAX, Math.max(LARGURA_MIN, Math.round(largura)));
}

function persistir(estado: EstadoSidebar) {
  try {
    localStorage.setItem(CHAVE_SIDEBAR, JSON.stringify(estado));
  } catch {
    // Storage bloqueado: mantém apenas nesta sessão.
  }
}

function lerEstado(): EstadoSidebar {
  if (typeof window === 'undefined') return SIDEBAR_PADRAO;
  try {
    const bruto = localStorage.getItem(CHAVE_SIDEBAR);
    if (!bruto) return SIDEBAR_PADRAO;
    const dados: unknown = JSON.parse(bruto);
    if (!dados || typeof dados !== 'object') return SIDEBAR_PADRAO;
    const { largura, recolhida } = dados as { largura?: unknown; recolhida?: unknown };
    return { largura: larguraValida(largura), recolhida: recolhida === true };
  } catch {
    return SIDEBAR_PADRAO;
  }
}

function aplicarNoDocumento(largura: number, recolhida: boolean) {
  if (typeof document === 'undefined') return;
  const efetiva = recolhida ? LARGURA_TRILHO : limitarLargura(largura);
  document.documentElement.style.setProperty('--sb-w', `${efetiva}px`);
  document.documentElement.dataset.sidebar = recolhida ? 'recolhida' : 'expandida';
}

type Contexto = {
  largura: number;
  recolhida: boolean;
  definirLargura: (largura: number) => void;
  previaLargura: (largura: number) => void;
  cancelarPrevia: () => void;
  alternarRecolhida: () => void;
};

const Ctx = createContext<Contexto>({
  largura: LARGURA_PADRAO,
  recolhida: false,
  definirLargura: () => {},
  previaLargura: () => {},
  cancelarPrevia: () => {},
  alternarRecolhida: () => {},
});

export function SidebarProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<EstadoSidebar>(SIDEBAR_PADRAO);
  const estadoRef = useRef<EstadoSidebar>(SIDEBAR_PADRAO);
  const [viewport, setViewport] = useState(0);

  const aplicar = useCallback((proximo: EstadoSidebar, salvar: boolean) => {
    const anterior = estadoRef.current;
    estadoRef.current = proximo;
    if (anterior.largura !== proximo.largura || anterior.recolhida !== proximo.recolhida) {
      setEstado(proximo);
    }
    aplicarNoDocumento(proximo.largura, proximo.recolhida);
    if (salvar) persistir(proximo);
  }, []);

  useEffect(() => {
    // O script inline aplica a preferência antes do paint; aqui só alinhamos o
    // estado do React ao documento.
    aplicar(lerEstado(), false);

    const aoMudar = (e: StorageEvent) => {
      if (e.key !== CHAVE_SIDEBAR && e.key !== null) return;
      aplicar(lerEstado(), false);
    };

    const medirViewport = () => setViewport(document.documentElement.clientWidth);

    window.addEventListener('storage', aoMudar);
    window.addEventListener('resize', medirViewport);
    medirViewport();
    return () => {
      window.removeEventListener('storage', aoMudar);
      window.removeEventListener('resize', medirViewport);
    };
  }, [aplicar]);

  useEffect(() => {
    // Reaplica o teto de 40% sem tocar na preferência salva.
    aplicarNoDocumento(estadoRef.current.largura, estadoRef.current.recolhida);
  }, [viewport]);

  const definirLargura = useCallback((largura: number) => {
    const atual = estadoRef.current;
    aplicar({ ...atual, largura: limitarLargura(largura, viewport) }, true);
  }, [aplicar, viewport]);

  const previaLargura = useCallback((largura: number) => {
    aplicarNoDocumento(limitarLargura(largura, viewport), estadoRef.current.recolhida);
  }, [viewport]);

  const cancelarPrevia = useCallback(() => {
    const atual = estadoRef.current;
    aplicarNoDocumento(atual.largura, atual.recolhida);
  }, []);

  const alternarRecolhida = useCallback(() => {
    const atual = estadoRef.current;
    aplicar({ ...atual, recolhida: !atual.recolhida }, true);
  }, [aplicar]);

  const larguraEfetiva = limitarLargura(estado.largura, viewport);

  const valor = useMemo(
    () => ({
      largura: larguraEfetiva,
      recolhida: estado.recolhida,
      definirLargura,
      previaLargura,
      cancelarPrevia,
      alternarRecolhida,
    }),
    [larguraEfetiva, estado.recolhida, definirLargura, previaLargura, cancelarPrevia, alternarRecolhida],
  );

  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useSidebar(): Contexto {
  return useContext(Ctx);
}
