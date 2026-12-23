'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PenLinear, TrashBinTrashLinear } from 'solar-icon-set';
import { updateFinancialEntryDescription } from '@/lib/finance-data';
import { categoryLabel, type FinancialEntry } from '@/lib/finance';
import { badgeMovimentacao, contaTexto, rotuloMovimentacao, valorMovimentacao } from '@/lib/movimentacao';
import { comRetorno } from '@/lib/retorno';
import { fmtData, fmtDataHora } from '@/lib/formato';
import { Button } from '@/components/base/buttons/button';
import { Input } from '@/components/base/input/input';
import { Dialog } from '@/components/ui/dialog';
import { CampoDado } from '@/components/ui/campo-dado';
import { Money } from '@/components/ui/money';
import { IconeBotao } from '@/components/ui/icone-botao';
import { RotuloCarregando } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { IconeMovimentacao } from '@/components/finance/icons';
import { DialogoApagarMovimentacao } from '@/components/finance/dialogo-apagar-movimentacao';
import { Badge } from '@/components/ui/badge';

const MAX_DESCRICAO = 120;

/** Detalhe rápido de uma movimentação, no mesmo desenho do lançamento. */
export function EntryDialog({ entry, numero, retorno, onFechar, onAtualizada }: {
  entry: FinancialEntry | null;
  numero?: number;
  /** Destino depois de editar; leva o mês aberto na aba Dinheiro. */
  retorno: string;
  onFechar: () => void;
  /** Avisa a lista que a descrição mudou (para recarregar do banco). */
  onAtualizada?: (descricao: string) => void;
}) {
  const router = useRouter();
  const { mostrar } = useToast();
  const [apagarAlvo, setApagarAlvo] = useState<FinancialEntry | null>(null);
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');

  // Cada movimentação aberta começa com o texto atual e sem edição.
  useEffect(() => {
    setEditando(false);
    setTexto(entry?.description ?? '');
    setErro('');
  }, [entry]);

  async function salvarDescricao() {
    if (!entry || salvando) return;
    const descricao = texto.trim().slice(0, MAX_DESCRICAO);
    if (!descricao) { setErro('Informe uma descrição.'); return; }
    if (descricao === entry.description) { setEditando(false); return; }

    setSalvando(true);
    try {
      await updateFinancialEntryDescription(entry.id, descricao);
    } catch (e) {
      setErro((e as Error).message);
      return;
    } finally {
      setSalvando(false);
    }

    onAtualizada?.(descricao);
    setEditando(false);
    mostrar('Descrição atualizada.', 'sucesso');
  }

  const transferencia = entry?.type === 'transfer';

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
              <IconeMovimentacao entry={entry} />
              <div className='min-w-0 flex-1'>
                {editando ? (
                  <div className='flex flex-col gap-2'>
                    <Input
                      aria-label='Descrição'
                      value={texto}
                      onChange={(v) => {
                        setTexto(v);
                        if (erro) setErro('');
                      }}
                      maxLength={MAX_DESCRICAO}
                      autoComplete='off'
                      autoFocus
                      isInvalid={!!erro}
                      errorMessage={erro || undefined}
                    />
                    <div className='flex gap-2'>
                      <Button size='small' onClick={salvarDescricao} disabled={salvando}>
                        <RotuloCarregando carregando={salvando} texto='Salvando'>Salvar</RotuloCarregando>
                      </Button>
                      <Button
                        size='small'
                        variant='secondary'
                        onClick={() => { setEditando(false); setTexto(entry.description); setErro(''); }}
                        disabled={salvando}
                      >
                        Cancelar
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className='truncate text-body-medium text-text-primary'>{entry.description}</p>
                )}
                <p className='mt-0.5 truncate text-caption-1-regular text-text-tertiary'>
                  #{numero ?? '-'} · {categoryLabel(entry.type, entry.category)} · {contaTexto(entry)}
                </p>
              </div>
              {!editando ? (
                <IconeBotao icone={PenLinear} rotulo='Editar descrição' onClick={() => setEditando(true)} />
              ) : null}
              <Badge className={badgeMovimentacao(entry)}>
                {rotuloMovimentacao(entry)}
              </Badge>
            </div>

            <dl className='mt-4 grid grid-cols-2 gap-x-4 gap-y-3 rounded-2xl border border-border-button-default bg-background-tertiary-default/50 p-4'>
              <CampoDado rotulo='Data'>{fmtData(entry.occurred_on)}</CampoDado>
              <CampoDado rotulo='Valor'>
                <Money {...valorMovimentacao(entry)} />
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
                {fmtDataHora(entry.created_at)}
              </CampoDado>
            </dl>

            <div className='mt-5 flex flex-col gap-2 sm:flex-row'>
              <Button
                variant='secondary'
                className='flex-1'
                leadingIcon={PenLinear}
                onClick={() => router.push(comRetorno(`/finance/edit/${entry.id}`, retorno))}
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
