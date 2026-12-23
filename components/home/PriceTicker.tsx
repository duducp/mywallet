'use client';

import { Fragment, useEffect, useRef, useState } from 'react';
import { AltArrowDownLinear, AltArrowUpLinear } from 'solar-icon-set';
import { useValues } from '@/lib/privacy';
import { cx } from '@/utils/cx';
import { changeTone } from '@/components/ui/money';

type TickerItem = {
  symbol: string;
  price: number;
  /** Variação de mercado (24h), exibida sem máscara de privacidade. */
  variation: number | null;
};

const SPEED = 45; // px por segundo

export default function TickerPrecos({ items }: { items: TickerItem[] }) {
  const v = useValues();
  const stripRef = useRef<HTMLDivElement>(null);
  const groupRef = useRef<HTMLDivElement>(null);
  const [groupWidth, setLarguraGrupo] = useState(0);
  const [repeats, setRepeticoes] = useState(1);
  const [paused, setPausado] = useState(false);
  const [dragging, setArrastando] = useState(false);
  const [reduced, setReduzido] = useState(false);
  const drag = useRef({ x: 0, scroll: 0, moved: false });
  const draggingRef = useRef(false);

  const idle = paused || dragging || reduced;
  const animate = !reduced;

  useEffect(() => {
    setReduzido(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }, []);

  useEffect(() => {
    const strip = stripRef.current;
    const groupEl = groupRef.current;
    if (!strip || !groupEl) return;

    const measure = () => {
      const group = groupEl.offsetWidth;
      const visible = strip.clientWidth;
      setLarguraGrupo(group);
      // Repetir a lista o suficiente para a emenda (uma "metade") ficar sempre
      // além do limite de rolagem; senão o scrollLeft bate no fim e trava.
      setRepeticoes(group > 0 && visible > 0 ? Math.max(1, Math.ceil(visible / group)) : 1);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(groupEl);
    observer.observe(strip);
    return () => observer.disconnect();
  }, [items.length]);

  useEffect(() => {
    const el = stripRef.current;
    const cycle = groupWidth * repeats;
    if (!el || idle || !animate || cycle <= 0) return;
    let raf = 0;
    let previous = performance.now();
    // A emenda é no fim de uma "metade" (as repetições), não em scrollWidth / 2.
    // Rolar para a direita significa diminuir a posição e recomeçar no fim do
    // ciclo, para a faixa continuar emendando sem salto.
    let positionItem = el.scrollLeft % cycle;
    if (positionItem <= 0) positionItem = cycle;

    const stride = (now: number) => {
      const dt = Math.min(64, now - previous);
      previous = now;
      positionItem -= (SPEED * dt) / 1000;
      if (positionItem <= 0) positionItem += cycle;
      el.scrollLeft = positionItem;
      raf = requestAnimationFrame(stride);
    };

    raf = requestAnimationFrame(stride);
    return () => cancelAnimationFrame(raf);
  }, [idle, animate, groupWidth, repeats]);

  if (!items.length) return null;

  function startDrag(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== 'mouse') return;
    const el = stripRef.current;
    if (!el) return;
    drag.current = { x: e.clientX, scroll: el.scrollLeft, moved: false };
    draggingRef.current = true;
    setArrastando(true);
    try { el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  }

  function moveDrag(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== 'mouse' || !draggingRef.current) return;
    const el = stripRef.current;
    if (!el) return;
    const dx = e.clientX - drag.current.x;
    if (Math.abs(dx) > 4) drag.current.moved = true;
    el.scrollLeft = drag.current.scroll - dx;
  }

  function endDrag(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== 'mouse' || !draggingRef.current) return;
    draggingRef.current = false;
    setArrastando(false);
    if (!drag.current.moved) togglePause();
  }

  function togglePause() {
    if (!animate) return;
    setPausado((p) => !p);
  }

  function onKey(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      togglePause();
    }
  }

  function group(hidden: boolean, first = false) {
    return (
      <div ref={first ? groupRef : undefined} className='flex shrink-0 items-center gap-2 py-2 ps-2' aria-hidden={hidden || undefined}>
        {items.map((it) => (
          <div
            key={it.symbol}
            className='flex shrink-0 items-center gap-2.5 rounded-xl border border-border-button-default bg-background-primary-default px-3 py-2'
          >
            <span className='text-body-2-semibold text-text-primary'>{it.symbol}</span>
            <span className='text-caption-1-regular tabular-nums text-text-secondary'>{v.marketBrl(it.price)}</span>
            {it.variation != null ? (
              <span className={cx('inline-flex items-center gap-0.5 text-caption-1-semibold tabular-nums', changeTone(it.variation, 'text-text-tertiary'))}>
                {it.variation > 0
                  ? <AltArrowUpLinear size={12} aria-hidden />
                  : it.variation < 0
                    ? <AltArrowDownLinear size={12} aria-hidden />
                    : null}
                {v.marketPct(it.variation)}
              </span>
            ) : null}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className='relative mb-4 overflow-hidden rounded-2xl border border-border-button-default bg-background-secondary-default'>
      <div
        ref={stripRef}
        tabIndex={0}
        role='group'
        aria-label={animate ? `Cotações em destaque. ${paused ? 'Pausado. Pressione para retomar.' : 'Pressione para pausar.'}` : 'Cotações em destaque'}
        title={animate ? (paused ? 'Pausado — clique para retomar' : 'Clique para pausar ou arraste para navegar') : 'Cotações em destaque'}
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onTouchStart={() => { draggingRef.current = true; setArrastando(true); }}
        onTouchEnd={() => { draggingRef.current = false; setArrastando(false); }}
        onTouchCancel={() => { draggingRef.current = false; setArrastando(false); }}
        onKeyDown={onKey}
        className={cx(
          'ticker-scroll flex w-full select-none overflow-x-auto outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus-ring',
          animate ? (dragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-default',
        )}
        style={{ touchAction: 'pan-x' }}
      >
        <div className='flex w-max'>
          {Array.from({ length: repeats }, (_, i) => (
            <Fragment key={`a${i}`}>{group(i !== 0, i === 0)}</Fragment>
          ))}
          {Array.from({ length: repeats }, (_, i) => (
            <Fragment key={`b${i}`}>{group(true)}</Fragment>
          ))}
        </div>
      </div>

      {animate && paused ? (
        <span className='pointer-events-none absolute right-2 top-1.5 z-10 rounded-full bg-background-tertiary-default px-2 py-0.5 text-caption-1-semibold text-text-secondary shadow-sm'>
          Pausado
        </span>
      ) : null}

      <div className='pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-background-secondary-default to-transparent' />
      <div className='pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-background-secondary-default to-transparent' />
    </div>
  );
}
