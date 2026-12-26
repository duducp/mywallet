'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  LockKeyholeLinear,
  PaletteLinear,
  UsersGroupTwoRoundedLinear,
} from 'solar-icon-set';
import { useAccounts } from '@/lib/accounts';
import { useSession } from '@/lib/useSession';
import { Button } from '@/components/base/buttons/button';
import { PageHeader } from '@/components/ui/page-header';
import { sectionNavItemClass, sectionNavClass } from '@/components/ui/section-nav';
import { Surface } from '@/components/ui/surface';
import { useShell } from '@/components/shell/shell-context';
import { AccountsSection } from '@/components/account/accounts-section';
import { ProfileSection } from '@/components/account/profile-section';
import { PasswordSection } from '@/components/account/password-section';
import { AppearanceSection } from '@/components/account/appearance-section';
import { AlertsSection } from '@/components/account/alerts-section';
import { SessionSection } from '@/components/account/session-section';

const SECTIONS = [
  { id: 'contas', rotulo: 'Contas', icon: UsersGroupTwoRoundedLinear },
  { id: 'perfil', rotulo: 'Perfil e segurança', icon: LockKeyholeLinear },
  { id: 'preferencias', rotulo: 'Preferências', icon: PaletteLinear },
  { id: 'admin', rotulo: 'Administração', icon: UsersGroupTwoRoundedLinear },
] as const;

type Section = (typeof SECTIONS)[number]['id'];

// Links salvos das seções antigas abrem a seção que as absorveu.
const MERGED_SECTIONS: Record<string, Section> = {
  senha: 'perfil', aparencia: 'preferencias', alertas: 'preferencias', sessao: 'contas',
};

function sectionFromUrl(): Section {
  if (typeof window === 'undefined') return 'contas';
  const id = new URLSearchParams(window.location.search).get('secao');
  if (id && MERGED_SECTIONS[id]) return MERGED_SECTIONS[id];
  return SECTIONS.some((s) => s.id === id) ? (id as Section) : 'contas';
}

export default function Account() {
  const router = useRouter();
  const ready = useSession();
  const { admin } = useShell();
  const { accounts, active } = useAccounts();
  const email = accounts.find((c) => c.uid === active)?.email ?? '';
  const sections = admin ? SECTIONS : SECTIONS.filter((s) => s.id !== 'admin');
  const [section, setSecao] = useState<Section>(() => {
    const savedItem = sectionFromUrl();
    return savedItem === 'admin' && !admin ? 'contas' : savedItem;
  });
  const tabsRef = useRef<(HTMLButtonElement | null)[]>([]);

  function changeSection(id: Section) {
    setSecao(id);
    const url = new URL(window.location.href);
    url.searchParams.set('secao', id);
    window.history.replaceState({}, '', url);
    window.scrollTo({ top: 0 });
  }

  function onTabKey(e: React.KeyboardEvent<HTMLButtonElement>, position: number) {
    const last = sections.length - 1;
    let nextValue = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') nextValue = position === last ? 0 : position + 1;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') nextValue = position === 0 ? last : position - 1;
    else if (e.key === 'Home') nextValue = 0;
    else if (e.key === 'End') nextValue = last;
    if (nextValue < 0) return;
    e.preventDefault();
    changeSection(sections[nextValue].id);
    tabsRef.current[nextValue]?.focus();
  }

  if (!ready) return null;

  return (
    <div className='w-full pb-4'>
      <PageHeader title='Minha conta' subtitle={email || undefined} />

      <div className='lg:grid lg:grid-cols-[220px_minmax(0,720px)] lg:items-start lg:gap-8'>
        <nav
          role='tablist'
          aria-label='Seções da conta'
          className={sectionNavClass}
        >
          {sections.map(({ id, rotulo: label, icon: IconComponent }, position) => {
            const ativo = section === id;
            return (
              <button
                key={id}
                type='button'
                role='tab'
                id={`tab-${id}`}
                aria-selected={ativo}
                aria-controls={`panel-${id}`}
                tabIndex={ativo ? 0 : -1}
                ref={(el) => { tabsRef.current[position] = el; }}
                onClick={() => changeSection(id)}
                onKeyDown={(e) => onTabKey(e, position)}
                className={sectionNavItemClass(ativo)}
              >
                <IconComponent size={18} aria-hidden />
                {label}
              </button>
            );
          })}
        </nav>

        <div
          id={`panel-${section}`}
          role='tabpanel'
          aria-labelledby={`tab-${section}`}
          tabIndex={0}
          className='outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring'
        >
          {section === 'contas' ? (
            <div className='space-y-4'>
              <AccountsSection />
              <Surface className='flex items-center justify-between gap-4 p-6 lg:hidden'>
                <div className='min-w-0'>
                  <p className='text-body-medium text-text-primary'>Relatório anual</p>
                  <p className='mt-0.5 text-caption-1-regular text-text-tertiary'>Dinheiro e cripto do ano, com PDF.</p>
                </div>
                <Button variant='secondary' onClick={() => router.push('/report')} className='shrink-0'>Abrir</Button>
              </Surface>
              <SessionSection />
            </div>
          ) : null}
          {section === 'perfil' ? <div className='space-y-4'><ProfileSection /><PasswordSection /></div> : null}
          {section === 'preferencias' ? <div className='space-y-4'><AppearanceSection /><AlertsSection /></div> : null}
          {section === 'admin' && admin ? (
            <Surface className='flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between'>
              <div className='min-w-0'>
                <p className='text-body-medium text-text-primary'>Administração</p>
                <p className='mt-0.5 text-caption-1-regular text-text-tertiary'>
                  Aprove, rejeite ou revogue o acesso de cadastros.
                </p>
              </div>
              <Button onClick={() => router.push('/users')} className='w-full sm:w-auto'>
                Abrir usuários
              </Button>
            </Surface>
          ) : null}
        </div>
      </div>

      <p className='py-7 text-center text-caption-1-regular text-text-tertiary'>
        v{process.env.NEXT_PUBLIC_APP_VERSION} · {process.env.NEXT_PUBLIC_COMMIT}
      </p>
    </div>
  );
}
