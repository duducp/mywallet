'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { AddCircleLinear, AltArrowLeftLinear, AltArrowRightLinear, MagicStickLinear, UsersGroupTwoRoundedLinear, WalletLinear } from 'solar-icon-set';
import { cx } from '@/utils/cx';
import { useContas } from '@/lib/contas';
import { useSidebar } from '@/lib/sidebar';
import { NAV, navAtiva, type ChaveNav } from '@/lib/navegacao';
import { comRetorno, retornoAtual } from '@/lib/retorno';
import { iniciais as iniciaisUsuario } from '@/lib/usuarios';
import { ComTooltip } from '@/components/ui/icone-botao';
import { LogoMyWallet } from '@/components/ui/logo';
import { Spinner } from '@/components/ui/spinner';
import { useShell } from '@/components/ui/shell-context';
import { SidebarAlca } from '@/components/ui/sidebar-alca';

// Conta continua na barra inferior do mobile e no bloco de conta do rodapé,
// mas não é um item do menu lateral no desktop.
const NAV_SIDEBAR = NAV.filter((item) => item.chave !== 'conta');

function LinkLateral({ href, rotulo, Icone, selecionado, recolhida, className }: {
  href: string;
  rotulo: string;
  Icone: typeof WalletLinear;
  selecionado: boolean;
  recolhida: boolean;
  className?: string;
}) {
  const link = (
    <Link
      href={href}
      aria-current={selecionado ? 'page' : undefined}
      aria-label={recolhida ? rotulo : undefined}
      className={cx(
        'relative flex items-center rounded-xl text-body-2-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-border-focus-ring',
        recolhida ? 'h-11 justify-center' : 'gap-2.5 px-3 py-2.5',
        selecionado
          ? 'bg-accent-50 text-accent-700 dark:bg-accent-900/60 dark:text-accent-300'
          : 'text-text-secondary hover:bg-background-tertiary-hover hover:text-text-primary',
        className,
      )}
    >
      {selecionado ? (
        <span
          aria-hidden
          className='absolute left-0 top-1/2 h-4 w-0.5 -translate-y-1/2 rounded-full bg-accent-600 dark:bg-accent-400'
        />
      ) : null}
      <Icone size={18} aria-hidden />
      {recolhida ? null : rotulo}
    </Link>
  );

  return recolhida ? <ComTooltip rotulo={rotulo}>{link}</ComTooltip> : link;
}

export function Sidebar({ email, nome, trocandoConta, contasAberto, onClicarConta, onDuploCliqueConta }: {
  email: string;
  nome: string;
  trocandoConta: string | null;
  contasAberto: boolean;
  onClicarConta: () => void;
  onDuploCliqueConta: () => void;
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const { contas } = useContas();
  const { abrirContas, admin } = useShell();
  const { recolhida, alternarRecolhida } = useSidebar();

  const exibicao = nome || email;
  const iniciaisConta = iniciaisUsuario({ nome, sobrenome: '', email });

  const ativo = (chave: ChaveNav) => navAtiva(chave, pathname, params.get('aba'));
  const deAtual = retornoAtual(pathname, params.get('aba'), params.get('de'));

  const botaoConta = (
    <button
      type='button'
      onClick={onClicarConta}
      onDoubleClick={onDuploCliqueConta}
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
      className={cx(
        'transition-colors hover:bg-background-tertiary-hover disabled:opacity-60',
        recolhida
          ? 'mx-auto flex size-11 items-center justify-center rounded-xl'
          : 'flex w-full min-w-0 items-center gap-2 rounded-xl px-2 py-2 text-start',
      )}
    >
      {recolhida && trocandoConta ? (
        <Spinner className='size-5' />
      ) : (
        <span
          className={cx(
            'grid size-8 place-items-center rounded-full bg-background-tertiary-default text-caption-1-semibold text-text-primary',
            !recolhida && 'shrink-0',
          )}
        >
          {iniciaisConta}
        </span>
      )}
      {recolhida ? null : (
        <>
          <span className='min-w-0 flex-1 truncate text-body-2-medium text-text-secondary' title={nome ? `${nome} · ${email}` : email}>
            {exibicao}
          </span>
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
        </>
      )}
    </button>
  );

  return (
    <>
      <aside
        id='menu-lateral'
      data-menu-lateral
      className={cx(
        'fixed inset-y-0 left-0 z-30 hidden w-[var(--sb-w)] flex-col overflow-x-hidden overflow-y-auto overscroll-contain border-r border-separator-border bg-background-secondary-default py-5 [scrollbar-gutter:stable] lg:flex',
        recolhida ? 'px-2' : 'px-3',
      )}
    >
      {recolhida ? null : <SidebarAlca />}

      <div className={cx('flex items-center', recolhida ? 'mb-3 justify-center' : 'mb-7')}>
        <Link
          href='/'
          aria-label={recolhida ? 'MyWallet' : undefined}
          className={cx(
            'flex w-full min-w-0 items-center gap-3 rounded-2xl transition-colors hover:bg-background-tertiary-hover',
            recolhida ? 'justify-center p-1.5' : 'px-2 py-1.5',
          )}
        >
          <span className='grid size-10 shrink-0 place-items-center rounded-2xl bg-accent-600 text-text-white shadow-sm'>
            <LogoMyWallet size={20} />
          </span>
          {recolhida ? null : (
            <span className='min-w-0 flex-1'>
              <span className='block text-title-3-semibold text-text-primary'>MyWallet</span>
              <span className='block truncate text-caption-1-regular text-text-tertiary'>Cripto e dinheiro em reais</span>
            </span>
          )}
        </Link>
      </div>

      {recolhida ? null : (
        <p className='mb-2 px-3 text-caption-1-semibold uppercase tracking-[0.12em] text-text-tertiary'>Menu</p>
      )}

      <nav aria-label='Principal' className='flex flex-col gap-1'>
        {NAV_SIDEBAR.map(({ href, rotulo, Icone, chave }) => (
          <LinkLateral
            key={chave}
            href={href}
            rotulo={rotulo}
            Icone={Icone}
            selecionado={ativo(chave)}
            recolhida={recolhida}
          />
        ))}
      </nav>

      <LinkLateral
        href='/assistente'
        rotulo='Assistente'
        Icone={MagicStickLinear}
        selecionado={pathname.startsWith('/assistente')}
        recolhida={recolhida}
        className='mt-1'
      />

      {admin ? (
        <LinkLateral
          href='/usuarios'
          rotulo='Usuários'
          Icone={UsersGroupTwoRoundedLinear}
          selecionado={pathname.startsWith('/usuarios')}
          recolhida={recolhida}
          className='mt-1'
        />
      ) : null}

      {recolhida ? (
        <ComTooltip rotulo='Novo lançamento de cripto'>
          <Link
            href={comRetorno('/nova', deAtual)}
            aria-label='Novo lançamento de cripto'
            className='mx-auto mt-4 grid size-11 place-items-center rounded-xl bg-button-primary text-text-white shadow-xs outline-none transition-colors focus-visible:ring-2 focus-visible:ring-border-focus-ring'
          >
            <AddCircleLinear size={20} aria-hidden />
          </Link>
        </ComTooltip>
      ) : (
        <Link
          href={comRetorno('/nova', deAtual)}
          className='mt-4 flex items-center justify-center gap-1.5 rounded-xl bg-button-primary px-3 py-2.5 text-body-2-medium text-text-white shadow-xs'
        >
          <AddCircleLinear size={18} aria-hidden />
          Lançamento de cripto
        </Link>
      )}

      <div className='mt-auto'>
        <div className='mb-2 h-px bg-separator-border' />
        {recolhida ? (
          <ComTooltip rotulo={`Trocar de conta. Conta atual: ${exibicao}`}>{botaoConta}</ComTooltip>
        ) : (
          botaoConta
        )}
      </div>
    </aside>

    <ComTooltip rotulo={recolhida ? 'Expandir menu' : 'Recolher menu'}>
      <button
        type='button'
        data-alternar-sidebar
        onClick={alternarRecolhida}
        aria-label={recolhida ? 'Expandir menu lateral' : 'Recolher menu lateral'}
        className='fixed top-8 left-[var(--sb-w)] z-50 hidden size-7 -translate-x-1/2 place-items-center rounded-full border border-separator-border bg-background-primary-default text-text-tertiary shadow-sm outline-none transition-colors hover:bg-background-tertiary-hover hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring lg:grid'
      >
        {recolhida ? <AltArrowRightLinear size={14} aria-hidden /> : <AltArrowLeftLinear size={14} aria-hidden />}
      </button>
    </ComTooltip>
  </>
  );
}
