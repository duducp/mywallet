'use client';

import type { Bloco } from '@/lib/chat-blocos';
import { categoryLabel } from '@/lib/finance';
import { fmtData } from '@/lib/formato';
import { Button } from '@/components/base/buttons/button';
import { Valor } from '@/components/ui/valor';
import { BotaoDesfazer, CartaoBloco, Linha, type Desfazer } from '@/components/chat/blocos/base';

const TITULO = {
  entrada: 'Entrada registrada',
  saida: 'Saída registrada',
  transferencia: 'Transferência registrada',
  guardar_caixinha: 'Caixinha guardada',
  resgatar_caixinha: 'Caixinha resgatada',
} as const;

export function CardMovimentacao({ b, onNavegar, onDesfazer, ocupado }: {
  b: Extract<Bloco, { tipo: 'movimentacao' }>;
  onNavegar: (destino: string) => void;
  onDesfazer: Desfazer;
  ocupado: boolean;
}) {
  const transferencia = b.movimento === 'transferencia';
  const entrada = b.movimento === 'entrada' || b.movimento === 'resgatar_caixinha';
  return (
    <CartaoBloco
      titulo={TITULO[b.movimento]}
      lado={fmtData(b.data)}
      acoes={
        <>
          <Button variant='secondary' size='small' disabled={ocupado} onClick={() => onNavegar('/carteira?aba=dinheiro')}>Ver dinheiro</Button>
          <BotaoDesfazer id={b.id} tabela='financial_entries' ocupado={ocupado} onDesfazer={onDesfazer} />
        </>
      }
    >
      <div className='grid gap-1 text-body-2-regular'>
        <Linha rotulo='Descrição' truncar>{b.descricao}</Linha>
        {transferencia ? (
          <>
            <Linha rotulo='De' truncar>{b.conta || '-'}</Linha>
            <Linha rotulo='Para' truncar>{b.contaDestino || '-'}</Linha>
          </>
        ) : (
          <>
            <Linha rotulo='Categoria'>{categoryLabel(entrada ? 'income' : 'expense', b.categoria)}</Linha>
            {b.conta ? <Linha rotulo='Conta'>{b.conta}</Linha> : null}
          </>
        )}
        <Linha rotulo='Valor'><Valor tipo='brl' valor={b.valor} /></Linha>
      </div>
    </CartaoBloco>
  );
}
