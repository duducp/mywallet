'use client';

import { useAuiState } from '@assistant-ui/react';
import ChatBlocos from '@/components/ChatBlocos';
import { useAcoes } from '@/components/chat/acoes';
import type { Bloco } from '@/lib/chat-blocos';

export function ParteBloco({ blocos }: { blocos: Bloco[] }) {
  const { confirmar, cancelar, desfazer, navegar } = useAcoes();
  const ocupado = useAuiState((s) => s.thread.isRunning);
  const idsConfirmados = useAuiState((s) => s.thread.messages
    .map((m) => {
      const custom = (m.metadata as { custom?: Record<string, unknown> } | undefined)?.custom;
      const conf = custom?.confirmacao as { id?: string } | undefined;
      return conf?.id ?? '';
    })
    .filter(Boolean)
    .join(','));
  const confirmados = new Set(idsConfirmados ? idsConfirmados.split(',') : []);

  return (
    <ChatBlocos
      blocos={blocos}
      onNavegar={navegar}
      onConfirmar={confirmar}
      onCancelar={() => cancelar()}
      onDesfazer={(id) => void desfazer(id)}
      ocupado={ocupado}
      confirmados={confirmados}
    />
  );
}

export function ParteEtapa({ texto }: { texto: string }) {
  return (
    <span className='flex items-center gap-2'>
      <span className='flex items-center gap-1' aria-label='Assistente digitando'>
        <i className='size-1.5 animate-bounce rounded-full bg-text-tertiary [animation-delay:0ms]' />
        <i className='size-1.5 animate-bounce rounded-full bg-text-tertiary [animation-delay:150ms]' />
        <i className='size-1.5 animate-bounce rounded-full bg-text-tertiary [animation-delay:300ms]' />
      </span>
      <span className='text-caption-1-regular text-text-tertiary'>{texto}</span>
    </span>
  );
}
