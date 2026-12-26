'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { signOutAccount, useAccounts } from '@/lib/accounts';
import {
  sanitizeTotpCode,
  confirmTotp,
  listFactors,
  recoveryStatus,
  verifyRecoveryCode,
  type TotpFactor,
  type RecoveryStatus,
} from '@/lib/mfa';
import { Button } from '@/components/base/buttons/button';
import { Input } from '@/components/base/input/input';
import { Surface } from '@/components/ui/surface';
import { AccessScreen } from '@/components/auth/access-screen';
import { LoadingLabel, Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { ErrorAlert } from '@/components/ui/error-alert';

export function TwoFactorCheck({ onVerified }: { onVerified?: () => void }) {
  const router = useRouter();
  const { show } = useToast();
  const { accounts, active } = useAccounts();
  const codeRef = useRef<HTMLInputElement>(null);
  const [factor, setFator] = useState<TotpFactor | null>(null);
  const [recovery, setRecuperacao] = useState<RecoveryStatus | null>(null);
  const [mode, setModo] = useState<'totp' | 'recuperacao'>('totp');
  const [code, setCodigo] = useState('');
  const [notice, setAviso] = useState('');
  const [verifying, setVerificando] = useState(false);
  const [signingOut, setSaindo] = useState(false);
  const [loading, setCarregando] = useState(true);
  const [failed, setFalhou] = useState(false);
  const attempt = useRef(0);

  const load = useCallback(async () => {
    const mine = ++attempt.current;
    setCarregando(true);
    setFalhou(false);
    setAviso('');
    const [factorsResponse, statusRes] = await Promise.allSettled([listFactors(), recoveryStatus()]);
    if (mine !== attempt.current) return;
    if (factorsResponse.status === 'fulfilled') setFator(factorsResponse.value[0] ?? null);
    else setFalhou(true);
    if (statusRes.status === 'fulfilled') setRecuperacao(statusRes.value);
    setCarregando(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    if (verifying) return;
    setAviso('');
    setVerificando(true);
    try {
      if (mode === 'totp') {
        if (!factor) return;
        await confirmTotp(factor.id, code);
      } else {
        await verifyRecoveryCode(code);
        show(
          'Você entrou com um código de recuperação. Remova o autenticador perdido em Conta → Perfil e segurança.',
          'info',
          { duration: 12000 },
        );
      }
      onVerified?.();
    } catch (error) {
      setAviso(error instanceof Error ? error.message : 'Não foi possível verificar o código.');
      setCodigo('');
      codeRef.current?.focus();
    } finally {
      setVerificando(false);
    }
  }

  async function exit() {
    if (signingOut) return;
    setSaindo(true);
    const destination = await signOutAccount(accounts, active);
    router.replace(destination);
  }

  const hasRecovery = recovery?.situation === 'ok' && recovery.remainingItems > 0;
  const canType = mode === 'recuperacao' || (!!factor && !failed);
  const label = mode === 'recuperacao' ? 'Código de recuperação' : 'Código de 6 dígitos';
  const tip = loading
    ? 'Carregando suas opções de verificação…'
    : failed
      ? 'Não foi possível carregar seus fatores de segurança.'
      : mode === 'recuperacao'
        ? 'Um dos 10 códigos que você guardou ao ativar o segundo fator.'
        : factor
          ? `Digite o código do ${factor.name}.`
          : 'Nenhum autenticador encontrado nesta conta.';

  return (
    <AccessScreen title='Verificação em duas etapas' description={tip}>
      <Surface className='p-6 sm:p-7'>
          {loading ? (
            <div role='status' className='flex flex-col items-center gap-2 py-6'>
              <Spinner />
              <span className='text-body-2-regular text-text-tertiary'>Carregando…</span>
            </div>
          ) : failed && !hasRecovery && mode === 'totp' ? (
            <div className='text-center'>
              <Button variant='secondary' className='w-full' onClick={load}>Tentar de novo</Button>
            </div>
          ) : (
            <>
              {canType && (
                <form onSubmit={verify} className='flex flex-col gap-4'>
                  <Input
                    ref={codeRef}
                    label={label}
                    inputMode={mode === 'totp' ? 'numeric' : 'text'}
                    autoComplete={mode === 'totp' ? 'one-time-code' : 'off'}
                    maxLength={mode === 'totp' ? 6 : 32}
                    value={code}
                    onChange={(value) => setCodigo(
                      mode === 'totp' ? sanitizeTotpCode(value) : value
                    )}
                    placeholder={mode === 'totp' ? '000000' : 'xxxx-xxxx-xxxx-xxxx'}
                    autoFocus
                  />
                  <Button
                    type='submit'
                    disabled={verifying || (mode === 'totp' ? code.length !== 6 : !code.trim())}
                    className='w-full'
                  >
                    <LoadingLabel loading={verifying} text='Verificando…'>Verificar</LoadingLabel>
                  </Button>
                </form>
              )}

              {notice && (
                <ErrorAlert className='mt-4'>
                  {notice}
                </ErrorAlert>
              )}

              <div className='mt-5 flex flex-col gap-3 border-t border-separator-border pt-4'>
                {failed && (
                  <>
                    <p className='text-center text-caption-1-regular text-text-tertiary'>
                      Não foi possível carregar a lista de autenticadores.
                    </p>
                    <Button variant='secondary' className='w-full' disabled={verifying} onClick={load}>
                      Tentar de novo
                    </Button>
                  </>
                )}
                {mode === 'totp' && hasRecovery && (
                  <Button
                    variant='secondary'
                    className='w-full'
                    disabled={verifying}
                    onClick={() => { setModo('recuperacao'); setCodigo(''); setAviso(''); }}
                  >
                    Usar código de recuperação
                  </Button>
                )}
                {mode === 'recuperacao' && (
                  <Button
                    variant='secondary'
                    className='w-full'
                    disabled={verifying}
                    onClick={() => { setModo('totp'); setCodigo(''); setAviso(''); }}
                  >
                    Voltar para o código do app
                  </Button>
                )}
                {mode === 'recuperacao' ? (
                  <p className='text-center text-caption-1-regular text-text-tertiary'>
                    Se o código não funcionar, remova o fator perdido em Authentication → Users no dashboard do Supabase.
                  </p>
                ) : recovery?.situation === 'erro' ? (
                  <p className='text-center text-caption-1-regular text-text-tertiary'>
                    Não foi possível consultar seus códigos de recuperação.
                  </p>
                ) : !hasRecovery ? (
                  <p className='text-center text-caption-1-regular text-text-tertiary'>
                    Sem códigos de recuperação? Remova o fator perdido em Authentication → Users no dashboard do Supabase.
                  </p>
                ) : null}
              </div>
            </>
          )}

          <Button variant='ghost' onClick={exit} disabled={signingOut} className='mt-4 w-full'>
            {signingOut ? 'Saindo…' : 'Sair'}
          </Button>
      </Surface>
    </AccessScreen>
  );
}
