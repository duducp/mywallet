'use client';

import { ArrowRightLinear, MagicStickLinear } from 'solar-icon-set';
import type { AnaliseMercado, AtivoAnalise, Risco, Sugestao, Tendencia } from '@/lib/analise';
import type { Posicao } from '@/lib/carteira';
import { EPS } from '@/lib/carteira';
import { useValores } from '@/lib/privacidade';
import { Surface } from '@/components/ui/surface';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/base/buttons/button';
import { Valor } from '@/components/ui/valor';
import IconeCripto from '@/components/IconeCripto';
import { cx } from '@/utils/cx';
import { useDensidade } from '@/lib/densidade';

const ORDEM: Record<Sugestao, number> = {
  vender_parcial: 0,
  comprar_aos_poucos: 1,
  aguardar: 2,
  manter: 3,
};

const ROTULO: Record<Sugestao, string> = {
  manter: 'Manter',
  comprar_aos_poucos: 'Comprar',
  vender_parcial: 'Vender',
  aguardar: 'Aguardar',
};

const TOM: Record<Sugestao, string> = {
  manter: 'bg-background-tertiary-default text-text-secondary',
  comprar_aos_poucos: 'bg-state-success-base text-state-success-text',
  vender_parcial: 'bg-background-tertiary-error text-text-error-primary',
  aguardar: 'bg-state-warning-base text-state-warning-text',
};

const TOM_RISCO: Record<Risco, string> = {
  baixo: 'text-state-success-text',
  medio: 'text-state-warning-text',
  alto: 'text-text-error-primary',
};

const ROTULO_RISCO: Record<Risco, string> = {
  baixo: 'Risco baixo',
  medio: 'Risco médio',
  alto: 'Risco alto',
};

function motivoCurto(a: AtivoAnalise): string {
  if (a.motivo) return a.motivo;
  if (a.sugestao === 'vender_parcial') return 'Sugestão de reduzir parte da posição, se fizer sentido para o seu plano.';
  if (a.sugestao === 'comprar_aos_poucos') return 'Entrada gradual, se estiver no seu plano.';
  if (a.sugestao === 'aguardar') return 'Sem gatilho claro para comprar ou vender agora.';
  return 'Sem sinal forte de mudança.';
}

function rotuloTendencia(t: Tendencia) {
  if (t === 'alta') return 'Alta';
  if (t === 'baixa') return 'Baixa';
  return 'Lateral';
}

function rotuloRsi(rsi: number | null) {
  if (rsi == null) return null;
  const n = Math.round(rsi);
  if (n <= 30) return `RSI ${n} · sobrevendido`;
  if (n >= 70) return `RSI ${n} · sobrecomprado`;
  return `RSI ${n}`;
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className='rounded-full bg-background-tertiary-default px-2 py-0.5 text-caption-1-regular text-text-secondary'>
      {children}
    </span>
  );
}

function DataAnalise({ iso }: { iso: string }) {
  const data = new Date(iso);
  const hoje = new Date();
  const mesmoDia = data.toDateString() === hoje.toDateString();
  const hora = data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  if (mesmoDia) return <>hoje, {hora}</>;
  return <>{data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}, {hora}</>;
}

export function DicasAssistente({ analise, carregando, posicoes, onAbrir }: {
  analise: AnaliseMercado | null;
  carregando: boolean;
  posicoes: Posicao[];
  onAbrir: () => void;
}) {
  const v = useValores();
  const { densidade } = useDensidade();
  const compacto = densidade !== 'padrao';
  const enxuto = densidade === 'enxuto';
  const limite = enxuto ? 1 : compacto ? 2 : 3;
  const saldo = new Map<string, number>();
  for (const p of posicoes) {
    if (p.saldo <= EPS) continue;
    const s = p.simbolo.toUpperCase();
    saldo.set(s, (saldo.get(s) ?? 0) + p.saldo);
  }

  const vistos = new Set<string>();
  const dicas = (analise?.ativos ?? [])
    .filter((a) => (saldo.get(a.simbolo.toUpperCase()) ?? 0) > EPS)
    .sort((a, b) => ORDEM[a.sugestao] - ORDEM[b.sugestao] || b.confianca - a.confianca)
    .filter((a) => {
      const s = a.simbolo.toUpperCase();
      if (vistos.has(s)) return false;
      vistos.add(s);
      return true;
    })
    .slice(0, limite);

  const desatualizada = analise ? Date.now() - new Date(analise.geradoEm).getTime() > 6 * 3600000 : false;

  if (carregando) {
    return (
      <Surface className={cx(enxuto ? 'mb-2.5 p-3.5' : compacto ? 'mb-3 p-4' : 'mb-4 p-4')} aria-busy>
        <div className='flex items-center justify-between gap-3'>
          <div className='flex items-center gap-2.5'>
            <Skeleton className='size-9 rounded-xl' />
            <div className='space-y-1.5'>
              <Skeleton className='h-4 w-36' />
              <Skeleton className='h-3 w-24' />
            </div>
          </div>
          <Skeleton className='h-8 w-24 rounded-full' />
        </div>
        <Skeleton className='mt-4 h-4 w-3/4' />
        <Skeleton className='mt-2 h-4 w-1/2' />
      </Surface>
    );
  }

  if (!analise) {
    return (
      <Surface className={cx(enxuto ? 'mb-2.5 p-3.5' : compacto ? 'mb-3 p-4' : 'mb-4 p-4')}>
        <div className='flex items-start gap-3'>
          <span className='grid size-9 shrink-0 place-items-center rounded-xl bg-accent-50 text-accent-700 dark:bg-accent-900/60 dark:text-accent-300' aria-hidden>
            <MagicStickLinear size={17} />
          </span>
          <div className='min-w-0 flex-1'>
            <p className='text-body-medium text-text-primary'>Dicas do assistente</p>
            <p className='mt-0.5 text-caption-1-regular text-text-tertiary'>
              Receba uma leitura da carteira e sugestões para os seus ativos.
            </p>
          </div>
        </div>
        <Button variant='secondary' size='small' className='mt-3' onClick={onAbrir}>
          Gerar análise
        </Button>
      </Surface>
    );
  }

  const principal = dicas[0];

  return (
    <Surface
      className={cx(
        'overflow-hidden',
        enxuto ? 'mb-2.5 p-3.5' : compacto ? 'mb-3 p-4' : 'mb-4 p-4 lg:p-5',
      )}
    >
      <div className='flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3'>
        <div className='flex min-w-0 items-center gap-2.5'>
          <span className='grid size-9 shrink-0 place-items-center rounded-xl bg-accent-50 text-accent-700 dark:bg-accent-900/60 dark:text-accent-300' aria-hidden>
            <MagicStickLinear size={17} />
          </span>
          <div className='min-w-0'>
            <p className='truncate text-body-medium text-text-primary'>Dicas do assistente</p>
            <p className='truncate text-caption-1-regular text-text-tertiary'>
              Análise de <DataAnalise iso={analise.geradoEm} />
              {desatualizada ? ' · pode estar desatualizada' : ''}
            </p>
          </div>
        </div>
        <Button
          variant='primary'
          size='small'
          trailingIcon={ArrowRightLinear}
          onClick={onAbrir}
          className='self-end rounded-full sm:shrink-0'
        >
          {desatualizada ? 'Atualizar' : 'Ver análise'}
        </Button>
      </div>

      <p className={cx('text-body-2-regular text-text-secondary', enxuto ? 'mt-2 line-clamp-1' : 'mt-3 line-clamp-2')}>
        {v.oculto
          ? `Risco ${analise.risco === 'medio' ? 'médio' : analise.risco}. ${principal ? `${principal.simbolo} em tendência de ${principal.tendencia}.` : ''} Toque no olho para ver o resumo completo.`
          : analise.resumo}
      </p>

      <div className={cx('mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-caption-1-regular text-text-tertiary', enxuto && 'hidden')}>
        <span className={cx('font-medium', TOM_RISCO[analise.risco])}>{ROTULO_RISCO[analise.risco]}</span>
        <span aria-hidden>·</span>
        <span>{analise.ativos.length} ativo(s) analisado(s)</span>
      </div>

      {dicas.length ? (
        <ul className='mt-3 divide-y divide-separator-border border-t border-separator-border'>
          {dicas.map((a) => {
            const rsi = rotuloRsi(a.rsi14);
            return (
              <li key={a.simbolo} className='py-2.5'>
                <div className='flex items-center gap-2.5'>
                  <span className={cx('shrink-0 rounded-full px-2 py-0.5 text-caption-1-semibold', TOM[a.sugestao])}>
                    {ROTULO[a.sugestao]}
                  </span>
                  <span className='flex min-w-0 items-center gap-1.5'>
                    <IconeCripto simbolo={a.simbolo} tamanho={18} />
                    <span className='text-body-2-semibold text-text-primary'>{a.simbolo}</span>
                  </span>
                  <span className='ms-auto shrink-0 text-caption-1-medium tabular-nums text-text-secondary'>
                    {v.brlMercado(a.precoAtual)}
                  </span>
                </div>
                <p className='mt-1 line-clamp-1 text-caption-1-regular text-text-tertiary'>
                  {v.oculto ? 'Detalhe oculto junto com os valores da carteira.' : motivoCurto(a)}
                </p>
                {!enxuto ? (
                  <div className='mt-1.5 flex flex-wrap items-center gap-1.5'>
                    <Chip>{rotuloTendencia(a.tendencia)}</Chip>
                    {rsi ? <Chip>{rsi}</Chip> : null}
                    <Chip>{Math.round(a.confianca)}% de confiança</Chip>
                    {a === principal && a.variacao7d != null ? (
                      <Chip>7d {v.pctMercado(a.variacao7d)}</Chip>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className='mt-3 text-caption-1-regular text-text-tertiary'>
          A análise salva não tem sugestões para as suas posições atuais. Gere uma nova análise.
        </p>
      )}

      <p className='mt-2 border-t border-separator-border pt-2.5 text-caption-1-regular text-text-tertiary'>
        Sugestões geradas por IA. Não é recomendação de investimento.
      </p>
    </Surface>
  );
}
