'use client';

import { categoryLabel, type FinancialEntry } from '@/lib/finance';
import { badgeMovimentacao, contaTexto, rotuloMovimentacao, valorMovimentacao } from '@/lib/movimentacao';
import { fmtData } from '@/lib/formato';
import type { Coluna } from '@/components/ui/data-view';
import { Money } from '@/components/ui/money';
import { BrandAvatar } from '@/components/ui/brand-avatar';
import { Badge } from '@/components/ui/badge';

/** Colunas da visão desktop da lista de movimentações, no padrão do cripto. */
export function useColunasMovimentacoes(numeros: Map<string, number>): Coluna<FinancialEntry>[] {
  return [
    {
      chave: 'numero',
      titulo: '#',
      render: (e) => <span className='text-text-tertiary'>{numeros.get(e.id) ?? '-'}</span>,
    },
    { chave: 'data', titulo: 'Data', render: (e) => fmtData(e.occurred_on) },
    {
      chave: 'descricao',
      titulo: 'Descrição',
      principal: true,
      render: (e) => (
        <div className='min-w-0'>
          <p className='flex min-w-0 items-center gap-1.5'>
            <span className='truncate text-body-medium text-text-primary'>{e.description}</span>
            {e.account ? (
              <span className='shrink-0' title={e.account}>
                <BrandAvatar name={e.account} size={14} />
              </span>
            ) : null}
            {e.type === 'transfer' && e.account_to ? (
              <span className='shrink-0' title={e.account_to}>
                <BrandAvatar name={e.account_to} size={14} />
              </span>
            ) : null}
          </p>
          <p className='truncate text-caption-1-regular text-text-tertiary'>
            #{numeros.get(e.id) ?? '-'} · {categoryLabel(e.type, e.category)} · {contaTexto(e)}
          </p>
        </div>
      ),
    },
    {
      chave: 'tipo',
      titulo: 'Tipo',
      render: (e) => <Badge className={badgeMovimentacao(e)}>{rotuloMovimentacao(e)}</Badge>,
    },
    { chave: 'categoria', titulo: 'Categoria', render: (e) => categoryLabel(e.type, e.category) },
    {
      chave: 'valor',
      titulo: 'Valor',
      alinhamento: 'direita',
      render: (e) => <Money {...valorMovimentacao(e)} className='tabular-nums' />,
    },
  ];
}
