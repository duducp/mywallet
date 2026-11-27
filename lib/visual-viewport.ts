'use client';

import { useEffect, useState } from 'react';

// Acompanha o viewport visível. Com o teclado virtual aberto, `height` encolhe
// e `offsetTop` muda quando o usuário rola a página; overlays fixos precisam
// usar esses valores, senão o bottom sheet fica atrás do teclado.
export type ViewportVisivel = {
  height: number;
  offsetTop: number;
};

export function useVisualViewport(): ViewportVisivel | null {
  const [viewport, setViewport] = useState<ViewportVisivel | null>(null);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;

    const atualizar = () => {
      if (vv.height <= 0) return;
      setViewport({ height: vv.height, offsetTop: vv.offsetTop });
    };
    atualizar();
    vv.addEventListener('resize', atualizar);
    vv.addEventListener('scroll', atualizar);
    return () => {
      vv.removeEventListener('resize', atualizar);
      vv.removeEventListener('scroll', atualizar);
    };
  }, []);

  return viewport;
}
