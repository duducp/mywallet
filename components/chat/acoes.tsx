'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useAui } from '@assistant-ui/react';
import { deleteFinancialEntry } from '@/lib/finance-data';
import { apagarLancamento } from '@/lib/lancamentos-data';
import { useToast } from '@/components/ui/toast';
import { limparHistorico } from '@/lib/chat-store';
import type { BlocoConfirmacao } from '@/lib/chat-blocos';

export type Uso = {
  hora: { usadas: number; limite: number };
  dia: { usadas: number; limite: number };
  imagens: { usadas: number; limite: number };
};

type Acoes = {
  confirmar: (b: BlocoConfirmacao) => void;
  confirmarTodos: (blocos: BlocoConfirmacao[]) => void;
  cancelar: (b: BlocoConfirmacao) => void;
  cancelarTodos: (blocos: BlocoConfirmacao[]) => void;
  desfazer: (id: string, tabela: 'lancamentos' | 'financial_entries') => Promise<void>;
  navegar: (destino: string) => void;
  novaConversa: () => void;
  enviarSugestao: (texto: string) => void;
  uso: Uso | null;
  uid: string;
};

const Ctx = createContext<Acoes | null>(null);

export function AcoesProvider({
  uid,
  uso,
  onMudou,
  onNavegar,
  children,
}: {
  uid: string;
  uso: Uso | null;
  onMudou: () => void;
  onNavegar?: (destino: string) => void;
  children: ReactNode;
}) {
  const aui = useAui();
  const router = useRouter();
  const { mostrar } = useToast();

  const acoes: Acoes = {
    confirmar: (b) => {
      aui.thread.append({
        role: 'user',
        content: [{ type: 'text', text: 'Confirmar lançamento' }],
        metadata: { custom: { confirmacao: b } },
      });
    },
    cancelar: (b) => {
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
    cancelarTodos: (blocos) => {
      aui.thread.append({
        role: 'user',
        content: [{ type: 'text', text: 'Cancelar todos os lançamentos.' }],
        metadata: {
          custom: {
            cancelar: true,
            cancelados: blocos.map((b) => b.id).filter((id): id is string => Boolean(id)),
          },
        },
      });
    },
    confirmarTodos: (blocos) => {
      aui.thread.append({
        role: 'user',
        content: [{ type: 'text', text: 'Confirmar todos os lançamentos.' }],
        metadata: { custom: { confirmacoes: blocos } },
      });
    },
    desfazer: async (id, tabela) => {
      try {
        await (tabela === 'financial_entries' ? deleteFinancialEntry(id) : apagarLancamento(id));
      } catch (e) {
        mostrar('Não consegui desfazer: ' + (e as Error).message, 'erro');
        return;
      }
      mostrar(tabela === 'financial_entries' ? 'Movimentação desfeita.' : 'Lançamento desfeito.', 'sucesso');
      onMudou();
    },
    navegar: (destino) => {
      if (onNavegar) onNavegar(destino);
      else router.push(destino);
    },
    novaConversa: () => {
      if (aui.thread.getState().isRunning) aui.thread.cancelRun();
      limparHistorico(uid);
      aui.thread.reset();
    },
    enviarSugestao: (texto) => {
      aui.thread.append({ role: 'user', content: [{ type: 'text', text: texto }] });
    },
    uso,
    uid,
  };

  return <Ctx.Provider value={acoes}>{children}</Ctx.Provider>;
}

export function useAcoes(): Acoes {
  const acoes = useContext(Ctx);
  if (!acoes) throw new Error('useAcoes precisa estar dentro de AcoesProvider');
  return acoes;
}
