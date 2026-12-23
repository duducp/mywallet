'use client';

import { useCallback, useEffect, useState } from 'react';
import { KeySquareLinear } from 'solar-icon-set';
import { Button } from '@/components/base/buttons/button';
import { Input } from '@/components/base/input/input';
import { Dialog } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Surface } from '@/components/ui/surface';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import {
  cancelledError,
  listPasskeys,
  registerPasskey,
  removePasskey,
  renamePasskey,
  supportsPasskey,
  type Passkey,
} from '@/lib/passkeys';
import { fmtInstantDate } from '@/lib/format';
import { cx } from '@/utils/cx';
import { ErrorAlert } from '@/components/ui/error-alert';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

export function PasskeySecurity({ className }: { className?: string }) {
  const { show } = useToast();
  const [passkeys, setPasskeys] = useState<Passkey[]>([]);
  const [loading, setCarregando] = useState(true);
  const [loaded, setCarregado] = useState(false);
  const [updating, setAtualizando] = useState(false);
  const [supported, setSuportado] = useState(false);
  const [error, setErro] = useState('');
  const [adding, setAdicionando] = useState(false);
  const [renameTarget, setRenomearAlvo] = useState<Passkey | null>(null);
  const [name, setNome] = useState('');
  const [savingName, setSalvandoNome] = useState(false);
  const [removeTarget, setRemoverAlvo] = useState<Passkey | null>(null);
  const [removing, setRemovendo] = useState(false);

  const load = useCallback(async () => {
    setAtualizando(true);
    try {
      setPasskeys(await listPasskeys());
      setErro('');
      setCarregado(true);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível carregar as passkeys.');
    } finally {
      setCarregando(false);
      setAtualizando(false);
    }
  }, []);

  useEffect(() => {
    setSuportado(supportsPasskey());
    load();
  }, [load]);

  async function add() {
    if (adding) return;
    setAdicionando(true);
    try {
      await registerPasskey();
      show('Passkey adicionada.', 'sucesso');
      await load();
    } catch (e) {
      if (cancelledError(e)) {
        show('Cadastro de passkey cancelado.', 'info');
      } else {
        setErro(e instanceof Error ? e.message : 'Não foi possível adicionar a passkey.');
      }
    } finally {
      setAdicionando(false);
    }
  }

  function openRename(passkey: Passkey) {
    setRenomearAlvo(passkey);
    setNome(passkey.name);
  }

  async function saveName(e: React.FormEvent) {
    e.preventDefault();
    if (!renameTarget || savingName) return;
    setSalvandoNome(true);
    try {
      await renamePasskey(renameTarget.id, name);
      setRenomearAlvo(null);
      show('Passkey renomeada.', 'sucesso');
      await load();
    } catch (error) {
      show(error instanceof Error ? error.message : 'Não foi possível renomear.', 'erro');
    } finally {
      setSalvandoNome(false);
    }
  }

  async function confirmRemoval() {
    if (!removeTarget || removing) return;
    setRemovendo(true);
    try {
      await removePasskey(removeTarget.id);
      setRemoverAlvo(null);
      show('Passkey removida.', 'sucesso');
      await load();
    } catch (e) {
      show(e instanceof Error ? e.message : 'Não foi possível remover a passkey.', 'erro');
    } finally {
      setRemovendo(false);
    }
  }

  return (
    <Surface className={cx('p-4', className)}>
      <div className='flex items-start justify-between gap-3'>
        <div className='flex min-w-0 items-start gap-2.5'>
          <KeySquareLinear size={20} className='mt-0.5 shrink-0 text-text-tertiary' aria-hidden />
          <div className='min-w-0'>
            <p className='text-body-medium text-text-primary'>Passkeys</p>
            <p className='mt-0.5 text-caption-1-regular text-text-tertiary'>
              Entre sem senha usando biometria, PIN ou chave de segurança.
            </p>
          </div>
        </div>
        <span
          aria-label={loaded ? `${passkeys.length} passkeys cadastradas` : 'Passkeys indisponíveis'}
          className='shrink-0 rounded-full bg-background-tertiary-default px-2 py-0.5 text-caption-1-regular text-text-secondary'
        >
          {loading ? '...' : loaded ? passkeys.length : 'Indisponível'}
        </span>
      </div>

      {loading ? (
        <div className='mt-4 space-y-2'>
          <Skeleton className='h-12 w-full rounded-xl' />
          <Skeleton className='h-10 w-40 rounded-xl' />
        </div>
      ) : (
        <>
          {!supported && (
            <div className='mt-3 rounded-lg bg-background-tertiary-default px-3 py-2 text-body-2-regular text-text-secondary'>
              Este navegador não oferece suporte a passkeys.
            </div>
          )}

          {error && (
            <ErrorAlert className='mt-3'>
              {error}
            </ErrorAlert>
          )}

          {passkeys.length > 0 ? (
            <ul className='mt-4 flex flex-col gap-2'>
              {passkeys.map((passkey) => (
                <li key={passkey.id} className='rounded-xl border border-separator-border px-3 py-2.5'>
                  <div className='flex items-start justify-between gap-3'>
                    <div className='min-w-0'>
                      <p className='truncate text-body-2-medium text-text-primary'>{passkey.name}</p>
                      <p className='mt-0.5 text-caption-1-regular text-text-tertiary'>
                        Criada em {fmtInstantDate(passkey.createdOn)}
                        {passkey.lastUsedAt ? ` · Último uso em ${fmtInstantDate(passkey.lastUsedAt)}` : ' · Ainda não usada'}
                      </p>
                    </div>
                  </div>
                  <div className='mt-2 flex gap-2'>
                    <Button
                      variant='secondary'
                      size='small'
                      onClick={() => openRename(passkey)}
                      aria-label={`Renomear ${passkey.name}`}
                    >
                      Renomear
                    </Button>
                    <Button
                      variant='ghost'
                      size='small'
                      onClick={() => setRemoverAlvo(passkey)}
                      aria-label={`Remover ${passkey.name}`}
                    >
                      Remover
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : error ? null : loaded ? (
            <p className='mt-4 text-body-2-regular text-text-tertiary'>
              Nenhuma passkey cadastrada. Você continua entrando com e-mail e senha.
            </p>
          ) : null}

          {error && (
            <Button variant='secondary' size='small' onClick={load} disabled={updating} className='mt-4'>
              {updating ? (
                <>
                  <Spinner className='me-1.5' /> Tentando…
                </>
              ) : (
                'Tentar de novo'
              )}
            </Button>
          )}

          <Button onClick={add} disabled={!supported || adding} className='mt-4'>
            {adding ? (
              <>
                <Spinner className='me-1.5' /> Adicionando…
              </>
            ) : (
              'Adicionar passkey'
            )}
          </Button>
        </>
      )}

      <Dialog
        isOpen={!!renameTarget}
        onClose={() => {
          if (!savingName) setRenomearAlvo(null);
        }}
        title='Renomear passkey'
      >
        <form onSubmit={saveName} className='mt-4 flex flex-col gap-4'>
          <Input
            label='Nome'
            value={name}
            onChange={setNome}
            maxLength={120}
            placeholder='Ex.: MacBook do trabalho'
            autoFocus
          />
          <div className='flex gap-2'>
            <Button type='button' variant='secondary' className='flex-1' onClick={() => setRenomearAlvo(null)} disabled={savingName}>
              Cancelar
            </Button>
            <Button type='submit' className='flex-1' disabled={savingName || !name.trim()}>
              {savingName ? (
                <>
                  <Spinner className='me-1.5' /> Salvando…
                </>
              ) : (
                'Salvar'
              )}
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        isOpen={!!removeTarget}
        title='Remover passkey?'
        description={`“${removeTarget?.name}” deixa de entrar nesta conta. Se for a única forma de login sem senha, você ainda pode usar e-mail e senha.`}
        actionLabel='Remover'
        loadingLabel='Removendo…'
        loading={removing}
        onConfirm={confirmRemoval}
        onClose={() => setRemoverAlvo(null)}
      />
    </Surface>
  );
}
