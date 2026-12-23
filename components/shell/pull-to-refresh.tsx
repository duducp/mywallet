'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AltArrowDownLinear, RefreshLinear } from 'solar-icon-set';
import { cx } from '@/utils/cx';

const LIMITE = 64;
const MAX = 132;
// Movimento mínimo para decidir se o gesto é vertical (pull) ou horizontal
// (faixa de cotações, gráfico, abas).
const GATILHO = 8;

type Fase = 'ocioso' | 'puxando' | 'armado' | 'atualizando';

export function PullToRefresh({ children, onRefresh }: { children: ReactNode; onRefresh: () => Promise<void> | void }) {
  const [fase, setFase] = useState<Fase>('ocioso');
  const faseRef = useRef<Fase>('ocioso');
  const inicio = useRef<{ x: number; y: number; id: number } | null>(null);
  const eixo = useRef<'v' | 'h' | null>(null);
  const dist = useRef(0);
  const caixa = useRef<HTMLDivElement | null>(null);
  const montado = useRef(true);
  const limparTransicao = useRef<number | null>(null);

  function mudarFase(proxima: Fase) {
    if (faseRef.current === proxima) return;
    faseRef.current = proxima;
    setFase(proxima);
  }

  useEffect(() => {
    montado.current = true;

    function animarSaida() {
      const el = caixa.current;
      dist.current = 0;
      if (!el) return;
      el.style.transition = 'transform 180ms ease, opacity 180ms ease';
      el.style.transform = 'translateY(0)';
      el.style.opacity = '0';
      if (limparTransicao.current !== null) window.clearTimeout(limparTransicao.current);
      limparTransicao.current = window.setTimeout(() => {
        el.style.transition = 'none';
        limparTransicao.current = null;
      }, 200);
    }

    function pararSemAnimar() {
      const el = caixa.current;
      dist.current = 0;
      if (!el) return;
      el.style.transition = 'none';
      el.style.transform = 'translateY(0)';
      el.style.opacity = '0';
    }

    function mostrar(d: number) {
      const el = caixa.current;
      if (!el) return;
      el.style.transition = 'none';
      el.style.transform = `translateY(${d}px)`;
      el.style.opacity = d > 4 ? '1' : '0';
    }

    async function atualizar() {
      mudarFase('atualizando');
      const el = caixa.current;
      if (el) {
        el.style.transition = 'transform 160ms ease';
        el.style.transform = `translateY(${LIMITE}px)`;
        el.style.opacity = '1';
      }
      try {
        await Promise.all([onRefresh(), new Promise((r) => setTimeout(r, 500))]);
      } finally {
        if (montado.current) {
          mudarFase('ocioso');
          animarSaida();
        }
      }
    }

    function cancelar() {
      inicio.current = null;
      eixo.current = null;
      if (faseRef.current === 'atualizando') return;
      mudarFase('ocioso');
      pararSemAnimar();
    }

    function iniciar(e: TouchEvent) {
      if (faseRef.current === 'atualizando' || e.touches.length !== 1) return;
      if (!window.matchMedia('(pointer: coarse)').matches) return;
      if (window.scrollY > 0) return;
      const alvo = e.target as HTMLElement | null;
      if (alvo?.closest('input, textarea, select, nav, [role="dialog"], [data-no-ptr]')) return;
      const toque = e.touches[0];
      inicio.current = { x: toque.clientX, y: toque.clientY, id: toque.identifier };
      eixo.current = null;
    }

    function mover(e: TouchEvent) {
      const ini = inicio.current;
      if (!ini || faseRef.current === 'atualizando') return;
      if (e.touches.length > 1) {
        cancelar();
        return;
      }
      const toque = Array.from(e.touches).find((t) => t.identifier === ini.id);
      if (!toque) return;
      const dx = toque.clientX - ini.x;
      const dy = toque.clientY - ini.y;

      if (eixo.current === null) {
        if (Math.abs(dx) < GATILHO && Math.abs(dy) < GATILHO) return;
        // Horizontal ou para cima: o gesto pertence à página/ao componente.
        if (Math.abs(dx) >= Math.abs(dy) || dy <= 0) {
          inicio.current = null;
          return;
        }
        eixo.current = 'v';
      }

      if (window.scrollY > 0) {
        cancelar();
        return;
      }

      e.preventDefault();

      if (dy <= 0) {
        dist.current = 0;
        mostrar(0);
        mudarFase('ocioso');
        return;
      }

      // 1:1 com o dedo até o limite; depois resiste.
      const bruto = dy <= LIMITE ? dy : LIMITE + (dy - LIMITE) * 0.38;
      const d = Math.min(MAX, bruto);
      dist.current = d;
      mostrar(d);
      mudarFase(d >= LIMITE ? 'armado' : 'puxando');
    }

    function terminar() {
      const puxou = inicio.current !== null && eixo.current === 'v';
      inicio.current = null;
      eixo.current = null;
      if (!puxou || faseRef.current === 'atualizando') return;
      if (dist.current >= LIMITE) {
        void atualizar();
        return;
      }
      mudarFase('ocioso');
      animarSaida();
    }

    window.addEventListener('touchstart', iniciar, { passive: true });
    window.addEventListener('touchmove', mover, { passive: false });
    window.addEventListener('touchend', terminar);
    window.addEventListener('touchcancel', cancelar);
    return () => {
      montado.current = false;
      window.removeEventListener('touchstart', iniciar);
      window.removeEventListener('touchmove', mover);
      window.removeEventListener('touchend', terminar);
      window.removeEventListener('touchcancel', cancelar);
      if (limparTransicao.current !== null) window.clearTimeout(limparTransicao.current);
    };
  }, [onRefresh]);

  const rotulo = fase === 'atualizando'
    ? 'Atualizando…'
    : fase === 'armado'
      ? 'Solte para atualizar'
      : 'Puxe para atualizar';

  return (
    <>
      <div
        aria-hidden={fase === 'ocioso'}
        className='pointer-events-none fixed inset-x-0 top-0 z-[65] flex justify-center pt-[max(calc(var(--spacing)*2),env(safe-area-inset-top))] lg:hidden'
      >
        <div
          ref={caixa}
          style={{ opacity: 0, transform: 'translateY(0)' }}
          className='flex h-9 items-center gap-2 rounded-full border border-border-button-default bg-background-primary-default px-3 text-text-secondary shadow-lg'
        >
          {fase === 'atualizando' ? (
            <RefreshLinear size={16} className='animate-spin motion-reduce:animate-none' aria-hidden />
          ) : (
            <AltArrowDownLinear
              size={16}
              aria-hidden
              className={cx('transition-transform duration-150 motion-reduce:transition-none', fase === 'armado' && 'rotate-180')}
            />
          )}
          <span className='whitespace-nowrap text-caption-1-semibold'>{rotulo}</span>
        </div>
      </div>
      <span role='status' aria-live='polite' className='sr-only'>
        {fase === 'atualizando' ? 'Atualizando dados…' : ''}
      </span>
      {children}
    </>
  );
}
