'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowRightDownLinear,
  ArrowRightUpLinear,
  PenLinear,
  TransferHorizontalLinear,
  TrashBinTrashLinear,
} from 'solar-icon-set';
import { categoryLabel, type FinancialEntry } from '@/lib/finance';
import { comRetorno } from '@/lib/retorno';
import { fmtData } from '@/lib/util';
import { cx } from '@/utils/cx';
import { Button } from '@/components/base/buttons/button';
import { Dialog } from '@/components/ui/dialog';
import { CampoDado } from '@/components/ui/campo-dado';
import { Money } from '@/components/ui/money';
import { badgeMovimentacao, contaTexto, rotuloMovimentacao } from '@/components/finance/colunas-movimentacoes';
import { DialogoApagarMovimentacao } from '@/components/finance/dialogo-apagar-movimentacao';

/** Detalhe rápido de uma movimentação, no mesmo desenho do lançamento. */
export function EntryDialog({ entry, numero, onFechar }: {
  entry: FinancialEntry | null;
  numero?: number;
  onFechar: () => void;
}) {
  const router = useRouter();
  const [apagarAlvo, setApagarAlvo] = useState<FinancialEntry | null>(null);

  const entrada = entry?.type === 'income';
  const transferencia = entry?.type === 'transfer';
  const Icone = transferencia ? TransferHorizontalLinear : entrada ? ArrowRightUpLinear : ArrowRightDownLinear;

  return (
    <>
      <Dialog
        aberto={!!entry && !apagarAlvo}
        onFechar={onFechar}
        titulo={entry ? `Movimentação #${numero ?? '-'}` : 'Movimentação'}
      >
        {entry ? (
          <>
            <div className='mt-4 flex items-start gap-3'>
              <span
                className={cx(
                  'grid size-9 shrink-0 place-items-center rounded-full bg-background-tertiary-default',
                  transferencia ? 'text-text-secondary' : entrada ? 'text-state-success-text' : 'text-text-error-primary',
                )}
                aria-hidden
              >
                <Icone size={18} />
              </span>
              <div className='min-w-0 flex-1'>
                <p className='truncate text-body-medium text-text-primary'>{entry.description}</p>
                <p className='truncate text-caption-1-regular text-text-tertiary'>
                  #{numero ?? '-'} · {categoryLabel(entry.type, entry.category)} · {contaTexto(entry)}
                </p>
              </div>
              <span className={cx('shrink-0 rounded-full px-2.5 py-0.5 text-caption-1-semibold', badgeMovimentacao(entry.type))}>
                {rotuloMovimentacao(entry.type)}
              </span>
            </div>

            <dl className='mt-4 grid grid-cols-2 gap-x-4 gap-y-3 rounded-2xl border border-border-button-default bg-background-tertiary-default/50 p-4'>
              <CampoDado rotulo='Data'>{fmtData(entry.occurred_on)}</CampoDado>
              <CampoDado rotulo='Valor'>
                <Money
                  valor={entry.type === 'expense' ? -entry.amount : entry.amount}
                  tom={transferencia ? 'neutro' : 'auto'}
                />
              </CampoDado>
              {transferencia ? (
                <>
                  <CampoDado rotulo='De'>{entry.account || '-'}</CampoDado>
                  <CampoDado rotulo='Para'>{entry.account_to || '-'}</CampoDado>
                </>
              ) : (
                <>
                  <CampoDado rotulo='Categoria'>{categoryLabel(entry.type, entry.category)}</CampoDado>
                  <CampoDado rotulo='Conta'>{entry.account || '-'}</CampoDado>
                </>
              )}
              <CampoDado rotulo='Registrado em'>
                {new Date(entry.created_at).toLocaleString('pt-BR', {
                  day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
                })}
              </CampoDado>
            </dl>

            <div className='mt-5 flex flex-col gap-2 sm:flex-row'>
              <Button
                variant='secondary'
                className='flex-1'
                leadingIcon={PenLinear}
                onClick={() => router.push(comRetorno(`/finance/edit/${entry.id}`, '/carteira?aba=dinheiro'))}
              >
                Editar
              </Button>
              <Button
                variant='danger'
                className='flex-1'
                leadingIcon={TrashBinTrashLinear}
                onClick={() => setApagarAlvo(entry)}
              >
                Apagar
              </Button>
            </div>
          </>
        ) : null}
      </Dialog>

      <DialogoApagarMovimentacao
        entry={apagarAlvo}
        numero={numero}
        onFechar={() => setApagarAlvo(null)}
        onApagado={() => { setApagarAlvo(null); onFechar(); }}
      />
    </>
  );
}
