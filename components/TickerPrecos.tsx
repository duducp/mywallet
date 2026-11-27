'use client';

import { useEffect, useRef, useState } from 'react';
import { brl } from '@/lib/supabase';
import { cx } from '@/utils/cx';

export type ItemTicker = {
  simbolo: string;
  preco: number;
  variacao: number | null;
};

const VELOCIDADE = 45; // px por segundo

export default function TickerPrecos({ itens }: { itens: ItemTicker[] }) {
  const faixaRef = useRef<HTMLDivElement>(null);
  const grupoRef = useRef<HTMLDivElement>(null);
  const [larguraGrupo, setLarguraGrupo] = useState(0);
  const [larguraFaixa, setLarguraFaixa] = useState(0);
  const [pausado, setPausado] = useState(false);
  const [arrastando, setArrastando] = useState(false);
  const [reduzido, setReduzido] = useState(false);
  const arraste = useRef({ x: 0, scroll: 0, moveu: false });
  const arrastandoRef = useRef(false);

  const parado = pausado || arrastando || reduzido;
  // Só vale animar quando uma cópia é mais larga que a faixa. Com uma cópia
  // menor, o scrollLeft bate no limite (scrollWidth - clientWidth) antes da
  // emenda e a faixa fica parada até a posição lógica alcançar a cópia.
  const animar = larguraGrupo > 0 && larguraGrupo > larguraFaixa;

  useEffect(() => {
    setReduzido(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }, []);

  useEffect(() => {
    const faixa = faixaRef.current;
    const grupoEl = grupoRef.current;
    if (!faixa || !grupoEl) return;

    const medir = () => {
      setLarguraGrupo(grupoEl.offsetWidth);
      setLarguraFaixa(faixa.clientWidth);
    };

    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(grupoEl);
    observador.observe(faixa);
    return () => observador.disconnect();
  }, [itens.length]);

  useEffect(() => {
    const el = faixaRef.current;
    if (!el || parado || !animar || larguraGrupo <= 0) return;
    let raf = 0;
    let anterior = performance.now();
    // A emenda é na largura de uma cópia, não em scrollWidth / 2, que erra
    // quando o conteúdo cabe na faixa.
    let posicao = el.scrollLeft % larguraGrupo;

    const passo = (agora: number) => {
      const dt = Math.min(64, agora - anterior);
      anterior = agora;
      posicao += (VELOCIDADE * dt) / 1000;
      if (posicao >= larguraGrupo) posicao -= larguraGrupo;
      el.scrollLeft = posicao;
      raf = requestAnimationFrame(passo);
    };

    raf = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(raf);
  }, [parado, animar, larguraGrupo]);

  if (!itens.length) return null;

  function iniciarArraste(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== 'mouse') return;
    const el = faixaRef.current;
    if (!el) return;
    arraste.current = { x: e.clientX, scroll: el.scrollLeft, moveu: false };
    arrastandoRef.current = true;
    setArrastando(true);
    try { el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  }

  function moverArraste(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== 'mouse' || !arrastandoRef.current) return;
    const el = faixaRef.current;
    if (!el) return;
    const dx = e.clientX - arraste.current.x;
    if (Math.abs(dx) > 4) arraste.current.moveu = true;
    el.scrollLeft = arraste.current.scroll - dx;
  }

  function terminarArraste(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== 'mouse' || !arrastandoRef.current) return;
    arrastandoRef.current = false;
    setArrastando(false);
    if (!arraste.current.moveu) alternarPausa();
  }

  function alternarPausa() {
    if (!animar) return;
    setPausado((p) => !p);
  }

  function aoTeclar(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      alternarPausa();
    }
  }

  function grupo(oculto: boolean) {
    return (
      <div ref={oculto ? undefined : grupoRef} className='flex shrink-0 items-center gap-2 py-2 ps-2' aria-hidden={oculto || undefined}>
        {itens.map((it) => (
          <div
            key={it.simbolo}
            className='flex shrink-0 items-center gap-2.5 rounded-xl bg-background-primary-default px-3 py-2'
          >
            <span className='text-caption-1-semibold text-text-tertiary'>{it.simbolo}</span>
            <span className='text-body-2-medium tabular-nums text-text-primary'>{brl(it.preco)}</span>
            {it.variacao != null ? (
              <span className={`text-caption-1-semibold tabular-nums ${it.variacao >= 0 ? 'text-state-success-text' : 'text-text-error-primary'}`}>
                {it.variacao >= 0 ? '+' : ''}{it.variacao.toFixed(2)}%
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
        ref={faixaRef}
        tabIndex={0}
        role='group'
        aria-label={animar ? `Cotações em destaque. ${pausado ? 'Pausado. Pressione para retomar.' : 'Pressione para pausar.'}` : 'Cotações em destaque'}
        title={animar ? (pausado ? 'Pausado — clique para retomar' : 'Clique para pausar ou arraste para navegar') : 'Cotações em destaque'}
        onPointerDown={iniciarArraste}
        onPointerMove={moverArraste}
        onPointerUp={terminarArraste}
        onPointerCancel={terminarArraste}
        onTouchStart={() => { arrastandoRef.current = true; setArrastando(true); }}
        onTouchEnd={() => { arrastandoRef.current = false; setArrastando(false); }}
        onTouchCancel={() => { arrastandoRef.current = false; setArrastando(false); }}
        onKeyDown={aoTeclar}
        className={cx(
          'ticker-scroll flex w-full select-none overflow-x-auto outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus-ring',
          animar ? (arrastando ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-default',
        )}
        style={{ touchAction: 'pan-x' }}
      >
        <div className='flex w-max'>
          {grupo(false)}
          {animar ? grupo(true) : null}
        </div>
      </div>

      {animar && pausado ? (
        <span className='pointer-events-none absolute right-2 top-1.5 z-10 rounded-full bg-background-tertiary-default px-2 py-0.5 text-caption-1-semibold text-text-secondary shadow-sm'>
          Pausado
        </span>
      ) : null}

      <div className='pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-background-secondary-default to-transparent' />
      <div className='pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-background-secondary-default to-transparent' />
    </div>
  );
}
