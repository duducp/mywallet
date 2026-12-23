'use client';

import { useState } from 'react';
import type { BlocoConfirmacao } from '@/lib/chat-blocos';
import { rotuloTipo } from '@/lib/lancamento';
import { fmtData } from '@/lib/formato';
import { Button } from '@/components/base/buttons/button';
import { CamposLancamento, CartaoBloco, Linha } from '@/components/chat/blocos/base';

type EstadoCard = 'pendente' | 'confirmado' | 'cancelado' | 'falhou';

export type ConjuntosConfirmacao = {
  confirmados?: Set<string>;
  cancelados?: Set<string>;
  falhou?: Set<string>;
};

/** Estado do card a partir do que a conversa já registrou para o id. */
export function estadoDe(b: BlocoConfirmacao, conjuntos: ConjuntosConfirmacao): EstadoCard {
  if (!b.id) return 'pendente';
  if (conjuntos.confirmados?.has(b.id)) return 'confirmado';
  if (conjuntos.cancelados?.has(b.id)) return 'cancelado';
  if (conjuntos.falhou?.has(b.id)) return 'falhou';
  return 'pendente';
}

export function CardConfirmacao({ b, onConfirmar, onCancelar, ocupado, conjuntos }: {
  b: BlocoConfirmacao;
  onConfirmar: (b: BlocoConfirmacao) => void;
  onCancelar: (b: BlocoConfirmacao) => void;
  ocupado: boolean;
  conjuntos: ConjuntosConfirmacao;
}) {
  const [local, setLocal] = useState<'pendente' | 'confirmado' | 'cancelado'>('pendente');
  const estado = local !== 'pendente' ? local : estadoDe(b, conjuntos);
  const podeConfirmar = estado === 'pendente' || estado === 'falhou';

  return (
    <CartaoBloco
      titulo='Confirmar lançamento'
      lado={fmtData(b.data)}
      acoes={
        <>
          <Button
            size='small'
            disabled={ocupado || !podeConfirmar}
            onClick={() => { if (!b.id) setLocal('confirmado'); onConfirmar(b); }}
          >
            {estado === 'confirmado' ? 'Confirmado' : estado === 'falhou' ? 'Tentar de novo' : 'Confirmar'}
          </Button>
          <Button
            variant='secondary'
            size='small'
            disabled={ocupado || estado === 'cancelado' || estado === 'confirmado'}
            onClick={() => { if (!b.id) setLocal('cancelado'); onCancelar(b); }}
          >
            {estado === 'cancelado' ? 'Cancelado' : 'Cancelar'}
          </Button>
          {estado === 'falhou' ? (
            <span role='status' aria-live='polite' className='text-body-2-medium text-text-error-primary'>Falhou</span>
          ) : null}
        </>
      }
    >
      <CamposLancamento b={b} inicio={<Linha rotulo='Tipo'>{rotuloTipo(b.operacao)}</Linha>} />
    </CartaoBloco>
  );
}
