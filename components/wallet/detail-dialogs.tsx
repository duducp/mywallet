'use client';

import { MaximizeSquareMinimalisticLinear, MoneyBagLinear, PenLinear, TrashBinTrashLinear } from 'solar-icon-set';
import { isPlatformTransfer, type Transaction } from '@/lib/wallet';
import type { Position } from '@/lib/wallet';
import { Button } from '@/components/base/buttons/button';
import { Dialog } from '@/components/ui/dialog';
import { IconButton } from '@/components/ui/icon-button';
import { TransactionData, PositionData } from '@/components/details/Details';

/** Detalhe rápido de um lançamento, com atalhos de expandir, editar e apagar. */
export function TransactionDetailDialog({ transaction, result, onClose, onExpand, onEdit, onDelete }: {
  transaction: Transaction | null;
  result: number | null;
  onClose: () => void;
  onExpand: (transaction: Transaction) => void;
  onEdit: (transaction: Transaction) => void;
  onDelete: (transaction: Transaction) => void;
}) {
  return (
    <Dialog
      isOpen={!!transaction}
      onClose={onClose}
      title={transaction ? `Lançamento #${transaction.numero ?? '-'}` : 'Lançamento'}
      headerAction={transaction ? (
        <IconButton
          icon={MaximizeSquareMinimalisticLinear}
          label='Expandir detalhes'
          onClick={() => onExpand(transaction)}
        />
      ) : undefined}
    >
      {transaction ? (
        <>
          <TransactionData transaction={transaction} result={result} />
          <div className='mt-5 flex flex-col gap-2 sm:flex-row'>
            {/* As duas pontas da transferência mudam juntas: só apagar e refazer. */}
            {isPlatformTransfer(transaction) ? null : (
              <Button
                variant='secondary'
                className='flex-1'
                leadingIcon={PenLinear}
                onClick={() => onEdit(transaction)}
              >
                Editar
              </Button>
            )}
            <Button
              variant='danger'
              className='flex-1'
              leadingIcon={TrashBinTrashLinear}
              onClick={() => onDelete(transaction)}
            >
              Apagar
            </Button>
          </div>
        </>
      ) : null}
    </Dialog>
  );
}

/** Detalhe rápido de uma posição, com acesso à venda. */
export function PositionDetailDialog({ positionItem, netWorth, onClose, onExpand, onSell }: {
  positionItem: Position | null;
  netWorth: number;
  onClose: () => void;
  onExpand: (positionItem: Position) => void;
  onSell: (positionItem: Position) => void;
}) {
  return (
    <Dialog
      isOpen={!!positionItem}
      onClose={onClose}
      title={positionItem ? `${positionItem.symbol} · ${positionItem.platform}` : 'Posição'}
      headerAction={positionItem ? (
        <IconButton
          icon={MaximizeSquareMinimalisticLinear}
          label='Expandir detalhes'
          onClick={() => onExpand(positionItem)}
        />
      ) : undefined}
    >
      {positionItem ? (
        <>
          <PositionData positionItem={positionItem} netWorth={netWorth} />
          <Button
            className='mt-5 w-full'
            leadingIcon={MoneyBagLinear}
            onClick={() => onSell(positionItem)}
          >
            Vender
          </Button>
        </>
      ) : null}
    </Dialog>
  );
}
