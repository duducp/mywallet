'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AltArrowRightLinear, PenLinear, RestartLinear, TrashBinTrashLinear } from 'solar-icon-set';
import { updateFinancialEntryDescription } from '@/lib/finance-data';
import { categoryLabel, isCryptoMove, transactionIdOf, type FinancialEntry } from '@/lib/finance';
import { entryBadge, accountText, entryLabel, entryAmount } from '@/lib/money-entry';
import { withReturn } from '@/lib/return-to';
import { fmtDate, fmtDateTime } from '@/lib/format';
import { Button } from '@/components/base/buttons/button';
import { Input } from '@/components/base/input/input';
import { Dialog } from '@/components/ui/dialog';
import { DataField } from '@/components/ui/data-field';
import { Money } from '@/components/ui/money';
import { IconButton } from '@/components/ui/icon-button';
import { LoadingLabel } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { EntryIcon } from '@/components/finance/icons';
import { DeleteEntryDialog } from '@/components/finance/delete-entry-dialog';
import { Badge } from '@/components/ui/badge';

const MAX_DESCRIPTION = 120;

/** Detalhe rápido de uma movimentação, no mesmo desenho do lançamento. */
export function EntryDialog({ entry, num, returnTo, onClose, onUpdated }: {
  entry: FinancialEntry | null;
  num?: number;
  /** Destino depois de editar; leva o mês aberto na aba Dinheiro. */
  returnTo: string;
  onClose: () => void;
  /** Avisa a lista que a descrição mudou (para recarregar do banco). */
  onUpdated?: (description: string) => void;
}) {
  const router = useRouter();
  const { show } = useToast();
  const [deleteTarget, setApagarAlvo] = useState<FinancialEntry | null>(null);
  const [editing, setEditando] = useState(false);
  const [text, setTexto] = useState('');
  const [saving, setSalvando] = useState(false);
  const [error, setErro] = useState('');

  // Cada movimentação aberta começa com o texto atual e sem edição.
  useEffect(() => {
    setEditando(false);
    setTexto(entry?.description ?? '');
    setErro('');
  }, [entry]);

  async function saveDescription() {
    if (!entry || saving) return;
    const description = text.trim().slice(0, MAX_DESCRIPTION);
    if (!description) { setErro('Informe uma descrição.'); return; }
    if (description === entry.description) { setEditando(false); return; }

    setSalvando(true);
    try {
      await updateFinancialEntryDescription(entry.id, description);
    } catch (e) {
      setErro((e as Error).message);
      return;
    } finally {
      setSalvando(false);
    }

    onUpdated?.(description);
    setEditando(false);
    show('Descrição atualizada.', 'sucesso');
  }

  const isTransfer = entry?.type === 'transfer';
  // Derivada de um lançamento de cripto: só muda por lá.
  const fromCrypto = !!entry && isCryptoMove(entry);

  return (
    <>
      <Dialog
        isOpen={!!entry && !deleteTarget}
        onClose={onClose}
        title={entry && !fromCrypto ? `Movimentação #${num ?? '-'}` : 'Movimentação'}
      >
        {entry ? (
          <>
            <div className='mt-4 flex items-start gap-3'>
              <EntryIcon entry={entry} />
              <div className='min-w-0 flex-1'>
                {editing ? (
                  <div className='flex flex-col gap-2'>
                    <Input
                      aria-label='Descrição'
                      value={text}
                      onChange={(v) => {
                        setTexto(v);
                        if (error) setErro('');
                      }}
                      maxLength={MAX_DESCRIPTION}
                      autoComplete='off'
                      autoFocus
                      isInvalid={!!error}
                      errorMessage={error || undefined}
                    />
                    <div className='flex gap-2'>
                      <Button size='small' onClick={saveDescription} disabled={saving}>
                        <LoadingLabel loading={saving} text='Salvando'>Salvar</LoadingLabel>
                      </Button>
                      <Button
                        size='small'
                        variant='secondary'
                        onClick={() => { setEditando(false); setTexto(entry.description); setErro(''); }}
                        disabled={saving}
                      >
                        Cancelar
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className='truncate text-body-medium text-text-primary'>{entry.description}</p>
                )}
                <p className='mt-0.5 truncate text-caption-1-regular text-text-tertiary'>
                  {fromCrypto ? '' : `#${num ?? '-'} · `}{categoryLabel(entry.type, entry.category)} · {accountText(entry)}
                </p>
              </div>
              {!editing && !fromCrypto ? (
                <IconButton icon={PenLinear} label='Editar descrição' onClick={() => setEditando(true)} />
              ) : null}
              <Badge className={entryBadge(entry)}>
                {entryLabel(entry)}
              </Badge>
            </div>

            <dl className='mt-4 grid grid-cols-2 gap-x-4 gap-y-3 rounded-2xl border border-border-button-default bg-background-tertiary-default/50 p-4'>
              <DataField label='Data'>{fmtDate(entry.occurred_on)}</DataField>
              <DataField label='Valor'>
                <Money {...entryAmount(entry)} />
              </DataField>
              {isTransfer ? (
                <>
                  <DataField label='De'>{entry.account || '-'}</DataField>
                  <DataField label='Para'>{entry.account_to || '-'}</DataField>
                </>
              ) : (
                <>
                  <DataField label='Categoria'>{categoryLabel(entry.type, entry.category)}</DataField>
                  <DataField label='Conta'>{entry.account || '-'}</DataField>
                </>
              )}
              <DataField label='Registrado em'>
                {fmtDateTime(entry.created_at)}
              </DataField>
            </dl>

            {fromCrypto ? (
              <Button
                variant='secondary'
                className='mt-5 w-full'
                trailingIcon={AltArrowRightLinear}
                onClick={() => router.push(withReturn(`/details?type=transaction&id=${encodeURIComponent(transactionIdOf(entry))}`, returnTo))}
              >
                Ver lançamento de cripto
              </Button>
            ) : <div className='mt-5 grid grid-cols-2 gap-2'>
              <Button
                className='col-span-2'
                leadingIcon={RestartLinear}
                onClick={() => router.push(withReturn(`/new?tab=money&repeat=${encodeURIComponent(entry.id)}`, returnTo))}
              >
                Repetir com a data de hoje
              </Button>
              <Button
                variant='secondary'
                leadingIcon={PenLinear}
                onClick={() => router.push(withReturn(`/finance/edit/${entry.id}`, returnTo))}
              >
                Editar
              </Button>
              <Button
                variant='danger'
                leadingIcon={TrashBinTrashLinear}
                onClick={() => setApagarAlvo(entry)}
              >
                Apagar
              </Button>
            </div>}
          </>
        ) : null}
      </Dialog>

      <DeleteEntryDialog
        entry={deleteTarget}
        num={num}
        onClose={() => setApagarAlvo(null)}
        onDeleted={() => { setApagarAlvo(null); onClose(); }}
      />
    </>
  );
}
