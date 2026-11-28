'use client';

import { AltArrowDownLinear, AltArrowRightLinear, AltArrowUpLinear, ArrowRightLinear, MagicStickLinear } from 'solar-icon-set';
import type { AnaliseMercado, Risco, Sugestao, Tendencia } from '@/lib/analise';
import type { Posicao } from '@/lib/carteira';
import { EPS } from '@/lib/carteira';
import { Surface } from '@/components/ui/surface';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/base/buttons/button';
import IconeCripto from '@/components/IconeCripto';
import { cx } from '@/utils/cx';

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

const TOM_TENDENCIA: Record<Tendencia, string> = {
  alta: 'text-state-success-text',
  baixa: 'text-text-error-primary',
  lateral: 'text-text-tertiary',
};

const ICONE_TENDENCIA = {
  alta: AltArrowUpLinear,
  baixa: AltArrowDownLinear,
  lateral: AltArrowRightLinear,
} as const;

function rotuloTendencia(t: Tendencia) {
  return t === 'lateral' ? 'Tendência lateral' : `Tendência de ${t}`;
}

function rotuloData(iso: string) {
  const data = new Date(iso);
  const hoje = new Date();
  const hora = data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  if (data.toDateString() === hoje.toDateString()) return `hoje, ${hora}`;
  return `${data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}, ${hora}`;
}

export function DicasAssistente({ analise, carregando, posicoes, onAbrir }: {
  analise: AnaliseMercado | null;
  carregando: boolean;
  posicoes: Posicao[];
  onAbrir: () => void;
}) {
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
    .slice(0, 3);

  const desatualizada = analise ? Date.now() - new Date(analise.geradoEm).getTime() > 6 * 3600000 : false;

  if (carregando) {
    return (
      <Surface className='mb-4 p-4' aria-busy>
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
        <div className='mt-4 space-y-2'>
          <Skeleton className='h-7 w-full rounded-lg' />
          <Skeleton className='h-7 w-full rounded-lg' />
        </div>
      </Surface>
    );
  }

  if (!analise) {
    return (
      <Surface className='mb-4 p-4'>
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

  return (
    <Surface className='mb-4 p-4 lg:p-5'>
      <div className='flex items-center justify-between gap-3'>
        <div className='flex min-w-0 items-center gap-2.5'>
          <span className='grid size-9 shrink-0 place-items-center rounded-xl bg-accent-50 text-accent-700 dark:bg-accent-900/60 dark:text-accent-300' aria-hidden>
            <MagicStickLinear size={17} />
          </span>
          <div className='min-w-0'>
            <p className='truncate text-body-medium text-text-primary'>Dicas do assistente</p>
            <p className='truncate text-caption-1-regular text-text-tertiary'>
              <span className={cx('font-medium', TOM_RISCO[analise.risco])}>{ROTULO_RISCO[analise.risco]}</span>
              {' · '}
              {rotuloData(analise.geradoEm)}
              {desatualizada ? ' · desatualizada' : ''}
            </p>
          </div>
        </div>
        <Button
          variant='primary'
          size='small'
          trailingIcon={ArrowRightLinear}
          onClick={onAbrir}
          className='shrink-0 rounded-full'
        >
          {desatualizada ? 'Atualizar' : 'Ver análise'}
        </Button>
      </div>

      <div className='mt-3 border-t border-separator-border pt-1'>
        {dicas.length ? (
          <ul className='divide-y divide-separator-border'>
            {dicas.map((a) => {
              const IconeTendencia = ICONE_TENDENCIA[a.tendencia];
              return (
                <li key={a.simbolo} className='flex items-center gap-2.5 py-2.5'>
                  <span className={cx('shrink-0 rounded-full px-2 py-0.5 text-caption-1-semibold', TOM[a.sugestao])}>
                    {ROTULO[a.sugestao]}
                  </span>
                  <IconeCripto simbolo={a.simbolo} tamanho={18} />
                  <span className='min-w-0 truncate text-body-2-semibold text-text-primary'>{a.simbolo}</span>
                  <span className='ms-auto flex shrink-0 items-center gap-1.5'>
                    <span
                      role='img'
                      aria-label={rotuloTendencia(a.tendencia)}
                      title={rotuloTendencia(a.tendencia)}
                      className={cx('grid place-items-center', TOM_TENDENCIA[a.tendencia])}
                    >
                      <IconeTendencia size={15} aria-hidden />
                    </span>
                    <span className='whitespace-nowrap text-caption-1-medium tabular-nums text-text-tertiary'>
                      {Math.round(a.confianca)}% conf.
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className='py-2 text-caption-1-regular text-text-tertiary'>
            A análise não tem sugestões para as suas posições atuais.
          </p>
        )}
      </div>

      <p className='mt-1 text-caption-1-regular text-text-tertiary'>
        Sugestões geradas por IA. Não é recomendação de investimento.
      </p>
    </Surface>
  );
}
