'use client';

import { useEffect, useState } from 'react';

/**
 * Qual seção (por id do elemento) está visível enquanto a página rola, para
 * destacar o item correspondente na navegação lateral.
 */
// `conteudo` muda quando as seções são remontadas (ex.: análise nova).
export function useVisibleSection<T extends string>(ids: readonly T[], initial: T, body: unknown) {
  const [section, setSecao] = useState<T>(initial);

  useEffect(() => {
    if (!body) return;
    const targets = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (!targets.length) return;

    const observer = new IntersectionObserver(
      (incomes) => {
        const visible = incomes
          .filter((entryValue) => entryValue.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible) setSecao(visible.target.id as T);
      },
      { rootMargin: '-96px 0px -55% 0px' },
    );
    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [ids, body]);

  return [section, setSecao] as const;
}
