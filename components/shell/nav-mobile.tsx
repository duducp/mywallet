'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { NAV, navAtiva, type ChaveNav } from '@/lib/navegacao';
import { comRetorno } from '@/lib/retorno';
import { cx } from '@/utils/cx';
import { IconeMais } from '@/components/ui/logo';
import { ComTooltip } from '@/components/ui/icone-botao';

const CLASSE_ITEM = 'relative flex min-h-[calc(var(--spacing)*12)] min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 pb-1 pt-1.5 transition-colors';

function Sublinhado({ selecionado }: { selecionado: boolean }) {
  return (
    <span
      aria-hidden
      className={cx('absolute bottom-0 h-[2.5px] w-7 rounded-full bg-accent-600 transition-all duration-200 dark:bg-accent-400', selecionado ? 'scale-x-100 opacity-100' : 'scale-x-50 opacity-0')}
    />
  );
}

/** Barra inferior do mobile: Início, Carteira, “+”, Análises e Conta. */
export function NavMobile({ iniciais, deAtual, inerte, onAlternarConta }: {
  iniciais: string;
  /** Origem atual, para o “+” voltar ao lugar certo. */
  deAtual: string;
  /** Telas de formulário cobrem a barra; ela sai da ordem de foco. */
  inerte: boolean;
  onAlternarConta: () => void;
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  const cliqueConta = useRef<number | null>(null);

  const cancelarClique = () => {
    if (cliqueConta.current !== null) {
      window.clearTimeout(cliqueConta.current);
      cliqueConta.current = null;
    }
  };

  useEffect(() => cancelarClique, []);

  // Se a rota mudar antes da janela do duplo toque, não navega para Conta.
  useEffect(() => { cancelarClique(); }, [pathname]);

  const ativo = (chave: ChaveNav) => navAtiva(chave, pathname, params.get('aba'));

  function itemNav(item: typeof NAV[number]) {
    const { href, rotulo, Icone, chave } = item;
    const selecionado = ativo(chave);
    return (
      <Link
        key={chave}
        href={href}
        aria-current={selecionado ? 'page' : undefined}
        className={cx(CLASSE_ITEM, selecionado ? 'text-accent-600 dark:text-accent-400' : 'text-text-tertiary hover:text-text-primary')}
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
          {rotulo}
        </span>
        <Sublinhado selecionado={selecionado} />
      </Link>
    );
  }

  function itemConta() {
    const selecionado = ativo('conta');
    const clicar = (e: React.MouseEvent<HTMLAnchorElement>) => {
      e.preventDefault();
      // Segundo toque dentro da janela: alterna a conta e permanece na página.
      if (cliqueConta.current !== null) {
        cancelarClique();
        onAlternarConta();
        return;
      }
      cliqueConta.current = window.setTimeout(() => {
        cliqueConta.current = null;
        router.push('/conta');
      }, 250);
    };
    return (
      <Link
        href='/conta'
        aria-current={selecionado ? 'page' : undefined}
        onClick={clicar}
        className={cx(CLASSE_ITEM, selecionado ? 'text-accent-600 dark:text-accent-400' : 'text-text-tertiary hover:text-text-primary')}
      >
        <span
          className={cx(
            'grid size-8 place-items-center rounded-full text-caption-2-semibold transition-colors',
            selecionado ? 'bg-accent-600 text-text-white' : 'bg-background-tertiary-default text-text-primary',
          )}
        >
          {iniciais}
        </span>
        <span className='w-full truncate text-center text-caption-2-medium'>Conta</span>
        <Sublinhado selecionado={selecionado} />
      </Link>
    );
  }

  return (
    <nav
      aria-label='Navegação principal'
      inert={inerte || undefined}
      className='fixed inset-x-0 bottom-0 z-40 border-t border-separator-border bg-background-primary-default/95 pb-[max(calc(var(--spacing)*2),env(safe-area-inset-bottom))] backdrop-blur-xl lg:hidden'
    >
      <div className='grid w-full min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_56px_minmax(0,1fr)_minmax(0,1fr)] items-end px-1'>
        {itemNav(NAV[0])}
        {itemNav(NAV[1])}

        <ComTooltip rotulo='Novo'>
          <button
            type='button'
            onClick={() => router.push(comRetorno('/nova', deAtual))}
            aria-label='Novo lançamento'
            className='flex flex-col items-center pb-1'
          >
            <span className='-mt-5 grid size-14 place-items-center rounded-full bg-button-primary text-text-white shadow-lg ring-4 ring-background-primary-default transition-transform active:scale-95'>
              <IconeMais size={24} />
            </span>
          </button>
        </ComTooltip>

        {itemNav(NAV[2])}
        {itemConta()}
      </div>
    </nav>
  );
}
