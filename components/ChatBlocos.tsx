'use client';

import { useState } from 'react';
import type { Bloco, BlocoConfirmacao } from '@/lib/chat-blocos';
import { brl } from '@/lib/supabase';
import { fmtQtd } from '@/lib/util';
import { Button } from '@/components/base/buttons/button';

type Props = {
  blocos: Bloco[];
  onAcao: (texto: string) => void;
  onNavegar: (destino: string) => void;
  onConfirmar: (b: BlocoConfirmacao) => void;
  onCancelar: (b: BlocoConfirmacao) => void;
  ocupado: boolean;
};

function CardConfirmacao({ b, onConfirmar, onCancelar, ocupado }: {
  b: BlocoConfirmacao;
  onConfirmar: (b: BlocoConfirmacao) => void;
  onCancelar: (b: BlocoConfirmacao) => void;
  ocupado: boolean;
}) {
  const [estado, setEstado] = useState<'pendente' | 'confirmado' | 'cancelado'>('pendente');
  const parado = ocupado || estado !== 'pendente';
  return (
    <div className='self-stretch rounded-2xl border border-border-button-default bg-background-tertiary-default p-3 text-body-2-regular'>
      <div className='mb-2 flex items-center justify-between gap-2'>
        <strong>Confirmar lançamento</strong>
        <span>{b.data.split('-').reverse().join('/')}</span>
      </div>
      <div className='grid gap-1'>
        <div><span>Tipo</span><strong>{b.operacao === 'compra' ? 'Compra' : b.operacao === 'venda' ? 'Venda' : 'Ganho'}</strong></div>
        <div><span>Ativo</span><strong>{b.simbolo}</strong></div>
        <div><span>Plataforma</span><strong>{b.plataforma}</strong></div>
        <div><span>Quantidade</span><strong>{fmtQtd(b.quantidade)}</strong></div>
        <div><span>Valor</span><strong>{brl(b.valor)}</strong></div>
        <div><span>Cotação</span><strong>{brl(b.cotacao)}</strong></div>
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

export default function ChatBlocos({ blocos, onAcao, onNavegar, onConfirmar, onCancelar, ocupado }: Props) {
  return (
    <>
      {blocos.map((b, i) => {
        if (b.tipo === 'carteira') {
          return (
            <div key={i} className='chat-bloco'>
              <div className='mb-2 flex items-center justify-between gap-2'>
                <strong>Carteira</strong>
                <span>Realizado: {brl(b.realizado)}</span>
              </div>
              {b.posicoes.length === 0 ? (
                <div className='dica'>Nenhuma posição em carteira.</div>
              ) : (
                <div className='grid grid-cols-2 gap-2'>
                  {b.posicoes.map((p) => (
                    <div key={`${p.simbolo}-${p.plataforma}`} className='rounded-xl border border-border-button-default bg-background-primary-default p-2.5'>
                      <div className='chat-bloco-posicao-topo'>
                        <strong>{p.simbolo}</strong>
                        <span>{p.plataforma}</span>
                      </div>
                      <div className={`chat-bloco-posicao-valor ${p.lucro == null ? '' : p.lucro >= 0 ? 'lucro' : 'prejuizo'}`}>
                        {brl(p.lucro)}
                        {p.lucroPct != null ? <small> ({p.lucroPct.toFixed(2)}%)</small> : null}
                      </div>
                      <div className='chat-bloco-posicao-linhas'>
                        <div><span>Saldo</span><strong>{fmtQtd(p.saldo)}</strong></div>
                        <div><span>Valor</span><strong>{brl(p.valorAtual)}</strong></div>
                        <div><span>Preço médio</span><strong>{brl(p.precoMedio)}</strong></div>
                        <div><span>Cotação</span><strong>{brl(p.cotacao)}</strong></div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <div className='mt-3 flex flex-wrap gap-2'>
                <Button variant='secondary' size='small' disabled={ocupado} onClick={() => onAcao('Atualize os preços de todos os ativos em carteira')}>Atualizar preços</Button>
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
            />
          );
        }

        if (b.tipo === 'cotacoes') {
          return (
            <div key={i} className='chat-bloco'>
              <div className='mb-2 flex items-center justify-between gap-2'><strong>Cotações</strong></div>
              <div className='grid grid-cols-2 gap-2'>
                {b.itens.map((it) => (
                  <div key={it.simbolo} className='rounded-xl border border-border-button-default bg-background-primary-default p-2.5'>
                    <div className='rotulo'>{it.simbolo}</div>
                    <div className='valor'>{brl(it.preco)}</div>
                    <Button variant='secondary' size='small' disabled={ocupado} onClick={() => onNavegar(`/cotacao/${encodeURIComponent(it.simbolo)}`)}>Registrar cotação</Button>
                  </div>
                ))}
              </div>
            </div>
          );
        }

        return (
          <div key={i} className='chat-bloco'>
            <div className='mb-2 flex items-center justify-between gap-2'>
              <strong>{b.operacao === 'compra' ? 'Compra registrada' : b.operacao === 'venda' ? 'Venda registrada' : 'Ganho registrado'}</strong>
              <span>{b.data.split('-').reverse().join('/')}</span>
            </div>
            <div className='grid gap-1'>
              <div><span>Ativo</span><strong>{b.simbolo}</strong></div>
              <div><span>Plataforma</span><strong>{b.plataforma}</strong></div>
              <div><span>Quantidade</span><strong>{fmtQtd(b.quantidade)}</strong></div>
              <div><span>Valor</span><strong>{brl(b.valor)}</strong></div>
              <div><span>Cotação</span><strong>{brl(b.cotacao)}</strong></div>
            </div>
            <div className='mt-3 flex flex-wrap gap-2'>
              <Button variant='secondary' size='small' disabled={ocupado} onClick={() => onNavegar('/nova')}>Novo lançamento</Button>
              <Button variant='secondary' size='small' disabled={ocupado} onClick={() => onNavegar('/')}>Ver carteira</Button>
            </div>
          </div>
        );
      })}
    </>
  );
}
