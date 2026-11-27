'use client';

import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import {
  AssistantRuntimeProvider,
  useAui,
  useLocalRuntime,
  WebSpeechDictationAdapter,
} from '@assistant-ui/react';
import { assinarHistorico, criarHistorico } from '@/lib/chat-store';
import { criarAnexos, criarModelAdapter } from '@/lib/chat-runtime';

type Props = {
  uid: string;
  onMudou: () => void;
  onUso: () => void;
  children: ReactNode;
};

function SincroniaAbas({ uid }: { uid: string }) {
  const aui = useAui();

  useEffect(
    () => assinarHistorico(uid, (salvo) => {
      aui.thread.import({ headId: salvo.headId, messages: salvo.messages });
    }),
    [aui, uid],
  );

  return null;
}

export function ChatRuntimeProvider({ uid, onMudou, onUso, children }: Props) {
  const callbacks = useRef({ onMudou, onUso });
  callbacks.current = { onMudou, onUso };

  const adapter = useMemo(
    () => criarModelAdapter({
      onMudou: () => callbacks.current.onMudou(),
      onUso: () => callbacks.current.onUso(),
    }),
    [],
  );
  const historico = useMemo(() => criarHistorico(uid), [uid]);
  const anexos = useMemo(() => criarAnexos(), []);

  const runtime = useLocalRuntime(adapter, {
    adapters: {
      history: historico,
      attachments: anexos,
      dictation: WebSpeechDictationAdapter.isSupported()
        ? new WebSpeechDictationAdapter({ language: 'pt-BR', interimResults: false })
        : undefined,
    },
  });

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <SincroniaAbas uid={uid} />
      {children}
    </AssistantRuntimeProvider>
  );
}
