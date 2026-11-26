'use client';

import { useState } from 'react';
import type { Bloco, BlocoConfirmacao } from '@/lib/chat-blocos';
import { brl } from '@/lib/supabase';
import { fmtQtd } from '@/lib/util';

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
    <div className='chat-bloco'>
      <div className='chat-bloco-topo'>
        <strong>Confirmar lançamento</strong>
        <span>{b.data.split('-').reverse().join('/')}</span>
      </div>
      <div className='chat-bloco-linhas'>
        <div><span>Tipo</span><strong>{b.operacao === 'compra' ? 'Compra' : b.operacao === 'venda' ? 'Venda' : 'Ganho'}</strong></div>
        <div><span>Ativo</span><strong>{b.simbolo}</strong></div>
        <div><span>Plataforma</span><strong>{b.plataforma}</strong></div>
        <div><span>Quantidade</span><strong>{fmtQtd(b.quantidade)}</strong></div>
        <div><span>Valor</span><strong>{brl(b.valor)}</strong></div>
        <div><span>Cotação</span><strong>{brl(b.cotacao)}</strong></div>
      </div>
      <div className='chat-bloco-acoes'>
        <button disabled={parado} onClick={() => { setEstado('confirmado'); onConfirmar(b); }}>
          {estado === 'confirmado' ? 'Confirmado' : 'Confirmar'}
        </button>
        <button className='sec' disabled={parado} onClick={() => { setEstado('cancelado'); onCancelar(b); }}>
          {estado === 'cancelado' ? 'Cancelado' : 'Cancelar'}
        </button>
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
              <div className='chat-bloco-topo'>
                <strong>Carteira</strong>
                <span>Realizado: {brl(b.realizado)}</span>
              </div>
              {b.posicoes.length === 0 ? (
                <div className='dica'>Nenhuma posição em carteira.</div>
              ) : (
                <div className='cards chat-bloco-cards'>
                  {b.posicoes.map((p) => (
                    <div key={`${p.simbolo}-${p.plataforma}`} className='card chat-bloco-posicao'>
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
              <div className='chat-bloco-acoes'>
                <button className='sec' disabled={ocupado} onClick={() => onAcao('Atualize os preços de todos os ativos em carteira')}>Atualizar preços</button>
                <button className='sec' disabled={ocupado} onClick={() => onNavegar('/nova')}>Novo lançamento</button>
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
              <div className='chat-bloco-topo'><strong>Cotações</strong></div>
              <div className='cards chat-bloco-cards'>
                {b.itens.map((it) => (
                  <div key={it.simbolo} className='card chat-bloco-cotacao'>
                    <div className='rotulo'>{it.simbolo}</div>
                    <div className='valor'>{brl(it.preco)}</div>
                    <button className='sec' disabled={ocupado} onClick={() => onNavegar(`/cotacao/${encodeURIComponent(it.simbolo)}`)}>Registrar cotação</button>
                  </div>
                ))}
              </div>
            </div>
          );
        }

        return (
          <div key={i} className='chat-bloco'>
            <div className='chat-bloco-topo'>
              <strong>{b.operacao === 'compra' ? 'Compra registrada' : b.operacao === 'venda' ? 'Venda registrada' : 'Ganho registrado'}</strong>
              <span>{b.data.split('-').reverse().join('/')}</span>
            </div>
            <div className='chat-bloco-linhas'>
              <div><span>Ativo</span><strong>{b.simbolo}</strong></div>
              <div><span>Plataforma</span><strong>{b.plataforma}</strong></div>
              <div><span>Quantidade</span><strong>{fmtQtd(b.quantidade)}</strong></div>
              <div><span>Valor</span><strong>{brl(b.valor)}</strong></div>
              <div><span>Cotação</span><strong>{brl(b.cotacao)}</strong></div>
            </div>
            <div className='chat-bloco-acoes'>
              <button className='sec' disabled={ocupado} onClick={() => onNavegar('/nova')}>Novo lançamento</button>
              <button className='sec' disabled={ocupado} onClick={() => onNavegar('/')}>Ver carteira</button>
            </div>
          </div>
        );
      })}
    </>
  );
}
