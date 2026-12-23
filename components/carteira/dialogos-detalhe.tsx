'use client';

import { MaximizeSquareMinimalisticLinear, MoneyBagLinear, PenLinear, TrashBinTrashLinear } from 'solar-icon-set';
import type { Lancamento } from '@/lib/supabase';
import type { Posicao } from '@/lib/carteira';
import { Button } from '@/components/base/buttons/button';
import { Dialog } from '@/components/ui/dialog';
import { IconeBotao } from '@/components/ui/icone-botao';
import { DadosLancamento, DadosPosicao } from '@/components/details/Detalhes';

/** Detalhe rápido de um lançamento, com atalhos de expandir, editar e apagar. */
export function DialogoDetalheLancamento({ lancamento, resultado, onFechar, onExpandir, onEditar, onApagar }: {
  lancamento: Lancamento | null;
  resultado: number | null;
  onFechar: () => void;
  onExpandir: (lancamento: Lancamento) => void;
  onEditar: (lancamento: Lancamento) => void;
  onApagar: (lancamento: Lancamento) => void;
}) {
  return (
    <Dialog
      aberto={!!lancamento}
      onFechar={onFechar}
      titulo={lancamento ? `Lançamento #${lancamento.numero ?? '-'}` : 'Lançamento'}
      acaoCabecalho={lancamento ? (
        <IconeBotao
          icone={MaximizeSquareMinimalisticLinear}
          rotulo='Expandir detalhes'
          onClick={() => onExpandir(lancamento)}
        />
      ) : undefined}
    >
      {lancamento ? (
        <>
          <DadosLancamento lancamento={lancamento} resultado={resultado} />
          <div className='mt-5 flex flex-col gap-2 sm:flex-row'>
            <Button
              variant='secondary'
              className='flex-1'
              leadingIcon={PenLinear}
              onClick={() => onEditar(lancamento)}
            >
              Editar
            </Button>
            <Button
              variant='danger'
              className='flex-1'
              leadingIcon={TrashBinTrashLinear}
              onClick={() => onApagar(lancamento)}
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
export function DialogoDetalhePosicao({ posicao, patrimonio, onFechar, onExpandir, onVender }: {
  posicao: Posicao | null;
  patrimonio: number;
  onFechar: () => void;
  onExpandir: (posicao: Posicao) => void;
  onVender: (posicao: Posicao) => void;
}) {
  return (
    <Dialog
      aberto={!!posicao}
      onFechar={onFechar}
      titulo={posicao ? `${posicao.simbolo} · ${posicao.plataforma}` : 'Posição'}
      acaoCabecalho={posicao ? (
        <IconeBotao
          icone={MaximizeSquareMinimalisticLinear}
          rotulo='Expandir detalhes'
          onClick={() => onExpandir(posicao)}
        />
      ) : undefined}
    >
      {posicao ? (
        <>
          <DadosPosicao posicao={posicao} patrimonio={patrimonio} />
          <Button
            className='mt-5 w-full'
            leadingIcon={MoneyBagLinear}
            onClick={() => onVender(posicao)}
          >
            Vender
          </Button>
        </>
      ) : null}
    </Dialog>
  );
}
