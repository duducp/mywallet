'use client';

import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { cx } from '@/utils/cx';
import { LARGURA_MAX, LARGURA_MIN, LARGURA_PADRAO, useSidebar } from '@/lib/sidebar';

export function SidebarAlca() {
  const { largura, definirLargura, previaLargura, cancelarPrevia } = useSidebar();
  const ponteiro = useRef<number | null>(null);
  const larguraInicial = useRef(0);
  const xInicial = useRef(0);
  const [arrastando, setArrastando] = useState(false);

  const encerrar = useCallback(() => {
    ponteiro.current = null;
    setArrastando(false);
    delete document.documentElement.dataset.arrastando;
  }, []);

  const cancelar = useCallback(() => {
    if (ponteiro.current === null) return;
    cancelarPrevia();
    encerrar();
  }, [cancelarPrevia, encerrar]);

  useEffect(() => () => {
    delete document.documentElement.dataset.arrastando;
  }, []);

  useEffect(() => {
    if (!arrastando) return;
    const aoTeclar = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      cancelar();
    };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, [arrastando, cancelar]);

  const larguraNoPonteiro = (clientX: number) => larguraInicial.current + (clientX - xInicial.current);

  const iniciar = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !e.isPrimary || ponteiro.current !== null) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.focus();
    ponteiro.current = e.pointerId;
    larguraInicial.current = largura;
    xInicial.current = e.clientX;
    document.documentElement.dataset.arrastando = '';
    setArrastando(true);
  };

  const mover = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (ponteiro.current !== e.pointerId) return;
    previaLargura(larguraNoPonteiro(e.clientX));
  };

  const soltar = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (ponteiro.current !== e.pointerId) return;
    definirLargura(larguraNoPonteiro(e.clientX));
    encerrar();
  };

  const teclado = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const passo = e.shiftKey ? 48 : 16;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      definirLargura(largura - passo);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      definirLargura(largura + passo);
    } else if (e.key === 'Home') {
      e.preventDefault();
      definirLargura(LARGURA_MIN);
    } else if (e.key === 'End') {
      e.preventDefault();
      definirLargura(LARGURA_MAX);
    }
  };

  return (
    <div
      data-sidebar-handle
      role='separator'
      aria-orientation='vertical'
      aria-label='Redimensionar menu lateral'
      aria-valuemin={LARGURA_MIN}
      aria-valuemax={LARGURA_MAX}
      aria-valuenow={largura}
      aria-valuetext={`${Math.round(largura)} pixels`}
      aria-controls='menu-lateral'
      tabIndex={0}
      onPointerDown={iniciar}
      onPointerMove={mover}
      onPointerUp={soltar}
      onPointerCancel={cancelar}
      onLostPointerCapture={cancelar}
      onDoubleClick={() => definirLargura(LARGURA_PADRAO)}
      onKeyDown={teclado}
      className='group fixed inset-y-0 left-[var(--sb-w)] z-40 hidden w-3 -translate-x-1/2 cursor-col-resize touch-none select-none items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring lg:flex'
    >
      <span
        aria-hidden
        className={cx(
          'h-12 w-1 rounded-full bg-transparent transition-colors duration-150 group-hover:bg-accent-500 group-focus-visible:bg-accent-500',
          arrastando && 'bg-accent-500',
        )}
      />
    </div>
  );
}
