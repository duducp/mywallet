'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  CloseCircleLinear,
  MagicStickLinear,
  MaximizeLinear,
  PenNewSquareLinear,
  SettingsLinear,
} from 'solar-icon-set';
import { useAuiState } from '@assistant-ui/react';
import { supabase } from '@/lib/supabase';
import { clearFinanceCache } from '@/lib/finance-cache';
import { cx } from '@/utils/cx';
import { IconeBotao } from '@/components/ui/icone-botao';
import { PageHeader } from '@/components/ui/page-header';
import { PrivacidadeBotao } from '@/components/ui/privacidade-botao';
import { Skeleton } from '@/components/ui/skeleton';
import { ChatRuntimeProvider } from '@/components/chat/runtime-provider';
import { AcoesProvider, useAcoes, type Uso } from '@/components/chat/acoes';
import { PreferenciasAssistente } from '@/components/chat/preferencias';
import { Thread } from '@/components/chat/thread';

type ChatProps = {
  aberto?: boolean;
  onFechar?: () => void;
  onMudou?: () => void;
  pagina?: boolean;
  painel?: boolean;
};

// Cabeçalho do painel flutuante: compacto, com o ícone da marca e o botão de
// fechar. Na página, o topo usa o `PageHeader` padrão do app.
function Topo({
  onFechar,
  onExpandir,
  onPreferencias,
}: {
  onFechar: () => void;
  onExpandir?: () => void;
  onPreferencias: () => void;
}) {
  const { uso, novaConversa } = useAcoes();
  const rodando = useAuiState((s) => s.thread.isRunning);
  const temMensagens = useAuiState((s) => s.thread.messages.length > 0);
  const restanteHora = uso ? uso.hora.limite - uso.hora.usadas : null;

  return (
    <div className='flex items-center justify-between gap-3 border-b border-separator-border px-4 pb-3 pt-[max(calc(var(--spacing)*3),env(safe-area-inset-top))]'>
      <div className='flex min-w-0 items-center gap-2.5'>
        <div className='grid size-8 shrink-0 place-items-center rounded-lg bg-accent-600 text-text-white'>
          <MagicStickLinear size={16} />
        </div>
        <div className='min-w-0'>
          <strong className='block truncate text-body-medium text-text-primary'>Assistente</strong>
          <div
            className='truncate text-caption-1-regular text-text-tertiary'
            title={
              restanteHora != null && restanteHora <= 8
                ? `Restam ${restanteHora} mensagens nesta hora`
                : 'Lançamentos e carteira'
            }
          >
            {restanteHora != null && restanteHora <= 8
              ? `Restam ${restanteHora} nesta hora`
              : 'Lançamentos e carteira'}
          </div>
        </div>
      </div>
      <div className='flex shrink-0 items-center gap-1'>
        <IconeBotao
          icone={SettingsLinear}
          rotulo='Preferências do assistente'
          onClick={onPreferencias}
        />
        <PrivacidadeBotao />
        {temMensagens ? (
          <IconeBotao
            icone={PenNewSquareLinear}
            rotulo={rodando ? 'Nova conversa (indisponível durante a resposta)' : 'Nova conversa'}
            onClick={novaConversa}
            disabled={rodando}
          />
        ) : null}
        {onExpandir ? (
          <IconeBotao
            icone={MaximizeLinear}
            rotulo={rodando ? 'Expandir (indisponível durante a resposta)' : 'Expandir para a página do assistente'}
            onClick={onExpandir}
            disabled={rodando}
            className='hidden sm:grid'
          />
        ) : null}
        <IconeBotao icone={CloseCircleLinear} rotulo='Fechar' onClick={onFechar} />
      </div>
    </div>
  );
}

// Página do assistente: usa o mesmo `PageHeader` das demais telas (faixa
// grudada no topo, com o fundo do app), em vez de um cabeçalho próprio.
function CabecalhoPagina({
  onFechar,
  onPreferencias,
}: {
  onFechar: () => void;
  onPreferencias: () => void;
}) {
  const { uso, novaConversa } = useAcoes();
  const rodando = useAuiState((s) => s.thread.isRunning);
  const temMensagens = useAuiState((s) => s.thread.messages.length > 0);
  const restanteHora = uso ? uso.hora.limite - uso.hora.usadas : null;

  return (
    <PageHeader
      titulo='Assistente'
      subtitulo={
        restanteHora != null && restanteHora <= 8
          ? `Restam ${restanteHora} nesta hora`
          : 'Lançamentos e carteira'
      }
      voltar
      voltarNoDesktop
      onVoltar={onFechar}
      acoes={
        <>
          <IconeBotao
            icone={SettingsLinear}
            rotulo='Preferências do assistente'
            onClick={onPreferencias}
          />
          {temMensagens ? (
            <IconeBotao
              icone={PenNewSquareLinear}
              rotulo={rodando ? 'Nova conversa (indisponível durante a resposta)' : 'Nova conversa'}
              onClick={novaConversa}
              disabled={rodando}
            />
          ) : null}
        </>
      }
    />
  );
}

export default function Chat({
  aberto = true,
  onFechar = () => {},
  onMudou = () => {
    // O assistente grava com telas desmontadas: o cache financeiro antigo não
    // pode vencer a próxima montagem da Home.
    clearFinanceCache();
    window.dispatchEvent(new Event('mywallet:atualizar-dados'));
  },
  pagina = false,
  painel = false,
}: ChatProps) {
  const [uid, setUid] = useState<string | null | undefined>(undefined);
  const [uso, setUso] = useState<Uso | null>(null);
  const [prefsAberto, setPrefsAberto] = useState(false);

  const router = useRouter();
  const caminho = usePathname();

  const navegar = useCallback((destino: string) => {
    if (!pagina) onFechar();
    if (destino !== caminho) router.push(destino);
  }, [pagina, onFechar, router, caminho]);

  const expandir = () => {
    onFechar();
    router.push('/assistente');
  };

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

  useEffect(() => {
    if (!pagina) router.prefetch('/assistente');
  }, [pagina, router]);

  if (!pagina && !aberto) return null;

  const raiz = pagina
    ? 'assistente-pagina flex flex-col bg-background-full'
    : painel
      ? 'chat-entrada fixed inset-0 z-[60] flex flex-col bg-background-primary-default sm:inset-y-0 sm:left-auto sm:right-0 sm:w-[400px] sm:border-l sm:border-separator-border sm:shadow-xl max-sm:h-[var(--vv-height,100dvh)] max-sm:top-[var(--vv-top,0px)] max-sm:bottom-auto'
      : 'chat-entrada fixed inset-0 z-[60] flex flex-col bg-background-primary-default sm:inset-auto sm:bottom-6 sm:right-6 sm:h-[min(640px,calc(100dvh-3rem))] sm:w-[400px] sm:overflow-hidden sm:rounded-3xl sm:border sm:border-border-button-default sm:shadow-xl max-sm:h-[var(--vv-height,100dvh)] max-sm:top-[var(--vv-top,0px)] max-sm:bottom-auto';

  const largura = pagina ? 'w-full' : '';
  const coluna = pagina ? 'mx-auto w-full max-w-[900px]' : '';

  // Sessão ainda resolvendo ou ausente: mantém o casco com uma saída visível
  // em vez de sumir silenciosamente.
  if (uid === undefined || uid === null) {
    return (
      <div className={raiz} data-no-ptr>
        <div className={cx('flex min-h-0 flex-1 flex-col', largura)}>
          {pagina ? (
            <PageHeader
              titulo='Assistente'
              subtitulo='Lançamentos e carteira'
              voltar
              voltarNoDesktop
              onVoltar={onFechar}
              privacidade={false}
            />
          ) : (
            <div className='flex items-center justify-between gap-3 border-b border-separator-border px-4 pb-3 pt-[max(calc(var(--spacing)*3),env(safe-area-inset-top))]'>
              <div className='flex min-w-0 items-center gap-2.5'>
                <div className='grid size-8 shrink-0 place-items-center rounded-lg bg-accent-600 text-text-white'>
                  <MagicStickLinear size={16} />
                </div>
                <strong className='block truncate text-body-medium text-text-primary'>Assistente</strong>
              </div>
              <IconeBotao icone={CloseCircleLinear} rotulo='Fechar' onClick={onFechar} />
            </div>
          )}
          <div className={cx('flex min-h-0 flex-1 flex-col', coluna)}>
          {uid === undefined ? (
            <div role='status' className='flex min-h-0 flex-1 flex-col items-center justify-center gap-3 p-6'>
              <Skeleton className='h-4 w-40' />
              <span className='text-caption-1-regular text-text-tertiary'>Carregando assistente…</span>
            </div>
          ) : (
            <div className='flex min-h-0 flex-1 flex-col items-center justify-center gap-3 p-6 text-center'>
              <p className='text-body-2-medium text-text-primary'>Sua sessão expirou.</p>
              <p className='text-caption-1-regular text-text-tertiary'>Entre de novo para continuar.</p>
              <Link
                href='/'
                className='rounded-full bg-button-primary px-4 py-2 text-body-2-medium text-text-white'
              >
                Entrar de novo
              </Link>
            </div>
          )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <ChatRuntimeProvider uid={uid} onMudou={onMudou} onUso={() => void carregarUso()}>
        <AcoesProvider uid={uid} uso={uso} onMudou={onMudou} onNavegar={navegar}>
          <div className={raiz} data-no-ptr>
            <div className={cx('flex min-h-0 flex-1 flex-col', largura)}>
              {pagina ? (
                <CabecalhoPagina
                  onFechar={onFechar}
                  onPreferencias={() => setPrefsAberto(true)}
                />
              ) : (
                <Topo
                  onFechar={onFechar}
                  onExpandir={expandir}
                  onPreferencias={() => setPrefsAberto(true)}
                />
              )}
              <div className={cx('flex min-h-0 flex-1 flex-col', coluna)}>
                <Thread />
              </div>
            </div>
          </div>
        </AcoesProvider>
      </ChatRuntimeProvider>
      <PreferenciasAssistente aberto={prefsAberto} onFechar={() => setPrefsAberto(false)} />
    </>
  );
}
