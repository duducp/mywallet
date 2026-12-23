'use client';

import { useState, type ReactNode } from 'react';
import type { ConfirmationBlock } from '@/lib/chat-blocks';
import { transactionTotal } from '@/lib/wallet';
import { useValues } from '@/lib/privacy';
import { cx } from '@/utils/cx';
import { Button } from '@/components/base/buttons/button';
import { MaskedValue } from '@/components/ui/masked-value';

export type UndoHandler = (id: string, table: 'lancamentos' | 'financial_entries') => void;

/** Casca dos cards do chat: título, complemento à direita, conteúdo e ações. */
export function BlockCard({ title, side, container = false, actions, children }: {
  title: ReactNode;
  side?: ReactNode;
  /** Ativa container queries para as grades de duas colunas. */
  container?: boolean;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={cx('self-stretch rounded-2xl border border-border-button-default bg-background-tertiary-default p-3 text-body-2-regular', container && '@container')}>
      <div className='mb-2 flex items-center justify-between gap-2'>
        <strong>{title}</strong>
        {side != null ? <span>{side}</span> : null}
      </div>
      {children}
      {actions ? <div className='mt-3 flex flex-wrap items-center gap-2'>{actions}</div> : null}
    </div>
  );
}

/** Linha rótulo/valor dos cards. */
export function Row({ label, children, truncate = false }: { label: string; children: ReactNode; truncate?: boolean }) {
  return (
    <div className='flex justify-between gap-2'>
      <span className='text-text-tertiary'>{label}</span>
      <strong className={cx('text-text-primary', truncate && 'min-w-0 truncate')}>{children}</strong>
    </div>
  );
}

/** Desfazer só uma vez: depois do clique o botão fica como “Desfeito”. */
export function UndoButton({ id, table, busy, onUndo }: {
  id?: string;
  table: 'lancamentos' | 'financial_entries';
  busy: boolean;
  onUndo: UndoHandler;
}) {
  const [undone, setDesfeito] = useState(false);
  if (!id) return null;
  return (
    <Button
      variant='secondary'
      size='small'
      disabled={busy || undone}
      onClick={() => { setDesfeito(true); onUndo(id, table); }}
    >
      {undone ? 'Desfeito' : 'Desfazer'}
    </Button>
  );
}

type TransactionData = Pick<ConfirmationBlock, 'operacao' | 'simbolo' | 'plataforma' | 'quantidade' | 'valor' | 'taxa' | 'cotacao'>;

const TOTAL_LABEL = { compra: 'Total pago', venda: 'Total recebido', ganho: 'Valor de aquisição' } as const;

/** Campos de um lançamento de cripto, iguais no registro e na confirmação. */
export function TransactionFields({ b, startsAt }: { b: TransactionData; startsAt?: ReactNode }) {
  const v = useValues();
  const fee = b.taxa ?? 0;
  const total = transactionTotal({ tipo: b.operacao, valor: b.valor, taxa: fee });
  return (
    <div className='grid gap-1 text-body-2-regular'>
      {startsAt}
      <Row label='Ativo'>{b.simbolo}</Row>
      <Row label='Plataforma'>{b.plataforma}</Row>
      <Row label='Quantidade'><MaskedValue kind='qtd' value={b.quantidade} /></Row>
      <Row label={TOTAL_LABEL[b.operacao]}><MaskedValue kind='brl' value={total} /></Row>
      {fee > 0 ? <Row label='Taxa'><MaskedValue kind='brl' value={fee} /></Row> : null}
      <Row label='Cotação'>{v.marketBrl(b.cotacao)}</Row>
    </div>
  );
}
