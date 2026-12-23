'use client';

import { useEffect, useState } from 'react';

/**
 * Qual seção (por id do elemento) está visível enquanto a página rola, para
 * destacar o item correspondente na navegação lateral.
 */
// `conteudo` muda quando as seções são remontadas (ex.: análise nova).
export function useSecaoVisivel<T extends string>(ids: readonly T[], inicial: T, conteudo: unknown) {
  const [secao, setSecao] = useState<T>(inicial);

  useEffect(() => {
    if (!conteudo) return;
    const alvos = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (!alvos.length) return;

    const observador = new IntersectionObserver(
      (entradas) => {
        const visivel = entradas
          .filter((entrada) => entrada.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visivel) setSecao(visivel.target.id as T);
      },
      { rootMargin: '-96px 0px -55% 0px' },
    );
    alvos.forEach((el) => observador.observe(el));
    return () => observador.disconnect();
  }, [ids, conteudo]);

  return [secao, setSecao] as const;
}
