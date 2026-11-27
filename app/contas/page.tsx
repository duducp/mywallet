'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AddCircleLinear, Logout3Linear } from 'solar-icon-set';
import { supabase } from '@/lib/supabase';
import { limparSessaoLocal } from '@/lib/cache';
import { LIMITE_CONTAS, useContas } from '@/lib/contas';
import { useSessao } from '@/lib/useSessao';
import { FormAcesso } from '@/components/FormAcesso';
import { Button } from '@/components/base/buttons/button';
import { PageHeader } from '@/components/ui/page-header';
import { Surface } from '@/components/ui/surface';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';

export default function Contas() {
  const router = useRouter();
  const pronto = useSessao();
  const { contas, ativa, trocar, remover } = useContas();
  const { mostrar } = useToast();
  const [adicionando, setAdicionando] = useState(false);
  const [trocando, setTrocando] = useState<string | null>(null);
  const [saindo, setSaindo] = useState(false);
  const [formOcupado, setFormOcupado] = useState(false);
  const trocandoRef = useRef(false);

  const email = contas.find((c) => c.uid === ativa)?.email ?? '';
  const outras = contas.filter((c) => c.uid !== ativa);
  const limiteAtingido = contas.length >= LIMITE_CONTAS;
  const ocupado = trocando !== null || saindo || formOcupado;

  useEffect(() => {
    if (!pronto) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('adicionar') !== '1') return;
    router.replace('/contas');
    if (contas.length < LIMITE_CONTAS) setAdicionando(true);
  }, [pronto, contas.length, router]);

  function voltar() {
    if (window.history.length > 1) router.back();
    else router.replace('/');
  }

  async function trocarConta(uid: string) {
    if (trocandoRef.current || ocupado) return;
    trocandoRef.current = true;
    setTrocando(uid);
    try {
      await trocar(uid);
    } finally {
      trocandoRef.current = false;
      setTrocando(null);
    }
  }

  async function sairAtiva() {
    if (ocupado) return;
    setSaindo(true);
    limparSessaoLocal();
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        mostrar('Não foi possível encerrar a sessão. Tente de novo.', 'erro');
        return;
      }
      router.replace('/');
    } catch {
      mostrar('Sem conexão. Tente de novo quando a internet voltar.', 'erro');
    } finally {
      setSaindo(false);
    }
  }

  if (!pronto) return null;

  return (
    <div className='w-full pb-4'>
      <PageHeader
        titulo='Contas'
        subtitulo='Gerencie as contas neste navegador'
        voltar
        onVoltar={voltar}
        privacidade={false}
      />

      <div className='flex flex-col gap-4'>
        <Surface className='p-6'>
          <h2 className='text-caption-1-semibold uppercase tracking-[0.12em] text-text-tertiary'>Conta atual</h2>
          <div className='mt-3 flex items-center gap-3'>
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
          <Button
            variant='secondary'
            leadingIcon={Logout3Linear}
            onClick={sairAtiva}
            disabled={ocupado}
            className='mt-4 w-full sm:w-auto'
          >
            {saindo ? <><Spinner className='me-1.5' /> Saindo…</> : 'Sair desta conta'}
          </Button>
          <p className='mt-2 text-caption-1-regular text-text-tertiary'>
            Encerra a sessão neste navegador. As outras contas salvas continuam disponíveis no login.
          </p>
        </Surface>

        <Surface className='p-6'>
          <h2 className='text-body-medium text-text-primary'>Outras contas</h2>
          <p className='mt-0.5 text-caption-1-regular text-text-tertiary'>
            Troque sem digitar a senha de novo.
          </p>

          {outras.length === 0 ? (
            <p className='mt-4 text-body-2-regular text-text-tertiary'>
              Nenhuma outra conta salva neste navegador.
            </p>
          ) : (
            <ul aria-label='Outras contas' className='mt-4 flex flex-col divide-y divide-separator-border'>
              {outras.map((conta) => (
                <li key={conta.uid} className='flex items-center gap-3 py-3'>
                  <span className='grid size-9 shrink-0 place-items-center rounded-full bg-background-tertiary-default text-caption-1-semibold text-text-primary'>
                    {(conta.email[0] ?? '?').toUpperCase()}
                  </span>
                  <div className='min-w-0 flex-1'>
                    <p className='truncate text-body-2-medium text-text-primary' title={conta.email}>
                      {conta.email}
                    </p>
                    <p className='text-caption-1-regular text-text-tertiary'>Salva neste navegador</p>
                  </div>
                  <div className='flex shrink-0 items-center gap-1'>
                    <Button
                      size='small'
                      variant='secondary'
                      onClick={() => trocarConta(conta.uid)}
                      disabled={ocupado}
                      aria-busy={trocando === conta.uid}
                      aria-label={`Trocar para ${conta.email}`}
                    >
                      {trocando === conta.uid ? <><Spinner className='me-1.5' /> Trocando</> : 'Trocar'}
                    </Button>
                    <Button
                      size='small'
                      variant='ghost'
                      leadingIcon={Logout3Linear}
                      onClick={() => remover(conta.uid)}
                      disabled={ocupado}
                      aria-label={`Sair de ${conta.email} neste navegador`}
                    >
                      Sair
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <p className='mt-4 text-caption-1-regular text-text-tertiary'>
            “Sair” de outra conta apenas esquece os tokens neste navegador; não desconecta outros aparelhos.
          </p>
        </Surface>

        {adicionando ? (
          <Surface className='p-6'>
            <h2 className='text-title-3-semibold text-text-primary'>Adicionar conta</h2>
            <p className='mt-1 text-body-2-regular text-text-secondary'>
              Entre com outra conta. A conta atual continua salva.
            </p>
            <div className='mt-5'>
              <FormAcesso
                modo='adicionar'
                aoEntrar={() => { setFormOcupado(false); setAdicionando(false); }}
                bloqueado={trocando !== null || saindo}
                onOcupado={setFormOcupado}
              />
            </div>
            <Button
              variant='ghost'
              onClick={() => setAdicionando(false)}
              disabled={formOcupado}
              className='mt-4 w-full'
            >
              Cancelar
            </Button>
          </Surface>
        ) : (
          <>
            <Button
              variant='secondary'
              leadingIcon={AddCircleLinear}
              onClick={() => setAdicionando(true)}
              disabled={limiteAtingido || ocupado}
              className='w-full'
            >
              Adicionar conta
            </Button>
            {limiteAtingido ? (
              <p role='status' className='text-center text-caption-1-regular text-text-tertiary'>
                Limite de {LIMITE_CONTAS} contas. Saia de uma para adicionar outra.
              </p>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
