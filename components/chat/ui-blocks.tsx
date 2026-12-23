'use client';

import { useAuiState } from '@assistant-ui/react';
import ChatBlocks from '@/components/chat/ChatBlocks';
import { useActions } from '@/components/chat/actions';
import type { Block } from '@/lib/chat-blocks';

export function BlockPart({ blocks }: { blocks: Block[] }) {
  const {
    confirm,
    confirmAll,
    cancel,
    cancelAll,
    undo,
    navigate,
  } = useActions();
  const busy = useAuiState((s) => s.thread.isRunning);

  // O último resultado vence: a mensagem do usuário marca o pedido como
  // confirmado (otimista), mas um "falhou" posterior sobrescreve.
  const statesKey = useAuiState((s) => {
    const map = new Map<string, string>();
    for (const m of s.thread.messages) {
      const custom = (m.metadata as { custom?: Record<string, unknown> } | undefined)?.custom;
      if (Array.isArray(custom?.cancelados)) {
        for (const id of custom.cancelados) map.set(String(id), 'cancelado');
      }
      if (Array.isArray(custom?.confirmacoesFalhou)) {
        for (const id of custom.confirmacoesFalhou) map.set(String(id), 'falhou');
      }
      const conf = custom?.confirmacao as { id?: string } | undefined;
      if (conf?.id) map.set(conf.id, 'confirmado');
      if (Array.isArray(custom?.confirmacoesOk)) {
        for (const id of custom.confirmacoesOk) map.set(String(id), 'confirmado');
      }
    }
    return [...map.entries()].map(([id, state]) => `${id}:${state}`).join(',');
  });

  const confirmedIds = new Set<string>();
  const cancelledIds = new Set<string>();
  const failed = new Set<string>();
  if (statesKey) {
    for (const par of statesKey.split(',')) {
      const cut = par.indexOf(':');
      const id = par.slice(0, cut);
      const state = par.slice(cut + 1);
      if (state === 'confirmado') confirmedIds.add(id);
      else if (state === 'cancelado') cancelledIds.add(id);
      else failed.add(id);
    }
  }

  return (
    <ChatBlocks
      blocks={blocks}
      onNavigate={navigate}
      onConfirm={confirm}
      onConfirmAll={confirmAll}
      onCancel={cancel}
      onCancelAll={cancelAll}
      onUndo={(id, table) => void undo(id, table)}
      busy={busy}
      confirmedIds={confirmedIds}
      cancelledIds={cancelledIds}
      failed={failed}
    />
  );
}

export function StepPart({ text }: { text: string }) {
  return (
    <span className='flex items-center gap-2'>
      <span className='flex items-center gap-1' aria-label='Assistente digitando'>
        <i className='size-1.5 animate-bounce rounded-full bg-text-tertiary [animation-delay:0ms]' />
        <i className='size-1.5 animate-bounce rounded-full bg-text-tertiary [animation-delay:150ms]' />
        <i className='size-1.5 animate-bounce rounded-full bg-text-tertiary [animation-delay:300ms]' />
      </span>
      <span className='text-caption-1-regular text-text-tertiary'>{text}</span>
    </span>
  );
}
