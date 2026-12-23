'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AltArrowDownLinear, RefreshLinear } from 'solar-icon-set';
import { cx } from '@/utils/cx';

const LIMIT = 64;
const MAX = 132;
// Movimento mínimo para decidir se o gesto é vertical (pull) ou horizontal
// (faixa de cotações, gráfico, abas).
const TRIGGER = 8;

type Phase = 'ocioso' | 'puxando' | 'armado' | 'atualizando';

export function PullToRefresh({ children, onRefresh }: { children: ReactNode; onRefresh: () => Promise<void> | void }) {
  const [phase, setFase] = useState<Phase>('ocioso');
  const phaseRef = useRef<Phase>('ocioso');
  const startsAt = useRef<{ x: number; y: number; id: number } | null>(null);
  const axis = useRef<'v' | 'h' | null>(null);
  const dist = useRef(0);
  const cashSeries = useRef<HTMLDivElement | null>(null);
  const mounted = useRef(true);
  const clearTransition = useRef<number | null>(null);

  function changePhase(nextItem: Phase) {
    if (phaseRef.current === nextItem) return;
    phaseRef.current = nextItem;
    setFase(nextItem);
  }

  useEffect(() => {
    mounted.current = true;

    function animateExit() {
      const el = cashSeries.current;
      dist.current = 0;
      if (!el) return;
      el.style.transition = 'transform 180ms ease, opacity 180ms ease';
      el.style.transform = 'translateY(0)';
      el.style.opacity = '0';
      if (clearTransition.current !== null) window.clearTimeout(clearTransition.current);
      clearTransition.current = window.setTimeout(() => {
        el.style.transition = 'none';
        clearTransition.current = null;
      }, 200);
    }

    function stopWithoutAnimation() {
      const el = cashSeries.current;
      dist.current = 0;
      if (!el) return;
      el.style.transition = 'none';
      el.style.transform = 'translateY(0)';
      el.style.opacity = '0';
    }

    function show(d: number) {
      const el = cashSeries.current;
      if (!el) return;
      el.style.transition = 'none';
      el.style.transform = `translateY(${d}px)`;
      el.style.opacity = d > 4 ? '1' : '0';
    }

    async function refresh() {
      changePhase('atualizando');
      const el = cashSeries.current;
      if (el) {
        el.style.transition = 'transform 160ms ease';
        el.style.transform = `translateY(${LIMIT}px)`;
        el.style.opacity = '1';
      }
      try {
        await Promise.all([onRefresh(), new Promise((r) => setTimeout(r, 500))]);
      } finally {
        if (mounted.current) {
          changePhase('ocioso');
          animateExit();
        }
      }
    }

    function cancel() {
      startsAt.current = null;
      axis.current = null;
      if (phaseRef.current === 'atualizando') return;
      changePhase('ocioso');
      stopWithoutAnimation();
    }

    function start(e: TouchEvent) {
      if (phaseRef.current === 'atualizando' || e.touches.length !== 1) return;
      if (!window.matchMedia('(pointer: coarse)').matches) return;
      if (window.scrollY > 0) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, nav, [role="dialog"], [data-no-ptr]')) return;
      const touch = e.touches[0];
      startsAt.current = { x: touch.clientX, y: touch.clientY, id: touch.identifier };
      axis.current = null;
    }

    function moveHandler(e: TouchEvent) {
      const ini = startsAt.current;
      if (!ini || phaseRef.current === 'atualizando') return;
      if (e.touches.length > 1) {
        cancel();
        return;
      }
      const touch = Array.from(e.touches).find((t) => t.identifier === ini.id);
      if (!touch) return;
      const dx = touch.clientX - ini.x;
      const dy = touch.clientY - ini.y;

      if (axis.current === null) {
        if (Math.abs(dx) < TRIGGER && Math.abs(dy) < TRIGGER) return;
        // Horizontal ou para cima: o gesto pertence à página/ao componente.
        if (Math.abs(dx) >= Math.abs(dy) || dy <= 0) {
          startsAt.current = null;
          return;
        }
        axis.current = 'v';
      }

      if (window.scrollY > 0) {
        cancel();
        return;
      }

      e.preventDefault();

      if (dy <= 0) {
        dist.current = 0;
        show(0);
        changePhase('ocioso');
        return;
      }

      // 1:1 com o dedo até o limite; depois resiste.
      const raw = dy <= LIMIT ? dy : LIMIT + (dy - LIMIT) * 0.38;
      const d = Math.min(MAX, raw);
      dist.current = d;
      show(d);
      changePhase(d >= LIMIT ? 'armado' : 'puxando');
    }

    function finishHandler() {
      const pulled = startsAt.current !== null && axis.current === 'v';
      startsAt.current = null;
      axis.current = null;
      if (!pulled || phaseRef.current === 'atualizando') return;
      if (dist.current >= LIMIT) {
        void refresh();
        return;
      }
      changePhase('ocioso');
      animateExit();
    }

    window.addEventListener('touchstart', start, { passive: true });
    window.addEventListener('touchmove', moveHandler, { passive: false });
    window.addEventListener('touchend', finishHandler);
    window.addEventListener('touchcancel', cancel);
    return () => {
      mounted.current = false;
      window.removeEventListener('touchstart', start);
      window.removeEventListener('touchmove', moveHandler);
      window.removeEventListener('touchend', finishHandler);
      window.removeEventListener('touchcancel', cancel);
      if (clearTransition.current !== null) window.clearTimeout(clearTransition.current);
    };
  }, [onRefresh]);

  const label = phase === 'atualizando'
    ? 'Atualizando…'
    : phase === 'armado'
      ? 'Solte para atualizar'
      : 'Puxe para atualizar';

  return (
    <>
      <div
        aria-hidden={phase === 'ocioso'}
        className='pointer-events-none fixed inset-x-0 top-0 z-[65] flex justify-center pt-[max(calc(var(--spacing)*2),env(safe-area-inset-top))] lg:hidden'
      >
        <div
          ref={cashSeries}
          style={{ opacity: 0, transform: 'translateY(0)' }}
          className='flex h-9 items-center gap-2 rounded-full border border-border-button-default bg-background-primary-default px-3 text-text-secondary shadow-lg'
        >
          {phase === 'atualizando' ? (
            <RefreshLinear size={16} className='animate-spin motion-reduce:animate-none' aria-hidden />
          ) : (
            <AltArrowDownLinear
              size={16}
              aria-hidden
              className={cx('transition-transform duration-150 motion-reduce:transition-none', phase === 'armado' && 'rotate-180')}
            />
          )}
          <span className='whitespace-nowrap text-caption-1-semibold'>{label}</span>
        </div>
      </div>
      <span role='status' aria-live='polite' className='sr-only'>
        {phase === 'atualizando' ? 'Atualizando dados…' : ''}
      </span>
      {children}
    </>
  );
}
