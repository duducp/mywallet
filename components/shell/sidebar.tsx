'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { AddCircleLinear, AltArrowLeftLinear, AltArrowRightLinear, DocumentTextLinear, MagicStickLinear, UsersGroupTwoRoundedLinear, WalletLinear } from 'solar-icon-set';
import { cx } from '@/utils/cx';
import { useAccounts } from '@/lib/accounts';
import { useSidebar } from '@/lib/sidebar';
import { NAV, isNavActive, type NavKey } from '@/lib/navigation';
import { newEntryHref, currentReturn } from '@/lib/return-to';
import { initials as userInitials } from '@/lib/users';
import { WithTooltip } from '@/components/ui/icon-button';
import { LogoMyWallet } from '@/components/ui/logo';
import { Spinner } from '@/components/ui/spinner';
import { useShell } from '@/components/shell/shell-context';
import { SidebarAlca } from '@/components/shell/sidebar-handle';

// Conta continua na barra inferior do mobile e no bloco de conta do rodapé,
// mas não é um item do menu lateral no desktop.
const SIDEBAR_NAV = NAV.filter((item) => item.itemKey !== 'conta');

function SideLink({ href, label, IconComponent, isSelected, collapsed, className }: {
  href: string;
  label: string;
  IconComponent: typeof WalletLinear;
  isSelected: boolean;
  collapsed: boolean;
  className?: string;
}) {
  const link = (
    <Link
      href={href}
      aria-current={isSelected ? 'page' : undefined}
      aria-label={collapsed ? label : undefined}
      className={cx(
        'relative flex items-center rounded-xl text-body-2-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-border-focus-ring',
        collapsed ? 'h-11 justify-center' : 'gap-2.5 px-3 py-2.5',
        isSelected
          ? 'bg-accent-50 text-accent-700 dark:bg-accent-900/60 dark:text-accent-300'
          : 'text-text-secondary hover:bg-background-tertiary-hover hover:text-text-primary',
        className,
      )}
    >
      {isSelected ? (
        <span
          aria-hidden
          className='absolute left-0 top-1/2 h-4 w-0.5 -translate-y-1/2 rounded-full bg-accent-600 dark:bg-accent-400'
        />
      ) : null}
      <IconComponent size={18} aria-hidden />
      {collapsed ? null : label}
    </Link>
  );

  return collapsed ? <WithTooltip label={label}>{link}</WithTooltip> : link;
}

export function Sidebar({ email, name, switchingAccount, accountsOpen, onClickAccount, onDoubleClickAccount }: {
  email: string;
  name: string;
  switchingAccount: string | null;
  accountsOpen: boolean;
  onClickAccount: () => void;
  onDoubleClickAccount: () => void;
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const { accounts } = useAccounts();
  const { openAccounts, admin } = useShell();
  const { collapsed, toggleCollapsed } = useSidebar();

  const display = name || email;
  const accountInitials = userInitials({ nome: name, sobrenome: '', email });

  const asset = (itemKey: NavKey) => isNavActive(itemKey, pathname, params.get('tab'));
  const currentFrom = currentReturn(pathname, params.get('tab'), params.get('from'));

  const accountButton = (
    <button
      type='button'
      onClick={onClickAccount}
      onDoubleClick={onDoubleClickAccount}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openAccounts();
        }
      }}
      disabled={!!switchingAccount}
      aria-haspopup='dialog'
      aria-expanded={accountsOpen}
      aria-label={`Trocar de conta. Conta atual: ${display}. Clique duas vezes para alternar entre as contas salvas.`}
      className={cx(
        'transition-colors hover:bg-background-tertiary-hover disabled:opacity-60',
        collapsed
          ? 'mx-auto flex size-11 items-center justify-center rounded-xl'
          : 'flex w-full min-w-0 items-center gap-2 rounded-xl px-2 py-2 text-start',
      )}
    >
      {collapsed && switchingAccount ? (
        <Spinner className='size-5' />
      ) : (
        <span
          className={cx(
            'grid size-8 place-items-center rounded-full bg-background-tertiary-default text-caption-1-semibold text-text-primary',
            !collapsed && 'shrink-0',
          )}
        >
          {accountInitials}
        </span>
      )}
      {collapsed ? null : (
        <>
          <span className='min-w-0 flex-1 truncate text-body-2-medium text-text-secondary' title={name ? `${name} · ${email}` : email}>
            {display}
          </span>
          {accounts.length > 1 ? (
            <span
              aria-hidden
              className='shrink-0 rounded-full bg-background-tertiary-default px-1.5 text-caption-2-semibold leading-5 text-text-tertiary tabular-nums'
            >
              {accounts.length}
            </span>
          ) : null}
          {switchingAccount ? (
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
      data-side-menu
      className={cx(
        'fixed inset-y-0 left-0 z-30 hidden w-[var(--sb-w)] flex-col overflow-x-hidden overflow-y-auto overscroll-contain border-r border-separator-border bg-background-secondary-default py-5 [scrollbar-gutter:stable] lg:flex',
        collapsed ? 'px-2' : 'px-3',
      )}
    >
      {collapsed ? null : <SidebarAlca />}

      <div className={cx('flex items-center', collapsed ? 'mb-3 justify-center' : 'mb-7')}>
        <Link
          href='/'
          aria-label={collapsed ? 'MyWallet' : undefined}
          className={cx(
            'flex w-full min-w-0 items-center gap-3 rounded-2xl transition-colors hover:bg-background-tertiary-hover',
            collapsed ? 'justify-center p-1.5' : 'px-2 py-1.5',
          )}
        >
          <span className='grid size-10 shrink-0 place-items-center rounded-2xl bg-accent-600 text-text-white shadow-sm'>
            <LogoMyWallet size={20} />
          </span>
          {collapsed ? null : (
            <span className='min-w-0 flex-1'>
              <span className='block text-title-3-semibold text-text-primary'>MyWallet</span>
              <span className='block truncate text-caption-1-regular text-text-tertiary'>Cripto e dinheiro em reais</span>
            </span>
          )}
        </Link>
      </div>

      {collapsed ? null : (
        <p className='mb-2 px-3 text-caption-1-semibold uppercase tracking-[0.12em] text-text-tertiary'>Menu</p>
      )}

      <nav aria-label='Principal' className='flex flex-col gap-1'>
        {SIDEBAR_NAV.map(({ href, label, IconComponent, itemKey }) => (
          <SideLink
            key={itemKey}
            href={href}
            label={label}
            IconComponent={IconComponent}
            isSelected={asset(itemKey)}
            collapsed={collapsed}
          />
        ))}
      </nav>

      <SideLink
        href='/assistant'
        label='Assistente'
        IconComponent={MagicStickLinear}
        isSelected={pathname.startsWith('/assistant')}
        collapsed={collapsed}
        className='mt-1'
      />

      <SideLink
        href='/report'
        label='Relatório anual'
        IconComponent={DocumentTextLinear}
        isSelected={pathname.startsWith('/report')}
        collapsed={collapsed}
        className='mt-1'
      />

      {admin ? (
        <SideLink
          href='/users'
          label='Usuários'
          IconComponent={UsersGroupTwoRoundedLinear}
          isSelected={pathname.startsWith('/users')}
          collapsed={collapsed}
          className='mt-1'
        />
      ) : null}

      {collapsed ? (
        <WithTooltip label='Novo lançamento'>
          <Link
            href={newEntryHref(currentFrom)}
            aria-label='Novo lançamento'
            className='mx-auto mt-4 grid size-11 place-items-center rounded-xl bg-button-primary text-text-white shadow-xs outline-none transition-colors focus-visible:ring-2 focus-visible:ring-border-focus-ring'
          >
            <AddCircleLinear size={20} aria-hidden />
          </Link>
        </WithTooltip>
      ) : (
        <Link
          href={newEntryHref(currentFrom)}
          className='mt-4 flex items-center justify-center gap-1.5 rounded-xl bg-button-primary px-3 py-2.5 text-body-2-medium text-text-white shadow-xs'
        >
          <AddCircleLinear size={18} aria-hidden />
          Novo lançamento
        </Link>
      )}

      <div className='mt-auto'>
        <div className='mb-2 h-px bg-separator-border' />
        {collapsed ? (
          <WithTooltip label={`Trocar de conta. Conta atual: ${display}`}>{accountButton}</WithTooltip>
        ) : (
          accountButton
        )}
      </div>
    </aside>

    <WithTooltip label={collapsed ? 'Expandir menu' : 'Recolher menu'}>
      <button
        type='button'
        data-sidebar-toggle
        onClick={toggleCollapsed}
        aria-label={collapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'}
        className='fixed top-8 left-[var(--sb-w)] z-50 hidden size-7 -translate-x-1/2 place-items-center rounded-full border border-separator-border bg-background-primary-default text-text-tertiary shadow-sm outline-none transition-colors hover:bg-background-tertiary-hover hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring lg:grid'
      >
        {collapsed ? <AltArrowRightLinear size={14} aria-hidden /> : <AltArrowLeftLinear size={14} aria-hidden />}
      </button>
    </WithTooltip>
  </>
  );
}
