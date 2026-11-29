'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PenLinear, TrashBinTrashLinear } from 'solar-icon-set';
import { supabase } from '@/lib/supabase';
import { categoryLabel, type FinancialEntry } from '@/lib/finance';
import { clearFinanceCache } from '@/lib/finance-cache';
import { comRetorno } from '@/lib/retorno';
import { fmtData } from '@/lib/util';
import { Button } from '@/components/base/buttons/button';
import { Dialog } from '@/components/ui/dialog';
import { Money } from '@/components/ui/money';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';

export function EntryDialog({ entry, onFechar }: { entry: FinancialEntry | null; onFechar: () => void }) {
  const router = useRouter();
  const { mostrar } = useToast();
  const [apagando, setApagando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);

  const entrada = entry?.type === 'income';
  const transferencia = entry?.type === 'transfer';

  // Cada movimentação aberta começa com a exclusão desarmada.
  useEffect(() => {
    setConfirmando(false);
  }, [entry]);

  async function apagar() {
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
    onFechar();
  }

  return (
    <Dialog aberto={!!entry} onFechar={onFechar} titulo={entry?.description ?? 'Movimentação'}>
      {entry ? (
        <div className='flex flex-col gap-4'>
          <div>
            <p className='text-caption-1-medium uppercase tracking-[0.06em] text-text-tertiary'>
              {transferencia ? 'Transferência' : entrada ? 'Entrada' : 'Saída'} · {fmtData(entry.occurred_on)}
            </p>
            <Money
              valor={transferencia ? entry.amount : entrada ? entry.amount : -entry.amount}
              tom={transferencia ? 'neutro' : 'auto'}
              className='mt-1 block text-title-2-semibold'
            />
          </div>
          <dl className='grid grid-cols-2 gap-3 text-body-2-regular'>
            {transferencia ? (
              <>
                <div>
                  <dt className='text-text-tertiary'>De</dt>
                  <dd className='truncate text-text-primary'>{entry.account || '-'}</dd>
                </div>
                <div>
                  <dt className='text-text-tertiary'>Para</dt>
                  <dd className='truncate text-text-primary'>{entry.account_to || '-'}</dd>
                </div>
              </>
            ) : (
              <>
                <div>
                  <dt className='text-text-tertiary'>Categoria</dt>
                  <dd className='text-text-primary'>{categoryLabel(entry.type, entry.category)}</dd>
                </div>
                <div>
                  <dt className='text-text-tertiary'>Conta</dt>
                  <dd className='truncate text-text-primary'>{entry.account || '-'}</dd>
                </div>
              </>
            )}
          </dl>

          <div className='flex flex-col gap-2'>
            <Button
              variant='secondary'
              leadingIcon={PenLinear}
              onClick={() => router.push(comRetorno(`/finance/edit/${entry.id}`, '/carteira?aba=dinheiro'))}
            >
              Editar
            </Button>

            {confirmando ? (
              <div className='rounded-xl border border-border-error-default bg-background-tertiary-error p-3'>
                <p className='text-body-2-regular text-text-secondary'>
                  Apagar esta movimentação? Não dá para desfazer.
                </p>
                <div className='mt-2 flex gap-2'>
                  <Button variant='danger' className='flex-1' onClick={apagar} disabled={apagando}>
                    {apagando ? <><Spinner className='me-1.5' /> Apagando</> : 'Apagar'}
                  </Button>
                  <Button
                    variant='secondary'
                    className='flex-1'
                    onClick={() => setConfirmando(false)}
                    disabled={apagando}
                  >
                    Cancelar
                  </Button>
                </div>
              </div>
            ) : (
              <Button
                variant='secondary'
                className='text-text-error-primary'
                leadingIcon={TrashBinTrashLinear}
                onClick={() => setConfirmando(true)}
              >
                Apagar
              </Button>
            )}
          </div>
        </div>
      ) : null}
    </Dialog>
  );
}
