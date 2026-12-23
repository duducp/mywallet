'use client';

import { useState } from 'react';
import { deleteFinancialEntry } from '@/lib/finance-data';
import { fmtData } from '@/lib/formato';
import type { FinancialEntry } from '@/lib/finance';
import { useToast } from '@/components/ui/toast';
import { rotuloMovimentacao } from '@/lib/movimentacao';
import { DialogoConfirmar } from '@/components/ui/dialogo-confirmar';

/** Confirma antes de apagar uma movimentação, no mesmo fluxo do lançamento. */
export function DialogoApagarMovimentacao({ entry, numero, onFechar, onApagado }: {
  entry: FinancialEntry | null;
  numero?: number;
  onFechar: () => void;
  onApagado: () => void;
}) {
  const { mostrar } = useToast();
  const [apagando, setApagando] = useState(false);

  async function confirmar() {
    if (!entry || apagando) return;
    setApagando(true);
    try {
      await deleteFinancialEntry(entry.id);
    } catch (e) {
      mostrar('Erro ao apagar: ' + (e as Error).message, 'erro');
      return;
    } finally {
      setApagando(false);
    }
    mostrar('Movimentação apagada.', 'sucesso');
    onApagado();
  }

  return (
    <DialogoConfirmar
      aberto={!!entry}
      titulo={`Apagar movimentação #${numero ?? '-'}?`}
      descricao={entry ? `${rotuloMovimentacao(entry)} em ${fmtData(entry.occurred_on)}. Não dá para desfazer.` : null}
      rotuloAcao='Apagar'
      rotuloCarregando='Apagando'
      carregando={apagando}
      onConfirmar={confirmar}
      onFechar={onFechar}
    />
  );
}
