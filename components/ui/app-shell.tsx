'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { AddCircleLinear, AltArrowRightLinear, ChartSquareLinear, ListCheckLinear, MagicStickLinear, UserCircleLinear, UsersGroupTwoRoundedLinear, WalletLinear } from 'solar-icon-set';
import { atualizarDados } from '@/lib/atualizar';
import { PrivacidadeProvider } from '@/lib/privacidade';
import { useContas } from '@/lib/contas';
import { iniciais as iniciaisUsuario } from '@/lib/usuarios';
import { cx } from '@/utils/cx';
import { Button } from '@/components/base/buttons/button';
import { PullToRefresh } from '@/components/ui/pull-to-refresh';
import { LogoMyWallet, IconeMais } from '@/components/ui/logo';
import { Spinner } from '@/components/ui/spinner';
import { ComTooltip } from '@/components/ui/icone-botao';
import { Dialog } from '@/components/ui/dialog';
import { LinhaConta } from '@/components/ui/lista-contas';
import { FormAcesso } from '@/components/FormAcesso';
import { useToast } from '@/components/ui/toast';
import { ShellProvider } from '@/components/ui/shell-context';
import { AtalhosProvider } from '@/components/ui/atalhos-provider';

const ChatDinamico = dynamic(() => import('@/components/Chat'), {
  ssr: false,
  loading: () => (
    <div data-no-ptr className='fixed inset-0 z-[60] grid place-items-center bg-background-primary-default sm:inset-auto sm:bottom-6 sm:right-6 sm:h-[min(640px,calc(100dvh-3rem))] sm:w-[400px] sm:rounded-3xl sm:border sm:border-border-button-default sm:shadow-xl'>
      <span className='text-caption-1-regular text-text-tertiary'>Carregando assistente…</span>
    </div>
  ),
});

// `next/dynamic` no App Router não expõe `preload`; preaquecemos pelo mesmo
// módulo (mesmos chunks) num import direto que nunca quebra a abertura.
const carregarChat = () => import('@/components/Chat').catch(() => {});
const preaquecerChat = () => {
  void carregarChat();
};

type ChaveNav = 'carteira' | 'lancamentos' | 'analises' | 'conta';

const NAV: { href: string; rotulo: string; Icone: typeof WalletLinear; chave: ChaveNav }[] = [
  { href: '/', rotulo: 'Carteira', Icone: WalletLinear, chave: 'carteira' },
  { href: '/?aba=lancamentos', rotulo: 'Lançamentos', Icone: ListCheckLinear, chave: 'lancamentos' },
  { href: '/analise', rotulo: 'Análises', Icone: ChartSquareLinear, chave: 'analises' },
  { href: '/conta', rotulo: 'Conta', Icone: UserCircleLinear, chave: 'conta' },
];

export function AppShell({ email, nome = '', uid, admin, children }: { email: string; nome?: string; uid: string; admin: boolean; children: React.ReactNode }) {
  const exibicao = nome || email;
  const iniciaisConta = iniciaisUsuario({ nome, sobrenome: '', email });

  const pathname = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  const { contas, trocar } = useContas();
  const { mostrar } = useToast();
  const [chatAberto, setChatAberto] = useState(false);
  const [contasAberto, setContasAberto] = useState(false);
  const [trocandoConta, setTrocandoConta] = useState<string | null>(null);
  const [adicionando, setAdicionando] = useState(false);
  const [formOcupado, setFormOcupado] = useState(false);
  const [resetForm, setResetForm] = useState(0);
  const cliqueConta = useRef<number | null>(null);

  const cancelarCliqueConta = () => {
    if (cliqueConta.current !== null) {
      window.clearTimeout(cliqueConta.current);
      cliqueConta.current = null;
    }
  };

  const abrirContas = () => {
    cancelarCliqueConta();
    setContasAberto(true);
  };

  // O clique simples espera a janela do duplo clique antes de abrir o diálogo.
  const clicarConta = () => {
    if (cliqueConta.current !== null) return;
    cliqueConta.current = window.setTimeout(() => {
      cliqueConta.current = null;
      setContasAberto(true);
    }, 250);
  };

  const duploCliqueConta = () => {
    cancelarCliqueConta();
    void alternarConta();
  };

  async function alternarConta() {
    if (trocandoConta) return;
    const proxima = contas.find((c) => c.uid !== uid);
    if (!proxima) {
      mostrar('Nenhuma outra conta salva neste navegador.', 'info');
      return;
    }
    setTrocandoConta(proxima.uid);
    try {
      await trocar(proxima.uid);
    } finally {
      setTrocandoConta(null);
    }
  }

  const naCarteira = pathname === '/';
  const abaAtual = params.get('aba') === 'lancamentos' ? 'lancamentos' : 'posicoes';
  const secundaria = pathname.startsWith('/nova')
    || pathname.startsWith('/editar');

  // No mobile, telas secundárias cobrem o menu e travam o scroll de trás.
  useEffect(() => {
    if (!secundaria) return;
    const mq = window.matchMedia('(max-width: 1023px)');
    const anterior = document.body.style.overflow;
    const aplicar = () => {
      document.body.style.overflow = mq.matches ? 'hidden' : anterior;
    };
    aplicar();
    mq.addEventListener('change', aplicar);
    return () => {
      mq.removeEventListener('change', aplicar);
      document.body.style.overflow = anterior;
    };
  }, [secundaria]);

  // Ao trocar de conta, o chat de outra conta não pode continuar aberto.
  useEffect(() => {
    setChatAberto(false);
  }, [uid]);

  useEffect(() => cancelarCliqueConta, []);

  // Fechar o diálogo descarta o formulário de adicionar conta.
  useEffect(() => {
    if (!contasAberto) {
      setAdicionando(false);
      setFormOcupado(false);
      setResetForm((n) => n + 1);
    }
  }, [contasAberto]);

  function ativo(chave: ChaveNav) {
    if (chave === 'carteira') return naCarteira && abaAtual !== 'lancamentos';
    if (chave === 'lancamentos') return naCarteira && abaAtual === 'lancamentos';
    if (chave === 'analises') return pathname.startsWith('/analise');
    return pathname.startsWith('/conta');
  }

  function itemNav(item: typeof NAV[number]) {
    const { href, rotulo, Icone, chave } = item;
    const selecionado = ativo(chave);
    return (
      <Link
        key={chave}
        href={href}
        aria-current={selecionado ? 'page' : undefined}
        className={cx(
          'relative flex min-h-[calc(var(--spacing)*12)] min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 pb-1 pt-1.5 transition-colors',
          selecionado ? 'text-accent-600 dark:text-accent-400' : 'text-text-tertiary hover:text-text-primary',
        )}
      >
        <span
          className={cx(
            'grid size-8 place-items-center rounded-full transition-colors',
            selecionado && 'bg-accent-50 dark:bg-accent-900/60',
          )}
        >
          <Icone size={21} aria-hidden />
        </span>
        <span className='w-full truncate text-center text-caption-2-medium'>
          {chave === 'lancamentos' ? (
            <>
              <span className='min-[360px]:hidden'>Lançar</span>
              <span className='hidden min-[360px]:inline'>{rotulo}</span>
            </>
          ) : rotulo}
        </span>
        <span
          aria-hidden
          className={cx('absolute bottom-0 h-[2.5px] w-7 rounded-full bg-accent-600 transition-all duration-200 dark:bg-accent-400', selecionado ? 'scale-x-100 opacity-100' : 'scale-x-50 opacity-0')}
        />
      </Link>
    );
  }

  async function trocarPara(uidAlvo: string) {
    if (trocandoConta) return;
    if (uidAlvo === uid) {
      setContasAberto(false);
      return;
    }
    setTrocandoConta(uidAlvo);
    try {
      const ok = await trocar(uidAlvo);
      if (ok) setContasAberto(false);
    } finally {
      setTrocandoConta(null);
    }
  }

  const abrirChat = () => {
    preaquecerChat();
    setChatAberto(true);
  };

  return (
    <PrivacidadeProvider>
      <ShellProvider value={{ abrirChat, abrirContas, admin, nome }}>
        <aside className='fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-separator-border bg-background-secondary-default px-3 py-5 lg:flex'>
          <Link href='/' className='mb-7 flex items-center gap-3 rounded-2xl px-2 py-1.5 transition-colors hover:bg-background-tertiary-hover'>
            <span className='grid size-10 place-items-center rounded-2xl bg-accent-600 text-text-white shadow-sm'><LogoMyWallet size={20} /></span>
            <span className='min-w-0'>
              <span className='block text-title-3-semibold text-text-primary'>MyWallet</span>
              <span className='block truncate text-caption-1-regular text-text-tertiary'>Cripto em reais</span>
            </span>
          </Link>

          <p className='mb-2 px-3 text-caption-1-semibold uppercase tracking-[0.12em] text-text-tertiary'>Menu</p>
          <nav aria-label='Principal' className='flex flex-col gap-1'>
            {NAV.map(({ href, rotulo, Icone, chave }) => {
              const selecionado = ativo(chave);
              return (
                <Link
                  key={chave}
                  href={href}
                  aria-current={selecionado ? 'page' : undefined}
                  className={cx(
                    'relative flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-body-2-medium transition-colors',
                    selecionado
                      ? 'bg-accent-50 text-accent-700 dark:bg-accent-900/60 dark:text-accent-300'
                      : 'text-text-secondary hover:bg-background-tertiary-hover hover:text-text-primary',
                  )}
                >
                  {selecionado ? <span aria-hidden className='absolute left-0 top-1/2 h-4 w-0.5 -translate-y-1/2 rounded-full bg-accent-600 dark:bg-accent-400' /> : null}
                  <Icone size={18} aria-hidden />
                  {rotulo}
                </Link>
              );
            })}
          </nav>

          <Link
            href='/assistente'
            aria-current={pathname.startsWith('/assistente') ? 'page' : undefined}
            className={cx(
              'relative mt-1 flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-body-2-medium transition-colors',
              pathname.startsWith('/assistente')
                ? 'bg-accent-50 text-accent-700 dark:bg-accent-900/60 dark:text-accent-300'
                : 'text-text-secondary hover:bg-background-tertiary-hover hover:text-text-primary',
            )}
          >
            {pathname.startsWith('/assistente') ? <span aria-hidden className='absolute left-0 top-1/2 h-4 w-0.5 -translate-y-1/2 rounded-full bg-accent-600 dark:bg-accent-400' /> : null}
            <MagicStickLinear size={18} aria-hidden />
            Assistente
          </Link>

          {admin ? (
            <Link
              href='/usuarios'
              aria-current={pathname.startsWith('/usuarios') ? 'page' : undefined}
              className={cx(
                'relative mt-1 flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-body-2-medium transition-colors',
                pathname.startsWith('/usuarios')
                  ? 'bg-accent-50 text-accent-700 dark:bg-accent-900/60 dark:text-accent-300'
                  : 'text-text-secondary hover:bg-background-tertiary-hover hover:text-text-primary',
              )}
            >
              {pathname.startsWith('/usuarios') ? <span aria-hidden className='absolute left-0 top-1/2 h-4 w-0.5 -translate-y-1/2 rounded-full bg-accent-600 dark:bg-accent-400' /> : null}
              <UsersGroupTwoRoundedLinear size={18} aria-hidden />
              Usuários
            </Link>
          ) : null}

          <Link href='/nova' className='mt-4 flex items-center justify-center gap-1.5 rounded-xl bg-button-primary px-3 py-2.5 text-body-2-medium text-text-white shadow-xs'>
            <AddCircleLinear size={18} aria-hidden />
            Novo lançamento
          </Link>

          <div className='mt-auto'>
            <div className='mb-2 h-px bg-separator-border' />
            <button
              type='button'
              onClick={clicarConta}
              onDoubleClick={duploCliqueConta}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  abrirContas();
                }
              }}
              disabled={!!trocandoConta}
              aria-haspopup='dialog'
              aria-expanded={contasAberto}
              aria-label={`Trocar de conta. Conta atual: ${exibicao}. Clique duas vezes para alternar entre as contas salvas.`}
              className='flex w-full min-w-0 items-center gap-2 rounded-xl px-2 py-2 text-start transition-colors hover:bg-background-tertiary-hover disabled:opacity-60'
            >
              <span className='grid size-8 shrink-0 place-items-center rounded-full bg-background-tertiary-default text-caption-1-semibold text-text-primary'>
                {iniciaisConta}
              </span>
              <span className='min-w-0 flex-1 truncate text-body-2-medium text-text-secondary' title={nome ? `${nome} · ${email}` : email}>{exibicao}</span>
              {contas.length > 1 ? (
                <span
                  aria-hidden
                  className='shrink-0 rounded-full bg-background-tertiary-default px-1.5 text-caption-2-semibold leading-5 text-text-tertiary tabular-nums'
                >
                  {contas.length}
                </span>
              ) : null}
              {trocandoConta ? (
                <Spinner className='size-4 shrink-0' />
              ) : (
                <AltArrowRightLinear size={16} aria-hidden className='shrink-0 text-text-tertiary' />
              )}
            </button>
          </div>
        </aside>

        <div className={cx('lg:pl-60', secundaria && 'tela-app max-lg:fixed max-lg:inset-0 max-lg:z-50 max-lg:overflow-y-auto max-lg:bg-background-full max-lg:h-[var(--vv-height,100dvh)] max-lg:top-[var(--vv-top,0px)] max-lg:bottom-auto')}>
          <div className={cx('mx-auto w-full max-w-[1180px] px-4 pt-0 lg:px-8 lg:pt-9', secundaria ? 'pb-8 lg:pb-16' : 'pb-[calc(var(--spacing)*28_+_env(safe-area-inset-bottom))] lg:pb-16')}>
            <div key={`${uid}:${pathname}`} className={cx(!secundaria && 'animate-[page-in_220ms_ease-out] motion-reduce:animate-none')}>
              {secundaria
                ? children
                : <PullToRefresh onRefresh={atualizarDados}>{children}</PullToRefresh>}
            </div>
          </div>
        </div>

        <nav
          aria-label='Navegação principal'
          inert={secundaria || undefined}
          className='fixed inset-x-0 bottom-0 z-40 border-t border-separator-border bg-background-primary-default/95 pb-[max(calc(var(--spacing)*2),env(safe-area-inset-bottom))] backdrop-blur-xl lg:hidden'
        >
          <div className='grid w-full min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_56px_minmax(0,1fr)_minmax(0,1fr)] items-end px-1'>
            {itemNav(NAV[0])}
            {itemNav(NAV[1])}

            <ComTooltip rotulo='Novo lançamento'>
              <Link href='/nova' aria-label='Novo lançamento' className='flex flex-col items-center pb-1'>
                <span className='-mt-5 grid size-14 place-items-center rounded-full bg-button-primary text-text-white shadow-lg ring-4 ring-background-primary-default transition-transform active:scale-95'>
                  <IconeMais size={24} />
                </span>
              </Link>
            </ComTooltip>

            {itemNav(NAV[2])}
            {itemNav(NAV[3])}
          </div>
        </nav>

        {!secundaria && pathname !== '/assistente' ? (
          <ComTooltip rotulo='Abrir assistente'>
            <button
              type='button'
              onClick={abrirChat}
              onPointerEnter={preaquecerChat}
              onFocus={preaquecerChat}
              onTouchStart={preaquecerChat}
              aria-label='Abrir assistente'
              className='fixed bottom-[calc(var(--spacing)*19_+_env(safe-area-inset-bottom))] right-4 z-40 grid size-12 place-items-center rounded-full border border-accent-200 bg-accent-50 text-accent-700 shadow-lg transition hover:bg-accent-100 dark:border-accent-900 dark:bg-accent-900/70 dark:text-accent-300 dark:hover:bg-accent-900 lg:hidden'
            >
              <MagicStickLinear size={22} aria-hidden />
            </button>
          </ComTooltip>
        ) : null}

        {pathname !== '/assistente' ? (
          <button
            type='button'
            onClick={abrirChat}
            onPointerEnter={preaquecerChat}
            onFocus={preaquecerChat}
            className='fixed bottom-6 right-6 z-40 hidden items-center gap-2 rounded-full border border-accent-200 bg-accent-50 px-4 py-3 text-body-2-medium text-accent-700 shadow-lg transition hover:bg-accent-100 dark:border-accent-900 dark:bg-accent-900/70 dark:text-accent-300 dark:hover:bg-accent-900 lg:flex'
          >
            <MagicStickLinear size={18} aria-hidden />
            Assistente
          </button>
        ) : null}

        {chatAberto && pathname !== '/assistente' ? (
          <>
            <button
              type='button'
              aria-label='Fechar assistente'
              onClick={() => setChatAberto(false)}
              className='fixed inset-0 z-[55] hidden animate-[fade-in_180ms_ease-out] bg-black/30 backdrop-blur-[1px] motion-reduce:animate-none sm:block'
            />
            <ChatDinamico
              aberto
              painel
              onFechar={() => setChatAberto(false)}
              onMudou={() => window.dispatchEvent(new Event('mywallet:atualizar-dados'))}
            />
          </>
        ) : null}

        <Dialog
          aberto={contasAberto}
          onFechar={() => setContasAberto(false)}
          titulo={adicionando ? 'Adicionar conta' : 'Contas'}
          permiteFechar={!formOcupado}
        >
          {adicionando ? (
            <>
              <p className='mt-1 text-body-2-regular text-text-secondary'>
                Entre com outra conta. A conta atual continua salva.
              </p>
              <div className='mt-4'>
                <FormAcesso
                  modo='adicionar'
                  resetKey={resetForm}
                  bloqueado={!!trocandoConta}
                  onOcupado={setFormOcupado}
                  aoEntrar={() => setContasAberto(false)}
                />
              </div>
              <Button
                variant='ghost'
                className='mt-4 w-full'
                disabled={formOcupado}
                onClick={() => setAdicionando(false)}
              >
                Voltar
              </Button>
            </>
          ) : (
            <>
              <p className='mt-1 text-body-2-regular text-text-secondary'>
                Troque de conta sem digitar a senha de novo.
              </p>
              {contas.length === 0 ? (
                <p className='mt-4 text-body-2-regular text-text-tertiary'>
                  Nenhuma conta salva neste navegador ainda.
                </p>
              ) : null}
              <ul className='mt-4 flex flex-col gap-2'>
                {contas.map((conta) => (
                  <li key={conta.uid}>
                    <LinhaConta
                      email={conta.email}
                      atual={conta.uid === uid}
                      carregando={trocandoConta === conta.uid}
                      ocupado={!!trocandoConta}
                      onSelecionar={() => trocarPara(conta.uid)}
                    />
                  </li>
                ))}
              </ul>
              <p className='mt-3 text-caption-1-regular text-text-tertiary'>
                Clique duas vezes no seu nome na barra lateral para alternar entre as contas.
              </p>
              <div className='mt-4 flex flex-col gap-2'>
                <Button
                  variant='secondary'
                  className='w-full'
                  leadingIcon={UserCircleLinear}
                  disabled={!!trocandoConta}
                  onClick={() => { setContasAberto(false); router.push('/conta'); }}
                >
                  Minha conta
                </Button>
                <Button
                  variant='secondary'
                  className='w-full'
                  leadingIcon={AddCircleLinear}
                  disabled={!!trocandoConta}
                  onClick={() => setAdicionando(true)}
                >
                  Adicionar conta
                </Button>
              </div>
            </>
          )}
        </Dialog>
        <AtalhosProvider onAssistente={abrirChat} bloqueado={chatAberto || contasAberto} />
      </ShellProvider>
    </PrivacidadeProvider>
  );
}
