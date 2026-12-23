'use client';

import type { Bloco } from '@/lib/chat-blocos';
import { fmtData } from '@/lib/formato';
import { Button } from '@/components/base/buttons/button';
import { BotaoDesfazer, CamposLancamento, CartaoBloco, type Desfazer } from '@/components/chat/blocos/base';

const TITULO = { compra: 'Compra registrada', venda: 'Venda registrada', ganho: 'Ganho registrado' } as const;

export function CardLancamento({ b, onNavegar, onDesfazer, ocupado }: {
  b: Extract<Bloco, { tipo: 'lancamento' }>;
  onNavegar: (destino: string) => void;
  onDesfazer: Desfazer;
  ocupado: boolean;
}) {
  return (
    <CartaoBloco
      titulo={TITULO[b.operacao]}
      lado={fmtData(b.data)}
      acoes={
        <>
          <Button variant='secondary' size='small' disabled={ocupado} onClick={() => onNavegar('/carteira?aba=cripto')}>Ver carteira</Button>
          <BotaoDesfazer id={b.id} tabela='lancamentos' ocupado={ocupado} onDesfazer={onDesfazer} />
        </>
      }
    >
      <CamposLancamento b={b} />
    </CartaoBloco>
  );
}
