'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import {
  AssistantRuntimeProvider,
  useAui,
  useLocalRuntime,
  WebSpeechDictationAdapter,
} from '@assistant-ui/react';
import { assinarHistorico, criarHistorico, lerHistorico, type Salvo } from '@/lib/chat-store';
import { limparPrevias } from '@/lib/chat-preview';
import { criarAnexos, criarModelAdapter } from '@/lib/chat-runtime';
import { useToast } from '@/components/ui/toast';

type Props = {
  uid: string;
  onMudou: () => void;
  onUso: () => void;
  children: ReactNode;
};

function SincroniaAbas({ uid }: { uid: string }) {
  const aui = useAui();

  useEffect(
    () => assinarHistorico(uid, (salvo: Salvo) => {
      // Durante um run a importação substituiria o repositório e a resposta em
      // andamento sumiria sem ser persistida. Ignora o evento: o próximo
      // storage event relê o valor mais recente.
      const estado = aui.thread.getState();
      if (estado.isRunning || estado.isLoading) return;
      try {
        aui.thread.import({ headId: salvo.headId, messages: salvo.messages });
      } catch {
        // Payload inconsistente (head/ids): ignora e mantém a conversa atual.
      }
    }),
    [aui, uid],
  );

  return null;
}

export function ChatRuntimeProvider({ uid, onMudou, onUso, children }: Props) {
  const callbacks = useRef({ onMudou, onUso });
  // Também no mount: o mapa é de módulo e pode ter sobrado de outro uid.
  useEffect(() => {
    limparPrevias();
  }, [uid]);
  useLayoutEffect(() => {
    callbacks.current = { onMudou, onUso };
  });

  const { mostrar } = useToast();
  const erroAnexo = useRef<(erro: unknown) => void>(() => {});
  useEffect(() => {
    erroAnexo.current = (erro) => {
      const mensagem = erro instanceof Error && erro.message
        ? erro.message
        : 'Não consegui preparar essa imagem. Tente outra foto.';
      mostrar(mensagem, 'erro');
    };
  }, [mostrar]);

  const adapter = useMemo(
    () => criarModelAdapter({
      onMudou: () => callbacks.current.onMudou(),
      onUso: () => callbacks.current.onUso(),
    }),
    [],
  );
  const historico = useMemo(() => criarHistorico(uid), [uid]);
  // Semeia o runtime com o histórico já legível no localStorage para não
  // piscar o estado de boas-vindas antes do load assíncrono do adaptador.
  const iniciais = useMemo(
    () => lerHistorico(uid).messages.map((i) => i.message),
    [uid],
  );
  const anexos = useMemo(
    () => criarAnexos({ onErro: (erro) => erroAnexo.current(erro) }),
    [],
  );
  const ditado = useMemo(
    () => (WebSpeechDictationAdapter.isSupported()
      ? new WebSpeechDictationAdapter({ language: 'pt-BR', interimResults: false })
      : undefined),
    [],
  );
  const adapters = useMemo(
    () => ({ history: historico, attachments: anexos, dictation: ditado }),
    [historico, anexos, ditado],
  );

  const runtime = useLocalRuntime(adapter, { adapters, initialMessages: iniciais });

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <SincroniaAbas uid={uid} />
      {children}
    </AssistantRuntimeProvider>
  );
}
