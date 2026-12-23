'use client';

import type { Block } from '@/lib/chat-blocks';
import { useValues } from '@/lib/privacy';
import { Button } from '@/components/base/buttons/button';
import { Money } from '@/components/ui/money';
import { MaskedValue } from '@/components/ui/masked-value';
import { BlockCard } from '@/components/chat/blocks/base';

const INNER_BOX = 'min-w-0 rounded-xl border border-border-button-default bg-background-primary-default p-2.5';

/** Resumo da carteira no chat: dinheiro disponível, caixinha e posições. */
export function WalletBlockCard({ b, onNavigate, busy }: {
  b: Extract<Block, { tipo: 'carteira' }>;
  onNavigate: (destination: string) => void;
  busy: boolean;
}) {
  const v = useValues();
  return (
    <BlockCard
      container
      title='Carteira'
      side={<>Realizado: <MaskedValue kind='brl' value={b.realizado} /></>}
      actions={<Button variant='secondary' size='small' disabled={busy} onClick={() => onNavigate('/new')}>Novo lançamento</Button>}
    >
      {b.dinheiro && (b.dinheiro.entradas !== 0 || b.dinheiro.saidas !== 0 || (b.dinheiro.caixinha ?? 0) !== 0) ? (
        <div className='mb-2 grid gap-1 rounded-xl border border-border-button-default bg-background-primary-default px-2.5 py-1.5 text-body-2-regular'>
          <div className='flex items-center justify-between gap-2'>
            <span className='text-text-tertiary'>Dinheiro disponível</span>
            <strong className='text-text-primary'><MaskedValue kind='brl' value={b.dinheiro.saldo} /></strong>
          </div>
          {(b.dinheiro.caixinha ?? 0) !== 0 ? (
            <div className='flex items-center justify-between gap-2'>
              <span className='text-text-tertiary'>Caixinha (fora do patrimônio)</span>
              <strong className='text-text-primary'><MaskedValue kind='brl' value={b.dinheiro.caixinha ?? 0} /></strong>
            </div>
          ) : null}
        </div>
      ) : null}
      {b.posicoes.length === 0 ? (
        <div className='text-text-tertiary'>Nenhuma posição em carteira.</div>
      ) : (
        <div className='grid grid-cols-1 gap-2 @[26rem]:grid-cols-2'>
          {b.posicoes.map((p) => (
            <div key={`${p.simbolo}-${p.plataforma}`} className={INNER_BOX}>
              <div className='flex min-w-0 flex-col gap-1'>
                <div className='flex min-w-0 items-center justify-between gap-2 text-caption-1-regular'>
                  <strong className='shrink-0 text-text-primary'>{p.simbolo}</strong>
                  <span className='min-w-0 truncate text-text-tertiary'>{p.plataforma}</span>
                </div>
                <div className='flex flex-wrap items-baseline gap-x-1 text-title-3-semibold'>
                  <Money value={p.lucro} />
                  {p.lucroPct != null ? <small className='text-caption-1-regular text-text-tertiary'>(<MaskedValue kind='pct' value={p.lucroPct} />)</small> : null}
                </div>
                <div className='grid grid-cols-2 gap-x-3 gap-y-1 text-caption-1-regular'>
                  <div className='flex min-w-0 flex-col'><span className='truncate text-text-tertiary'>Saldo</span><strong className='truncate'><MaskedValue kind='qtd' value={p.saldo} /></strong></div>
                  <div className='flex min-w-0 flex-col'><span className='truncate text-text-tertiary'>Valor</span><strong className='truncate'><MaskedValue kind='brl' value={p.valorAtual} /></strong></div>
                  <div className='flex min-w-0 flex-col'><span className='truncate text-text-tertiary'>Preço médio</span><strong className='truncate'><MaskedValue kind='brl' value={p.precoMedio} /></strong></div>
                  <div className='flex min-w-0 flex-col'><span className='truncate text-text-tertiary'>Cotação</span><strong className='truncate'>{v.marketBrl(p.cotacao)}</strong></div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </BlockCard>
  );
}

/** Preços consultados pelo assistente (dados de mercado, sem máscara). */
export function QuotesCard({ b }: { b: Extract<Block, { tipo: 'cotacoes' }> }) {
  const v = useValues();
  return (
    <BlockCard container title='Cotações'>
      <div className='grid grid-cols-1 gap-2 @[26rem]:grid-cols-2'>
        {b.itens.map((it) => (
          <div key={it.simbolo} className={INNER_BOX}>
            <div className='truncate text-caption-1-regular text-text-tertiary'>{it.simbolo}</div>
            <div className='mt-0.5 truncate text-title-3-semibold tabular-nums text-text-primary'>{v.marketBrl(it.preco)}</div>
          </div>
        ))}
      </div>
    </BlockCard>
  );
}
