'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { clearFinanceCache } from '@/lib/finance-cache';
import { fmtData } from '@/lib/util';
import type { FinancialEntry } from '@/lib/finance';
import { Button } from '@/components/base/buttons/button';
import { Dialog } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { rotuloMovimentacao } from '@/components/finance/colunas-movimentacoes';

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
    const { error } = await supabase.from('financial_entries').delete().eq('id', entry.id);
    setApagando(false);
    if (error) {
      mostrar('Erro ao apagar: ' + error.message, 'erro');
      return;
    }
    clearFinanceCache();
    mostrar('Movimentação apagada.', 'sucesso');
    onApagado();
  }

  return (
    <Dialog aberto={!!entry} onFechar={onFechar} titulo={`Apagar movimentação #${numero ?? '-'}?`}>
      <p className='mt-2 text-body-2-regular text-text-tertiary'>
        {entry
          ? `${rotuloMovimentacao(entry.type, entry.category)} em ${fmtData(entry.occurred_on)}. Não dá para desfazer.`
          : ''}
      </p>
      <div className='mt-5 flex gap-2'>
        <Button variant='secondary' className='flex-1' onClick={onFechar}>Cancelar</Button>
        <Button variant='danger' className='flex-1' onClick={confirmar} disabled={apagando}>
          {apagando ? <><Spinner className='me-1.5' /> Apagando</> : 'Apagar'}
        </Button>
      </div>
    </Dialog>
  );
}
