'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  SIDEBAR_KEY,
  DEFAULT_WIDTH,
  RAIL_WIDTH,
  clampWidth,
  validWidth,
} from '@/lib/sidebar-constants';

export { SIDEBAR_KEY, MAX_WIDTH, MIN_WIDTH, DEFAULT_WIDTH, RAIL_WIDTH, clampWidth } from '@/lib/sidebar-constants';

type SidebarState = { largura: number; recolhida: boolean };

const SIDEBAR_PADRAO: SidebarState = { largura: DEFAULT_WIDTH, recolhida: false };

function persist(state: SidebarState) {
  try {
    localStorage.setItem(SIDEBAR_KEY, JSON.stringify(state));
  } catch {
    // Storage bloqueado: mantém apenas nesta sessão.
  }
}

function readState(): SidebarState {
  if (typeof window === 'undefined') return SIDEBAR_PADRAO;
  try {
    const raw = localStorage.getItem(SIDEBAR_KEY);
    if (!raw) return SIDEBAR_PADRAO;
    const payloadData: unknown = JSON.parse(raw);
    if (!payloadData || typeof payloadData !== 'object') return SIDEBAR_PADRAO;
    const { largura: width, recolhida: collapsed } = payloadData as { largura?: unknown; recolhida?: unknown };
    return { largura: validWidth(width), recolhida: collapsed === true };
  } catch {
    return SIDEBAR_PADRAO;
  }
}

function applyToDocument(width: number, collapsed: boolean) {
  if (typeof document === 'undefined') return;
  const effective = collapsed ? RAIL_WIDTH : clampWidth(width, document.documentElement.clientWidth);
  document.documentElement.style.setProperty('--sb-w', `${effective}px`);
  document.documentElement.dataset.sidebar = collapsed ? 'collapsed' : 'expanded';
}

type ContextValue = {
  width: number;
  collapsed: boolean;
  setSidebarWidth: (width: number) => void;
  previewWidth: (width: number) => void;
  cancelPreview: () => void;
  toggleCollapsed: () => void;
};

const Ctx = createContext<ContextValue>({
  width: DEFAULT_WIDTH,
  collapsed: false,
  setSidebarWidth: () => {},
  previewWidth: () => {},
  cancelPreview: () => {},
  toggleCollapsed: () => {},
});

export function SidebarProvider({ children }: { children: ReactNode }) {
  const [state, setEstado] = useState<SidebarState>(SIDEBAR_PADRAO);
  const stateRef = useRef<SidebarState>(SIDEBAR_PADRAO);
  const [viewport, setViewport] = useState(0);

  const apply = useCallback((nextValue: SidebarState, save: boolean) => {
    const previous = stateRef.current;
    stateRef.current = nextValue;
    if (previous.largura !== nextValue.largura || previous.recolhida !== nextValue.recolhida) {
      setEstado(nextValue);
    }
    applyToDocument(nextValue.largura, nextValue.recolhida);
    if (save) persist(nextValue);
  }, []);

  useEffect(() => {
    // O script inline aplica a preferência antes do paint; aqui só alinhamos o
    // estado do React ao documento.
    apply(readState(), false);

    const onChanged = (e: StorageEvent) => {
      if (e.key !== SIDEBAR_KEY && e.key !== null) return;
      apply(readState(), false);
    };

    const measureViewport = () => setViewport(document.documentElement.clientWidth);

    window.addEventListener('storage', onChanged);
    window.addEventListener('resize', measureViewport);
    measureViewport();
    return () => {
      window.removeEventListener('storage', onChanged);
      window.removeEventListener('resize', measureViewport);
    };
  }, [apply]);

  useEffect(() => {
    // Reaplica o teto de 40% sem tocar na preferência salva.
    applyToDocument(stateRef.current.largura, stateRef.current.recolhida);
  }, [viewport]);

  useEffect(() => {
    // Só libera o conteúdo depois que o React reflete o estado aplicado no HTML,
    // para não pintar o conteúdo expandido dentro do trilho de 80px.
    const collapsedInDocument = document.documentElement.dataset.sidebar === 'collapsed';
    if (state.recolhida === collapsedInDocument) {
      document.documentElement.dataset.sidebarReady = '';
    }
  }, [state.recolhida]);

  const setSidebarWidth = useCallback((width: number) => {
    const current = stateRef.current;
    apply({ ...current, largura: clampWidth(width, viewport) }, true);
  }, [apply, viewport]);

  const previewWidth = useCallback((width: number) => {
    applyToDocument(clampWidth(width, viewport), stateRef.current.recolhida);
  }, [viewport]);

  const cancelPreview = useCallback(() => {
    const current = stateRef.current;
    applyToDocument(current.largura, current.recolhida);
  }, []);

  const toggleCollapsed = useCallback(() => {
    const current = stateRef.current;
    apply({ ...current, recolhida: !current.recolhida }, true);
  }, [apply]);

  const effectiveWidth = clampWidth(state.largura, viewport);

  const value = useMemo(
    () => ({
      width: effectiveWidth,
      collapsed: state.recolhida,
      setSidebarWidth,
      previewWidth,
      cancelPreview,
      toggleCollapsed,
    }),
    [effectiveWidth, state.recolhida, setSidebarWidth, previewWidth, cancelPreview, toggleCollapsed],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSidebar(): ContextValue {
  return useContext(Ctx);
}
