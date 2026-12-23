'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import {
  AssistantRuntimeProvider,
  useAui,
  useLocalRuntime,
  WebSpeechDictationAdapter,
} from '@assistant-ui/react';
import { subscribeHistory, createHistory, readHistory, type StoredHistory } from '@/lib/chat-store';
import { clearPreviews } from '@/lib/chat-preview';
import { createAttachments, createModelAdapter } from '@/lib/chat-runtime';
import { useToast } from '@/components/ui/toast';

type Props = {
  uid: string;
  onDataChanged: () => void;
  onUsage: () => void;
  children: ReactNode;
};

function TabSync({ uid }: { uid: string }) {
  const aui = useAui();

  useEffect(
    () => subscribeHistory(uid, (savedValue: StoredHistory) => {
      // Durante um run a importação substituiria o repositório e a resposta em
      // andamento sumiria sem ser persistida. Ignora o evento: o próximo
      // storage event relê o valor mais recente.
      const state = aui.thread.getState();
      if (state.isRunning || state.isLoading) return;
      try {
        aui.thread.import({ headId: savedValue.headId, messages: savedValue.messages });
      } catch {
        // Payload inconsistente (head/ids): ignora e mantém a conversa atual.
      }
    }),
    [aui, uid],
  );

  return null;
}

export function ChatRuntimeProvider({ uid, onDataChanged, onUsage, children }: Props) {
  const callbacks = useRef({ onDataChanged, onUsage });
  // Também no mount: o mapa é de módulo e pode ter sobrado de outro uid.
  useEffect(() => {
    clearPreviews();
  }, [uid]);
  useLayoutEffect(() => {
    callbacks.current = { onDataChanged, onUsage };
  });

  const { show } = useToast();
  const attachmentError = useRef<(error: unknown) => void>(() => {});
  useEffect(() => {
    attachmentError.current = (error) => {
      const message = error instanceof Error && error.message
        ? error.message
        : 'Não consegui preparar essa imagem. Tente outra foto.';
      show(message, 'erro');
    };
  }, [show]);

  const adapter = useMemo(
    () => createModelAdapter({
      onDataChanged: () => callbacks.current.onDataChanged(),
      onUsage: () => callbacks.current.onUsage(),
    }),
    [],
  );
  const history = useMemo(() => createHistory(uid), [uid]);
  // Semeia o runtime com o histórico já legível no localStorage para não
  // piscar o estado de boas-vindas antes do load assíncrono do adaptador.
  const initials = useMemo(
    () => readHistory(uid).messages.map((i) => i.message),
    [uid],
  );
  const attachments = useMemo(
    () => createAttachments({ onFailure: (error) => attachmentError.current(error) }),
    [],
  );
  const dictation = useMemo(
    () => (WebSpeechDictationAdapter.isSupported()
      ? new WebSpeechDictationAdapter({ language: 'pt-BR', interimResults: false })
      : undefined),
    [],
  );
  const adapters = useMemo(
    () => ({ history, attachments, dictation }),
    [history, attachments, dictation],
  );

  const runtime = useLocalRuntime(adapter, { adapters, initialMessages: initials });

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <TabSync uid={uid} />
      {children}
    </AssistantRuntimeProvider>
  );
}
