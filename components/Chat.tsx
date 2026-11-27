'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeftLinear,
  CloseCircleLinear,
  MagicStickLinear,
  TrashBinMinimalisticLinear,
} from 'solar-icon-set';
import { useAuiState } from '@assistant-ui/react';
import { supabase } from '@/lib/supabase';
import { cx } from '@/utils/cx';
import { IconeBotao } from '@/components/ui/icone-botao';
import { ChatRuntimeProvider } from '@/components/chat/runtime-provider';
import { AcoesProvider, useAcoes } from '@/components/chat/acoes';
import { Thread } from '@/components/chat/thread';

type Uso = {
  hora: { usadas: number; limite: number };
  dia: { usadas: number; limite: number };
  imagens: { usadas: number; limite: number };
};

type ChatProps = {
  aberto?: boolean;
  onFechar?: () => void;
  onMudou?: () => void;
  pagina?: boolean;
  painel?: boolean;
};

function Topo({ pagina, onFechar }: { pagina: boolean; onFechar: () => void }) {
  const { uso, novaConversa } = useAcoes();
  const rodando = useAuiState((s) => s.thread.isRunning);
  const restanteHora = uso ? uso.hora.limite - uso.hora.usadas : null;

  return (
    <div className='flex items-center justify-between gap-3 border-b border-separator-border px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]'>
      <div className='flex min-w-0 items-center gap-2.5'>
        <div className='grid size-8 shrink-0 place-items-center rounded-lg bg-accent-600 text-text-white'>
          <MagicStickLinear size={16} />
        </div>
        <div className='min-w-0'>
          <strong className='block text-body-medium text-text-primary'>Assistente</strong>
          <div className='truncate text-caption-1-regular text-text-tertiary'>
            {restanteHora != null && restanteHora <= 8
              ? `Restam ${restanteHora} mensagens nesta hora`
              : 'Lançamentos e dúvidas'}
          </div>
        </div>
      </div>
      <div className='flex shrink-0 items-center gap-1'>
        <IconeBotao
          icone={TrashBinMinimalisticLinear}
          rotulo='Nova conversa'
          onClick={novaConversa}
          disabled={rodando}
        />
        <IconeBotao
          icone={pagina ? ArrowLeftLinear : CloseCircleLinear}
          rotulo={pagina ? 'Voltar' : 'Fechar'}
          onClick={onFechar}
        />
      </div>
    </div>
  );
}

export default function Chat({
  aberto = true,
  onFechar = () => {},
  onMudou = () => {},
  pagina = false,
  painel = false,
}: ChatProps) {
  const [uid, setUid] = useState<string | null>(null);
  const [uso, setUso] = useState<Uso | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUid(data.session?.user.id ?? null));
  }, []);

  const carregarUso = useCallback(async () => {
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) return;
      const r = await fetch('/api/chat', { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) setUso(await r.json());
    } catch {
      // Sem contador: o assistente segue funcionando.
    }
  }, []);

  useEffect(() => {
    if (uid) void carregarUso();
  }, [uid, carregarUso]);

  if (!pagina && !aberto) return null;
  if (!uid) return null;

  const raiz = pagina
    ? 'chat-entrada fixed inset-0 z-50 flex flex-col bg-background-full lg:left-60'
    : painel
      ? 'chat-entrada fixed inset-0 z-[60] flex flex-col bg-background-primary-default sm:inset-y-0 sm:left-auto sm:right-0 sm:w-[400px] sm:border-l sm:border-separator-border sm:shadow-2xl'
      : 'chat-entrada fixed inset-0 z-[60] flex flex-col bg-background-primary-default sm:inset-auto sm:bottom-6 sm:right-6 sm:h-[min(640px,calc(100dvh-3rem))] sm:w-[400px] sm:overflow-hidden sm:rounded-3xl sm:border sm:border-border-button-default sm:shadow-2xl';

  const largura = pagina ? 'mx-auto w-full max-w-3xl' : '';

  return (
    <ChatRuntimeProvider uid={uid} onMudou={onMudou} onUso={() => void carregarUso()}>
      <AcoesProvider uid={uid} uso={uso} onMudou={onMudou}>
        <div className={raiz} data-no-ptr>
          <div className={cx('flex min-h-0 flex-1 flex-col', largura)}>
            <Topo pagina={pagina} onFechar={onFechar} />
            <Thread />
          </div>
        </div>
      </AcoesProvider>
    </ChatRuntimeProvider>
  );
}
