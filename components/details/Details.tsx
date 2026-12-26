'use client';

import { cx } from '@/utils/cx';
import { fmtDate, fmtDateTime } from '@/lib/format';
import { isPlatformTransfer, isSale, transactionTotal, type Position } from '@/lib/wallet';
import { transactionBadge, transactionLabel } from '@/lib/transaction';
import type { Transaction } from '@/lib/wallet';
import { useValues } from '@/lib/privacy';
import { Money, Delta, DeltaPill } from '@/components/ui/money';
import { MaskedValue } from '@/components/ui/masked-value';
import { DataField } from '@/components/ui/data-field';
import CryptoIcon from '@/components/ui/CryptoIcon';
import { Badge } from '@/components/ui/badge';

export function TransactionData({ transaction, result, fullPage = false }: {
  transaction: Transaction;
  result: number | null;
  fullPage?: boolean;
}) {
  const v = useValues();
  return (
    <>
      <div className='mt-4 flex items-start gap-3'>
        <CryptoIcon symbol={transaction.simbolo} dimension={fullPage ? 44 : 36} />
        <div className='min-w-0 flex-1'>
          <p className='truncate text-body-medium text-text-primary'>{transaction.nome}</p>
          <p className='truncate text-caption-1-regular text-text-tertiary'>
            {transaction.simbolo} · {transaction.plataforma}
          </p>
        </div>
        <Badge className={transactionBadge(transaction)}>
          {transactionLabel(transaction)}
        </Badge>
      </div>

      <dl className={cx(
        'mt-4 grid gap-x-4 gap-y-3 rounded-2xl border border-border-button-default bg-background-tertiary-default/50 p-4',
        fullPage ? 'grid-cols-2 lg:grid-cols-3' : 'grid-cols-2',
      )}>
        <DataField label='Data'>{fmtDate(transaction.data)}</DataField>
        <DataField label='Quantidade'><MaskedValue kind='qtd' value={transaction.quantidade} /></DataField>
        {isPlatformTransfer(transaction) ? (
          <DataField label='Custo que acompanha'><MaskedValue kind='brl' value={transaction.valor} /></DataField>
        ) : (
          <>
            <DataField label='Cotação'>{v.marketBrl(transaction.cotacao)}</DataField>
            <DataField label='Valor bruto'><MaskedValue kind='brl' value={transaction.valor} /></DataField>
            <DataField label='Taxa'><MaskedValue kind='brl' value={transaction.taxa} /></DataField>
            <DataField label='Total efetivo'><MaskedValue kind='brl' value={transactionTotal(transaction)} /></DataField>
          </>
        )}
        {isSale(transaction) ? (
          <DataField label='Resultado'><Money value={result} /></DataField>
        ) : null}
        {transaction.conta ? (
          <DataField label={transaction.tipo === 'compra' ? 'Pago com a conta' : 'Recebido na conta'}>{transaction.conta}</DataField>
        ) : null}
        <DataField label='Registrado em'>
          {fmtDateTime(transaction.created_at)}
        </DataField>
      </dl>
    </>
  );
}

export function PositionData({ positionItem, netWorth, fullPage = false }: {
  positionItem: Position;
  netWorth: number;
  fullPage?: boolean;
}) {
  const v = useValues();
  const weight = netWorth > 0 && positionItem.currentValue != null
    ? (positionItem.currentValue / netWorth) * 100
    : null;

  return (
    <>
      <div className='mt-4 flex items-start gap-3'>
        <CryptoIcon symbol={positionItem.symbol} dimension={fullPage ? 44 : 36} />
        <div className='min-w-0 flex-1'>
          <p className='truncate text-body-medium text-text-primary'>{positionItem.name}</p>
          <p className='truncate text-caption-1-regular text-text-tertiary'>
            {positionItem.symbol} · {positionItem.platform}
          </p>
        </div>
        <DeltaPill value={positionItem.pct} />
      </div>

      <dl className={cx(
        'mt-4 grid gap-x-4 gap-y-3 rounded-2xl border border-border-button-default bg-background-tertiary-default/50 p-4',
        fullPage ? 'grid-cols-2 lg:grid-cols-3' : 'grid-cols-2',
      )}>
        <DataField label='Saldo'><MaskedValue kind='qtd' value={positionItem.balance} /></DataField>
        <DataField label='Preço médio'><MaskedValue kind='brl' value={positionItem.average} /></DataField>
        <DataField label='Cotação'>
          {positionItem.quote != null ? v.marketBrl(positionItem.quote) : '-'}
        </DataField>
        <DataField label='Valor atual'><MaskedValue kind='brl' value={positionItem.currentValue} /></DataField>
        <DataField label='Custo total'><MaskedValue kind='brl' value={positionItem.cost} /></DataField>
        <DataField label='Lucro / Prejuízo'><Money value={positionItem.profit} /></DataField>
        <DataField label='Variação'><Delta value={positionItem.pct} /></DataField>
        <DataField label='Realizado'><Money value={positionItem.realized} tone='neutro' /></DataField>
        <DataField label='Peso na carteira'><MaskedValue kind='pct' value={weight} sign={false} decimals={1} /></DataField>
      </dl>
    </>
  );
}
