'use client';

import { useState } from 'react';
import { deleteTransaction } from '@/lib/transactions-data';
import { fmtDate } from '@/lib/format';
import { transactionLabel } from '@/lib/transaction';
import { isPlatformTransfer, type Transaction } from '@/lib/wallet';
import { useToast } from '@/components/ui/toast';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

/** Confirma antes de apagar um lançamento, no mesmo fluxo da movimentação. */
export function DeleteTransactionDialog({ transaction, onClose, onDeleted }: {
  transaction: Transaction | null;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const { show } = useToast();
  const [deleting, setApagando] = useState(false);

  async function confirm() {
    if (!transaction || deleting) return;
    setApagando(true);
    try {
      await deleteTransaction(transaction.id, transaction.transferencia_id);
    } catch (e) {
      show('Erro ao apagar: ' + (e as Error).message, 'erro');
      return;
    } finally {
      setApagando(false);
    }
    show('Lançamento apagado.', 'sucesso');
    onDeleted();
  }

  return (
    <ConfirmDialog
      isOpen={!!transaction}
      title={`Apagar lançamento #${transaction?.numero ?? '-'}?`}
      description={transaction ? `${transactionLabel(transaction)} de ${transaction.simbolo} em ${fmtDate(transaction.data)}. ${isPlatformTransfer(transaction) ? 'Apaga a saída e a entrada da transferência. ' : ''}Não dá para desfazer.` : null}
      actionLabel='Apagar'
      loadingLabel='Apagando'
      loading={deleting}
      onConfirm={confirm}
      onClose={onClose}
    />
  );
}
