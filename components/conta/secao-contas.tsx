'use client';

import { useRef, useState } from 'react';
import { AddCircleLinear } from 'solar-icon-set';
import { LIMITE_CONTAS, useContas } from '@/lib/contas';
import { Button } from '@/components/base/buttons/button';
import { Surface } from '@/components/ui/surface';
import { LinhaConta } from '@/components/auth/lista-contas';
import { FormAdicionarConta } from '@/components/auth/form-adicionar-conta';

export function SecaoContas() {
  const { contas, ativa, trocar: trocarContaSalva } = useContas();
  const email = contas.find((c) => c.uid === ativa)?.email ?? '';
  const trocandoRef = useRef(false);
  const [trocandoConta, setTrocandoConta] = useState<string | null>(null);
  const [adicionando, setAdicionando] = useState(false);
  const [formOcupado, setFormOcupado] = useState(false);
  const [resetForm, setResetForm] = useState(0);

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

  return (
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
          <FormAdicionarConta
            comTitulo
            resetKey={resetForm}
            bloqueado={!!trocandoConta}
            ocupado={formOcupado}
            onOcupado={setFormOcupado}
            aoEntrar={cancelarAdicionar}
            onCancelar={cancelarAdicionar}
          />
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
  );
}
