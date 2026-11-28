'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  CHAVE_SIDEBAR,
  LARGURA_PADRAO,
  LARGURA_TRILHO,
  limitarLargura,
  larguraValida,
} from '@/lib/sidebar-constantes';

export { CHAVE_SIDEBAR, LARGURA_MAX, LARGURA_MIN, LARGURA_PADRAO, LARGURA_TRILHO, limitarLargura } from '@/lib/sidebar-constantes';

export type EstadoSidebar = { largura: number; recolhida: boolean };

export const SIDEBAR_PADRAO: EstadoSidebar = { largura: LARGURA_PADRAO, recolhida: false };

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
  const efetiva = recolhida ? LARGURA_TRILHO : limitarLargura(largura, document.documentElement.clientWidth);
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

  useEffect(() => {
    // Só libera o conteúdo depois que o React reflete o estado aplicado no HTML,
    // para não pintar o conteúdo expandido dentro do trilho de 80px.
    const recolhidaNoDocumento = document.documentElement.dataset.sidebar === 'recolhida';
    if (estado.recolhida === recolhidaNoDocumento) {
      document.documentElement.dataset.sidebarPronto = '';
    }
  }, [estado.recolhida]);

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
