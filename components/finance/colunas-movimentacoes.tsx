'use client';

import { categoryLabel, isCaixinha, type EntryKind, type FinancialEntry } from '@/lib/finance';
import { fmtData } from '@/lib/util';
import { cx } from '@/utils/cx';
import type { Coluna } from '@/components/ui/data-view';
import { Money } from '@/components/ui/money';
import { BrandAvatar } from '@/components/ui/brand-avatar';

const ROTULO: Record<EntryKind, string> = {
  income: 'Entrada',
  expense: 'Saída',
  transfer: 'Transferência',
};

const ESTILO: Record<EntryKind, string> = {
  income: 'bg-state-success-base text-state-success-text',
  expense: 'bg-background-tertiary-error text-text-error-primary',
  transfer: 'bg-background-tertiary-default text-text-secondary',
};

export const rotuloMovimentacao = (type: EntryKind, category?: string) =>
  category === 'savings' ? 'Caixinha' : ROTULO[type];

export const badgeMovimentacao = (type: EntryKind, category?: string) =>
  category === 'savings' ? ESTILO.transfer : ESTILO[type];

/** Origem e destino em transferências; a conta única nas entradas/saídas. */
export function contaTexto(entry: FinancialEntry): string {
  if (entry.type === 'transfer') {
    if (!entry.account && !entry.account_to) return '-';
    return `${entry.account ?? '-'} → ${entry.account_to ?? '-'}`;
  }
  return entry.account || '-';
}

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
      render: (e) => (
        <span
          className={cx(
            'inline-flex rounded-full px-2.5 py-0.5 text-caption-1-semibold',
            isCaixinha(e) ? ESTILO.transfer : ESTILO[e.type],
          )}
        >
          {rotuloMovimentacao(e.type, e.category)}
        </span>
      ),
    },
    { chave: 'categoria', titulo: 'Categoria', render: (e) => categoryLabel(e.type, e.category) },
    {
      chave: 'valor',
      titulo: 'Valor',
      alinhamento: 'direita',
      render: (e) => (
        <Money
          valor={e.type === 'expense' && !isCaixinha(e) ? -e.amount : e.amount}
          tom={e.type === 'transfer' || isCaixinha(e) ? 'neutro' : 'auto'}
          className='tabular-nums'
        />
      ),
    },
  ];
}
