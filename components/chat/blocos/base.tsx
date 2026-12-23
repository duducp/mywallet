'use client';

import { useState, type ReactNode } from 'react';
import type { BlocoConfirmacao } from '@/lib/chat-blocos';
import { totalLancamento } from '@/lib/carteira';
import { useValores } from '@/lib/privacidade';
import { cx } from '@/utils/cx';
import { Button } from '@/components/base/buttons/button';
import { Valor } from '@/components/ui/valor';

export type Desfazer = (id: string, tabela: 'lancamentos' | 'financial_entries') => void;

/** Casca dos cards do chat: título, complemento à direita, conteúdo e ações. */
export function CartaoBloco({ titulo, lado, conteiner = false, acoes, children }: {
  titulo: ReactNode;
  lado?: ReactNode;
  /** Ativa container queries para as grades de duas colunas. */
  conteiner?: boolean;
  acoes?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={cx('self-stretch rounded-2xl border border-border-button-default bg-background-tertiary-default p-3 text-body-2-regular', conteiner && '@container')}>
      <div className='mb-2 flex items-center justify-between gap-2'>
        <strong>{titulo}</strong>
        {lado != null ? <span>{lado}</span> : null}
      </div>
      {children}
      {acoes ? <div className='mt-3 flex flex-wrap items-center gap-2'>{acoes}</div> : null}
    </div>
  );
}

/** Linha rótulo/valor dos cards. */
export function Linha({ rotulo, children, truncar = false }: { rotulo: string; children: ReactNode; truncar?: boolean }) {
  return (
    <div className='flex justify-between gap-2'>
      <span className='text-text-tertiary'>{rotulo}</span>
      <strong className={cx('text-text-primary', truncar && 'min-w-0 truncate')}>{children}</strong>
    </div>
  );
}

/** Desfazer só uma vez: depois do clique o botão fica como “Desfeito”. */
export function BotaoDesfazer({ id, tabela, ocupado, onDesfazer }: {
  id?: string;
  tabela: 'lancamentos' | 'financial_entries';
  ocupado: boolean;
  onDesfazer: Desfazer;
}) {
  const [desfeito, setDesfeito] = useState(false);
  if (!id) return null;
  return (
    <Button
      variant='secondary'
      size='small'
      disabled={ocupado || desfeito}
      onClick={() => { setDesfeito(true); onDesfazer(id, tabela); }}
    >
      {desfeito ? 'Desfeito' : 'Desfazer'}
    </Button>
  );
}

type DadosLancamento = Pick<BlocoConfirmacao, 'operacao' | 'simbolo' | 'plataforma' | 'quantidade' | 'valor' | 'taxa' | 'cotacao'>;

const ROTULO_TOTAL = { compra: 'Total pago', venda: 'Total recebido', ganho: 'Valor de aquisição' } as const;

/** Campos de um lançamento de cripto, iguais no registro e na confirmação. */
export function CamposLancamento({ b, inicio }: { b: DadosLancamento; inicio?: ReactNode }) {
  const v = useValores();
  const taxa = b.taxa ?? 0;
  const total = totalLancamento({ tipo: b.operacao, valor: b.valor, taxa });
  return (
    <div className='grid gap-1 text-body-2-regular'>
      {inicio}
      <Linha rotulo='Ativo'>{b.simbolo}</Linha>
      <Linha rotulo='Plataforma'>{b.plataforma}</Linha>
      <Linha rotulo='Quantidade'><Valor tipo='qtd' valor={b.quantidade} /></Linha>
      <Linha rotulo={ROTULO_TOTAL[b.operacao]}><Valor tipo='brl' valor={total} /></Linha>
      {taxa > 0 ? <Linha rotulo='Taxa'><Valor tipo='brl' valor={taxa} /></Linha> : null}
      <Linha rotulo='Cotação'>{v.brlMercado(b.cotacao)}</Linha>
    </div>
  );
}
