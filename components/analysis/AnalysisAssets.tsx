'use client';

import { useState } from 'react';
import { SHORT_SUGGESTION_LABEL, type AssetAnalysis, type Suggestion } from '@/lib/analysis';
import { ToggleChip } from '@/components/ui/toggle-chip';
import { AssetCard } from '@/components/analysis/AssetCard';

type SortOrder = 'peso' | 'resultado' | 'variacao';

const FILTERS = ['todas', 'manter', 'comprar_aos_poucos', 'vender_parcial', 'aguardar'] as const;

/** Ativos da análise com filtro por sugestão e ordenação. */
export function AnalysisAssets({ assets }: { assets: AssetAnalysis[] }) {
  const [filter, setFiltro] = useState<'todas' | Suggestion>('todas');
  const [order, setOrdem] = useState<SortOrder>('peso');

  const visibleItems = assets
    .filter((asset) => filter === 'todas' || asset.sugestao === filter)
    .sort((a, b) => {
      if (order === 'resultado') return (b.lucro ?? 0) - (a.lucro ?? 0);
      if (order === 'variacao') return (b.variacao30d ?? -Infinity) - (a.variacao30d ?? -Infinity);
      return b.peso - a.peso;
    });

  return (
    <div id='assets' className='scroll-mt-24'>
      <div className='mb-2 flex flex-wrap items-center justify-between gap-2'>
        <div className='flex flex-wrap gap-1.5' role='group' aria-label='Filtrar ativos por sugestão'>
          {FILTERS.map((option) => (
            <ToggleChip key={option} active={filter === option} onClick={() => setFiltro(option)}>
              {option === 'todas' ? 'Todos' : SHORT_SUGGESTION_LABEL[option]}
            </ToggleChip>
          ))}
        </div>
        <select
          aria-label='Ordenar ativos'
          className='touch-height h-9 rounded-full border border-border-button-default bg-background-primary-default px-3 text-caption-1-semibold text-text-secondary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring'
          value={order}
          onChange={(e) => setOrdem(e.target.value === 'resultado' ? 'resultado' : e.target.value === 'variacao' ? 'variacao' : 'peso')}
        >
          <option value='peso'>Peso</option>
          <option value='resultado'>Resultado</option>
          <option value='variacao'>30 dias</option>
        </select>
      </div>

      <div className='grid gap-3'>
        {visibleItems.map((a) => <AssetCard key={a.simbolo + a.plataforma} a={a} />)}
      </div>
      {visibleItems.length === 0 ? (
        <p className='py-4 text-center text-body-2-regular text-text-tertiary'>Nenhum ativo com essa sugestão.</p>
      ) : null}
    </div>
  );
}
