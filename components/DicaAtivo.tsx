'use client';

import { ArrowRightLinear, MagicStickLinear } from 'solar-icon-set';
import type { AtivoAnalise, Sugestao, Tendencia } from '@/lib/analise';
import { useValores } from '@/lib/privacidade';
import { Button } from '@/components/base/buttons/button';
import { Skeleton } from '@/components/ui/skeleton';

const ROTULO: Record<Sugestao, string> = {
  manter: 'Manter',
  comprar_aos_poucos: 'Comprar aos poucos',
  vender_parcial: 'Vender parcial',
  aguardar: 'Aguardar',
};

const TOM: Record<Sugestao, string> = {
  manter: 'bg-background-tertiary-default text-text-secondary',
  comprar_aos_poucos: 'bg-state-success-base text-state-success-text',
  vender_parcial: 'bg-background-tertiary-error text-text-error-primary',
  aguardar: 'bg-state-warning-base text-state-warning-text',
};

function rotuloTendencia(t: Tendencia) {
  if (t === 'alta') return 'Tendência de alta';
  if (t === 'baixa') return 'Tendência de baixa';
  return 'Tendência lateral';
}

function rotuloRsi(rsi: number | null) {
  if (rsi == null) return null;
  const n = Math.round(rsi);
  if (n <= 30) return `RSI ${n} · sobrevendido`;
  if (n >= 70) return `RSI ${n} · sobrecomprado`;
  return `RSI ${n}`;
}

export function DicaAtivo({ ativo, geradoEm, carregando, onAbrir }: {
  ativo: AtivoAnalise | null;
  geradoEm: string | null;
  carregando: boolean;
  onAbrir: () => void;
}) {
  const v = useValores();

  if (carregando) {
    return (
      <div className='space-y-3' aria-busy>
        <Skeleton className='h-4 w-40' />
        <Skeleton className='h-16 w-full rounded-2xl' />
        <Skeleton className='h-4 w-2/3' />
      </div>
    );
  }

  if (!ativo) {
    return (
      <>
        <div className='flex items-start gap-3'>
          <span className='grid size-10 shrink-0 place-items-center rounded-2xl bg-accent-50 text-accent-700 dark:bg-accent-900/60 dark:text-accent-300'>
            <MagicStickLinear size={18} />
          </span>
          <div className='min-w-0'>
            <p className='text-body-medium text-text-primary'>Dicas do assistente</p>
            <p className='mt-0.5 text-caption-1-regular text-text-tertiary'>
              {geradoEm
                ? 'A última análise ainda não tem uma dica para este ativo.'
                : 'Gere uma análise para receber dicas dos seus ativos.'}
            </p>
          </div>
        </div>
        <Button variant='secondary' size='small' className='mt-4' leadingIcon={MagicStickLinear} onClick={onAbrir}>
          Abrir análises
        </Button>
      </>
    );
  }

  const desatualizada = geradoEm ? Date.now() - new Date(geradoEm).getTime() > 6 * 3600000 : false;

  return (
    <>
      <div className='flex items-start justify-between gap-3'>
        <div className='flex min-w-0 items-center gap-3'>
          <span className='grid size-10 shrink-0 place-items-center rounded-2xl bg-accent-50 text-accent-700 dark:bg-accent-900/60 dark:text-accent-300'>
            <MagicStickLinear size={18} />
          </span>
          <div className='min-w-0'>
            <p className='text-body-medium text-text-primary'>Dicas do assistente</p>
            <p className='truncate text-caption-1-regular text-text-tertiary'>
              {geradoEm
                ? `Análise de ${new Date(geradoEm).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}${desatualizada ? ' · pode estar desatualizada' : ''}`
                : 'Última análise salva'}
            </p>
          </div>
        </div>
        <Button variant='ghost' size='small' onClick={onAbrir} className='shrink-0'>
          {desatualizada ? 'Atualizar' : 'Ver análise'}
        </Button>
      </div>

      <div className='mt-4 rounded-2xl border border-border-button-default bg-background-primary-default p-4'>
        <div className='flex flex-wrap items-center gap-2'>
          <span className={`rounded-full px-2.5 py-0.5 text-caption-1-semibold ${TOM[ativo.sugestao]}`}>
            {ROTULO[ativo.sugestao]}
          </span>
          <span className='text-body-medium text-text-primary'>{ativo.simbolo}</span>
          {ativo.precoAtual != null ? (
            <span className='ms-auto text-body-2-medium tabular-nums text-text-primary'>
              {v.brlMercado(ativo.precoAtual)}
            </span>
          ) : null}
        </div>

        <p className='mt-2 text-body-2-regular text-text-secondary'>
          {ativo.motivo || rotuloTendencia(ativo.tendencia)}
        </p>

        <div className='mt-2.5 flex flex-wrap gap-1.5'>
          <span className='rounded-full bg-background-tertiary-default px-2.5 py-0.5 text-caption-1-regular text-text-secondary'>
            {rotuloTendencia(ativo.tendencia)}
          </span>
          {rotuloRsi(ativo.rsi14) ? (
            <span className='rounded-full bg-background-tertiary-default px-2.5 py-0.5 text-caption-1-regular text-text-secondary'>
              {rotuloRsi(ativo.rsi14)}
            </span>
          ) : null}
          {ativo.variacao7d != null ? (
            <span className='rounded-full bg-background-tertiary-default px-2.5 py-0.5 text-caption-1-regular text-text-secondary'>
              7d {v.pctMercado(ativo.variacao7d)}
            </span>
          ) : null}
          <span className='rounded-full bg-background-tertiary-default px-2.5 py-0.5 text-caption-1-regular text-text-secondary'>
            {Math.round(ativo.confianca)}% de confiança
          </span>
        </div>
      </div>

      <div className='mt-3 flex items-center justify-between gap-3 border-t border-separator-border pt-2.5'>
        <p className='text-caption-1-regular text-text-tertiary'>
          Sugestões geradas por IA. Não é recomendação de investimento.
        </p>
        <button
          type='button'
          onClick={onAbrir}
          className='inline-flex shrink-0 items-center gap-1 text-caption-1-medium text-text-tertiary transition-colors hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring'
        >
          Análise completa
          <ArrowRightLinear size={14} aria-hidden />
        </button>
      </div>
    </>
  );
}
