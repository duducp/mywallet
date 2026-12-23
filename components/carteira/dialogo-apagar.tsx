'use client';

import { useState } from 'react';
import { apagarLancamento } from '@/lib/lancamentos-data';
import { fmtData } from '@/lib/formato';
import { rotuloTipo } from '@/lib/lancamento';
import type { Lancamento } from '@/lib/carteira';
import { useToast } from '@/components/ui/toast';
import { DialogoConfirmar } from '@/components/ui/dialogo-confirmar';

/** Confirma antes de apagar um lançamento, no mesmo fluxo da movimentação. */
export function DialogoApagarLancamento({ lancamento, onFechar, onApagado }: {
  lancamento: Lancamento | null;
  onFechar: () => void;
  onApagado: () => void;
}) {
  const { mostrar } = useToast();
  const [apagando, setApagando] = useState(false);

  async function confirmar() {
    if (!lancamento || apagando) return;
    setApagando(true);
    try {
      await apagarLancamento(lancamento.id);
    } catch (e) {
      mostrar('Erro ao apagar: ' + (e as Error).message, 'erro');
      return;
    } finally {
      setApagando(false);
    }
    mostrar('Lançamento apagado.', 'sucesso');
    onApagado();
  }

  return (
    <DialogoConfirmar
      aberto={!!lancamento}
      titulo={`Apagar lançamento #${lancamento?.numero ?? '-'}?`}
      descricao={lancamento ? `${rotuloTipo(lancamento.tipo)} de ${lancamento.simbolo} em ${fmtData(lancamento.data)}. Não dá para desfazer.` : null}
      rotuloAcao='Apagar'
      rotuloCarregando='Apagando'
      carregando={apagando}
      onConfirmar={confirmar}
      onFechar={onFechar}
    />
  );
}
