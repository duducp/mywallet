'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { clearFinanceCache } from '@/lib/finance-cache';
import { hoje, lerNumero } from '@/lib/util';
import { Button } from '@/components/base/buttons/button';
import { Input } from '@/components/base/input/input';
import { Dialog } from '@/components/ui/dialog';
import { Money } from '@/components/ui/money';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import CampoData from '@/components/ui/CampoData';

/** Ajusta o saldo de uma conta com uma entrada/saída de categoria “Ajuste”. */
export function DialogoAjustarSaldo({ conta, saldoAtual, onFechar, onAjustado }: {
  conta: string | null;
  saldoAtual: number;
  onFechar: () => void;
  onAjustado: () => void;
}) {
  const { mostrar } = useToast();
  const [real, setReal] = useState('');
  const [data, setData] = useState(hoje());
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');

  useEffect(() => {
    setReal('');
    setData(hoje());
    setErro('');
  }, [conta]);

  const alvo = lerNumero(real);
  const diferenca = alvo == null ? null : Number((alvo - saldoAtual).toFixed(2));
  const ajuste = diferenca != null && Math.abs(diferenca) >= 0.01 ? diferenca : null;

  async function salvar() {
    if (!conta || !ajuste || salvando) return;
    setSalvando(true);
    setErro('');
    const { error } = await supabase.from('financial_entries').insert({
      type: ajuste > 0 ? 'income' : 'expense',
      description: 'Ajuste de saldo',
      amount: Number(Math.abs(ajuste).toFixed(2)),
      category: 'adjustment',
      account: conta,
      occurred_on: data || hoje(),
    });
    setSalvando(false);
    if (error) {
      setErro(error.message);
      return;
    }
    clearFinanceCache();
    mostrar('Saldo ajustado.', 'sucesso');
    onAjustado();
  }

  return (
    <Dialog aberto={!!conta} onFechar={onFechar} titulo={conta ? `Ajustar saldo · ${conta}` : 'Ajustar saldo'}>
      {conta ? (
        <>
          <div className='mt-3 flex items-center justify-between gap-3 rounded-xl bg-background-tertiary-default px-3 py-2'>
            <span className='text-body-2-regular text-text-secondary'>Saldo atual</span>
            <Money valor={saldoAtual} tom={saldoAtual < 0 ? 'erro' : 'neutro'} className='text-body-2-semibold' />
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
              isInvalid={!!erro}
              errorMessage={erro || undefined}
            />
            <div>
              <span className='mb-1 block text-body-2-medium text-text-secondary'>Data do ajuste</span>
              <CampoData value={data} onChange={setData} />
            </div>
          </div>

          <p className='mt-3 rounded-xl bg-background-tertiary-default px-3 py-2 text-body-2-regular text-text-secondary'>
            {alvo == null
              ? 'Informe o saldo real para calcular a diferença.'
              : ajuste == null
                ? 'O saldo já bate com o informado — nada a ajustar.'
                : (
                  <>
                    Será criada uma {ajuste > 0 ? 'entrada' : 'saída'} de{' '}
                    <Money valor={Math.abs(ajuste)} tom='neutro' /> como <strong className='font-medium text-text-primary'>Ajuste</strong>.
                  </>
                )}
          </p>

          <div className='mt-5 flex gap-2'>
            <Button variant='secondary' className='flex-1' onClick={onFechar} disabled={salvando}>Cancelar</Button>
            <Button className='flex-1' onClick={salvar} disabled={!ajuste || salvando}>
              {salvando ? <><Spinner className='me-1.5' /> Ajustando</> : 'Ajustar'}
            </Button>
          </div>
        </>
      ) : null}
    </Dialog>
  );
}
