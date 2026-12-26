'use client';

import { isSale, transactionTotal } from '@/lib/wallet';
import type { Transaction } from '@/lib/wallet';
import { transactionBadge, transactionLabel } from '@/lib/transaction';
import { fmtDate } from '@/lib/format';
import { useValues } from '@/lib/privacy';
import type { Column } from '@/components/ui/data-view';
import { Money } from '@/components/ui/money';
import { MaskedValue } from '@/components/ui/masked-value';
import { BrandAvatar } from '@/components/ui/brand-avatar';
import CryptoIcon from '@/components/ui/CryptoIcon';
import { Badge } from '@/components/ui/badge';

/** Colunas da visão desktop da lista de lançamentos. */
export function useTransactionColumns(result: Map<string, number>): Column<Transaction>[] {
  const v = useValues();
  return [
    { itemKey: 'numero', title: '#', render: (l) => <span className='text-text-tertiary'>{l.numero ?? '-'}</span> },
    { itemKey: 'data', title: 'Data', render: (l) => fmtDate(l.data) },
    {
      itemKey: 'ativo',
      title: 'Ativo',
      main: true,
      render: (l) => (
        <div className='flex items-center gap-2.5'>
          <CryptoIcon symbol={l.simbolo} />
          <div className='min-w-0'>
            <p className='flex min-w-0 items-center gap-1.5'>
              <span className='truncate text-body-medium text-text-primary'>{l.nome}</span>
              <span className='shrink-0' title={l.plataforma}>
                <BrandAvatar name={l.plataforma} size={14} />
              </span>
            </p>
            <p className='truncate text-caption-1-regular text-text-tertiary'>#{l.numero ?? '-'} · {l.simbolo} · {l.plataforma}</p>
          </div>
        </div>
      ),
    },
    {
      itemKey: 'tipo',
      title: 'Tipo',
      render: (l) => (
        <Badge className={transactionBadge(l)}>
          {transactionLabel(l)}
        </Badge>
      ),
    },
    { itemKey: 'quantidade', title: 'Quantidade', alignment: 'direita', render: (l) => <MaskedValue kind='qtd' value={l.quantidade} /> },
    { itemKey: 'cotacao', title: 'Cotação', alignment: 'direita', render: (l) => v.marketBrl(l.cotacao) },
    {
      itemKey: 'valor',
      title: 'Valor total',
      alignment: 'direita',
      render: (l) => (
        <span className='tabular-nums'>
          <MaskedValue kind='brl' value={transactionTotal(l)} />
          {l.taxa > 0 ? <span className='block text-caption-1-regular text-text-tertiary'>taxa <MaskedValue kind='brl' value={l.taxa} /></span> : null}
        </span>
      ),
    },
    {
      itemKey: 'resultado',
      title: 'Resultado',
      alignment: 'direita',
      render: (l) => {
        const r = result.get(l.id) ?? null;
        return isSale(l) && r != null ? <Money value={r} /> : '-';
      },
    },
  ];
}
