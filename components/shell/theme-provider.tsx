'use client';

import { useEffect } from 'react';
import { applyTheme, THEME_KEY, readTheme } from '@/lib/theme';

// Mantém o `<html>` sincronizado com a preferência salva e com o sistema.
export function ThemeProvider() {
  useEffect(() => {
    const apply = () => applyTheme(readTheme());
    apply();

    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', apply);

    const onOtherTabChange = (e: StorageEvent) => {
      if (e.key === THEME_KEY) apply();
    };
    window.addEventListener('storage', onOtherTabChange);

    return () => {
      mq.removeEventListener('change', apply);
      window.removeEventListener('storage', onOtherTabChange);
    };
  }, []);

  return null;
}
