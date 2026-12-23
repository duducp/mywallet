'use client';

import type { Block } from '@/lib/chat-blocks';
import { fmtDate } from '@/lib/format';
import { Button } from '@/components/base/buttons/button';
import { UndoButton, TransactionFields, BlockCard, type UndoHandler } from '@/components/chat/blocks/base';

const TITLE = { compra: 'Compra registrada', venda: 'Venda registrada', ganho: 'Ganho registrado' } as const;

export function TransactionBlockCard({ b, onNavigate, onUndo, busy }: {
  b: Extract<Block, { tipo: 'lancamento' }>;
  onNavigate: (destination: string) => void;
  onUndo: UndoHandler;
  busy: boolean;
}) {
  return (
    <BlockCard
      title={TITLE[b.operacao]}
      side={fmtDate(b.data)}
      actions={
        <>
          <Button variant='secondary' size='small' disabled={busy} onClick={() => onNavigate('/wallet?tab=crypto')}>Ver carteira</Button>
          <UndoButton id={b.id} table='lancamentos' busy={busy} onUndo={onUndo} />
        </>
      }
    >
      <TransactionFields b={b} />
    </BlockCard>
  );
}
