'use client';

import { useMemo, useState, type ComponentType } from 'react';
import { ChartSquareLinear, CheckCircleLinear, MoneyBagLinear, WalletLinear } from 'solar-icon-set';
import type { Cotacao, Lancamento } from '@/lib/supabase';
import {
  janelaDoPeriodo,
  montarSeriePatrimonio,
  PERIODOS,
  variacaoDaSerie,
  type Periodo,
} from '@/lib/historico-carteira';
import { coberturaTotal, montarSerieTotal } from '@/lib/patrimonio';
import { caixinhaBalance, type FinancialEntry } from '@/lib/finance';
import { usePatrimonioOpcoes } from '@/lib/patrimonio-opcoes';
import { cx } from '@/utils/cx';
import { Surface } from '@/components/ui/surface';
import { Skeleton } from '@/components/ui/skeleton';
import { Money, Delta, DeltaPill } from '@/components/ui/money';
import { Valor } from '@/components/ui/valor';
import { GraficoPatrimonio } from '@/components/carteira/GraficoPatrimonio';
import { useSeriesPrecos } from '@/components/carteira/use-historico';
import { useDensidade } from '@/lib/densidade';

const ROTULO_CURTO: Record<Periodo, string> = {
  '24h': '24h',
  '7d': '7d',
  '30d': '30d',
  '90d': '90d',
  total: 'Total',
};

function SeletorPeriodo({ valor, onChange }: { valor: Periodo; onChange: (p: Periodo) => void }) {
  return (
    <div
      role='group'
      aria-label='Período do gráfico'
      className='flex w-full shrink-0 gap-0.5 rounded-full bg-background-tertiary-default p-1 sm:w-auto'
    >
      {PERIODOS.map((p) => {
        const ativo = p.valor === valor;
        return (
          <button
            key={p.valor}
            type='button'
            aria-pressed={ativo}
            onClick={() => onChange(p.valor)}
            className={cx(
              'flex h-9 min-w-0 flex-1 items-center justify-center whitespace-nowrap rounded-full px-1 text-caption-1-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring sm:flex-none',
              ativo
                ? 'bg-background-primary-default text-text-primary shadow-xs'
                : 'text-text-secondary hover:text-text-primary',
            )}
          >
            <span className='min-[360px]:hidden'>{ROTULO_CURTO[p.valor]}</span>
            <span className='hidden min-[360px]:inline'>{p.rotulo}</span>
          </button>
        );
      })}
    </div>
  );
}

function ComponenteChip({ ativo, rotulo, valor, onToggle }: {
  ativo: boolean;
  rotulo: string;
  valor: number;
  onToggle: () => void;
}) {
  return (
    <button
      type='button'
      aria-pressed={ativo}
      aria-label={`${ativo ? 'Ocultar' : 'Mostrar'} ${rotulo} no patrimônio`}
      onClick={onToggle}
      className={cx(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-caption-1-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring',
        ativo
          ? 'border-accent-200 bg-accent-50 text-accent-700 dark:border-accent-800 dark:bg-accent-900/60 dark:text-accent-300'
          : 'border-border-button-default text-text-tertiary hover:text-text-primary',
      )}
    >
      {ativo ? (
        <CheckCircleLinear size={14} aria-hidden />
      ) : (
        <span className='size-3.5 shrink-0 rounded-full border border-current' aria-hidden />
      )}
      {rotulo}
      {ativo ? (
        <span className='text-caption-1-semibold text-text-secondary'>
          <Money valor={valor} />
        </span>
      ) : null}
    </button>
  );
}

function Metrica({
  icone: Icone,
  tom,
  rotulo,
  children,
}: {
  icone: ComponentType<{ size?: number; className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  tom: 'accent' | 'success' | 'neutro';
  rotulo: string;
  children: React.ReactNode;
}) {
  return (
    <div className='flex min-w-0 flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-3'>
      <span
        className={cx(
          'grid size-8 shrink-0 place-items-center rounded-xl',
          tom === 'accent'
            ? 'bg-accent-50 text-accent-700 dark:bg-accent-900/60 dark:text-accent-300'
            : tom === 'success'
              ? 'bg-state-success-base text-state-success-text'
              : 'bg-background-tertiary-default text-text-secondary',
        )}
        aria-hidden
      >
        <Icone size={16} />
      </span>
      <div className='min-w-0 w-full'>
        <p className='truncate text-caption-1-regular text-text-tertiary'>{rotulo}</p>
        <p className='truncate text-body-medium tabular-nums text-text-primary'>{children}</p>
      </div>
    </div>
  );
}

export function CartaoPatrimonio({
  lancs,
  cots,
  ids,
  atual,
  dinheiro,
  entries,
  investido,
  realizado,
  naoReal,
  pctNaoReal,
  semDados,
  carregando,
}: {
  lancs: Lancamento[];
  cots: Cotacao[];
  ids: Map<string, string>;
  atual: number;
  /** Saldo acumulado de entradas e saídas de dinheiro. */
  dinheiro: number;
  entries: FinancialEntry[];
  investido: number;
  realizado: number;
  naoReal: number;
  pctNaoReal: number;
  semDados: boolean;
  carregando: boolean;
}) {
  const [periodo, setPeriodo] = useState<Periodo>('30d');
  const { densidade } = useDensidade();
  const compacto = densidade !== 'confortavel';
  const enxuto = densidade === 'enxuto';

  const precosAtuais = useMemo(
    () => new Map(cots.map((c) => [c.simbolo.toUpperCase(), c.cotacao])),
    [cots],
  );

  const janela = useMemo(() => janelaDoPeriodo(periodo, lancs), [periodo, lancs]);
  const { series, carregando: historicoCarregando, falhou, recarregar } = useSeriesPrecos(ids, janela.dias);

  const { pontos, cobertura } = useMemo(
    () => montarSeriePatrimonio({
      lancs,
      series,
      precosAtuais,
      inicio: janela.inicio,
    }),
    [lancs, series, precosAtuais, janela.inicio],
  );

  const { opcoes, alternar } = usePatrimonioOpcoes();
  const caixinha = useMemo(() => caixinhaBalance(entries), [entries]);
  const temCripto = lancs.length > 0 || atual !== 0;
  const temDinheiro = entries.length > 0;
  const temCaixinha = caixinha > 0;
  const semDadosCard = semDados && !temDinheiro;

  const pontosTotal = useMemo(
    () => montarSerieTotal({
      pontos,
      entries,
      inicio: janela.inicio,
      componentes: opcoes,
    }),
    [pontos, entries, janela.inicio, opcoes],
  );
  const total =
    (opcoes.cripto ? atual : 0) +
    (opcoes.dinheiro ? dinheiro : 0) +
    (opcoes.caixinha ? caixinha : 0);
  const coberturaConsolidada = coberturaTotal({
    coberturaCripto: opcoes.cripto && pontos.length ? cobertura : 0,
    crypto: atual,
    cash: dinheiro,
    caixinha,
    componentes: opcoes,
  });

  const variacao = useMemo(() => variacaoDaSerie(pontosTotal), [pontosTotal]);
  const semSerie = falhou && opcoes.cripto;
  const temPeriodo = !historicoCarregando && pontosTotal.length >= 2 && coberturaConsolidada >= 0.999 && !semSerie;

  return (
    <Surface className='relative mb-4 overflow-hidden p-5 max-md:mb-6 lg:p-6'>
      <div aria-hidden className='pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent-500/50 to-transparent' />

      {carregando ? (
        <div className='space-y-4' aria-busy>
          <div className='flex items-center justify-between gap-3'>
            <Skeleton className='h-4 w-40' />
            <Skeleton className='h-9 w-56 rounded-full' />
          </div>
          <Skeleton className='h-12 w-64' />
          <Skeleton className='h-5 w-52' />
          <Skeleton className='h-[176px] w-full rounded-2xl' />
          <div className='grid grid-cols-2 gap-4 border-t border-separator-border pt-4'>
            <div className='space-y-2'><Skeleton className='h-3 w-20' /><Skeleton className='h-5 w-28' /></div>
            <div className='space-y-2'><Skeleton className='h-3 w-24' /><Skeleton className='h-5 w-28' /></div>
          </div>
        </div>
      ) : (
        <>
          <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
            <div className='flex items-center gap-2.5'>
              <span className='grid size-8 shrink-0 place-items-center rounded-xl bg-accent-50 text-accent-700 dark:bg-accent-900/60 dark:text-accent-300' aria-hidden>
                <ChartSquareLinear size={16} />
              </span>
              <p className='text-caption-1-medium uppercase tracking-[0.08em] text-text-tertiary'>
                Patrimônio total
              </p>
            </div>
            <SeletorPeriodo valor={periodo} onChange={setPeriodo} />
          </div>

          <p className='mt-4 text-[clamp(1.9rem,10.5vw,3.25rem)] font-semibold leading-none tracking-tight tabular-nums text-text-primary'>
            {semDadosCard ? '—' : <Valor tipo='brl' valor={total} />}
          </p>

          {!semDadosCard ? (
            <div className='mt-3 flex flex-wrap items-center gap-1.5'>
              {temCripto ? (
                <ComponenteChip
                  ativo={opcoes.cripto}
                  rotulo='Cripto'
                  valor={atual}
                  onToggle={() => alternar('cripto')}
                />
              ) : null}
              {temDinheiro ? (
                <ComponenteChip
                  ativo={opcoes.dinheiro}
                  rotulo='Dinheiro'
                  valor={dinheiro}
                  onToggle={() => alternar('dinheiro')}
                />
              ) : null}
              {temCaixinha ? (
                <ComponenteChip
                  ativo={opcoes.caixinha}
                  rotulo='Caixinha'
                  valor={caixinha}
                  onToggle={() => alternar('caixinha')}
                />
              ) : null}
            </div>
          ) : null}

          {semDadosCard ? (
            <p className='mt-3 text-body-2-regular text-text-tertiary'>Sem dados para exibir</p>
          ) : (
            <div
              className='mt-3.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5'
              title={temPeriodo ? 'Variação do patrimônio no período, incluindo aportes e vendas' : undefined}
            >
              {temPeriodo && variacao?.percentual != null ? (
                <>
                  <DeltaPill valor={variacao.percentual} />
                  <Money valor={variacao.absoluta} tom='auto' className='text-body-2-semibold' />
                  <span className='text-body-2-regular text-text-tertiary'>no período</span>
                </>
              ) : opcoes.cripto && atual > 0 ? (
                <>
                  <DeltaPill valor={pctNaoReal} />
                  <Money valor={naoReal} tom='auto' className='text-body-2-semibold' />
                  <span className='text-body-2-regular text-text-tertiary'>não realizado</span>
                </>
              ) : null}
            </div>
          )}

          {!semDadosCard ? (
            <GraficoPatrimonio
              pontos={pontosTotal}
              carregando={opcoes.cripto && historicoCarregando && !falhou}
              falhou={semSerie}
              cobertura={coberturaConsolidada}
              onRecarregar={recarregar}
              variacao={variacao}
              altura={enxuto ? 96 : compacto ? 124 : 150}
            />
          ) : null}

          {janela.limitado ? (
            <p className='mt-1 text-caption-1-regular text-text-tertiary'>
              O histórico do plano atual cobre os últimos 12 meses.
            </p>
          ) : null}

          {opcoes.cripto ? (
            <>
              <div className='mt-5 grid grid-cols-2 gap-4 border-t border-separator-border pt-4'>
                <Metrica icone={WalletLinear} tom='accent' rotulo='Capital investido'>
                  {semDadosCard ? '—' : <Valor tipo='brl' valor={investido} />}
                </Metrica>
                <Metrica icone={MoneyBagLinear} tom='neutro' rotulo='Lucro realizado'>
                  {semDadosCard ? '—' : <Money valor={realizado} />}
                </Metrica>
              </div>

              {!semDadosCard ? (
                <div className='mt-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t border-separator-border pt-3 text-caption-1-regular text-text-tertiary'>
                  <span className='whitespace-nowrap'>Resultado não realizado</span>
                  <span className='flex shrink-0 items-center gap-2'>
                    <Money valor={naoReal} tom='auto' className='text-caption-1-semibold' />
                    <Delta valor={pctNaoReal} className='text-caption-1-semibold' />
                  </span>
                </div>
              ) : null}
            </>
          ) : null}
        </>
      )}
    </Surface>
  );
}
