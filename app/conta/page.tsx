'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AddCircleLinear,
  BellLinear,
  LockKeyholeLinear,
  Logout3Linear,
  PaletteLinear,
  TrashBinMinimalisticLinear,
  UsersGroupTwoRoundedLinear,
} from 'solar-icon-set';
import { cx } from '@/utils/cx';
import { supabase } from '@/lib/supabase';
import { limparSessaoLocal } from '@/lib/cache';
import { useSessao } from '@/lib/useSessao';
import { useContas } from '@/lib/contas';
import { Button } from '@/components/base/buttons/button';
import { Input } from '@/components/base/input/input';
import { PageHeader } from '@/components/ui/page-header';
import { IconeBotao } from '@/components/ui/icone-botao';
import { Surface } from '@/components/ui/surface';
import { Spinner } from '@/components/ui/spinner';
import { TemaControl } from '@/components/ui/tema-control';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { SegurancaTotp } from '@/components/SegurancaTotp';
import { SegurancaPasskeys } from '@/components/SegurancaPasskeys';
import { useToast } from '@/components/ui/toast';
import {
  DURACOES_SILENCIO,
  lerModoAlerta,
  salvarModoAlerta,
  silenciarPrecos,
  reativarPrecos,
  silenciadoAte,
  type ModoAlertaPrecos,
} from '@/lib/alertas-precos';

const SECOES = [
  { id: 'contas', rotulo: 'Contas', icone: UsersGroupTwoRoundedLinear },
  { id: 'senha', rotulo: 'Conta e segurança', icone: LockKeyholeLinear },
  { id: 'aparencia', rotulo: 'Aparência', icone: PaletteLinear },
  { id: 'alertas', rotulo: 'Alertas de preço', icone: BellLinear },
  { id: 'sessao', rotulo: 'Sessão', icone: Logout3Linear },
] as const;

type Secao = (typeof SECOES)[number]['id'];

export default function Conta() {
  const router = useRouter();
  const pronto = useSessao();
  const { mostrar } = useToast();
  const { contas, ativa, trocar: trocarPara, remover } = useContas();
  const email = contas.find((c) => c.uid === ativa)?.email ?? '';
  const atualRef = useRef<HTMLInputElement>(null);
  const novaRef = useRef<HTMLInputElement>(null);
  const confRef = useRef<HTMLInputElement>(null);
  const trocandoRef = useRef(false);
  const [aviso, setAviso] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [saindo, setSaindo] = useState(false);
  const [trocando, setTrocando] = useState<string | null>(null);
  const [modoAlerta, setModoAlerta] = useState<ModoAlertaPrecos>('modal');
  const [silencio, setSilencio] = useState(0);
  const [secao, setSecao] = useState<Secao>('contas');

  useEffect(() => {
    setModoAlerta(lerModoAlerta());
    setSilencio(silenciadoAte());
  }, []);

  async function trocar() {
    setAviso('');
    const atual = atualRef.current?.value ?? '';
    const nova = novaRef.current?.value ?? '';
    const conf = confRef.current?.value ?? '';
    if (!atual || !nova || !conf) { setAviso('Preencha os três campos.'); return; }
    if (nova.length < 8) { setAviso('A nova senha precisa ter pelo menos 8 caracteres.'); return; }
    if (nova !== conf) { setAviso('A confirmação não confere com a nova senha.'); return; }
    if (nova === atual) { setAviso('A nova senha precisa ser diferente da atual.'); return; }
    if (!email) { setAviso('Não consegui identificar sua conta. Entre de novo.'); return; }

    setSalvando(true);
    // confere a senha atual antes de trocar
    const { error: eAtual } = await supabase.auth.signInWithPassword({ email, password: atual });
    if (eAtual) { setAviso('Senha atual incorreta.'); setSalvando(false); return; }

    const { error } = await supabase.auth.updateUser({ password: nova });
    if (error) { setAviso('Não foi possível alterar: ' + error.message); setSalvando(false); return; }

    // desconecta os outros aparelhos, mantendo este
    await supabase.auth.signOut({ scope: 'others' });
    [atualRef, novaRef, confRef].forEach((r) => { if (r.current) r.current.value = ''; });
    mostrar('Senha alterada. Os outros aparelhos conectados foram desconectados.', 'sucesso');
    setSalvando(false);
  }

  async function sair() {
    if (saindo) return;
    setSaindo(true);
    limparSessaoLocal();
    await supabase.auth.signOut();
    router.replace('/');
  }

  async function trocarConta(uid: string) {
    if (trocandoRef.current) return;
    trocandoRef.current = true;
    setTrocando(uid);
    try {
      await trocarPara(uid);
    } finally {
      trocandoRef.current = false;
      setTrocando(null);
    }
  }

  function mudarModoAlerta(valor: ModoAlertaPrecos) {
    setModoAlerta(valor);
    salvarModoAlerta(valor);
  }

  function silenciar(ms: number, rotulo: string) {
    silenciarPrecos(ms);
    setSilencio(Date.now() + ms);
    mostrar(`Alertas de preço silenciados por ${rotulo}.`, 'sucesso');
  }

  function reativar() {
    reativarPrecos();
    setSilencio(0);
    mostrar('Alertas de preço reativados.', 'info');
  }

  if (!pronto) return null;

  return (
    <div className='w-full pb-4'>
      <PageHeader titulo='Minha conta' subtitulo={email || undefined} voltar onVoltar={() => router.push('/')} />

      <div className='lg:grid lg:grid-cols-[220px_minmax(0,720px)] lg:items-start lg:gap-8'>
        <nav
          aria-label='Seções da conta'
          className='-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:sticky lg:top-8 lg:mx-0 lg:mb-0 lg:flex-col lg:gap-1 lg:overflow-visible lg:px-0 lg:pb-0'
        >
          {SECOES.map(({ id, rotulo, icone: Icone }) => {
            const ativo = secao === id;
            return (
              <button
                key={id}
                type='button'
                onClick={() => setSecao(id)}
                aria-current={ativo ? 'page' : undefined}
                className={cx(
                  'flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2.5 text-body-2-medium transition-colors',
                  ativo
                    ? 'bg-accent-50 text-accent-700 dark:bg-accent-900/60 dark:text-accent-300'
                    : 'text-text-secondary hover:bg-background-tertiary-hover hover:text-text-primary',
                )}
              >
                <Icone size={18} aria-hidden />
                {rotulo}
              </button>
            );
          })}
        </nav>

        <div role='region' aria-label={SECOES.find((s) => s.id === secao)?.rotulo}>
          {secao === 'contas' ? (
            <Surface className='p-6'>
              <div className='flex flex-wrap items-start justify-between gap-3'>
                <div className='min-w-0'>
                  <p className='text-body-medium text-text-primary'>Contas neste navegador</p>
                  <p className='mt-0.5 text-caption-1-regular text-text-tertiary'>
                    Troque sem digitar a senha de novo.
                  </p>
                </div>
                <Button
                  size='small'
                  variant='secondary'
                  leadingIcon={AddCircleLinear}
                  onClick={() => router.push('/adicionar-conta')}
                  disabled={trocando !== null}
                >
                  Adicionar conta
                </Button>
              </div>

              {contas.length === 0 ? (
                <p className='mt-4 text-body-2-regular text-text-tertiary'>
                  Nenhuma conta salva neste navegador ainda.
                </p>
              ) : (
                <ul className='mt-4 flex flex-col divide-y divide-separator-border'>
                  {contas.map((conta) => {
                    const atual = conta.uid === ativa;
                    return (
                      <li key={conta.uid} className='flex items-center gap-3 py-3'>
                        <span className='grid size-9 shrink-0 place-items-center rounded-full bg-background-tertiary-default text-caption-1-semibold text-text-primary'>
                          {(conta.email[0] ?? '?').toUpperCase()}
                        </span>
                        <div className='min-w-0 flex-1'>
                          <p className='truncate text-body-2-medium text-text-primary' title={conta.email}>{conta.email}</p>
                          <p className='text-caption-1-regular text-text-tertiary'>
                            {atual ? 'Conta atual' : 'Salva neste navegador'}
                          </p>
                        </div>
                        {atual ? (
                          <span className='shrink-0 rounded-full bg-accent-50 px-2 py-0.5 text-caption-1-semibold text-accent-700 dark:bg-accent-900/60 dark:text-accent-300'>
                            Atual
                          </span>
                        ) : (
                          <div className='flex shrink-0 items-center gap-1'>
                            <Button
                              size='small'
                              variant='secondary'
                              onClick={() => trocarConta(conta.uid)}
                              disabled={trocando !== null}
                              aria-busy={trocando === conta.uid}
                              aria-label={`Trocar para ${conta.email}`}
                            >
                              {trocando === conta.uid ? (
                                <><Spinner className='me-1.5' /> Trocando</>
                              ) : 'Trocar'}
                            </Button>
                            <IconeBotao
                              icone={TrashBinMinimalisticLinear}
                              rotulo={`Remover ${conta.email}`}
                              onClick={() => remover(conta.uid)}
                              disabled={trocando !== null}
                            />
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}

              <p className='mt-4 text-caption-1-regular text-text-tertiary'>
                As contas ficam salvas apenas neste navegador. “Remover” esquece os tokens
                locais; para revogar a sessão, entre na conta e use “Sair”.
              </p>
            </Surface>
          ) : null}

          {secao === 'senha' ? (
            <>
              <Surface className='p-6'>
                <h2 className='text-title-3-semibold text-text-primary'>Trocar senha</h2>
                <p className='mt-1 text-body-2-regular text-text-tertiary'>Os outros aparelhos conectados serão desconectados.</p>

                <div className='mt-5 flex flex-col gap-4'>
                  <Input ref={atualRef} label='Senha atual' type='password' autoComplete='current-password' placeholder='Sua senha atual' />
                  <Input ref={novaRef} label='Nova senha' type='password' autoComplete='new-password' placeholder='Mínimo 8 caracteres' />
                  <Input ref={confRef} label='Repita a nova senha' type='password' autoComplete='new-password' placeholder='Repita a senha' />
                </div>

                {aviso && <div role='alert' className='mt-4 rounded-xl border border-border-error-default/40 bg-background-tertiary-error px-3 py-2 text-body-2-regular text-text-error-primary'>{aviso}</div>}

                <Button onClick={trocar} disabled={salvando} className='mt-5 w-full'>
                  {salvando ? <><Spinner className='me-1.5' /> Salvando</> : 'Alterar senha'}
                </Button>
              </Surface>

              <SegurancaTotp className='mt-4' />
              <SegurancaPasskeys className='mt-4' />
            </>
          ) : null}

          {secao === 'aparencia' ? (
            <Surface className='p-6'>
              <p className='text-body-medium text-text-primary'>Aparência</p>
              <p className='mt-0.5 text-caption-1-regular text-text-tertiary'>Claro, escuro ou seguir o sistema.</p>
              <TemaControl className='mt-4' expandir />
            </Surface>
          ) : null}

          {secao === 'alertas' ? (
            <Surface className='p-6'>
              <p className='text-body-medium text-text-primary'>Alertas de preço</p>
              <p className='mt-0.5 text-caption-1-regular text-text-tertiary'>Escolha como avisar quando os preços mudarem.</p>

              <SegmentedControl
                className='mt-3'
                expandir
                rotulo='Formato do alerta de preço'
                valor={modoAlerta}
                onChange={mudarModoAlerta}
                opcoes={[
                  { valor: 'modal', rotulo: 'Modal' },
                  { valor: 'toast', rotulo: 'Toast' },
                ]}
              />
              <p className='mt-2 text-caption-1-regular text-text-tertiary'>
                {modoAlerta === 'modal'
                  ? 'O resumo abre sozinho a cada mudança.'
                  : 'Um aviso aparece; toque nele para abrir o resumo.'}
              </p>

              <div className='mt-4 border-t border-separator-border pt-3'>
                <div className='flex items-center justify-between gap-2'>
                  <p className='text-caption-1-semibold text-text-secondary'>Silenciar por</p>
                  {silencio > Date.now() ? (
                    <span className='rounded-full bg-background-tertiary-default px-2 py-0.5 text-caption-1-regular text-text-tertiary'>
                      Até {new Date(silencio).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  ) : null}
                </div>

                <div className='mt-2 flex flex-wrap gap-2'>
                  {DURACOES_SILENCIO.map((d) => (
                    <Button key={d.rotulo} variant='secondary' size='small' onClick={() => silenciar(d.ms, d.rotulo)}>
                      {d.rotulo}
                    </Button>
                  ))}
                  {silencio > Date.now() ? (
                    <Button variant='ghost' size='small' onClick={reativar}>Reativar</Button>
                  ) : null}
                </div>

                <p className='mt-2 text-caption-1-regular text-text-tertiary'>
                  O silêncio vale só nesta sessão do navegador. A preferência de Modal/Toast fica neste aparelho.
                </p>
              </div>
            </Surface>
          ) : null}

          {secao === 'sessao' ? (
            <Surface className='flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between'>
              <div>
                <p className='text-body-medium text-text-primary'>Sessão</p>
                <p className='text-body-2-regular text-text-tertiary'>Encerrar a conta neste aparelho.</p>
              </div>
              <Button variant='secondary' leadingIcon={Logout3Linear} onClick={sair} disabled={saindo}>
                {saindo ? <><Spinner className='me-1.5' /> Saindo…</> : 'Sair'}
              </Button>
            </Surface>
          ) : null}
        </div>
      </div>
    </div>
  );
}
