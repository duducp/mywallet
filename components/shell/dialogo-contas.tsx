'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AddCircleLinear, UserCircleLinear } from 'solar-icon-set';
import { useContas } from '@/lib/contas';
import { Button } from '@/components/base/buttons/button';
import { Dialog } from '@/components/ui/dialog';
import { LinhaConta } from '@/components/auth/lista-contas';
import { FormAdicionarConta } from '@/components/auth/form-adicionar-conta';

/** Diálogo “Contas”: troca instantânea, Minha conta e adicionar conta inline. */
export function DialogoContas({ aberto, onFechar, uid, trocandoConta, onTrocarPara }: {
  aberto: boolean;
  onFechar: () => void;
  uid: string;
  trocandoConta: string | null;
  onTrocarPara: (uid: string) => void;
}) {
  const router = useRouter();
  const { contas } = useContas();
  const [adicionando, setAdicionando] = useState(false);
  const [formOcupado, setFormOcupado] = useState(false);
  const [resetForm, setResetForm] = useState(0);

  // Fechar o diálogo descarta o formulário de adicionar conta.
  useEffect(() => {
    if (!aberto) {
      setAdicionando(false);
      setFormOcupado(false);
      setResetForm((n) => n + 1);
    }
  }, [aberto]);

  return (
    <Dialog
      aberto={aberto}
      onFechar={onFechar}
      titulo={adicionando ? 'Adicionar conta' : 'Contas'}
      permiteFechar={!formOcupado}
    >
      {adicionando ? (
        <FormAdicionarConta
          resetKey={resetForm}
          bloqueado={!!trocandoConta}
          ocupado={formOcupado}
          onOcupado={setFormOcupado}
          aoEntrar={onFechar}
          onCancelar={() => setAdicionando(false)}
          rotuloCancelar='Voltar'
        />
      ) : (
        <>
          <p className='mt-1 text-body-2-regular text-text-secondary'>
            Troque de conta sem digitar a senha de novo.
          </p>
          {contas.length === 0 ? (
            <p className='mt-4 text-body-2-regular text-text-tertiary'>
              Nenhuma conta salva neste navegador ainda.
            </p>
          ) : null}
          <ul className='mt-4 flex flex-col gap-2'>
            {contas.map((conta) => (
              <li key={conta.uid}>
                <LinhaConta
                  email={conta.email}
                  atual={conta.uid === uid}
                  carregando={trocandoConta === conta.uid}
                  ocupado={!!trocandoConta}
                  onSelecionar={() => onTrocarPara(conta.uid)}
                />
              </li>
            ))}
          </ul>
          <p className='mt-3 text-caption-1-regular text-text-tertiary'>
            Clique duas vezes no seu nome na barra lateral para alternar entre as contas.
          </p>
          <div className='mt-4 flex flex-col gap-2'>
            <Button
              variant='secondary'
              className='w-full'
              leadingIcon={UserCircleLinear}
              disabled={!!trocandoConta}
              onClick={() => { onFechar(); router.push('/conta'); }}
            >
              Minha conta
            </Button>
            <Button
              variant='secondary'
              className='w-full'
              leadingIcon={AddCircleLinear}
              disabled={!!trocandoConta}
              onClick={() => setAdicionando(true)}
            >
              Adicionar conta
            </Button>
          </div>
        </>
      )}
    </Dialog>
  );
}
