'use client';

import { useMemo } from 'react';
import { AltArrowLeftLinear, AltArrowRightLinear, WadOfMoneyLinear } from 'solar-icon-set';
import {
  currentMonth, expenseByCategory, isCaixinha, monthKey, monthLabel, shiftMonth, summaryOf,
  type FinancialEntry,
} from '@/lib/finance';
import { Surface } from '@/components/ui/surface';
import { Stat } from '@/components/ui/stat';
import { Money } from '@/components/ui/money';
import { IconeBotao } from '@/components/ui/icone-botao';
import { BalanceLineChart } from '@/components/finance/BalanceLineChart';
import { CabecalhoCartao } from '@/components/ui/cabecalho-cartao';

const ROTULO_SECAO = 'text-caption-1-medium uppercase tracking-[0.06em] text-text-tertiary';

/**
 * Card “Resumo do mês” da aba Dinheiro: entradas/saídas/saldo, saídas por
 * categoria (top 4 + Outros) e a linha do saldo acumulado. Fala do mês
 * inteiro, independente dos filtros da lista.
 */
export function ResumoMes({ entries, mes, onMudarMes }: {
  entries: FinancialEntry[];
  mes: string;
  onMudarMes: (mes: string) => void;
}) {
  const resumo = useMemo(() => summaryOf(entries, mes), [entries, mes]);
  const temFluxo = useMemo(
    () => entries.some((e) => e.type !== 'transfer' && !isCaixinha(e) && monthKey(e.occurred_on) === mes),
    [entries, mes],
  );
  const categorias = useMemo(() => {
    const ordenadas = expenseByCategory(entries, (e) => monthKey(e.occurred_on) === mes);
    const topo = ordenadas.slice(0, 4);
    const resto = ordenadas.slice(4).reduce((soma, categoria) => soma + categoria.valor, 0);
    if (resto > 0) topo.push({ rotulo: 'Outros', valor: resto });
    return topo;
  }, [entries, mes]);

  return (
    <Surface className='mb-4 p-4 max-md:mb-6 max-md:p-5'>
      <CabecalhoCartao
        icone={WadOfMoneyLinear}
        titulo='Resumo do mês'
        subtitulo={monthLabel(mes)}
        subtituloCapitalizado
        lado={
          <div className='flex shrink-0 items-center gap-1'>
            <IconeBotao icone={AltArrowLeftLinear} rotulo='Mês anterior' onClick={() => onMudarMes(shiftMonth(mes, -1))} />
            <IconeBotao icone={AltArrowRightLinear} rotulo='Próximo mês' onClick={() => onMudarMes(shiftMonth(mes, 1))} />
          </div>
        }
      />

      <div className='mt-4 grid grid-cols-2 gap-4 border-t border-separator-border pt-4 sm:grid-cols-3'>
        <Stat rotulo='Entradas' valor={<Money valor={resumo.income} tom='sucesso' />} />
        <Stat rotulo='Saídas' valor={<Money valor={-resumo.expense} tom='erro' />} />
        <Stat
          rotulo='Saldo do mês'
          valor={<Money valor={resumo.balance} />}
          className='col-span-2 sm:col-span-1'
        />
      </div>

      {mes !== currentMonth() ? (
        <button
          type='button'
          onClick={() => onMudarMes(currentMonth())}
          className='mt-3 text-caption-1-medium text-accent-600 hover:underline dark:text-accent-400'
        >
          Voltar para este mês
        </button>
      ) : null}

      {categorias.length ? (
        <div className='mt-4 border-t border-separator-border pt-4'>
          <p className={ROTULO_SECAO}>
            Saídas por categoria
          </p>
          <ul className='mt-2.5 space-y-2.5'>
            {categorias.map(({ rotulo, valor }) => {
              const pct = resumo.expense > 0 ? (valor / resumo.expense) * 100 : 0;
              const pctTexto = pct > 0 && pct < 1 ? '<1%' : `${Math.round(pct)}%`;
              return (
                <li key={rotulo}>
                  <div className='flex items-baseline justify-between gap-3'>
                    <span className='min-w-0 truncate text-body-2-regular text-text-secondary'>{rotulo}</span>
                    <span className='shrink-0 text-caption-1-regular tabular-nums text-text-tertiary'>
                      <Money valor={valor} tom='neutro' />
                      <span aria-hidden> · </span>
                      {pctTexto}
                    </span>
                  </div>
                  <div className='mt-1 h-1.5 overflow-hidden rounded-full bg-background-tertiary-default' aria-hidden>
                    <div className='h-full rounded-full bg-accent-500' style={{ width: `${Math.min(100, Math.max(1, pct))}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      {temFluxo ? (
        <div className='mt-4 border-t border-separator-border pt-4'>
          <p className={ROTULO_SECAO}>
            Saldo acumulado no mês
          </p>
          <div className='mt-3'>
            <BalanceLineChart entries={entries} month={mes} />
          </div>
        </div>
      ) : null}
    </Surface>
  );
}
