'use client';

import { useAuiState } from '@assistant-ui/react';
import ChatBlocos from '@/components/chat/ChatBlocos';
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

  // O último resultado vence: a mensagem do usuário marca o pedido como
  // confirmado (otimista), mas um "falhou" posterior sobrescreve.
  const estadosStr = useAuiState((s) => {
    const mapa = new Map<string, string>();
    for (const m of s.thread.messages) {
      const custom = (m.metadata as { custom?: Record<string, unknown> } | undefined)?.custom;
      if (Array.isArray(custom?.cancelados)) {
        for (const id of custom.cancelados) mapa.set(String(id), 'cancelado');
      }
      if (Array.isArray(custom?.confirmacoesFalhou)) {
        for (const id of custom.confirmacoesFalhou) mapa.set(String(id), 'falhou');
      }
      const conf = custom?.confirmacao as { id?: string } | undefined;
      if (conf?.id) mapa.set(conf.id, 'confirmado');
      if (Array.isArray(custom?.confirmacoesOk)) {
        for (const id of custom.confirmacoesOk) mapa.set(String(id), 'confirmado');
      }
    }
    return [...mapa.entries()].map(([id, estado]) => `${id}:${estado}`).join(',');
  });

  const confirmados = new Set<string>();
  const cancelados = new Set<string>();
  const falhou = new Set<string>();
  if (estadosStr) {
    for (const par of estadosStr.split(',')) {
      const corte = par.indexOf(':');
      const id = par.slice(0, corte);
      const estado = par.slice(corte + 1);
      if (estado === 'confirmado') confirmados.add(id);
      else if (estado === 'cancelado') cancelados.add(id);
      else falhou.add(id);
    }
  }

  return (
    <ChatBlocos
      blocos={blocos}
      onNavegar={navegar}
      onConfirmar={confirmar}
      onConfirmarTodos={confirmarTodos}
      onCancelar={cancelar}
      onCancelarTodos={cancelarTodos}
      onDesfazer={(id, tabela) => void desfazer(id, tabela)}
      ocupado={ocupado}
      confirmados={confirmados}
      cancelados={cancelados}
      falhou={falhou}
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
