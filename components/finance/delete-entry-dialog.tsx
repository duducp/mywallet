'use client';

import { useState } from 'react';
import { deleteFinancialEntry } from '@/lib/finance-data';
import { fmtDate } from '@/lib/format';
import type { FinancialEntry } from '@/lib/finance';
import { useToast } from '@/components/ui/toast';
import { entryLabel } from '@/lib/money-entry';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

/** Confirma antes de apagar uma movimentação, no mesmo fluxo do lançamento. */
export function DeleteEntryDialog({ entry, num, onClose, onDeleted }: {
  entry: FinancialEntry | null;
  num?: number;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const { show } = useToast();
  const [deleting, setApagando] = useState(false);

  async function confirm() {
    if (!entry || deleting) return;
    setApagando(true);
    try {
      await deleteFinancialEntry(entry.id);
    } catch (e) {
      show('Erro ao apagar: ' + (e as Error).message, 'erro');
      return;
    } finally {
      setApagando(false);
    }
    show('Movimentação apagada.', 'sucesso');
    onDeleted();
  }

  return (
    <ConfirmDialog
      isOpen={!!entry}
      title={`Apagar movimentação #${num ?? '-'}?`}
      description={entry ? `${entryLabel(entry)} em ${fmtDate(entry.occurred_on)}. Não dá para desfazer.` : null}
      actionLabel='Apagar'
      loadingLabel='Apagando'
      loading={deleting}
      onConfirm={confirm}
      onClose={onClose}
    />
  );
}
