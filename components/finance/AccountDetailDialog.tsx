'use client';

import { useMemo } from 'react';
import { BillListLinear, ScaleLinear } from 'solar-icon-set';
import { accountSummary } from '@/lib/finance';
import type { FinancialEntry } from '@/lib/finance';
import { Button } from '@/components/base/buttons/button';
import { Dialog } from '@/components/ui/dialog';
import { DataField } from '@/components/ui/data-field';
import { Money } from '@/components/ui/money';
import { BrandAvatar } from '@/components/ui/brand-avatar';

/** Detalhe rápido de uma conta, no mesmo desenho do detalhe de posição. */
export function AccountDetailDialog({ account, entries, onClose, onViewEntries, onAdjust }: {
  account: string | null;
  entries: FinancialEntry[];
  onClose: () => void;
  onViewEntries: (account: string) => void;
  onAdjust: (account: string) => void;
}) {
  const summary = useMemo(
    () => (account ? accountSummary(entries, account) : null),
    [entries, account],
  );

  return (
    <Dialog isOpen={!!account} onClose={onClose} title={account ?? 'Conta'}>
      {account && summary ? (
        <>
          <div className='mt-4 flex items-start gap-3'>
            <BrandAvatar name={account} size={36} />
            <div className='min-w-0 flex-1'>
              <p className='truncate text-body-medium text-text-primary'>{account}</p>
              <p className='truncate text-caption-1-regular text-text-tertiary'>Saldo derivado do histórico</p>
            </div>
          </div>

          <dl className='mt-4 grid grid-cols-2 gap-x-4 gap-y-3 rounded-2xl border border-border-button-default bg-background-tertiary-default/50 p-4'>
            <DataField label='Saldo'>
              <Money value={summary.balance} tone={summary.balance < 0 ? 'erro' : 'neutro'} />
            </DataField>
            <DataField label='Movimentações'>{summary.count}</DataField>
            <DataField label='Entradas'>
              <Money value={summary.income} tone='neutro' />
            </DataField>
            <DataField label='Saídas'>
              <Money value={summary.expense} tone='neutro' />
            </DataField>
            <DataField label='Transferências recebidas'>
              <Money value={summary.transfersIn} tone='neutro' />
            </DataField>
            <DataField label='Transferências enviadas'>
              <Money value={summary.transfersOut} tone='neutro' />
            </DataField>
          </dl>

          <div className='mt-5 flex flex-col gap-2'>
            <Button
              className='w-full'
              leadingIcon={BillListLinear}
              onClick={() => onViewEntries(account)}
            >
              Ver movimentações
            </Button>
            <Button
              variant='secondary'
              className='w-full'
              leadingIcon={ScaleLinear}
              onClick={() => onAdjust(account)}
            >
              Ajustar saldo
            </Button>
          </div>
        </>
      ) : null}
    </Dialog>
  );
}
