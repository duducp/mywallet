'use client';

import { InfoCircleLinear } from 'solar-icon-set';
import { cx } from '@/utils/cx';
import { ESTILO_SAUDE, ROTULO_SAUDE, type DinheiroAnalise } from '@/lib/analise';
import { Surface } from '@/components/ui/surface';
import { Stat } from '@/components/ui/stat';
import { Money } from '@/components/ui/money';
import { Valor } from '@/components/ui/valor';
import { TextoDestaque } from '@/components/analysis/destaques';

/** Seção Dinheiro da análise: números do mês, destaques, maiores saídas e alertas. */
export function DinheiroCard({ d }: { d: DinheiroAnalise }) {
  return (
    <Surface id='dinheiro' className='scroll-mt-24 p-5'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <h2 className='text-title-3-semibold text-text-primary'>Dinheiro</h2>
        <span className={cx('rounded-full px-2.5 py-1 text-caption-1-semibold', ESTILO_SAUDE[d.saude])}>
          {ROTULO_SAUDE[d.saude]}
        </span>
      </div>
      <p className='mt-2 text-body-2-regular text-text-secondary'>{d.resumo}</p>

      <div className='mt-4 grid gap-5 border-t border-separator-border pt-4 md:grid-cols-2'>
        <div>
          <div className='grid grid-cols-2 gap-4'>
            <Stat rotulo='Entradas' valor={<Valor tipo='brl' valor={d.mes.entradas} />} />
            <Stat rotulo='Saídas' valor={<Valor tipo='brl' valor={d.mes.saidas} />} />
            <Stat
              rotulo='Saldo do mês'
              valor={<Money valor={d.mes.saldo} />}
              className='col-span-2'
            />
          </div>
          <p className='mt-2 text-caption-1-regular text-text-tertiary'>{d.mes.rotulo}</p>

          {(d.destaques ?? []).length ? (
            <ul className='mt-3 space-y-1.5'>
              {(d.destaques ?? []).map((item, indice) => (
                <li key={indice} className='flex items-start gap-2 text-body-2-regular text-text-secondary'>
                  <InfoCircleLinear size={14} className='mt-0.5 shrink-0 text-foreground-icon-tertiary' aria-hidden />
                  <span className='min-w-0'><TextoDestaque d={item} /></span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div>
          {d.categorias.length ? (
            <div>
              <p className='text-caption-1-medium uppercase tracking-[0.06em] text-text-tertiary'>Maiores saídas</p>
              <ul className='mt-2 space-y-2'>
                {d.categorias.map((c) => (
                  <li key={c.rotulo}>
                    <div className='flex items-baseline justify-between gap-3'>
                      <span className='min-w-0 truncate text-body-2-regular text-text-secondary'>{c.rotulo}</span>
                      <span className='shrink-0 text-caption-1-regular tabular-nums text-text-tertiary'>
                        <Valor tipo='brl' valor={c.valor} /> · {c.pct.toFixed(0).replace('.', ',')}%
                      </span>
                    </div>
                    <div className='mt-1 h-1.5 overflow-hidden rounded-full bg-background-tertiary-default' aria-hidden>
                      <div className='h-full rounded-full bg-accent-500' style={{ width: `${Math.min(100, Math.max(1, c.pct))}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {d.alertas.length ? (
            <ul className='mt-3 space-y-1.5 border-t border-separator-border pt-3'>
              {d.alertas.map((alerta) => (
                <li key={alerta} className='flex items-start gap-2 text-caption-1-regular text-text-secondary'>
                  <InfoCircleLinear size={14} className='mt-0.5 shrink-0 text-state-warning-text' aria-hidden />
                  {alerta}
                </li>
              ))}
            </ul>
          ) : null}

          {d.sugestoes.length ? (
            <ul className='mt-4 space-y-1.5 border-t border-separator-border pt-3'>
              {d.sugestoes.map((sugestao) => (
                <li key={sugestao} className='flex items-start gap-2 text-caption-1-regular text-text-secondary'>
                  <InfoCircleLinear size={14} className='mt-0.5 shrink-0 text-foreground-icon-tertiary' aria-hidden />
                  {sugestao}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    </Surface>
  );
}
