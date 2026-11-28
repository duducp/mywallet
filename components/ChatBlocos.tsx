'use client';

import { useState } from 'react';
import type { Bloco, BlocoConfirmacao } from '@/lib/chat-blocos';
import { useValores } from '@/lib/privacidade';
import { Button } from '@/components/base/buttons/button';
import { Money } from '@/components/ui/money';
import { Valor } from '@/components/ui/valor';

type Props = {
  blocos: Bloco[];
  onNavegar: (destino: string) => void;
  onConfirmar: (b: BlocoConfirmacao) => void;
  onCancelar: (b: BlocoConfirmacao) => void;
  onDesfazer: (id: string) => void;
  ocupado: boolean;
  confirmados?: Set<string>;
};

function CardLancamento({ b, onNavegar, onDesfazer, ocupado }: {
  b: Extract<Bloco, { tipo: 'lancamento' }>;
  onNavegar: (destino: string) => void;
  onDesfazer: (id: string) => void;
  ocupado: boolean;
}) {
  const [desfeito, setDesfeito] = useState(false);
  const v = useValores();
  const taxa = b.taxa ?? 0;
  const total = b.operacao === 'compra' ? b.valor + taxa : b.operacao === 'venda' ? b.valor - taxa : b.valor;
  return (
    <div className='self-stretch rounded-2xl border border-border-button-default bg-background-tertiary-default p-3 text-body-2-regular'>
      <div className='mb-2 flex items-center justify-between gap-2'>
        <strong>{b.operacao === 'compra' ? 'Compra registrada' : b.operacao === 'venda' ? 'Venda registrada' : 'Ganho registrado'}</strong>
        <span>{b.data.split('-').reverse().join('/')}</span>
      </div>
      <div className='grid gap-1 text-body-2-regular'>
        <div className='flex justify-between gap-2'><span className='text-text-tertiary'>Ativo</span><strong className='text-text-primary'>{b.simbolo}</strong></div>
        <div className='flex justify-between gap-2'><span className='text-text-tertiary'>Plataforma</span><strong className='text-text-primary'>{b.plataforma}</strong></div>
        <div className='flex justify-between gap-2'><span className='text-text-tertiary'>Quantidade</span><strong className='text-text-primary'><Valor tipo='qtd' valor={b.quantidade} /></strong></div>
        <div className='flex justify-between gap-2'><span className='text-text-tertiary'>{b.operacao === 'compra' ? 'Total pago' : b.operacao === 'venda' ? 'Total recebido' : 'Valor de aquisição'}</span><strong className='text-text-primary'><Valor tipo='brl' valor={total} /></strong></div>
        {taxa > 0 ? <div className='flex justify-between gap-2'><span className='text-text-tertiary'>Taxa</span><strong className='text-text-primary'><Valor tipo='brl' valor={taxa} /></strong></div> : null}
        <div className='flex justify-between gap-2'><span className='text-text-tertiary'>Cotação</span><strong className='text-text-primary'>{v.brlMercado(b.cotacao)}</strong></div>
      </div>
      <div className='mt-3 flex flex-wrap gap-2'>
        <Button variant='secondary' size='small' disabled={ocupado} onClick={() => onNavegar('/')}>Ver carteira</Button>
        {b.id ? (
          <Button
            variant='secondary'
            size='small'
            disabled={ocupado || desfeito}
            onClick={() => { setDesfeito(true); onDesfazer(b.id!); }}
          >
            {desfeito ? 'Desfeito' : 'Desfazer'}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function CardConfirmacao({ b, onConfirmar, onCancelar, ocupado, confirmados }: {
  b: BlocoConfirmacao;
  onConfirmar: (b: BlocoConfirmacao) => void;
  onCancelar: (b: BlocoConfirmacao) => void;
  ocupado: boolean;
  confirmados?: Set<string>;
}) {
  const [estado, setEstado] = useState<'pendente' | 'confirmado' | 'cancelado'>(
    b.id && confirmados?.has(b.id) ? 'confirmado' : 'pendente',
  );
  const v = useValores();
  const parado = ocupado || estado !== 'pendente';
  const taxa = b.taxa ?? 0;
  const total = b.operacao === 'compra' ? b.valor + taxa : b.operacao === 'venda' ? b.valor - taxa : b.valor;
  return (
    <div className='self-stretch rounded-2xl border border-border-button-default bg-background-tertiary-default p-3 text-body-2-regular'>
      <div className='mb-2 flex items-center justify-between gap-2'>
        <strong>Confirmar lançamento</strong>
        <span>{b.data.split('-').reverse().join('/')}</span>
      </div>
      <div className='grid gap-1 text-body-2-regular'>
        <div className='flex justify-between gap-2'><span className='text-text-tertiary'>Tipo</span><strong className='text-text-primary'>{b.operacao === 'compra' ? 'Compra' : b.operacao === 'venda' ? 'Venda' : 'Ganho'}</strong></div>
        <div className='flex justify-between gap-2'><span className='text-text-tertiary'>Ativo</span><strong className='text-text-primary'>{b.simbolo}</strong></div>
        <div className='flex justify-between gap-2'><span className='text-text-tertiary'>Plataforma</span><strong className='text-text-primary'>{b.plataforma}</strong></div>
        <div className='flex justify-between gap-2'><span className='text-text-tertiary'>Quantidade</span><strong className='text-text-primary'><Valor tipo='qtd' valor={b.quantidade} /></strong></div>
        <div className='flex justify-between gap-2'><span className='text-text-tertiary'>{b.operacao === 'compra' ? 'Total pago' : b.operacao === 'venda' ? 'Total recebido' : 'Valor de aquisição'}</span><strong className='text-text-primary'><Valor tipo='brl' valor={total} /></strong></div>
        {taxa > 0 ? <div className='flex justify-between gap-2'><span className='text-text-tertiary'>Taxa</span><strong className='text-text-primary'><Valor tipo='brl' valor={taxa} /></strong></div> : null}
        <div className='flex justify-between gap-2'><span className='text-text-tertiary'>Cotação</span><strong className='text-text-primary'>{v.brlMercado(b.cotacao)}</strong></div>
      </div>
      <div className='mt-3 flex flex-wrap gap-2'>
        <Button size='small' disabled={parado} onClick={() => { setEstado('confirmado'); onConfirmar(b); }}>
          {estado === 'confirmado' ? 'Confirmado' : 'Confirmar'}
        </Button>
        <Button variant='secondary' size='small' disabled={parado} onClick={() => { setEstado('cancelado'); onCancelar(b); }}>
          {estado === 'cancelado' ? 'Cancelado' : 'Cancelar'}
        </Button>
      </div>
    </div>
  );
}

export default function ChatBlocos({ blocos, onNavegar, onConfirmar, onCancelar, onDesfazer, ocupado, confirmados }: Props) {
  const v = useValores();
  return (
    <>
      {blocos.map((b, i) => {
        if (b.tipo === 'carteira') {
          return (
            <div key={i} className='@container self-stretch rounded-2xl border border-border-button-default bg-background-tertiary-default p-3 text-body-2-regular'>
              <div className='mb-2 flex items-center justify-between gap-2'>
                <strong>Carteira</strong>
                <span>Realizado: <Valor tipo='brl' valor={b.realizado} /></span>
              </div>
              {b.posicoes.length === 0 ? (
                <div className='text-text-tertiary'>Nenhuma posição em carteira.</div>
              ) : (
                <div className='grid grid-cols-1 gap-2 @[26rem]:grid-cols-2'>
                  {b.posicoes.map((p) => (
                    <div key={`${p.simbolo}-${p.plataforma}`} className='min-w-0 rounded-xl border border-border-button-default bg-background-primary-default p-2.5'>
                      <div className='flex min-w-0 flex-col gap-1'>
                        <div className='flex min-w-0 items-center justify-between gap-2 text-caption-1-regular'>
                          <strong className='shrink-0 text-text-primary'>{p.simbolo}</strong>
                          <span className='min-w-0 truncate text-text-tertiary'>{p.plataforma}</span>
                        </div>
                        <div className='flex flex-wrap items-baseline gap-x-1 text-title-3-semibold'>
                          <Money valor={p.lucro} />
                          {p.lucroPct != null ? <small className='text-caption-1-regular text-text-tertiary'>(<Valor tipo='pct' valor={p.lucroPct} />)</small> : null}
                        </div>
                        <div className='grid grid-cols-2 gap-x-3 gap-y-1 text-caption-1-regular'>
                          <div className='flex min-w-0 flex-col'><span className='truncate text-text-tertiary'>Saldo</span><strong className='truncate'><Valor tipo='qtd' valor={p.saldo} /></strong></div>
                          <div className='flex min-w-0 flex-col'><span className='truncate text-text-tertiary'>Valor</span><strong className='truncate'><Valor tipo='brl' valor={p.valorAtual} /></strong></div>
                          <div className='flex min-w-0 flex-col'><span className='truncate text-text-tertiary'>Preço médio</span><strong className='truncate'><Valor tipo='brl' valor={p.precoMedio} /></strong></div>
                          <div className='flex min-w-0 flex-col'><span className='truncate text-text-tertiary'>Cotação</span><strong className='truncate'>{v.brlMercado(p.cotacao)}</strong></div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <div className='mt-3 flex flex-wrap gap-2'>
                <Button variant='secondary' size='small' disabled={ocupado} onClick={() => onNavegar('/nova')}>Novo lançamento</Button>
              </div>
            </div>
          );
        }

        if (b.tipo === 'confirmacao') {
          return (
            <CardConfirmacao
              key={i}
              b={b}
              onConfirmar={onConfirmar}
              onCancelar={onCancelar}
              ocupado={ocupado}
              confirmados={confirmados}
            />
          );
        }

        if (b.tipo === 'cotacoes') {
          return (
            <div key={i} className='@container self-stretch rounded-2xl border border-border-button-default bg-background-tertiary-default p-3 text-body-2-regular'>
              <div className='mb-2 flex items-center justify-between gap-2'><strong>Cotações</strong></div>
              <div className='grid grid-cols-1 gap-2 @[26rem]:grid-cols-2'>
                {b.itens.map((it) => (
                  <div key={it.simbolo} className='min-w-0 rounded-xl border border-border-button-default bg-background-primary-default p-2.5'>
                    <div className='truncate text-caption-1-regular text-text-tertiary'>{it.simbolo}</div>
                    <div className='mt-0.5 truncate text-title-3-semibold tabular-nums text-text-primary'>{v.brlMercado(it.preco)}</div>
                  </div>
                ))}
              </div>
            </div>
          );
        }

        return (
          <CardLancamento
            key={i}
            b={b}
            onNavegar={onNavegar}
            onDesfazer={onDesfazer}
            ocupado={ocupado}
          />
        );
      })}
    </>
  );
}
