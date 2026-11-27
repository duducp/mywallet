'use client';

import { Fragment, useEffect, useRef, useState } from 'react';
import { AltArrowDownLinear, AltArrowUpLinear } from 'solar-icon-set';
import { useValores } from '@/lib/privacidade';
import { cx } from '@/utils/cx';

export type ItemTicker = {
  simbolo: string;
  preco: number;
  variacao: number | null;
  /** Variação da posição do usuário (lucro/prejuízo), não do mercado. */
  usuario?: boolean;
};

const VELOCIDADE = 45; // px por segundo

export default function TickerPrecos({ itens }: { itens: ItemTicker[] }) {
  const v = useValores();
  const faixaRef = useRef<HTMLDivElement>(null);
  const grupoRef = useRef<HTMLDivElement>(null);
  const [larguraGrupo, setLarguraGrupo] = useState(0);
  const [larguraFaixa, setLarguraFaixa] = useState(0);
  const [repeticoes, setRepeticoes] = useState(1);
  const [pausado, setPausado] = useState(false);
  const [arrastando, setArrastando] = useState(false);
  const [reduzido, setReduzido] = useState(false);
  const arraste = useRef({ x: 0, scroll: 0, moveu: false });
  const arrastandoRef = useRef(false);

  const parado = pausado || arrastando || reduzido;
  const animar = !reduzido;

  useEffect(() => {
    setReduzido(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }, []);

  useEffect(() => {
    const faixa = faixaRef.current;
    const grupoEl = grupoRef.current;
    if (!faixa || !grupoEl) return;

    const medir = () => {
      const grupo = grupoEl.offsetWidth;
      const visivel = faixa.clientWidth;
      setLarguraGrupo(grupo);
      setLarguraFaixa(visivel);
      // Repetir a lista o suficiente para a emenda (uma "metade") ficar sempre
      // além do limite de rolagem; senão o scrollLeft bate no fim e trava.
      setRepeticoes(grupo > 0 && visivel > 0 ? Math.max(1, Math.ceil(visivel / grupo)) : 1);
    };

    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(grupoEl);
    observador.observe(faixa);
    return () => observador.disconnect();
  }, [itens.length]);

  useEffect(() => {
    const el = faixaRef.current;
    const ciclo = larguraGrupo * repeticoes;
    if (!el || parado || !animar || ciclo <= 0) return;
    let raf = 0;
    let anterior = performance.now();
    // A emenda é no fim de uma "metade" (as repetições), não em scrollWidth / 2.
    // Rolar para a direita significa diminuir a posição e recomeçar no fim do
    // ciclo, para a faixa continuar emendando sem salto.
    let posicao = el.scrollLeft % ciclo;
    if (posicao <= 0) posicao = ciclo;

    const passo = (agora: number) => {
      const dt = Math.min(64, agora - anterior);
      anterior = agora;
      posicao -= (VELOCIDADE * dt) / 1000;
      if (posicao <= 0) posicao += ciclo;
      el.scrollLeft = posicao;
      raf = requestAnimationFrame(passo);
    };

    raf = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(raf);
  }, [parado, animar, larguraGrupo, repeticoes]);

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

  function grupo(oculto: boolean, primeiro = false) {
    return (
      <div ref={primeiro ? grupoRef : undefined} className='flex shrink-0 items-center gap-2 py-2 ps-2' aria-hidden={oculto || undefined}>
        {itens.map((it) => (
          <div
            key={it.simbolo}
            className='flex shrink-0 items-center gap-2.5 rounded-xl border border-border-button-default bg-background-primary-default px-3 py-2'
          >
            <span className='text-body-2-semibold text-text-primary'>{it.simbolo}</span>
            <span className='text-caption-1-regular tabular-nums text-text-secondary'>{v.brlMercado(it.preco)}</span>
            {it.variacao != null ? (
              <span className={`inline-flex items-center gap-0.5 text-caption-1-semibold tabular-nums ${it.usuario && v.oculto ? 'text-text-primary' : it.variacao > 0 ? 'text-state-success-text' : it.variacao < 0 ? 'text-text-error-primary' : 'text-text-tertiary'}`}>
                {it.variacao > 0
                  ? <AltArrowUpLinear size={12} aria-hidden />
                  : it.variacao < 0
                    ? <AltArrowDownLinear size={12} aria-hidden />
                    : null}
                {it.usuario ? v.pct(it.variacao) : v.pctMercado(it.variacao)}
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
          {Array.from({ length: repeticoes }, (_, i) => (
            <Fragment key={`a${i}`}>{grupo(i !== 0, i === 0)}</Fragment>
          ))}
          {Array.from({ length: repeticoes }, (_, i) => (
            <Fragment key={`b${i}`}>{grupo(true)}</Fragment>
          ))}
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
