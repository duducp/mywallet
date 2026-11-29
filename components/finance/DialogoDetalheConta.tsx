'use client';

import { useMemo } from 'react';
import { BillListLinear, ScaleLinear } from 'solar-icon-set';
import { accountSummary } from '@/lib/finance';
import type { FinancialEntry } from '@/lib/finance';
import { Button } from '@/components/base/buttons/button';
import { Dialog } from '@/components/ui/dialog';
import { CampoDado } from '@/components/ui/campo-dado';
import { Money } from '@/components/ui/money';
import { BrandAvatar } from '@/components/ui/brand-avatar';

/** Detalhe rápido de uma conta, no mesmo desenho do detalhe de posição. */
export function DialogoDetalheConta({ conta, entries, onFechar, onVerMovimentacoes, onAjustar }: {
  conta: string | null;
  entries: FinancialEntry[];
  onFechar: () => void;
  onVerMovimentacoes: (conta: string) => void;
  onAjustar: (conta: string) => void;
}) {
  const resumo = useMemo(
    () => (conta ? accountSummary(entries, conta) : null),
    [entries, conta],
  );

  return (
    <Dialog aberto={!!conta} onFechar={onFechar} titulo={conta ?? 'Conta'}>
      {conta && resumo ? (
        <>
          <div className='mt-4 flex items-start gap-3'>
            <BrandAvatar name={conta} size={36} />
            <div className='min-w-0 flex-1'>
              <p className='truncate text-body-medium text-text-primary'>{conta}</p>
              <p className='truncate text-caption-1-regular text-text-tertiary'>Saldo derivado do histórico</p>
            </div>
          </div>

          <dl className='mt-4 grid grid-cols-2 gap-x-4 gap-y-3 rounded-2xl border border-border-button-default bg-background-tertiary-default/50 p-4'>
            <CampoDado rotulo='Saldo'>
              <Money valor={resumo.balance} tom={resumo.balance < 0 ? 'erro' : 'neutro'} />
            </CampoDado>
            <CampoDado rotulo='Movimentações'>{resumo.count}</CampoDado>
            <CampoDado rotulo='Entradas'>
              <Money valor={resumo.income} tom='neutro' />
            </CampoDado>
            <CampoDado rotulo='Saídas'>
              <Money valor={resumo.expense} tom='neutro' />
            </CampoDado>
            <CampoDado rotulo='Transferências recebidas'>
              <Money valor={resumo.transfersIn} tom='neutro' />
            </CampoDado>
            <CampoDado rotulo='Transferências enviadas'>
              <Money valor={resumo.transfersOut} tom='neutro' />
            </CampoDado>
          </dl>

          <div className='mt-5 flex flex-col gap-2'>
            <Button
              className='w-full'
              leadingIcon={BillListLinear}
              onClick={() => onVerMovimentacoes(conta)}
            >
              Ver movimentações
            </Button>
            <Button
              variant='secondary'
              className='w-full'
              leadingIcon={ScaleLinear}
              onClick={() => onAjustar(conta)}
            >
              Ajustar saldo
            </Button>
          </div>
        </>
      ) : null}
    </Dialog>
  );
}
