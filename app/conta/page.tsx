'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AddCircleLinear,
  BellLinear,
  LockKeyholeLinear,
  Logout3Linear,
  PaletteLinear,
  UserCircleLinear,
  UsersGroupTwoRoundedLinear,
} from 'solar-icon-set';
import { cx } from '@/utils/cx';
import { criarClienteVerificacao, supabase } from '@/lib/supabase';
import { limparSessaoLocal } from '@/lib/cache';
import { useSessao } from '@/lib/useSessao';
import { LIMITE_CONTAS, destinoAposSair, useContas } from '@/lib/contas';
import { lerMeuPerfil } from '@/lib/usuarios';
import { Button } from '@/components/base/buttons/button';
import { LinkButton } from '@/components/base/buttons/link-button';
import { Input } from '@/components/base/input/input';
import { FormAcesso } from '@/components/FormAcesso';
import { PageHeader } from '@/components/ui/page-header';
import { Surface } from '@/components/ui/surface';
import { LinhaConta } from '@/components/ui/lista-contas';
import { Dialog } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { TemaControl } from '@/components/ui/tema-control';
import { DensidadeControl } from '@/components/ui/densidade-control';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { SegurancaTotp } from '@/components/SegurancaTotp';
import { SegurancaPasskeys } from '@/components/SegurancaPasskeys';
import { useToast } from '@/components/ui/toast';
import { useShell } from '@/components/ui/shell-context';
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
  const { mostrar } = useToast();
  const { admin } = useShell();
  const { contas, ativa, trocar: trocarContaSalva } = useContas();
  const email = contas.find((c) => c.uid === ativa)?.email ?? '';
  const secoes = admin ? SECOES : SECOES.filter((s) => s.id !== 'admin');
  const atualRef = useRef<HTMLInputElement>(null);
  const novaRef = useRef<HTMLInputElement>(null);
  const confRef = useRef<HTMLInputElement>(null);
  const trocandoRef = useRef(false);
  const [aviso, setAviso] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [saindo, setSaindo] = useState(false);
  const [trocandoConta, setTrocandoConta] = useState<string | null>(null);
  const [adicionando, setAdicionando] = useState(false);
  const [formOcupado, setFormOcupado] = useState(false);
  const [resetForm, setResetForm] = useState(0);
  const [modoAlerta, setModoAlerta] = useState<ModoAlertaPrecos>('toast');
  const [silencio, setSilencio] = useState(0);
  const [secao, setSecao] = useState<Secao>(() => {
    const salva = secaoDaUrl();
    return salva === 'admin' && !admin ? 'contas' : salva;
  });
  const [nome, setNome] = useState('');
  const [sobrenome, setSobrenome] = useState('');
  const [carregandoPerfil, setCarregandoPerfil] = useState(true);
  const [salvandoPerfil, setSalvandoPerfil] = useState(false);
  const [mostrarSenhas, setMostrarSenhas] = useState(false);
  const [sairTudoAberto, setSairTudoAberto] = useState(false);
  const [saindoTudo, setSaindoTudo] = useState(false);
  const tabsRef = useRef<(HTMLButtonElement | null)[]>([]);

  function mudarSecao(id: Secao) {
    setSecao(id);
    setAviso('');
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

  // Limpa o silêncio quando o prazo vence, sem depender de um novo clique.
  useEffect(() => {
    if (!silencio) return;
    const restante = silencio - Date.now();
    if (restante <= 0) { setSilencio(0); return; }
    const timer = window.setTimeout(() => setSilencio(0), restante);
    return () => window.clearTimeout(timer);
  }, [silencio]);

  useEffect(() => {
    setModoAlerta(lerModoAlerta());
    setSilencio(silenciadoAte());
  }, []);

  useEffect(() => {
    if (!pronto || !ativa) return;
    let vivo = true;
    lerMeuPerfil(ativa, email)
      .then((perfil) => {
        if (!vivo) return;
        setNome(perfil.nome);
        setSobrenome(perfil.sobrenome);
      })
      .catch(() => {})
      .finally(() => { if (vivo) setCarregandoPerfil(false); });
    return () => { vivo = false; };
  }, [pronto, ativa, email]);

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
    // Confere a senha num cliente descartável: `signInWithPassword` no cliente
    // principal substituiria a sessão AAL2 por uma AAL1 e abriria a tela de 2FA.
    const verificador = criarClienteVerificacao();
    let senhaConfere = false;
    try {
      const { error: eAtual } = await verificador.auth.signInWithPassword({ email, password: atual });
      senhaConfere = !eAtual;
    } finally {
      // Revoga a sessão criada só para a conferência; a sessão atual não muda.
      await verificador.auth.signOut();
    }
    if (!senhaConfere) { setAviso('Senha atual incorreta.'); setSalvando(false); return; }

    const { error } = await supabase.auth.updateUser({ password: nova });
    if (error) { setAviso('Não foi possível alterar: ' + error.message); setSalvando(false); return; }

    // desconecta os outros aparelhos, mantendo este
    await supabase.auth.signOut({ scope: 'others' });
    [atualRef, novaRef, confRef].forEach((r) => { if (r.current) r.current.value = ''; });
    mostrar('Senha alterada. Os outros aparelhos conectados foram desconectados.', 'sucesso');
    setSalvando(false);
  }

  const outras = contas.filter((c) => c.uid !== ativa);
  const limiteAtingido = contas.length >= LIMITE_CONTAS;

  async function trocarConta(uid: string) {
    if (trocandoRef.current || trocandoConta) return;
    trocandoRef.current = true;
    setTrocandoConta(uid);
    try {
      await trocarContaSalva(uid);
    } finally {
      trocandoRef.current = false;
      setTrocandoConta(null);
    }
  }

  function cancelarAdicionar() {
    setAdicionando(false);
    setResetForm((n) => n + 1);
  }

  async function sair() {
    if (saindo) return;
    setSaindo(true);
    const destino = destinoAposSair(contas, ativa);
    try {
      await supabase.auth.signOut();
    } finally {
      limparSessaoLocal();
      router.replace(destino);
    }
  }

  async function sairDeTodos() {
    if (saindoTudo) return;
    setSaindoTudo(true);
    const destino = destinoAposSair(contas, ativa);
    try {
      await supabase.auth.signOut({ scope: 'global' });
    } finally {
      limparSessaoLocal();
      router.replace(destino);
    }
  }

  async function salvarPerfil() {
    const n = nome.trim();
    const s = sobrenome.trim();
    if (n.length < 2 || s.length < 2) {
      mostrar('Preencha nome e sobrenome.', 'erro');
      return;
    }
    if (n.length > 60 || s.length > 60) {
      mostrar('Nome e sobrenome devem ter no máximo 60 caracteres.', 'erro');
      return;
    }
    setSalvandoPerfil(true);
    try {
      const { error } = await supabase.auth.updateUser({ data: { nome: n, sobrenome: s } });
      if (error) {
        mostrar('Não foi possível salvar: ' + error.message, 'erro');
        return;
      }
      setNome(n);
      setSobrenome(s);
      mostrar('Nome atualizado.', 'sucesso');
    } finally {
      setSalvandoPerfil(false);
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
      <PageHeader titulo='Minha conta' subtitulo={email || undefined} />

      <div className='lg:grid lg:grid-cols-[220px_minmax(0,720px)] lg:items-start lg:gap-8'>
        <nav
          role='tablist'
          aria-label='Seções da conta'
          className='-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:sticky lg:top-8 lg:mx-0 lg:mb-0 lg:flex-col lg:gap-1 lg:overflow-visible lg:px-0 lg:pb-0'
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

        <div
          id={`panel-${secao}`}
          role='tabpanel'
          aria-labelledby={`tab-${secao}`}
          tabIndex={0}
          className='outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring'
        >
          {secao === 'contas' ? (
            <Surface className='p-6'>
              <div className='flex items-center gap-3'>
                <span className='grid size-11 shrink-0 place-items-center rounded-full bg-accent-50 text-body-2-semibold text-accent-700 dark:bg-accent-900/60 dark:text-accent-300'>
                  {(email[0] ?? '?').toUpperCase()}
                </span>
                <div className='min-w-0 flex-1'>
                  <p className='truncate text-body-medium text-text-primary' title={email}>
                    {email || 'Conta conectada'}
                  </p>
                  <p className='text-caption-1-regular text-text-tertiary'>Ativa neste navegador</p>
                </div>
                <span className='shrink-0 rounded-full bg-accent-50 px-2 py-0.5 text-caption-1-semibold text-accent-700 dark:bg-accent-900/60 dark:text-accent-300'>
                  Atual
                </span>
              </div>

              <p className='mt-4 text-caption-1-regular text-text-tertiary'>
                {contas.length} de {LIMITE_CONTAS} contas salvas neste navegador.
              </p>

              {outras.length > 0 ? (
                <div className='mt-5'>
                  <p className='text-caption-1-semibold uppercase tracking-[0.12em] text-text-tertiary'>Trocar conta</p>
                  <ul aria-label='Trocar conta' className='mt-2 flex flex-col gap-2'>
                    {outras.map((conta) => (
                      <li key={conta.uid}>
                        <LinhaConta
                          email={conta.email}
                          carregando={trocandoConta === conta.uid}
                          ocupado={!!trocandoConta || formOcupado}
                          descricao='Salva neste navegador'
                          acao={
                            <Button
                              size='small'
                              variant='secondary'
                              onClick={() => trocarConta(conta.uid)}
                              disabled={!!trocandoConta || formOcupado}
                              aria-busy={trocandoConta === conta.uid}
                              aria-label={`Trocar para ${conta.email}`}
                            >
                              Trocar
                            </Button>
                          }
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <div className='mt-5 border-t border-separator-border pt-4'>
                {adicionando ? (
                  <>
                    <p className='text-title-3-semibold text-text-primary'>Adicionar conta</p>
                    <p className='mt-1 text-body-2-regular text-text-secondary'>
                      Entre com outra conta. A conta atual continua salva.
                    </p>
                    <div className='mt-4'>
                      <FormAcesso
                        modo='adicionar'
                        resetKey={resetForm}
                        bloqueado={!!trocandoConta}
                        onOcupado={setFormOcupado}
                        aoEntrar={cancelarAdicionar}
                      />
                    </div>
                    <Button
                      variant='ghost'
                      className='mt-4 w-full'
                      disabled={formOcupado}
                      onClick={cancelarAdicionar}
                    >
                      Cancelar
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      variant='secondary'
                      leadingIcon={AddCircleLinear}
                      onClick={() => setAdicionando(true)}
                      disabled={limiteAtingido || !!trocandoConta}
                      className='w-full'
                    >
                      Adicionar conta
                    </Button>
                    {limiteAtingido ? (
                      <p role='status' className='mt-2 text-center text-caption-1-regular text-text-tertiary'>
                        Limite de {LIMITE_CONTAS} contas. Saia de uma para adicionar outra.
                      </p>
                    ) : null}
                  </>
                )}
              </div>
            </Surface>
          ) : null}

          {secao === 'perfil' ? (
            <Surface className='p-6'>
              <h2 className='text-title-3-semibold text-text-primary'>Perfil</h2>
              <p className='mt-1 text-body-2-regular text-text-tertiary'>
                Seu nome aparece na administração de usuários.
              </p>

              {carregandoPerfil ? (
                <div className='mt-5 space-y-3'>
                  <Skeleton className='h-11 w-full rounded-lg' />
                  <Skeleton className='h-11 w-full rounded-lg' />
                </div>
              ) : (
                <div className='mt-5 flex flex-col gap-4'>
                  <Input
                    label='Nome'
                    value={nome}
                    onChange={setNome}
                    autoComplete='given-name'
                    placeholder='Seu nome'
                  />
                  <Input
                    label='Sobrenome'
                    value={sobrenome}
                    onChange={setSobrenome}
                    autoComplete='family-name'
                    placeholder='Seu sobrenome'
                  />
                  <Button onClick={salvarPerfil} disabled={salvandoPerfil} className='w-full sm:w-auto'>
                    {salvandoPerfil ? <><Spinner className='me-1.5' /> Salvando</> : 'Salvar nome'}
                  </Button>
                </div>
              )}
            </Surface>
          ) : null}

          {secao === 'senha' ? (
            <>
              <SegurancaTotp />
              <SegurancaPasskeys className='mt-4' />

              <Surface className='mt-4 p-6'>
                <h2 className='text-title-3-semibold text-text-primary'>Trocar senha</h2>
                <p className='mt-1 text-body-2-regular text-text-tertiary'>Os outros aparelhos conectados serão desconectados.</p>

                <div className='mt-4 flex items-center justify-between gap-3'>
                  <p className='text-caption-1-regular text-text-tertiary'>Mínimo de 8 caracteres.</p>
                  <LinkButton
                    variant='secondary'
                    size='small'
                    onClick={() => setMostrarSenhas((v) => !v)}
                    className='bg-transparent hover:bg-transparent'
                  >
                    {mostrarSenhas ? 'Ocultar senhas' : 'Mostrar senhas'}
                  </LinkButton>
                </div>

                <div className='mt-3 flex flex-col gap-4'>
                  <Input ref={atualRef} label='Senha atual' type={mostrarSenhas ? 'text' : 'password'} autoComplete='current-password' placeholder='Sua senha atual' />
                  <Input ref={novaRef} label='Nova senha' type={mostrarSenhas ? 'text' : 'password'} autoComplete='new-password' placeholder='Mínimo 8 caracteres' />
                  <Input ref={confRef} label='Repita a nova senha' type={mostrarSenhas ? 'text' : 'password'} autoComplete='new-password' placeholder='Repita a senha' />
                </div>

                {aviso && <div role='alert' className='mt-4 rounded-xl border border-border-error-default/40 bg-background-tertiary-error px-3 py-2 text-body-2-regular text-text-error-primary'>{aviso}</div>}

                <Button onClick={trocar} disabled={salvando} className='mt-5 w-full'>
                  {salvando ? <><Spinner className='me-1.5' /> Salvando</> : 'Alterar senha'}
                </Button>
              </Surface>
            </>
          ) : null}

          {secao === 'aparencia' ? (
            <Surface className='p-6'>
              <p className='text-body-medium text-text-primary'>Aparência</p>
              <p className='mt-0.5 text-caption-1-regular text-text-tertiary'>Claro, escuro ou seguir o sistema.</p>
              <TemaControl className='mt-4' expandir />

              <div className='mt-5 border-t border-separator-border pt-5'>
                <p className='text-body-medium text-text-primary'>Densidade do conteúdo</p>
                <p className='mt-0.5 text-caption-1-regular text-text-tertiary'>
                  Ajusta o espaçamento de todas as telas. A tipografia não muda.
                </p>
                <DensidadeControl className='mt-4' expandir />
              </div>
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
            <Surface className='p-6'>
              <div className='flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between'>
                <div>
                  <p className='text-body-medium text-text-primary'>Este aparelho</p>
                  <p className='mt-0.5 text-body-2-regular text-text-tertiary'>Encerrar a conta neste navegador.</p>
                </div>
                <Button variant='secondary' leadingIcon={Logout3Linear} onClick={sair} disabled={saindo}>
                  {saindo ? <><Spinner className='me-1.5' /> Saindo…</> : 'Sair'}
                </Button>
              </div>

              <div className='mt-4 flex flex-col gap-4 border-t border-separator-border pt-4 sm:flex-row sm:items-center sm:justify-between'>
                <div>
                  <p className='text-body-medium text-text-primary'>Todos os aparelhos</p>
                  <p className='mt-0.5 text-body-2-regular text-text-tertiary'>Encerra a sessão em todos os lugares, inclusive aqui.</p>
                </div>
                <Button variant='secondary' leadingIcon={Logout3Linear} onClick={() => setSairTudoAberto(true)} disabled={saindoTudo}>
                  Sair de todos
                </Button>
              </div>
            </Surface>
          ) : null}

          {secao === 'admin' && admin ? (
            <Surface className='flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between'>
              <div className='min-w-0'>
                <p className='text-body-medium text-text-primary'>Administração</p>
                <p className='mt-0.5 text-caption-1-regular text-text-tertiary'>
                  Aprove, rejeite ou revogue o acesso de cadastros.
                </p>
              </div>
              <Button
                variant='secondary'
                leadingIcon={UsersGroupTwoRoundedLinear}
                onClick={() => router.push('/usuarios')}
                className='w-full sm:w-auto'
              >
                Abrir usuários
              </Button>
            </Surface>
          ) : null}
        </div>
      </div>

      <p className='py-7 text-center text-caption-1-regular text-text-tertiary'>
        v{process.env.NEXT_PUBLIC_APP_VERSION} · {process.env.NEXT_PUBLIC_COMMIT}
      </p>

      <Dialog
        aberto={sairTudoAberto}
        onFechar={() => { if (!saindoTudo) setSairTudoAberto(false); }}
        titulo='Sair de todos os aparelhos?'
      >
        <p className='mt-2 text-body-2-regular text-text-tertiary'>
          Você vai precisar entrar de novo em todos os aparelhos, inclusive neste.
        </p>
        <div className='mt-5 flex gap-2'>
          <Button variant='secondary' className='flex-1' onClick={() => setSairTudoAberto(false)} disabled={saindoTudo}>
            Cancelar
          </Button>
          <Button variant='danger' className='flex-1' onClick={sairDeTodos} disabled={saindoTudo}>
            {saindoTudo ? <><Spinner className='me-1.5' /> Saindo…</> : 'Sair de todos'}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
