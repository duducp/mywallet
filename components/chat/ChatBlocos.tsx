'use client';

import type { Bloco, BlocoConfirmacao } from '@/lib/chat-blocos';
import { Button } from '@/components/base/buttons/button';
import type { Desfazer } from '@/components/chat/blocos/base';
import { CardLancamento } from '@/components/chat/blocos/lancamento';
import { CardMovimentacao } from '@/components/chat/blocos/movimentacao';
import { CardConfirmacao, estadoDe, type ConjuntosConfirmacao } from '@/components/chat/blocos/confirmacao';
import { CardCarteira, CardCotacoes } from '@/components/chat/blocos/carteira';

type Props = ConjuntosConfirmacao & {
  blocos: Bloco[];
  onNavegar: (destino: string) => void;
  onConfirmar: (b: BlocoConfirmacao) => void;
  onConfirmarTodos: (b: BlocoConfirmacao[]) => void;
  onCancelar: (b: BlocoConfirmacao) => void;
  onCancelarTodos: (b: BlocoConfirmacao[]) => void;
  onDesfazer: Desfazer;
  ocupado: boolean;
};

export default function ChatBlocos({
  blocos,
  onNavegar,
  onConfirmar,
  onConfirmarTodos,
  onCancelar,
  onCancelarTodos,
  onDesfazer,
  ocupado,
  confirmados,
  cancelados,
  falhou,
}: Props) {
  const conjuntos = { confirmados, cancelados, falhou };
  const confirmacoes = blocos.filter(
    (b): b is BlocoConfirmacao => b.tipo === 'confirmacao',
  );
  const pendentes = confirmacoes.filter((b) => {
    if (!b.id) return false;
    const estado = estadoDe(b, conjuntos);
    return estado === 'pendente' || estado === 'falhou';
  });

  return (
    <>
      {confirmacoes.length >= 2 && pendentes.length > 0 ? (
        <div className='flex flex-wrap items-center gap-2 self-stretch rounded-2xl border border-border-button-default bg-background-secondary-default p-2.5 text-body-2-regular'>
          <span role='status' aria-live='polite' className='me-auto text-text-secondary'>
            {pendentes.length} lançamento{pendentes.length === 1 ? '' : 's'} nesta resposta para confirmar
          </span>
          <Button size='small' disabled={ocupado} onClick={() => onConfirmarTodos(pendentes)}>
            Confirmar todos ({pendentes.length})
          </Button>
          <Button variant='secondary' size='small' disabled={ocupado} onClick={() => onCancelarTodos(pendentes)}>
            Cancelar todos
          </Button>
        </div>
      ) : null}
      {blocos.map((b, i) => {
        switch (b.tipo) {
          case 'carteira':
            return <CardCarteira key={i} b={b} onNavegar={onNavegar} ocupado={ocupado} />;
          case 'confirmacao':
            return <CardConfirmacao key={i} b={b} onConfirmar={onConfirmar} onCancelar={onCancelar} ocupado={ocupado} conjuntos={conjuntos} />;
          case 'movimentacao':
            return <CardMovimentacao key={i} b={b} onNavegar={onNavegar} onDesfazer={onDesfazer} ocupado={ocupado} />;
          case 'cotacoes':
            return <CardCotacoes key={i} b={b} />;
          default:
            return <CardLancamento key={i} b={b} onNavegar={onNavegar} onDesfazer={onDesfazer} ocupado={ocupado} />;
        }
      })}
    </>
  );
}
