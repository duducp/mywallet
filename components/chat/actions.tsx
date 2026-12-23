'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useAui } from '@assistant-ui/react';
import { deleteFinancialEntry } from '@/lib/finance-data';
import { deleteTransaction } from '@/lib/transactions-data';
import { useToast } from '@/components/ui/toast';
import { clearHistory } from '@/lib/chat-store';
import type { ConfirmationBlock } from '@/lib/chat-blocks';

export type Usage = {
  hora: { usadas: number; limite: number };
  dia: { usadas: number; limite: number };
  imagens: { usadas: number; limite: number };
};

type Actions = {
  confirm: (b: ConfirmationBlock) => void;
  confirmAll: (blocks: ConfirmationBlock[]) => void;
  cancel: (b: ConfirmationBlock) => void;
  cancelAll: (blocks: ConfirmationBlock[]) => void;
  undo: (id: string, table: 'lancamentos' | 'financial_entries') => Promise<void>;
  navigate: (destination: string) => void;
  newConversation: () => void;
  sendSuggestion: (text: string) => void;
  usage: Usage | null;
  uid: string;
};

const Ctx = createContext<Actions | null>(null);

export function ActionsProvider({
  uid,
  usage,
  onDataChanged,
  onNavigate,
  children,
}: {
  uid: string;
  usage: Usage | null;
  onDataChanged: () => void;
  onNavigate?: (destination: string) => void;
  children: ReactNode;
}) {
  const aui = useAui();
  const router = useRouter();
  const { show } = useToast();

  const actions: Actions = {
    confirm: (b) => {
      aui.thread.append({
        role: 'user',
        content: [{ type: 'text', text: 'Confirmar lançamento' }],
        metadata: { custom: { confirmacao: b } },
      });
    },
    cancel: (b) => {
      aui.thread.append({
        role: 'user',
        content: [{ type: 'text', text: 'Não, cancelar.' }],
        metadata: {
          custom: {
            cancelar: true,
            ...(b.id ? { cancelados: [b.id] } : {}),
          },
        },
      });
    },
    cancelAll: (blocks) => {
      aui.thread.append({
        role: 'user',
        content: [{ type: 'text', text: 'Cancelar todos os lançamentos.' }],
        metadata: {
          custom: {
            cancelar: true,
            cancelados: blocks.map((b) => b.id).filter((id): id is string => Boolean(id)),
          },
        },
      });
    },
    confirmAll: (blocks) => {
      aui.thread.append({
        role: 'user',
        content: [{ type: 'text', text: 'Confirmar todos os lançamentos.' }],
        metadata: { custom: { confirmacoes: blocks } },
      });
    },
    undo: async (id, table) => {
      try {
        await (table === 'financial_entries' ? deleteFinancialEntry(id) : deleteTransaction(id));
      } catch (e) {
        show('Não consegui desfazer: ' + (e as Error).message, 'erro');
        return;
      }
      show(table === 'financial_entries' ? 'Movimentação desfeita.' : 'Lançamento desfeito.', 'sucesso');
      onDataChanged();
    },
    navigate: (destination) => {
      if (onNavigate) onNavigate(destination);
      else router.push(destination);
    },
    newConversation: () => {
      if (aui.thread.getState().isRunning) aui.thread.cancelRun();
      clearHistory(uid);
      aui.thread.reset();
    },
    sendSuggestion: (text) => {
      aui.thread.append({ role: 'user', content: [{ type: 'text', text }] });
    },
    usage,
    uid,
  };

  return <Ctx.Provider value={actions}>{children}</Ctx.Provider>;
}

export function useActions(): Actions {
  const actions = useContext(Ctx);
  if (!actions) throw new Error('useAcoes precisa estar dentro de AcoesProvider');
  return actions;
}
