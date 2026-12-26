'use client';

import { useCallback, useState } from 'react';
import { DiscardConfirm } from '@/components/ui/discard-confirm';

/**
 * Guarda de saída dos formulários: com dados não salvos, voltar, cancelar ou
 * trocar de aba pergunta antes de descartar.
 */
export function useExitGuard(title: string) {
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState<(() => void) | null>(null);

  const requestExit = useCallback((action: () => void) => {
    if (!dirty) { action(); return; }
    setPending(() => action);
  }, [dirty]);

  const dialog = (
    <DiscardConfirm
      isOpen={pending != null}
      title={title}
      onContinue={() => setPending(null)}
      onDiscard={() => {
        const action = pending;
        setPending(null);
        action?.();
      }}
    />
  );

  return { setDirty, requestExit, dialog };
}
