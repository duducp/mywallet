'use client';

import type { Block, ConfirmationBlock } from '@/lib/chat-blocks';
import { Button } from '@/components/base/buttons/button';
import type { UndoHandler } from '@/components/chat/blocks/base';
import { TransactionBlockCard } from '@/components/chat/blocks/transaction';
import { MoneyEntryBlockCard } from '@/components/chat/blocks/money-entry';
import { ConfirmationCard, stateOf, type ConfirmationSets } from '@/components/chat/blocks/confirmation';
import { WalletBlockCard, QuotesCard } from '@/components/chat/blocks/wallet-block';

type Props = ConfirmationSets & {
  blocks: Block[];
  onNavigate: (destination: string) => void;
  onConfirm: (b: ConfirmationBlock) => void;
  onConfirmAll: (b: ConfirmationBlock[]) => void;
  onCancel: (b: ConfirmationBlock) => void;
  onCancelAll: (b: ConfirmationBlock[]) => void;
  onUndo: UndoHandler;
  busy: boolean;
};

export default function ChatBlocks({
  blocks,
  onNavigate,
  onConfirm,
  onConfirmAll,
  onCancel,
  onCancelAll,
  onUndo,
  busy,
  confirmedIds,
  cancelledIds,
  failed,
}: Props) {
  const sets = { confirmedIds, cancelledIds, failed };
  const confirmationList = blocks.filter(
    (b): b is ConfirmationBlock => b.tipo === 'confirmacao',
  );
  const pendingItems = confirmationList.filter((b) => {
    if (!b.id) return false;
    const state = stateOf(b, sets);
    return state === 'pendente' || state === 'falhou';
  });

  return (
    <>
      {confirmationList.length >= 2 && pendingItems.length > 0 ? (
        <div className='flex flex-wrap items-center gap-2 self-stretch rounded-2xl border border-border-button-default bg-background-secondary-default p-2.5 text-body-2-regular'>
          <span role='status' aria-live='polite' className='me-auto text-text-secondary'>
            {pendingItems.length} lançamento{pendingItems.length === 1 ? '' : 's'} nesta resposta para confirmar
          </span>
          <Button size='small' disabled={busy} onClick={() => onConfirmAll(pendingItems)}>
            Confirmar todos ({pendingItems.length})
          </Button>
          <Button variant='secondary' size='small' disabled={busy} onClick={() => onCancelAll(pendingItems)}>
            Cancelar todos
          </Button>
        </div>
      ) : null}
      {blocks.map((b, i) => {
        switch (b.tipo) {
          case 'carteira':
            return <WalletBlockCard key={i} b={b} onNavigate={onNavigate} busy={busy} />;
          case 'confirmacao':
            return <ConfirmationCard key={i} b={b} onConfirm={onConfirm} onCancel={onCancel} busy={busy} sets={sets} />;
          case 'movimentacao':
            return <MoneyEntryBlockCard key={i} b={b} onNavigate={onNavigate} onUndo={onUndo} busy={busy} />;
          case 'cotacoes':
            return <QuotesCard key={i} b={b} />;
          default:
            return <TransactionBlockCard key={i} b={b} onNavigate={onNavigate} onUndo={onUndo} busy={busy} />;
        }
      })}
    </>
  );
}
