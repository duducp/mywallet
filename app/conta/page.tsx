'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  BellLinear,
  LockKeyholeLinear,
  Logout3Linear,
  PaletteLinear,
  UserCircleLinear,
  UsersGroupTwoRoundedLinear,
} from 'solar-icon-set';
import { useContas } from '@/lib/contas';
import { useSessao } from '@/lib/useSessao';
import { Button } from '@/components/base/buttons/button';
import { PageHeader } from '@/components/ui/page-header';
import { classeNavSecao, classeNavSecoes } from '@/components/ui/nav-secoes';
import { Surface } from '@/components/ui/surface';
import { useShell } from '@/components/ui/shell-context';
import { SecaoContas } from '@/components/conta/secao-contas';
import { SecaoPerfil } from '@/components/conta/secao-perfil';
import { SecaoSenha } from '@/components/conta/secao-senha';
import { SecaoAparencia } from '@/components/conta/secao-aparencia';
import { SecaoAlertas } from '@/components/conta/secao-alertas';
import { SecaoSessao } from '@/components/conta/secao-sessao';
import { DocumentTextLinear } from 'solar-icon-set';

const SECOES = [
  { id: 'contas', rotulo: 'Contas', icone: UsersGroupTwoRoundedLinear },
  { id: 'perfil', rotulo: 'Perfil', icone: UserCircleLinear },
  { id: 'senha', rotulo: 'Conta e segurança', icone: LockKeyholeLinear },
  { id: 'aparencia', rotulo: 'Aparência', icone: PaletteLinear },
  { id: 'alertas', rotulo: 'Alertas de preço', icone: BellLinear },
  { id: 'sessao', rotulo: 'Sessão', icone: Logout3Linear },
  { id: 'admin', rotulo: 'Administração', icone: UsersGroupTwoRoundedLinear },
] as const;

type Secao = (typeof SECOES)[number]['id'];

function secaoDaUrl(): Secao {
  if (typeof window === 'undefined') return 'contas';
  const id = new URLSearchParams(window.location.search).get('secao');
  return SECOES.some((s) => s.id === id) ? (id as Secao) : 'contas';
}

export default function Conta() {
  const router = useRouter();
  const pronto = useSessao();
  const { admin } = useShell();
  const { contas, ativa } = useContas();
  const email = contas.find((c) => c.uid === ativa)?.email ?? '';
  const secoes = admin ? SECOES : SECOES.filter((s) => s.id !== 'admin');
  const [secao, setSecao] = useState<Secao>(() => {
    const salva = secaoDaUrl();
    return salva === 'admin' && !admin ? 'contas' : salva;
  });
  const tabsRef = useRef<(HTMLButtonElement | null)[]>([]);

  function mudarSecao(id: Secao) {
    setSecao(id);
    const url = new URL(window.location.href);
    url.searchParams.set('secao', id);
    window.history.replaceState({}, '', url);
    window.scrollTo({ top: 0 });
  }

  function aoTeclarTab(e: React.KeyboardEvent<HTMLButtonElement>, indice: number) {
    const ultimo = secoes.length - 1;
    let proximo = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') proximo = indice === ultimo ? 0 : indice + 1;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') proximo = indice === 0 ? ultimo : indice - 1;
    else if (e.key === 'Home') proximo = 0;
    else if (e.key === 'End') proximo = ultimo;
    if (proximo < 0) return;
    e.preventDefault();
    mudarSecao(secoes[proximo].id);
    tabsRef.current[proximo]?.focus();
  }

  if (!pronto) return null;

  return (
    <div className='w-full pb-4'>
      <PageHeader titulo='Minha conta' subtitulo={email || undefined} />

      <Surface className='mb-4 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between'>
        <div className='flex min-w-0 items-center gap-2.5'>
          <span className='grid size-8 shrink-0 place-items-center rounded-xl bg-accent-50 text-accent-700 dark:bg-accent-900/60 dark:text-accent-300' aria-hidden>
            <DocumentTextLinear size={16} />
          </span>
          <div className='min-w-0'>
            <p className='text-body-medium text-text-primary'>Relatório anual</p>
            <p className='text-caption-1-regular text-text-tertiary'>Resumo de cripto e dinheiro para conferência e imposto de renda.</p>
          </div>
        </div>
        <Button variant='secondary' size='small' onClick={() => router.push('/relatorio')} className='w-full sm:w-auto'>
          Abrir relatório
        </Button>
      </Surface>

      <div className='lg:grid lg:grid-cols-[220px_minmax(0,720px)] lg:items-start lg:gap-8'>
        <nav
          role='tablist'
          aria-label='Seções da conta'
          className={classeNavSecoes}
        >
          {secoes.map(({ id, rotulo, icone: Icone }, indice) => {
            const ativo = secao === id;
            return (
              <button
                key={id}
                type='button'
                role='tab'
                id={`tab-${id}`}
                aria-selected={ativo}
                aria-controls={`panel-${id}`}
                tabIndex={ativo ? 0 : -1}
                ref={(el) => { tabsRef.current[indice] = el; }}
                onClick={() => mudarSecao(id)}
                onKeyDown={(e) => aoTeclarTab(e, indice)}
                className={classeNavSecao(ativo)}
              >
                <Icone size={18} aria-hidden />
                {rotulo}
              </button>
            );
          })}
        </nav>

        <div
          id={`panel-${secao}`}
          role='tabpanel'
          aria-labelledby={`tab-${secao}`}
          tabIndex={0}
          className='outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring'
        >
          {secao === 'contas' ? <SecaoContas /> : null}
          {secao === 'perfil' ? <SecaoPerfil /> : null}
          {secao === 'senha' ? <SecaoSenha /> : null}
          {secao === 'aparencia' ? <SecaoAparencia /> : null}
          {secao === 'alertas' ? <SecaoAlertas /> : null}
          {secao === 'sessao' ? <SecaoSessao /> : null}
          {secao === 'admin' && admin ? (
            <Surface className='flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between'>
              <div className='min-w-0'>
                <p className='text-body-medium text-text-primary'>Administração</p>
                <p className='mt-0.5 text-caption-1-regular text-text-tertiary'>
                  Aprove, rejeite ou revogue o acesso de cadastros.
                </p>
              </div>
              <Button onClick={() => router.push('/usuarios')} className='w-full sm:w-auto'>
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
