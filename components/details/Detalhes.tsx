'use client';

import { cx } from '@/utils/cx';
import { fmtData } from '@/lib/util';
import { totalLancamento, type Posicao } from '@/lib/carteira';
import { badgeTipo, rotuloTipo } from '@/lib/lancamento';
import type { Lancamento } from '@/lib/supabase';
import { useValores } from '@/lib/privacidade';
import { Money, Delta, DeltaPill } from '@/components/ui/money';
import { Valor } from '@/components/ui/valor';
import { CampoDado } from '@/components/ui/campo-dado';
import IconeCripto from '@/components/ui/IconeCripto';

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
        <CampoDado rotulo='Data'>{fmtData(lancamento.data)}</CampoDado>
        <CampoDado rotulo='Quantidade'><Valor tipo='qtd' valor={lancamento.quantidade} /></CampoDado>
        <CampoDado rotulo='Cotação'>{v.brlMercado(lancamento.cotacao)}</CampoDado>
        <CampoDado rotulo='Valor bruto'><Valor tipo='brl' valor={lancamento.valor} /></CampoDado>
        <CampoDado rotulo='Taxa'><Valor tipo='brl' valor={lancamento.taxa} /></CampoDado>
        <CampoDado rotulo='Total efetivo'><Valor tipo='brl' valor={totalLancamento(lancamento)} /></CampoDado>
        {lancamento.tipo === 'venda' ? (
          <CampoDado rotulo='Resultado'><Money valor={resultado} /></CampoDado>
        ) : null}
        <CampoDado rotulo='Registrado em'>
          {new Date(lancamento.created_at).toLocaleString('pt-BR', {
            day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
          })}
        </CampoDado>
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
        <CampoDado rotulo='Saldo'><Valor tipo='qtd' valor={posicao.saldo} /></CampoDado>
        <CampoDado rotulo='Preço médio'><Valor tipo='brl' valor={posicao.medio} /></CampoDado>
        <CampoDado rotulo='Cotação'>
          {posicao.cotacao != null ? v.brlMercado(posicao.cotacao) : '-'}
        </CampoDado>
        <CampoDado rotulo='Valor atual'><Valor tipo='brl' valor={posicao.valorAtual} /></CampoDado>
        <CampoDado rotulo='Custo total'><Valor tipo='brl' valor={posicao.custo} /></CampoDado>
        <CampoDado rotulo='Lucro / Prejuízo'><Money valor={posicao.lucro} /></CampoDado>
        <CampoDado rotulo='Variação'><Delta valor={posicao.pct} /></CampoDado>
        <CampoDado rotulo='Realizado'><Money valor={posicao.realizado} tom='neutro' /></CampoDado>
        <CampoDado rotulo='Peso na carteira'><Valor tipo='pct' valor={peso} sinal={false} casas={1} /></CampoDado>
      </dl>
    </>
  );
}
