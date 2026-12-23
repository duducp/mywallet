'use client';

import { useState } from 'react';
import type { ConfirmationBlock } from '@/lib/chat-blocks';
import { kindLabel } from '@/lib/transaction';
import { fmtDate } from '@/lib/format';
import { Button } from '@/components/base/buttons/button';
import { TransactionFields, BlockCard, Row } from '@/components/chat/blocks/base';

type CardState = 'pendente' | 'confirmado' | 'cancelado' | 'falhou';

export type ConfirmationSets = {
  confirmedIds?: Set<string>;
  cancelledIds?: Set<string>;
  failed?: Set<string>;
};

/** Estado do card a partir do que a conversa já registrou para o id. */
export function stateOf(b: ConfirmationBlock, sets: ConfirmationSets): CardState {
  if (!b.id) return 'pendente';
  if (sets.confirmedIds?.has(b.id)) return 'confirmado';
  if (sets.cancelledIds?.has(b.id)) return 'cancelado';
  if (sets.failed?.has(b.id)) return 'falhou';
  return 'pendente';
}

export function ConfirmationCard({ b, onConfirm, onCancel, busy, sets }: {
  b: ConfirmationBlock;
  onConfirm: (b: ConfirmationBlock) => void;
  onCancel: (b: ConfirmationBlock) => void;
  busy: boolean;
  sets: ConfirmationSets;
}) {
  const [local, setLocal] = useState<'pendente' | 'confirmado' | 'cancelado'>('pendente');
  const state = local !== 'pendente' ? local : stateOf(b, sets);
  const canConfirm = state === 'pendente' || state === 'falhou';

  return (
    <BlockCard
      title='Confirmar lançamento'
      side={fmtDate(b.data)}
      actions={
        <>
          <Button
            size='small'
            disabled={busy || !canConfirm}
            onClick={() => { if (!b.id) setLocal('confirmado'); onConfirm(b); }}
          >
            {state === 'confirmado' ? 'Confirmado' : state === 'falhou' ? 'Tentar de novo' : 'Confirmar'}
          </Button>
          <Button
            variant='secondary'
            size='small'
            disabled={busy || state === 'cancelado' || state === 'confirmado'}
            onClick={() => { if (!b.id) setLocal('cancelado'); onCancel(b); }}
          >
            {state === 'cancelado' ? 'Cancelado' : 'Cancelar'}
          </Button>
          {state === 'falhou' ? (
            <span role='status' aria-live='polite' className='text-body-2-medium text-text-error-primary'>Falhou</span>
          ) : null}
        </>
      }
    >
      <TransactionFields b={b} startsAt={<Row label='Tipo'>{kindLabel(b.operacao)}</Row>} />
    </BlockCard>
  );
}
