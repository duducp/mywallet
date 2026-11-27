'use client';

import type { ReactNode } from 'react';
import { cx } from '@/utils/cx';
import { fmtData } from '@/lib/util';
import { totalLancamento, type Posicao } from '@/lib/carteira';
import type { Lancamento } from '@/lib/supabase';
import { useValores } from '@/lib/privacidade';
import { Money, Delta, DeltaPill } from '@/components/ui/money';
import { Valor } from '@/components/ui/valor';
import IconeCripto from '@/components/IconeCripto';

function Campo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className='min-w-0'>
      <dt className='text-caption-1-regular text-text-tertiary'>{rotulo}</dt>
      <dd className='truncate text-body-2-medium text-text-primary'>{children}</dd>
    </div>
  );
}

const rotuloTipo = (t: string) => (t === 'compra' ? 'Compra' : t === 'venda' ? 'Venda' : 'Ganho');
const badgeTipo = (t: string) => t === 'compra'
  ? 'bg-accent-50 text-accent-700 dark:bg-accent-900/60 dark:text-accent-300'
  : t === 'ganho'
    ? 'bg-state-success-base text-state-success-text'
    : 'bg-background-tertiary-error text-text-error-primary';

export function DadosLancamento({ lancamento, resultado, pagina = false }: {
  lancamento: Lancamento;
  resultado: number | null;
  pagina?: boolean;
}) {
  const v = useValores();
  return (
    <>
      <div className='mt-4 flex items-start gap-3'>
        <IconeCripto simbolo={lancamento.simbolo} tamanho={pagina ? 44 : 36} />
        <div className='min-w-0 flex-1'>
          <p className='truncate text-body-medium text-text-primary'>{lancamento.nome}</p>
          <p className='truncate text-caption-1-regular text-text-tertiary'>
            {lancamento.simbolo} · {lancamento.plataforma}
          </p>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-caption-1-semibold ${badgeTipo(lancamento.tipo)}`}>
          {rotuloTipo(lancamento.tipo)}
        </span>
      </div>

      <dl className={cx(
        'mt-4 grid gap-x-4 gap-y-3 rounded-2xl border border-border-button-default bg-background-tertiary-default/50 p-4',
        pagina ? 'grid-cols-2 lg:grid-cols-3' : 'grid-cols-2',
      )}>
        <Campo rotulo='Data'>{fmtData(lancamento.data)}</Campo>
        <Campo rotulo='Quantidade'><Valor tipo='qtd' valor={lancamento.quantidade} /></Campo>
        <Campo rotulo='Cotação'>{v.brlMercado(lancamento.cotacao)}</Campo>
        <Campo rotulo='Valor bruto'><Valor tipo='brl' valor={lancamento.valor} /></Campo>
        <Campo rotulo='Taxa'><Valor tipo='brl' valor={lancamento.taxa} /></Campo>
        <Campo rotulo='Total efetivo'><Valor tipo='brl' valor={totalLancamento(lancamento)} /></Campo>
        {lancamento.tipo === 'venda' ? (
          <Campo rotulo='Resultado'><Money valor={resultado} /></Campo>
        ) : null}
        <Campo rotulo='Registrado em'>
          {new Date(lancamento.created_at).toLocaleString('pt-BR', {
            day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
          })}
        </Campo>
      </dl>
    </>
  );
}

export function DadosPosicao({ posicao, patrimonio, pagina = false }: {
  posicao: Posicao;
  patrimonio: number;
  pagina?: boolean;
}) {
  const v = useValores();
  const peso = patrimonio > 0 && posicao.valorAtual != null
    ? (posicao.valorAtual / patrimonio) * 100
    : null;

  return (
    <>
      <div className='mt-4 flex items-start gap-3'>
        <IconeCripto simbolo={posicao.simbolo} tamanho={pagina ? 44 : 36} />
        <div className='min-w-0 flex-1'>
          <p className='truncate text-body-medium text-text-primary'>{posicao.nome}</p>
          <p className='truncate text-caption-1-regular text-text-tertiary'>
            {posicao.simbolo} · {posicao.plataforma}
          </p>
        </div>
        <DeltaPill valor={posicao.pct} />
      </div>

      <dl className={cx(
        'mt-4 grid gap-x-4 gap-y-3 rounded-2xl border border-border-button-default bg-background-tertiary-default/50 p-4',
        pagina ? 'grid-cols-2 lg:grid-cols-3' : 'grid-cols-2',
      )}>
        <Campo rotulo='Saldo'><Valor tipo='qtd' valor={posicao.saldo} /></Campo>
        <Campo rotulo='Preço médio'><Valor tipo='brl' valor={posicao.medio} /></Campo>
        <Campo rotulo='Cotação'>
          {posicao.cotacao != null ? v.brlMercado(posicao.cotacao) : '-'}
        </Campo>
        <Campo rotulo='Valor atual'><Valor tipo='brl' valor={posicao.valorAtual} /></Campo>
        <Campo rotulo='Custo total'><Valor tipo='brl' valor={posicao.custo} /></Campo>
        <Campo rotulo='Lucro / Prejuízo'><Money valor={posicao.lucro} /></Campo>
        <Campo rotulo='Variação'><Delta valor={posicao.pct} /></Campo>
        <Campo rotulo='Realizado'><Money valor={posicao.realizado} tom='neutro' /></Campo>
        <Campo rotulo='Peso na carteira'><Valor tipo='pct' valor={peso} sinal={false} casas={1} /></Campo>
      </dl>
    </>
  );
}
