'use client';

import { useCallback, useEffect, useState } from 'react';
import { ShieldKeyholeLinear } from 'solar-icon-set';
import { Button } from '@/components/base/buttons/button';
import { Dialog } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Surface } from '@/components/ui/surface';
import { useToast } from '@/components/ui/toast';
import { RecoveryCodes } from '@/components/auth/RecoveryCodes';
import {
  codesAlreadyExist,
  generateRecoveryCodes,
  listFactors,
  regenerateRecoveryCodes,
  removeRecoveryCodes,
  removeFactor,
  recoveryStatus,
  type TotpFactor,
  type RecoveryStatus,
} from '@/lib/mfa';
import { fmtInstantDate } from '@/lib/format';
import { TotpDialog } from '@/components/auth/TotpDialog';
import { cx } from '@/utils/cx';
import { ErrorAlert } from '@/components/ui/error-alert';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

export function TotpSecurity({ className }: { className?: string }) {
  const { show } = useToast();
  const [factors, setFatores] = useState<TotpFactor[]>([]);
  const [recovery, setRecuperacao] = useState<RecoveryStatus | null>(null);
  const [loading, setCarregando] = useState(true);
  const [loaded, setCarregado] = useState(false);
  const [error, setErro] = useState('');
  const [dialogOpen, setDialogAberto] = useState(false);
  const [removeTarget, setRemoverAlvo] = useState<TotpFactor | null>(null);
  const [removing, setRemovendo] = useState(false);
  const [generateOpen, setGerarAberto] = useState(false);
  const [generating, setGerando] = useState(false);
  const [codes, setCodigos] = useState<string[]>([]);
  const [showCodes, setMostrarCodigos] = useState(false);

  const load = useCallback(async () => {
    try {
      const [list, status] = await Promise.all([listFactors(), recoveryStatus()]);
      setFatores(list);
      setRecuperacao(status);
      setErro('');
      setCarregado(true);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível carregar o segundo fator.');
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function confirmRemoval() {
    if (!removeTarget || removing) return;
    setRemovendo(true);
    try {
      if (recovery?.situation === 'ok') {
        await removeRecoveryCodes();
      }
      await removeFactor(removeTarget.id);
      setRemoverAlvo(null);
      show('Autenticador removido. O próximo login não pedirá código.', 'sucesso');
      await load();
    } catch (e) {
      show(e instanceof Error ? e.message : 'Não foi possível remover o autenticador.', 'erro');
    } finally {
      setRemovendo(false);
    }
  }

  async function generateCodes() {
    if (generating) return;
    setGerando(true);
    try {
      let list: string[];
      if (recovery?.situation === 'ok') {
        list = await regenerateRecoveryCodes();
      } else {
        try {
          list = await generateRecoveryCodes();
        } catch (e) {
          // Já existe um conjunto: substitui só depois da confirmação do usuário.
          if (!codesAlreadyExist(e)) throw e;
          list = await regenerateRecoveryCodes();
        }
      }
      setCodigos(list);
      setGerarAberto(false);
      setMostrarCodigos(true);
      await load();
    } catch (e) {
      show(e instanceof Error ? e.message : 'Não foi possível gerar os códigos.', 'erro');
    } finally {
      setGerando(false);
    }
  }

  return (
    <Surface className={cx('p-4', className)}>
      <div className='flex items-start justify-between gap-3'>
        <div className='flex min-w-0 items-start gap-2.5'>
          <ShieldKeyholeLinear size={20} className='mt-0.5 shrink-0 text-text-tertiary' aria-hidden />
          <div className='min-w-0'>
            <p className='text-body-medium text-text-primary'>Segundo fator</p>
            <p className='mt-0.5 text-caption-1-regular text-text-tertiary'>
              Um código de 6 dígitos do app autenticador em cada login.
            </p>
          </div>
        </div>
        <span className='shrink-0 rounded-full bg-background-tertiary-default px-2 py-0.5 text-caption-1-regular text-text-secondary'>
          {loading ? '...' : loaded ? (factors.length ? 'Ativado' : 'Desativado') : 'Indisponível'}
        </span>
      </div>

      {loading ? (
        <div className='mt-4 space-y-2'>
          <Skeleton className='h-10 w-full rounded-xl' />
          <Skeleton className='h-10 w-40 rounded-xl' />
        </div>
      ) : (
        <>
          {error && <ErrorAlert className='mt-3'>{error}</ErrorAlert>}

          {factors.length === 0 ? (
            loaded ? (
              <Button onClick={() => setDialogAberto(true)} className='mt-4'>
                Ativar autenticador
              </Button>
            ) : (
              <Button variant='secondary' onClick={load} className='mt-4'>
                Tentar de novo
              </Button>
            )
          ) : (
            <>
              <ul className='mt-4 flex flex-col gap-2'>
                {factors.map((factor) => (
                  <li key={factor.id} className='flex items-center justify-between gap-3 rounded-xl border border-separator-border px-3 py-2.5'>
                    <div className='min-w-0'>
                      <p className='truncate text-body-2-medium text-text-primary'>{factor.name}</p>
                      <p className='mt-0.5 text-caption-1-regular text-text-tertiary'>
                        Criado em {fmtInstantDate(factor.createdAt)}
                        {factor.updatedAt ? ` · Atualizado em ${fmtInstantDate(factor.updatedAt)}` : ''}
                      </p>
                    </div>
                    <Button variant='ghost' size='small' onClick={() => setRemoverAlvo(factor)}>
                      Remover
                    </Button>
                  </li>
                ))}
              </ul>

              <div className='mt-4 rounded-xl border border-separator-border p-3'>
                <p className='text-caption-1-semibold text-text-secondary'>Códigos de recuperação</p>
                <p className='mt-1 text-caption-1-regular text-text-tertiary'>
                  {recovery?.situation === 'ok'
                    ? `${recovery.remainingItems} de ${recovery.total} ainda disponíveis.`
                    : recovery?.situation === 'sem_codigos'
                      ? 'Nenhum código gerado ainda.'
                      : recovery?.situation === 'indisponivel'
                        ? 'Indisponíveis neste projeto. Se perder o app, remova o fator pelo dashboard do Supabase.'
                        : 'Não foi possível consultar os códigos agora.'}
                </p>
                {(recovery?.situation === 'ok' || recovery?.situation === 'sem_codigos') && (
                  <Button variant='secondary' size='small' onClick={() => setGerarAberto(true)} className='mt-2'>
                    {recovery.situation === 'sem_codigos' ? 'Gerar códigos' : 'Gerar novos códigos'}
                  </Button>
                )}
                {recovery?.situation === 'erro' && (
                  <Button variant='secondary' size='small' onClick={load} className='mt-2'>
                    Tentar de novo
                  </Button>
                )}
              </div>
            </>
          )}

          <p className='mt-3 text-caption-1-regular text-text-tertiary'>
            Guarde o app e os códigos em lugares que você não perde. Sem eles, só o dashboard do Supabase recupera o acesso.
          </p>
        </>
      )}

      <TotpDialog
        isOpen={dialogOpen}
        onClose={() => {
          setDialogAberto(false);
          load();
        }}
        onActivated={async () => {
          setDialogAberto(false);
          show('Segundo fator ativado.', 'sucesso');
          await load();
        }}
      />

      <ConfirmDialog
        isOpen={!!removeTarget}
        title='Remover o segundo fator?'
        description='O autenticador e os códigos de recuperação serão removidos. Os próximos logins vão pedir apenas a senha ou o passkey.'
        actionLabel='Remover'
        loadingLabel='Removendo…'
        loading={removing}
        onConfirm={confirmRemoval}
        onClose={() => setRemoverAlvo(null)}
      />

      <ConfirmDialog
        isOpen={generateOpen}
        title={recovery?.situation === 'sem_codigos' ? 'Gerar códigos de recuperação?' : 'Gerar novos códigos?'}
        description='Se já existir um conjunto, ele deixa de funcionar na hora. Os novos códigos aparecem uma única vez.'
        actionLabel='Gerar'
        loadingLabel='Gerando…'
        variant='primary'
        loading={generating}
        onConfirm={generateCodes}
        onClose={() => setGerarAberto(false)}
      />

      <Dialog
        isOpen={showCodes}
        onClose={() => {}}
        allowClose={false}
        title='Códigos de recuperação'
      >
        <RecoveryCodes
          codes={codes}
          onDone={() => {
            setMostrarCodigos(false);
            setCodigos([]);
            show('Códigos gerados. Guarde-os em local seguro.', 'sucesso');
          }}
        />
      </Dialog>
    </Surface>
  );
}
