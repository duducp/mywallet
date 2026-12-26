'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Erros por campo de um formulário: ficam escondidos até a primeira tentativa
 * de salvar e, a partir daí, somem sozinhos conforme a pessoa corrige. Uma
 * tentativa com erro leva o foco ao primeiro campo inválido, que no celular
 * costuma estar fora da tela.
 */
export function useFormCheck<E extends object>(errors: E) {
  const formRef = useRef<HTMLDivElement>(null);
  const [attempts, setAttempts] = useState(0);
  const hasErrors = Object.values(errors).some(Boolean);

  useEffect(() => {
    if (!attempts) return;
    const field = formRef.current?.querySelector<HTMLElement>('input[aria-invalid="true"], select[aria-invalid="true"], [data-invalid] button');
    field?.focus({ preventScroll: true });
    field?.scrollIntoView({ block: 'center' });
  }, [attempts]);

  return {
    formRef,
    shown: (attempts ? errors : {}) as Partial<E>,
    /** Chamado ao salvar: true quando não há erro. */
    check: () => {
      if (hasErrors) setAttempts((n) => n + 1);
      return !hasErrors;
    },
    reset: () => setAttempts(0),
  };
}
