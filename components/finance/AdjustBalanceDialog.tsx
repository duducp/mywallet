'use client';

import { useEffect, useState } from 'react';
import { saveFinancialEntry } from '@/lib/finance-data';
import { parseMoney } from '@/lib/util';
import { today } from '@/lib/format';
import { Button } from '@/components/base/buttons/button';
import { Input } from '@/components/base/input/input';
import { Dialog } from '@/components/ui/dialog';
import { Money } from '@/components/ui/money';
import { LoadingLabel } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { LabeledDateField } from '@/components/ui/form-layout';

/** Ajusta o saldo de uma conta com uma entrada/saída de categoria “Ajuste”. */
export function AdjustBalanceDialog({ account, currentBalance, onClose, onAdjusted }: {
  account: string | null;
  currentBalance: number;
  onClose: () => void;
  onAdjusted: () => void;
}) {
  const { show } = useToast();
  const [real, setReal] = useState('');
  const [date, setDate] = useState(today());
  const [saving, setSalvando] = useState(false);
  const [error, setErro] = useState('');
  const [dateError, setDateError] = useState('');

  useEffect(() => {
    setReal('');
    setDate(today());
    setErro('');
    setDateError('');
  }, [account]);

  const target = parseMoney(real);
  const difference = target == null ? null : Number((target - currentBalance).toFixed(2));
  const adjustment = difference != null && Math.abs(difference) >= 0.01 ? difference : null;

  async function save() {
    if (!account || !adjustment || saving) return;
    if (!date) { setDateError('Informe uma data válida (dd/mm/aaaa).'); return; }
    setSalvando(true);
    setErro('');
    try {
      await saveFinancialEntry({
        type: adjustment > 0 ? 'income' : 'expense',
        description: 'Ajuste de saldo',
        amount: Number(Math.abs(adjustment).toFixed(2)),
        category: 'adjustment',
        account,
        occurred_on: date,
      });
    } catch (e) {
      setErro((e as Error).message);
      return;
    } finally {
      setSalvando(false);
    }
    show('Saldo ajustado.', 'sucesso');
    onAdjusted();
  }

  return (
    <Dialog isOpen={!!account} onClose={onClose} title={account ? `Ajustar saldo · ${account}` : 'Ajustar saldo'}>
      {account ? (
        <>
          <div className='mt-3 flex items-center justify-between gap-3 rounded-xl bg-background-tertiary-default px-3 py-2'>
            <span className='text-body-2-regular text-text-secondary'>Saldo atual</span>
            <Money value={currentBalance} tone={currentBalance < 0 ? 'erro' : 'neutro'} className='text-body-2-semibold' />
          </div>

          <div className='mt-4 grid gap-3'>
            <Input
              label='Saldo real'
              value={real}
              onChange={(v) => setReal(v.replace(/[^0-9,.-]/g, ''))}
              inputMode='decimal'
              autoComplete='off'
              placeholder='15000,00'
              hint='O valor que a conta realmente tem hoje.'
              isInvalid={!!error}
              errorMessage={error || undefined}
            />
            <LabeledDateField
              label='Data do ajuste'
              value={date}
              onChange={(iso) => { setDate(iso); setDateError(''); }}
              error={dateError || undefined}
            />
          </div>

          <p className='mt-3 rounded-xl bg-background-tertiary-default px-3 py-2 text-body-2-regular text-text-secondary'>
            {target == null
              ? 'Informe o saldo real para calcular a diferença.'
              : adjustment == null
                ? 'O saldo já bate com o informado — nada a ajustar.'
                : (
                  <>
                    Será criada uma {adjustment > 0 ? 'entrada' : 'saída'} de{' '}
                    <Money value={Math.abs(adjustment)} tone='neutro' /> como <strong className='font-medium text-text-primary'>Ajuste</strong>.
                  </>
                )}
          </p>

          <div className='mt-5 flex gap-2'>
            <Button variant='secondary' className='flex-1' onClick={onClose} disabled={saving}>Cancelar</Button>
            <Button className='flex-1' onClick={save} disabled={!adjustment || saving}>
              <LoadingLabel loading={saving} text='Ajustando'>Ajustar</LoadingLabel>
            </Button>
          </div>
        </>
      ) : null}
    </Dialog>
  );
}
