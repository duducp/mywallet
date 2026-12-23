'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { NAV, isNavActive, type NavKey } from '@/lib/navigation';
import { withReturn } from '@/lib/return-to';
import { cx } from '@/utils/cx';
import { PlusIcon } from '@/components/ui/logo';
import { WithTooltip } from '@/components/ui/icon-button';

const ITEM_CLASS = 'relative flex min-h-[calc(var(--spacing)*12)] min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 pb-1 pt-1.5 transition-colors';

function Underline({ isSelected }: { isSelected: boolean }) {
  return (
    <span
      aria-hidden
      className={cx('absolute bottom-0 h-[2.5px] w-7 rounded-full bg-accent-600 transition-all duration-200 dark:bg-accent-400', isSelected ? 'scale-x-100 opacity-100' : 'scale-x-50 opacity-0')}
    />
  );
}

/** Barra inferior do mobile: Início, Carteira, “+”, Análises e Conta. */
export function NavMobile({ initials, currentFrom, inert, onSwitchAccount }: {
  initials: string;
  /** Origem atual, para o “+” voltar ao lugar certo. */
  currentFrom: string;
  /** Telas de formulário cobrem a barra; ela sai da ordem de foco. */
  inert: boolean;
  onSwitchAccount: () => void;
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  const accountClick = useRef<number | null>(null);

  const cancelClick = () => {
    if (accountClick.current !== null) {
      window.clearTimeout(accountClick.current);
      accountClick.current = null;
    }
  };

  useEffect(() => cancelClick, []);

  // Se a rota mudar antes da janela do duplo toque, não navega para Conta.
  useEffect(() => { cancelClick(); }, [pathname]);

  const asset = (itemKey: NavKey) => isNavActive(itemKey, pathname, params.get('tab'));

  function navItem(item: typeof NAV[number]) {
    const { href, label, IconComponent, itemKey } = item;
    const isSelected = asset(itemKey);
    return (
      <Link
        key={itemKey}
        href={href}
        aria-current={isSelected ? 'page' : undefined}
        className={cx(ITEM_CLASS, isSelected ? 'text-accent-600 dark:text-accent-400' : 'text-text-tertiary hover:text-text-primary')}
      >
        <span
          className={cx(
            'grid size-8 place-items-center rounded-full transition-colors',
            isSelected && 'bg-accent-50 dark:bg-accent-900/60',
          )}
        >
          <IconComponent size={21} aria-hidden />
        </span>
        <span className='w-full truncate text-center text-caption-2-medium'>
          {label}
        </span>
        <Underline isSelected={isSelected} />
      </Link>
    );
  }

  function accountItem() {
    const isSelected = asset('conta');
    const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
      e.preventDefault();
      // Segundo toque dentro da janela: alterna a conta e permanece na página.
      if (accountClick.current !== null) {
        cancelClick();
        onSwitchAccount();
        return;
      }
      accountClick.current = window.setTimeout(() => {
        accountClick.current = null;
        router.push('/account');
      }, 250);
    };
    return (
      <Link
        href='/account'
        aria-current={isSelected ? 'page' : undefined}
        onClick={handleClick}
        className={cx(ITEM_CLASS, isSelected ? 'text-accent-600 dark:text-accent-400' : 'text-text-tertiary hover:text-text-primary')}
      >
        <span
          className={cx(
            'grid size-8 place-items-center rounded-full text-caption-2-semibold transition-colors',
            isSelected ? 'bg-accent-600 text-text-white' : 'bg-background-tertiary-default text-text-primary',
          )}
        >
          {initials}
        </span>
        <span className='w-full truncate text-center text-caption-2-medium'>Conta</span>
        <Underline isSelected={isSelected} />
      </Link>
    );
  }

  return (
    <nav
      aria-label='Navegação principal'
      inert={inert || undefined}
      className='fixed inset-x-0 bottom-0 z-40 border-t border-separator-border bg-background-primary-default/95 pb-[max(calc(var(--spacing)*2),env(safe-area-inset-bottom))] backdrop-blur-xl lg:hidden'
    >
      <div className='grid w-full min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_56px_minmax(0,1fr)_minmax(0,1fr)] items-end px-1'>
        {navItem(NAV[0])}
        {navItem(NAV[1])}

        <WithTooltip label='Novo'>
          <button
            type='button'
            onClick={() => router.push(withReturn('/new', currentFrom))}
            aria-label='Novo lançamento'
            className='flex flex-col items-center pb-1'
          >
            <span className='-mt-5 grid size-14 place-items-center rounded-full bg-button-primary text-text-white shadow-lg ring-4 ring-background-primary-default transition-transform active:scale-95'>
              <PlusIcon size={24} />
            </span>
          </button>
        </WithTooltip>

        {navItem(NAV[2])}
        {accountItem()}
      </div>
    </nav>
  );
}
