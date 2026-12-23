'use client';

import { useEffect, useState } from 'react';
import { MonitorLinear, MoonLinear, SunLinear } from 'solar-icon-set';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { readTheme, saveTheme, type Theme } from '@/lib/theme';

export function ThemeControl({ className, expand = false }: { className?: string; expand?: boolean }) {
  const [theme, setTema] = useState<Theme>('system');

  useEffect(() => {
    setTema(readTheme());
  }, []);

  return (
    <SegmentedControl
      label='Tema da interface'
      value={theme}
      onChange={(next) => { setTema(next); saveTheme(next); }}
      className={className}
      expand={expand}
      options={[
        { value: 'light', label: 'Claro', icon: SunLinear },
        { value: 'dark', label: 'Escuro', icon: MoonLinear },
        { value: 'system', label: 'Sistema', icon: MonitorLinear },
      ]}
    />
  );
}
