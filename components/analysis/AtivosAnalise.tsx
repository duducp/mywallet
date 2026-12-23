'use client';

import { useState } from 'react';
import { ROTULO_SUGESTAO_CURTO, type AtivoAnalise, type Sugestao } from '@/lib/analise';
import { ChipAlternar } from '@/components/ui/chip-alternar';
import { AtivoCard } from '@/components/analysis/AtivoCard';

type Ordem = 'peso' | 'resultado' | 'variacao';

const FILTROS = ['todas', 'manter', 'comprar_aos_poucos', 'vender_parcial', 'aguardar'] as const;

/** Ativos da análise com filtro por sugestão e ordenação. */
export function AtivosAnalise({ ativos }: { ativos: AtivoAnalise[] }) {
  const [filtro, setFiltro] = useState<'todas' | Sugestao>('todas');
  const [ordem, setOrdem] = useState<Ordem>('peso');

  const visiveis = ativos
    .filter((ativo) => filtro === 'todas' || ativo.sugestao === filtro)
    .sort((a, b) => {
      if (ordem === 'resultado') return (b.lucro ?? 0) - (a.lucro ?? 0);
      if (ordem === 'variacao') return (b.variacao30d ?? -Infinity) - (a.variacao30d ?? -Infinity);
      return b.peso - a.peso;
    });

  return (
    <div id='ativos' className='scroll-mt-24'>
      <div className='mb-2 flex flex-wrap items-center justify-between gap-2'>
        <div className='flex flex-wrap gap-1.5' role='group' aria-label='Filtrar ativos por sugestão'>
          {FILTROS.map((opcao) => (
            <ChipAlternar key={opcao} ativo={filtro === opcao} onClick={() => setFiltro(opcao)}>
              {opcao === 'todas' ? 'Todos' : ROTULO_SUGESTAO_CURTO[opcao]}
            </ChipAlternar>
          ))}
        </div>
        <select
          aria-label='Ordenar ativos'
          className='h-9 rounded-full border border-border-button-default bg-background-primary-default px-3 text-caption-1-semibold text-text-secondary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring'
          value={ordem}
          onChange={(e) => setOrdem(e.target.value === 'resultado' ? 'resultado' : e.target.value === 'variacao' ? 'variacao' : 'peso')}
        >
          <option value='peso'>Peso</option>
          <option value='resultado'>Resultado</option>
          <option value='variacao'>30 dias</option>
        </select>
      </div>

      <div className='grid gap-3'>
        {visiveis.map((a) => <AtivoCard key={a.simbolo + a.plataforma} a={a} />)}
      </div>
      {visiveis.length === 0 ? (
        <p className='py-4 text-center text-body-2-regular text-text-tertiary'>Nenhum ativo com essa sugestão.</p>
      ) : null}
    </div>
  );
}
