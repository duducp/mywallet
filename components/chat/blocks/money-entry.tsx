'use client';

import type { Block } from '@/lib/chat-blocks';
import { categoryLabel } from '@/lib/finance';
import { fmtDate } from '@/lib/format';
import { Button } from '@/components/base/buttons/button';
import { MaskedValue } from '@/components/ui/masked-value';
import { UndoButton, BlockCard, Row, type UndoHandler } from '@/components/chat/blocks/base';

const TITLE = {
  entrada: 'Entrada registrada',
  saida: 'Saída registrada',
  transferencia: 'Transferência registrada',
  guardar_caixinha: 'Caixinha guardada',
  resgatar_caixinha: 'Caixinha resgatada',
} as const;

export function MoneyEntryBlockCard({ b, onNavigate, onUndo, busy }: {
  b: Extract<Block, { tipo: 'movimentacao' }>;
  onNavigate: (destination: string) => void;
  onUndo: UndoHandler;
  busy: boolean;
}) {
  const isTransfer = b.movimento === 'transferencia';
  const entryValue = b.movimento === 'entrada' || b.movimento === 'resgatar_caixinha';
  return (
    <BlockCard
      title={TITLE[b.movimento]}
      side={fmtDate(b.data)}
      actions={
        <>
          <Button variant='secondary' size='small' disabled={busy} onClick={() => onNavigate('/wallet?tab=money')}>Ver dinheiro</Button>
          <UndoButton id={b.id} table='financial_entries' busy={busy} onUndo={onUndo} />
        </>
      }
    >
      <div className='grid gap-1 text-body-2-regular'>
        <Row label='Descrição' truncate>{b.descricao}</Row>
        {isTransfer ? (
          <>
            <Row label='De' truncate>{b.conta || '-'}</Row>
            <Row label='Para' truncate>{b.contaDestino || '-'}</Row>
          </>
        ) : (
          <>
            <Row label='Categoria'>{categoryLabel(entryValue ? 'income' : 'expense', b.categoria)}</Row>
            {b.conta ? <Row label='Conta'>{b.conta}</Row> : null}
          </>
        )}
        <Row label='Valor'><MaskedValue kind='brl' value={b.valor} /></Row>
      </div>
    </BlockCard>
  );
}
