'use client';

import { totalLancamento } from '@/lib/carteira';
import type { Lancamento } from '@/lib/supabase';
import { badgeTipo, rotuloTipo } from '@/lib/lancamento';
import { fmtData } from '@/lib/util';
import { useValores } from '@/lib/privacidade';
import type { Coluna } from '@/components/ui/data-view';
import { Money } from '@/components/ui/money';
import { Valor } from '@/components/ui/valor';
import { BrandAvatar } from '@/components/ui/brand-avatar';
import IconeCripto from '@/components/IconeCripto';

/** Colunas da visão desktop da lista de lançamentos. */
export function useColunasLancamentos(resultado: Map<string, number>): Coluna<Lancamento>[] {
  const v = useValores();
  return [
    { chave: 'numero', titulo: '#', render: (l) => <span className='text-text-tertiary'>{l.numero ?? '-'}</span> },
    { chave: 'data', titulo: 'Data', render: (l) => fmtData(l.data) },
    {
      chave: 'ativo',
      titulo: 'Ativo',
      principal: true,
      render: (l) => (
        <div className='flex items-center gap-2.5'>
          <IconeCripto simbolo={l.simbolo} />
          <div className='min-w-0'>
            <p className='truncate text-body-medium text-text-primary'>{l.nome}</p>
            <p className='truncate text-caption-1-regular text-text-tertiary'>#{l.numero ?? '-'} · {l.simbolo} · {l.plataforma}</p>
          </div>
        </div>
      ),
    },
    {
      chave: 'tipo',
      titulo: 'Tipo',
      render: (l) => (
        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-caption-1-semibold ${badgeTipo(l.tipo)}`}>
          {rotuloTipo(l.tipo)}
        </span>
      ),
    },
    {
      chave: 'plataforma',
      titulo: 'Plataforma',
      render: (l) => (
        <span className='inline-flex items-center gap-1.5'>
          <BrandAvatar name={l.plataforma} size={16} />
          {l.plataforma}
        </span>
      ),
    },
    { chave: 'quantidade', titulo: 'Quantidade', alinhamento: 'direita', render: (l) => <Valor tipo='qtd' valor={l.quantidade} /> },
    { chave: 'cotacao', titulo: 'Cotação', alinhamento: 'direita', render: (l) => v.brlMercado(l.cotacao) },
    {
      chave: 'valor',
      titulo: 'Valor total',
      alinhamento: 'direita',
      render: (l) => (
        <span className='tabular-nums'>
          <Valor tipo='brl' valor={totalLancamento(l)} />
          {l.taxa > 0 ? <span className='block text-caption-1-regular text-text-tertiary'>taxa <Valor tipo='brl' valor={l.taxa} /></span> : null}
        </span>
      ),
    },
    {
      chave: 'resultado',
      titulo: 'Resultado',
      alinhamento: 'direita',
      render: (l) => {
        const r = resultado.get(l.id) ?? null;
        return l.tipo === 'venda' && r != null ? <Money valor={r} /> : '-';
      },
    },
  ];
}
