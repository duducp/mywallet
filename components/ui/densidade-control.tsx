'use client';

import { DENSIDADES, useDensidade } from '@/lib/densidade';
import { SegmentedControl } from '@/components/ui/segmented-control';

export function DensidadeControl({ className, expandir = false }: { className?: string; expandir?: boolean }) {
  const { densidade, definir } = useDensidade();
  const atual = DENSIDADES.find((d) => d.valor === densidade) ?? DENSIDADES[0];

  return (
    <div className={className}>
      <SegmentedControl
        rotulo='Densidade do conteúdo em todo o site'
        valor={densidade}
        onChange={definir}
        expandir={expandir}
        opcoes={DENSIDADES.map((d) => ({ valor: d.valor, rotulo: d.rotulo }))}
      />
      <p className='mt-2 text-caption-1-regular text-text-tertiary'>{atual.descricao}</p>
    </div>
  );
}
