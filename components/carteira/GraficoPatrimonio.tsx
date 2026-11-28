'use client';

import { useCallback, useEffect, useId, useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { RefreshLinear } from 'solar-icon-set';
import { cx } from '@/utils/cx';
import { useValores } from '@/lib/privacidade';
import { diaCurto, type PontoPatrimonio } from '@/lib/historico-carteira';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/base/buttons/button';

const GUTTER = 52;

function compacto(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `${(n / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`;
  if (abs >= 1_000) return `${(n / 1_000).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} mil`;
  return n.toLocaleString('pt-BR', { maximumFractionDigits: 0 });
}

// Catmull-Rom → cubic Bézier: mantém a linha suave sem perder os pontos reais.
function caminhoSuave(pontos: { x: number; y: number }[]): string {
  if (pontos.length < 2) return '';
  let d = `M${pontos[0].x.toFixed(2)},${pontos[0].y.toFixed(2)}`;
  for (let i = 0; i < pontos.length - 1; i++) {
    const p0 = pontos[i - 1] ?? pontos[i];
    const p1 = pontos[i];
    const p2 = pontos[i + 1];
    const p3 = pontos[i + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C${c1x.toFixed(2)},${c1y.toFixed(2)} ${c2x.toFixed(2)},${c2y.toFixed(2)} ${p2.x.toFixed(2)},${p2.y.toFixed(2)}`;
  }
  return d;
}

export function GraficoPatrimonio({
  pontos,
  carregando,
  falhou,
  cobertura,
  onRecarregar,
  variacao,
  altura = 176,
}: {
  pontos: PontoPatrimonio[];
  carregando: boolean;
  falhou: boolean;
  cobertura: number;
  onRecarregar: () => void;
  variacao: { absoluta: number; percentual: number | null } | null;
  altura?: number;
}) {
  const v = useValores();
  const id = useId().replace(/:/g, '');
  const [largura, setLargura] = useState(0);
  const [ativo, setAtivo] = useState<number | null>(null);
  // Ref em estado: o elemento do gráfico só monta depois do carregamento.
  const [area, setArea] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!area) return;
    const medir = () => setLargura(Math.round(area.clientWidth));
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(area);
    return () => observador.disconnect();
  }, [area]);

  const semDados = !carregando && (falhou || pontos.length < 2 || cobertura < 0.999);

  const desenho = useMemo(() => {
    if (largura <= 0 || pontos.length < 2) return null;
    const gutter = v.oculto ? 0 : GUTTER;
    const larguraPlot = Math.max(1, largura - gutter - 6);
    const alturaPlot = altura - 10;

    const valores = pontos.map((p) => p.valor);
    let min = Math.min(...valores);
    let max = Math.max(...valores);
    if (min === max) { min -= 1; max += 1; }
    const folga = (max - min) * 0.12;
    min -= folga;
    max += folga;

    const x = (i: number) => gutter + (i / (pontos.length - 1)) * larguraPlot;
    const y = (valor: number) => 5 + (1 - (valor - min) / (max - min)) * alturaPlot;

    const coords = pontos.map((p, i) => ({ x: x(i), y: y(p.valor) }));
    const linha = caminhoSuave(coords);
    const base = 5 + alturaPlot;
    const area = `${linha} L${coords[coords.length - 1].x.toFixed(2)},${base.toFixed(2)} L${coords[0].x.toFixed(2)},${base.toFixed(2)} Z`;

    return { gutter, larguraPlot, coords, linha, area, base, min, max, x, y };
  }, [largura, pontos, v.oculto, altura]);

  const aoMover = useCallback((e: PointerEvent<HTMLDivElement>) => {
    if (!desenho || !area) return;
    const rect = area.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const inicio = desenho.gutter;
    const fim = desenho.gutter + desenho.larguraPlot;
    if (px < inicio || px > fim) { setAtivo(null); return; }
    const indice = Math.round(((px - inicio) / desenho.larguraPlot) * (pontos.length - 1));
    setAtivo(Math.max(0, Math.min(pontos.length - 1, indice)));
  }, [desenho, pontos.length]);

  function aoTeclar(e: KeyboardEvent<HTMLDivElement>) {
    if (!pontos.length) return;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const atual = ativo ?? pontos.length - 1;
    setAtivo(Math.max(0, Math.min(pontos.length - 1, atual + (e.key === 'ArrowRight' ? 1 : -1))));
  }

  const pct = variacao?.percentual ?? null;
  const positivo = (pct ?? 0) > 0;
  const neutro = pct == null || pct === 0;
  const corLinha = v.oculto || neutro
    ? 'text-text-secondary'
    : positivo ? 'text-state-success-text' : 'text-text-error-primary';

  const resumo = pontos.length >= 2 && !semDados
    ? `Evolução do patrimônio de ${diaCurto(pontos[0].t)} a ${diaCurto(pontos[pontos.length - 1].t)}. Use as setas para percorrer os dias.`
    : 'Evolução do patrimônio indisponível.';

  if (carregando) {
    return (
      <div className='mt-5' aria-busy>
        <Skeleton className={cx('w-full rounded-2xl', altura === 112 ? 'h-28' : altura === 144 ? 'h-36' : 'h-44')} />
      </div>
    );
  }

  if (semDados) {
    return (
      <div className='mt-5 flex flex-col items-start gap-2 rounded-2xl border border-dashed border-border-button-default bg-background-primary-default/40 p-4'>
        <p className='text-body-2-medium text-text-primary'>
          {falhou ? 'Histórico de preços indisponível agora' : 'Ainda não há histórico suficiente'}
        </p>
        <p className='text-caption-1-regular text-text-tertiary'>
          {falhou
            ? 'Não foi possível falar com a CoinGecko. O patrimônio atual continua correto; tente de novo em instantes.'
            : 'O gráfico aparece quando a CoinGecko reconhece os ativos da carteira e há pelo menos dois dias de preços.'}
        </p>
        {falhou ? (
          <Button variant='ghost' size='small' leadingIcon={RefreshLinear} onClick={onRecarregar} className='-ms-1'>
            Tentar de novo
          </Button>
        ) : null}
      </div>
    );
  }

  // O contêiner com ref precisa existir desde o primeiro render para o
  // ResizeObserver medir a largura e liberar o desenho.
  const indiceAtivo = desenho ? (ativo ?? pontos.length - 1) : 0;
  const pontoAtivo = desenho?.coords[indiceAtivo] ?? null;
  const dadoAtivo = pontos[indiceAtivo] ?? null;
  const rotuloY = desenho ? [desenho.max, (desenho.max + desenho.min) / 2, desenho.min] : [];

  return (
    <div
      ref={setArea}
      role={desenho ? 'group' : undefined}
      aria-label={desenho ? resumo : undefined}
      tabIndex={desenho ? 0 : undefined}
      onKeyDown={aoTeclar}
      onBlur={() => setAtivo(null)}
      onPointerMove={aoMover}
      onPointerDown={aoMover}
      onPointerLeave={() => setAtivo(null)}
      className='relative mt-5 touch-pan-y outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background-secondary-default'
    >
      {desenho ? (
        <>
          <svg
            width={largura}
            height={altura}
            viewBox={`0 0 ${largura} ${altura}`}
            className={cx('block overflow-visible', corLinha)}
            aria-hidden
          >
            <defs>
              <linearGradient id={`area-${id}`} x1='0' y1='0' x2='0' y2='1'>
                <stop offset='0%' stopColor='currentColor' stopOpacity='0.26' />
                <stop offset='70%' stopColor='currentColor' stopOpacity='0.05' />
                <stop offset='100%' stopColor='currentColor' stopOpacity='0' />
              </linearGradient>
            </defs>

            {!v.oculto ? (
              <g className='text-text-tertiary'>
                {rotuloY.map((valor, i) => {
                  const y = 5 + (i / 2) * (altura - 15);
                  return (
                    <g key={i}>
                      <line
                        x1={GUTTER}
                        x2={largura}
                        y1={y}
                        y2={y}
                        stroke='currentColor'
                        strokeOpacity={i === 2 ? 0.22 : 0.12}
                        strokeDasharray={i === 2 ? undefined : '3 5'}
                      />
                      <text x={0} y={y + 3.5} fontSize='10' fill='currentColor' className='tabular-nums'>
                        {compacto(valor)}
                      </text>
                    </g>
                  );
                })}
              </g>
            ) : null}

            <path d={desenho.area} fill={`url(#area-${id})`} />
            <path d={desenho.linha} fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round' />

            {ativo != null && pontoAtivo ? (
              <g>
                <line
                  x1={pontoAtivo.x}
                  x2={pontoAtivo.x}
                  y1={5}
                  y2={desenho.base}
                  stroke='currentColor'
                  strokeOpacity='0.35'
                  strokeDasharray='3 4'
                />
                <circle cx={pontoAtivo.x} cy={pontoAtivo.y} r='4.5' fill='currentColor' stroke='var(--color-background-secondary-default)' strokeWidth='2' />
              </g>
            ) : (
              <circle
                cx={desenho.coords[desenho.coords.length - 1].x}
                cy={desenho.coords[desenho.coords.length - 1].y}
                r='4'
                fill='currentColor'
                stroke='var(--color-background-secondary-default)'
                strokeWidth='2'
              />
            )}
          </svg>

          <div
            className='mt-1 flex items-center justify-between text-caption-1-regular tabular-nums text-text-tertiary'
            style={{ paddingInlineStart: v.oculto ? 0 : GUTTER }}
          >
            <span>{diaCurto(pontos[0].t)}</span>
            <span>{diaCurto(pontos[pontos.length - 1].t)}</span>
          </div>

          {ativo != null && dadoAtivo && pontoAtivo ? (
            <div
              aria-hidden
              className={cx(
                'pointer-events-none absolute z-10 rounded-xl border border-border-button-default bg-background-primary-default px-3 py-2 shadow-lg',
                pontoAtivo.x > largura * 0.62 ? '-translate-x-full' : '',
              )}
              style={{
                left: pontoAtivo.x + (pontoAtivo.x > largura * 0.62 ? -10 : 10),
                top: Math.max(0, pontoAtivo.y - 62),
              }}
            >
              <p className='whitespace-nowrap text-caption-1-regular text-text-tertiary'>{diaCurto(dadoAtivo.t)}</p>
              <p className='whitespace-nowrap text-body-2-semibold tabular-nums text-text-primary'>{v.brl(dadoAtivo.valor)}</p>
            </div>
          ) : null}
        </>
      ) : (
        <div style={{ height: altura }} aria-hidden />
      )}
    </div>
  );
}
