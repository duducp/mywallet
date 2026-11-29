'use client';

import { useState } from 'react';
import type { Bloco, BlocoConfirmacao } from '@/lib/chat-blocos';
import { useValores } from '@/lib/privacidade';
import { categoryLabel } from '@/lib/finance';
import { fmtData } from '@/lib/util';
import { Button } from '@/components/base/buttons/button';
import { Money } from '@/components/ui/money';
import { Valor } from '@/components/ui/valor';

type Props = {
  blocos: Bloco[];
  onNavegar: (destino: string) => void;
  onConfirmar: (b: BlocoConfirmacao) => void;
  onConfirmarTodos: (b: BlocoConfirmacao[]) => void;
  onCancelar: (b: BlocoConfirmacao) => void;
  onCancelarTodos: (b: BlocoConfirmacao[]) => void;
  onDesfazer: (id: string, tabela: 'lancamentos' | 'financial_entries') => void;
  ocupado: boolean;
  confirmados?: Set<string>;
  cancelados?: Set<string>;
  falhou?: Set<string>;
};

type EstadoCard = 'pendente' | 'confirmado' | 'cancelado' | 'falhou';

function estadoDe(
  b: BlocoConfirmacao,
  conjuntos: {
    confirmados?: Set<string>;
    cancelados?: Set<string>;
    falhou?: Set<string>;
  },
): EstadoCard {
  if (!b.id) return 'pendente';
  if (conjuntos.confirmados?.has(b.id)) return 'confirmado';
  if (conjuntos.cancelados?.has(b.id)) return 'cancelado';
  if (conjuntos.falhou?.has(b.id)) return 'falhou';
  return 'pendente';
}

function CardLancamento({ b, onNavegar, onDesfazer, ocupado }: {
  b: Extract<Bloco, { tipo: 'lancamento' }>;
  onNavegar: (destino: string) => void;
  onDesfazer: Props['onDesfazer'];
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
        <span>{fmtData(b.data)}</span>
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
        <Button variant='secondary' size='small' disabled={ocupado} onClick={() => onNavegar('/carteira?aba=cripto')}>Ver carteira</Button>
        {b.id ? (
          <Button
            variant='secondary'
            size='small'
            disabled={ocupado || desfeito}
            onClick={() => { setDesfeito(true); onDesfazer(b.id!, 'lancamentos'); }}
          >
            {desfeito ? 'Desfeito' : 'Desfazer'}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function CardMovimentacao({ b, onNavegar, onDesfazer, ocupado }: {
  b: Extract<Bloco, { tipo: 'movimentacao' }>;
  onNavegar: (destino: string) => void;
  onDesfazer: Props['onDesfazer'];
  ocupado: boolean;
}) {
  const [desfeito, setDesfeito] = useState(false);
  const transferencia = b.movimento === 'transferencia';
  const guardarCaixinha = b.movimento === 'guardar_caixinha';
  const caixinha = guardarCaixinha || b.movimento === 'resgatar_caixinha';
  const entrada = b.movimento === 'entrada' || b.movimento === 'resgatar_caixinha';
  return (
    <div className='self-stretch rounded-2xl border border-border-button-default bg-background-tertiary-default p-3 text-body-2-regular'>
      <div className='mb-2 flex items-center justify-between gap-2'>
        <strong>{transferencia ? 'Transferência registrada' : caixinha ? (guardarCaixinha ? 'Caixinha guardada' : 'Caixinha resgatada') : entrada ? 'Entrada registrada' : 'Saída registrada'}</strong>
        <span>{fmtData(b.data)}</span>
      </div>
      <div className='grid gap-1 text-body-2-regular'>
        <div className='flex justify-between gap-2'><span className='text-text-tertiary'>Descrição</span><strong className='min-w-0 truncate text-text-primary'>{b.descricao}</strong></div>
        {transferencia ? (
          <>
            <div className='flex justify-between gap-2'><span className='text-text-tertiary'>De</span><strong className='min-w-0 truncate text-text-primary'>{b.conta || '-'}</strong></div>
            <div className='flex justify-between gap-2'><span className='text-text-tertiary'>Para</span><strong className='min-w-0 truncate text-text-primary'>{b.contaDestino || '-'}</strong></div>
          </>
        ) : (
          <>
            <div className='flex justify-between gap-2'><span className='text-text-tertiary'>Categoria</span><strong className='text-text-primary'>{categoryLabel(entrada ? 'income' : 'expense', b.categoria)}</strong></div>
            {b.conta ? <div className='flex justify-between gap-2'><span className='text-text-tertiary'>Conta</span><strong className='text-text-primary'>{b.conta}</strong></div> : null}
          </>
        )}
        <div className='flex justify-between gap-2'><span className='text-text-tertiary'>Valor</span><strong className='text-text-primary'><Valor tipo='brl' valor={b.valor} /></strong></div>
      </div>
      <div className='mt-3 flex flex-wrap gap-2'>
        <Button variant='secondary' size='small' disabled={ocupado} onClick={() => onNavegar('/carteira?aba=dinheiro')}>Ver dinheiro</Button>
        {b.id ? (
          <Button
            variant='secondary'
            size='small'
            disabled={ocupado || desfeito}
            onClick={() => { setDesfeito(true); onDesfazer(b.id!, 'financial_entries'); }}
          >
            {desfeito ? 'Desfeito' : 'Desfazer'}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function CardConfirmacao({
  b,
  onConfirmar,
  onCancelar,
  ocupado,
  confirmados,
  cancelados,
  falhou,
}: {
  b: BlocoConfirmacao;
  onConfirmar: (b: BlocoConfirmacao) => void;
  onCancelar: (b: BlocoConfirmacao) => void;
  ocupado: boolean;
  confirmados?: Set<string>;
  cancelados?: Set<string>;
  falhou?: Set<string>;
}) {
  const [local, setLocal] = useState<'pendente' | 'confirmado' | 'cancelado'>('pendente');
  const estado = local !== 'pendente' ? local : estadoDe(b, { confirmados, cancelados, falhou });
  const v = useValores();
  const taxa = b.taxa ?? 0;
  const total = b.operacao === 'compra' ? b.valor + taxa : b.operacao === 'venda' ? b.valor - taxa : b.valor;
  const podeConfirmar = estado === 'pendente' || estado === 'falhou';

  return (
    <div className='self-stretch rounded-2xl border border-border-button-default bg-background-tertiary-default p-3 text-body-2-regular'>
      <div className='mb-2 flex items-center justify-between gap-2'>
        <strong>Confirmar lançamento</strong>
        <span>{fmtData(b.data)}</span>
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
      <div className='mt-3 flex flex-wrap items-center gap-2'>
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
      </div>
    </div>
  );
}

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
  const v = useValores();
  const confirmacoes = blocos.filter(
    (b): b is BlocoConfirmacao => b.tipo === 'confirmacao',
  );
  const pendentes = confirmacoes.filter((b) => {
    if (!b.id) return false;
    const estado = estadoDe(b, { confirmados, cancelados, falhou });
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
        if (b.tipo === 'carteira') {
          return (
            <div key={i} className='@container self-stretch rounded-2xl border border-border-button-default bg-background-tertiary-default p-3 text-body-2-regular'>
              <div className='mb-2 flex items-center justify-between gap-2'>
                <strong>Carteira</strong>
                <span>Realizado: <Valor tipo='brl' valor={b.realizado} /></span>
              </div>
              {b.dinheiro && (b.dinheiro.entradas !== 0 || b.dinheiro.saidas !== 0 || (b.dinheiro.caixinha ?? 0) !== 0) ? (
                <div className='mb-2 grid gap-1 rounded-xl border border-border-button-default bg-background-primary-default px-2.5 py-1.5 text-body-2-regular'>
                  <div className='flex items-center justify-between gap-2'>
                    <span className='text-text-tertiary'>Dinheiro disponível</span>
                    <strong className='text-text-primary'><Valor tipo='brl' valor={b.dinheiro.saldo} /></strong>
                  </div>
                  {(b.dinheiro.caixinha ?? 0) !== 0 ? (
                    <div className='flex items-center justify-between gap-2'>
                      <span className='text-text-tertiary'>Caixinha (fora do patrimônio)</span>
                      <strong className='text-text-primary'><Valor tipo='brl' valor={b.dinheiro.caixinha ?? 0} /></strong>
                    </div>
                  ) : null}
                </div>
              ) : null}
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
              cancelados={cancelados}
              falhou={falhou}
            />
          );
        }

        if (b.tipo === 'movimentacao') {
          return (
            <CardMovimentacao
              key={i}
              b={b}
              onNavegar={onNavegar}
              onDesfazer={onDesfazer}
              ocupado={ocupado}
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
