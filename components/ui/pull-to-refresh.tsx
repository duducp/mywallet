'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AltArrowDownLinear, RefreshLinear } from 'solar-icon-set';
import { cx } from '@/utils/cx';

const LIMITE = 64;
const MAX = 108;

export function PullToRefresh({ children, onRefresh }: { children: ReactNode; onRefresh: () => Promise<void> | void }) {
  const [dist, setDist] = useState(0);
  const [atualizando, setAtualizando] = useState(false);
  const inicioY = useRef<number | null>(null);
  const distRef = useRef(0);
  const atualizandoRef = useRef(false);

  function definirDist(v: number) {
    distRef.current = v;
    setDist(v);
  }

  useEffect(() => {
    async function atualizar() {
      if (atualizandoRef.current) return;
      atualizandoRef.current = true;
      setAtualizando(true);
      definirDist(LIMITE);
      try {
        await Promise.all([onRefresh(), new Promise((r) => setTimeout(r, 500))]);
      } finally {
        atualizandoRef.current = false;
        setAtualizando(false);
        definirDist(0);
      }
    }

    function iniciar(e: TouchEvent) {
      if (atualizandoRef.current || e.touches.length !== 1) return;
      if (!window.matchMedia('(pointer: coarse)').matches) return;
      if (window.scrollY > 0) return;
      const alvo = e.target as HTMLElement | null;
      if (alvo?.closest('input, textarea, select, nav, [role="dialog"], [data-no-ptr]')) return;
      inicioY.current = e.touches[0].clientY;
    }

    function mover(e: TouchEvent) {
      if (inicioY.current == null || atualizandoRef.current) return;
      if (window.scrollY > 0) {
        inicioY.current = null;
        definirDist(0);
        return;
      }
      const delta = e.touches[0].clientY - inicioY.current;
      if (delta <= 0) {
        definirDist(0);
        return;
      }
      e.preventDefault();
      definirDist(Math.min(MAX, delta * 0.5));
    }

    function terminar() {
      if (inicioY.current == null) return;
      inicioY.current = null;
      if (distRef.current >= LIMITE) void atualizar();
      else definirDist(0);
    }

    window.addEventListener('touchstart', iniciar, { passive: true });
    window.addEventListener('touchmove', mover, { passive: false });
    window.addEventListener('touchend', terminar);
    window.addEventListener('touchcancel', terminar);
    return () => {
      window.removeEventListener('touchstart', iniciar);
      window.removeEventListener('touchmove', mover);
      window.removeEventListener('touchend', terminar);
      window.removeEventListener('touchcancel', terminar);
    };
  }, [onRefresh]);

  const visivel = dist > 4 || atualizando;

  return (
    <>
      <div
        aria-hidden={!visivel}
        className='pointer-events-none fixed inset-x-0 top-0 z-[65] flex justify-center pt-[max(calc(var(--spacing)*2),env(safe-area-inset-top))] lg:hidden'
      >
        <div
          style={{ transform: `translateY(${atualizando ? LIMITE : dist}px)`, opacity: visivel ? 1 : 0 }}
          className={cx(
            'grid size-9 place-items-center rounded-full border border-border-button-default bg-background-primary-default text-text-secondary shadow-lg',
            atualizando ? 'transition-opacity duration-200' : 'transition-[transform,opacity] duration-150',
          )}
        >
          {atualizando ? (
            <RefreshLinear size={18} className='animate-spin motion-reduce:animate-none' aria-hidden />
          ) : (
            <AltArrowDownLinear
              size={18}
              aria-hidden
              className={cx('transition-transform duration-150', dist >= LIMITE && 'rotate-180')}
            />
          )}
        </div>
      </div>
      {children}
    </>
  );
}
