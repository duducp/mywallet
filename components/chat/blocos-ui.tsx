'use client';

import { useAuiState } from '@assistant-ui/react';
import ChatBlocos from '@/components/ChatBlocos';
import { useAcoes } from '@/components/chat/acoes';
import type { Bloco } from '@/lib/chat-blocos';

export function ParteBloco({ blocos }: { blocos: Bloco[] }) {
  const {
    confirmar,
    confirmarTodos,
    cancelar,
    cancelarTodos,
    desfazer,
    navegar,
  } = useAcoes();
  const ocupado = useAuiState((s) => s.thread.isRunning);

  const confirmadosStr = useAuiState((s) => {
    const ids: string[] = [];
    for (const m of s.thread.messages) {
      const custom = (m.metadata as { custom?: Record<string, unknown> } | undefined)?.custom;
      const conf = custom?.confirmacao as { id?: string } | undefined;
      if (conf?.id) ids.push(conf.id);
      if (Array.isArray(custom?.confirmacoesOk)) ids.push(...custom.confirmacoesOk.map(String));
    }
    return ids.join(',');
  });
  const canceladosStr = useAuiState((s) => {
    const ids: string[] = [];
    for (const m of s.thread.messages) {
      const custom = (m.metadata as { custom?: Record<string, unknown> } | undefined)?.custom;
      if (Array.isArray(custom?.cancelados)) ids.push(...custom.cancelados.map(String));
    }
    return ids.join(',');
  });
  const falhouStr = useAuiState((s) => {
    const ids: string[] = [];
    for (const m of s.thread.messages) {
      const custom = (m.metadata as { custom?: Record<string, unknown> } | undefined)?.custom;
      if (Array.isArray(custom?.confirmacoesFalhou)) ids.push(...custom.confirmacoesFalhou.map(String));
    }
    return ids.join(',');
  });

  const conjunto = (bruto: string) => new Set(bruto ? bruto.split(',') : []);

  return (
    <ChatBlocos
      blocos={blocos}
      onNavegar={navegar}
      onConfirmar={confirmar}
      onConfirmarTodos={confirmarTodos}
      onCancelar={cancelar}
      onCancelarTodos={cancelarTodos}
      onDesfazer={(id) => void desfazer(id)}
      ocupado={ocupado}
      confirmados={conjunto(confirmadosStr)}
      cancelados={conjunto(canceladosStr)}
      falhou={conjunto(falhouStr)}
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
