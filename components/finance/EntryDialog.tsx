'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AltArrowRightLinear, PenLinear, TrashBinTrashLinear } from 'solar-icon-set';
import { supabase } from '@/lib/supabase';
import { categoryLabel, type FinancialEntry } from '@/lib/finance';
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

  const entrada = entry?.type === 'income';

  async function apagar() {
    if (!entry || apagando) return;
    setApagando(true);
    const { error } = await supabase.from('financial_entries').delete().eq('id', entry.id);
    setApagando(false);
    if (error) {
      mostrar('Erro ao apagar: ' + error.message, 'erro');
      return;
    }
    mostrar('Movimentação apagada.', 'sucesso');
    onFechar();
  }

  return (
    <Dialog aberto={!!entry} onFechar={onFechar} titulo={entry?.description ?? 'Movimentação'}>
      {entry ? (
        <div className='flex flex-col gap-4'>
          <div>
            <p className='text-caption-1-medium uppercase tracking-[0.06em] text-text-tertiary'>
              {entrada ? 'Entrada' : 'Saída'} · {fmtData(entry.occurred_on)}
            </p>
            <Money valor={entrada ? entry.amount : -entry.amount} className='mt-1 block text-title-2-semibold' />
          </div>
          <dl className='grid grid-cols-2 gap-3 text-body-2-regular'>
            <div>
              <dt className='text-text-tertiary'>Categoria</dt>
              <dd className='text-text-primary'>{categoryLabel(entry.type, entry.category)}</dd>
            </div>
            <div>
              <dt className='text-text-tertiary'>Conta</dt>
              <dd className='truncate text-text-primary'>{entry.account || '-'}</dd>
            </div>
          </dl>
          <div className='flex flex-col gap-2'>
            <Button
              variant='secondary'
              leadingIcon={PenLinear}
              onClick={() => router.push(comRetorno(`/finance/edit/${entry.id}`, '/finance'))}
            >
              Editar
            </Button>
            <Button
              variant='secondary'
              className='text-text-error-primary'
              leadingIcon={apagando ? undefined : TrashBinTrashLinear}
              disabled={apagando}
              onClick={apagar}
            >
              {apagando ? <Spinner className='size-4' /> : 'Apagar'}
            </Button>
          </div>
          <button
            type='button'
            onClick={onFechar}
            className='flex items-center justify-center gap-1 text-caption-1-medium text-text-tertiary hover:text-text-primary'
          >
            Fechar <AltArrowRightLinear size={14} aria-hidden className='rotate-180' />
          </button>
        </div>
      ) : null}
    </Dialog>
  );
}
