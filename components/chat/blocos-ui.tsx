'use client';

import { useAuiState } from '@assistant-ui/react';
import ChatBlocos from '@/components/ChatBlocos';
import { useAcoes } from '@/components/chat/acoes';
import type { Bloco } from '@/lib/chat-blocos';

export function ParteBloco({ blocos }: { blocos: Bloco[] }) {
  const { confirmar, cancelar, desfazer, navegar } = useAcoes();
  const ocupado = useAuiState((s) => s.thread.isRunning);

  return (
    <ChatBlocos
      blocos={blocos}
      onNavegar={navegar}
      onConfirmar={confirmar}
      onCancelar={() => cancelar()}
      onDesfazer={(id) => void desfazer(id)}
      ocupado={ocupado}
    />
  );
}

export function ParteEtapa({ texto }: { texto: string }) {
  return (
    <span className='flex items-center gap-2 self-start rounded-2xl rounded-bl-sm bg-background-tertiary-default px-3.5 py-2.5'>
      <span className='flex items-center gap-1' aria-label='Assistente digitando'>
        <i className='size-1.5 animate-bounce rounded-full bg-text-tertiary [animation-delay:0ms]' />
        <i className='size-1.5 animate-bounce rounded-full bg-text-tertiary [animation-delay:150ms]' />
        <i className='size-1.5 animate-bounce rounded-full bg-text-tertiary [animation-delay:300ms]' />
      </span>
      <span className='text-caption-1-regular text-text-tertiary'>{texto}</span>
    </span>
  );
}
