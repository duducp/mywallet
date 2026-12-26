'use client';

import type { ReactNode } from 'react';
import { BuildingsLinear, CalendarLinear, CardLinear, CheckCircleLinear, HashtagLinear, SaleLinear, TagPriceLinear, WalletLinear } from 'solar-icon-set';
import { fmtDate } from '@/lib/format';
import { isMove, type ResolvedTransaction, type TransactionDraft, type TransactionKind } from '@/lib/transaction-form';
import { useValues } from '@/lib/privacy';
import { FormSummary, SummaryLine } from '@/components/ui/form-layout';
import { MaskedValue } from '@/components/ui/masked-value';
import { Money } from '@/components/ui/money';

const TOTAL_LABEL: Record<TransactionKind, string> = {
  compra: 'Total pago',
  venda: 'Total recebido',
  ganho: 'Valor de aquisição',
  swap: 'Valor da troca',
  transfer: 'Chega ao destino',
};

const SAVE_LABEL: Record<TransactionKind, string> = {
  compra: 'Salvar compra',
  venda: 'Salvar venda',
  ganho: 'Salvar ganho',
  swap: 'Salvar troca',
  transfer: 'Salvar transferência',
};

function totalOf(kind: TransactionKind, { amount, fee, quantity, networkFee, symbol }: ResolvedTransaction): ReactNode {
  if (kind === 'transfer') {
    const arrives = quantity - networkFee;
    return arrives > 0 ? <><MaskedValue kind='qtd' value={arrives} /> {symbol}</> : '—';
  }
  const total = kind === 'compra' ? amount + fee : kind === 'venda' ? amount - fee : amount;
  return amount > 0 && total > 0 ? <MaskedValue kind='brl' value={total} /> : '—';
}

/** Resumo do lançamento com o total e o botão de salvar. */
export function TransactionSummary({ draft, resolved, editing, saving, onSave, onCancel }: {
  draft: TransactionDraft;
  resolved: ResolvedTransaction;
  editing: boolean;
  saving: boolean;
  onSave: () => void;
  onCancel: () => void;
}) {
  const v = useValues();
  const { kind } = draft;
  const { symbol, platform, toSymbol, toPlatform, quantity, quote, received, fee, account, saleResult } = resolved;
  const result = saleResult != null ? <Money value={saleResult} /> : null;

  return (
    <FormSummary
      saving={saving}
      saveIcon={CheckCircleLinear}
      saveLabel={editing ? 'Salvar alterações' : SAVE_LABEL[kind]}
      onSave={onSave}
      onCancel={onCancel}
      totalLabel={TOTAL_LABEL[kind]}
      total={totalOf(kind, resolved)}
      note={result ? <>Resultado {result}</> : null}
    >
      <SummaryLine icon={WalletLinear} label='Ativo'>
        {kind === 'swap' ? `${symbol || '—'} → ${toSymbol || '—'}` : symbol || '—'}
      </SummaryLine>
      <SummaryLine icon={BuildingsLinear} label='Plataforma'>
        {isMove(kind) && toPlatform !== platform ? `${platform || '—'} → ${toPlatform || '—'}` : platform || '—'}
      </SummaryLine>
      <SummaryLine icon={CalendarLinear} label='Data'>{draft.date ? fmtDate(draft.date) : '—'}</SummaryLine>
      <SummaryLine icon={HashtagLinear} label='Quantidade' className='tabular-nums'>
        {quantity > 0 ? <MaskedValue kind='qtd' value={quantity} /> : '—'}
        {kind === 'swap' && received > 0 ? <> → <MaskedValue kind='qtd' value={received} /></> : null}
      </SummaryLine>
      {isMove(kind) ? null : (
        <SummaryLine icon={TagPriceLinear} label='Cotação' className='tabular-nums'>{quote > 0 ? v.marketBrl(quote) : '—'}</SummaryLine>
      )}
      {fee > 0 ? (
        <SummaryLine icon={SaleLinear} label='Taxa' className='tabular-nums'><MaskedValue kind='brl' value={fee} /></SummaryLine>
      ) : null}
      {account && (kind === 'compra' || kind === 'venda') ? (
        <SummaryLine icon={CardLinear} label={kind === 'compra' ? 'Sai de' : 'Entra em'}>{account}</SummaryLine>
      ) : null}
      {result ? (
        <div className='flex items-center justify-between'>
          <span className='text-body-2-regular text-text-tertiary'>Resultado estimado</span>
          <span className='text-body-medium'>{result}</span>
        </div>
      ) : null}
    </FormSummary>
  );
}
