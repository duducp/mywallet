'use client';

import { useEffect, useState } from 'react';
import { MonitorLinear, MoonLinear, SunLinear } from 'solar-icon-set';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { lerTema, salvarTema, type Tema } from '@/lib/tema';

export function TemaControl({ className, expandir = false }: { className?: string; expandir?: boolean }) {
  const [tema, setTema] = useState<Tema>('system');

  useEffect(() => {
    setTema(lerTema());
  }, []);

  return (
    <SegmentedControl
      rotulo='Tema da interface'
      valor={tema}
      onChange={(novo) => { setTema(novo); salvarTema(novo); }}
      className={className}
      expandir={expandir}
      opcoes={[
        { valor: 'light', rotulo: 'Claro', icone: SunLinear },
        { valor: 'dark', rotulo: 'Escuro', icone: MoonLinear },
        { valor: 'system', rotulo: 'Sistema', icone: MonitorLinear },
      ]}
    />
  );
}
