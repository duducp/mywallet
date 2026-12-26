'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/base/buttons/button';
import { Input } from '@/components/base/input/input';
import { Dialog } from '@/components/ui/dialog';
import { LoadingLabel, Spinner } from '@/components/ui/spinner';
import { RecoveryCodes } from '@/components/auth/RecoveryCodes';
import {
  sanitizeTotpCode,
  codesAlreadyExist,
  confirmTotp,
  generateRecoveryCodes,
  startTotp,
  recoveryUnavailable,
  removeFactor,
} from '@/lib/mfa';
import { ErrorAlert } from '@/components/ui/error-alert';

type Enrollment = { id: string; qr: string; secret: string };
type Step = 'codigo' | 'recuperacao' | 'concluido' | 'indisponivel';

export function TotpDialog({ isOpen, onClose, onActivated }: {
  isOpen: boolean;
  onClose: () => void;
  onActivated: () => void;
}) {
  const codeRef = useRef<HTMLInputElement>(null);
  const createdRef = useRef<string | null>(null);
  const [enrollment, setInscricao] = useState<Enrollment | null>(null);
  const [code, setCodigo] = useState('');
  const [notice, setAviso] = useState('');
  const [loading, setCarregando] = useState(true);
  const [saving, setSalvando] = useState(false);
  const [step, setEtapa] = useState<Step>('codigo');
  const [codes, setCodigos] = useState<string[]>([]);
  const [codesFailure, setFalhaCodigos] = useState<'existem' | 'indisponivel' | 'erro'>('erro');

  useEffect(() => {
    if (!isOpen) return;
    let alive = true;
    setInscricao(null); setCodigo(''); setAviso('');
    setEtapa('codigo'); setCodigos([]); setCarregando(true);
    startTotp()
      .then((payloadData) => {
        // Fechou antes de a inscrição terminar: não deixa fator pendente.
        if (!alive) { removeFactor(payloadData.id).catch(() => {}); return; }
        createdRef.current = payloadData.id;
        setInscricao({ id: payloadData.id, qr: payloadData.qr, secret: payloadData.secret });
      })
      .catch((error) => {
        if (alive) setAviso(error instanceof Error ? error.message : 'Não foi possível iniciar a ativação.');
      })
      .finally(() => { if (alive) setCarregando(false); });
    return () => { alive = false; };
  }, [isOpen]);

  // Navegar para fora com o dialog aberto não pode deixar fator pendente.
  useEffect(() => () => {
    const id = createdRef.current;
    if (id) removeFactor(id).catch(() => {});
    createdRef.current = null;
  }, []);

  async function confirm(e: React.FormEvent) {
    e.preventDefault();
    if (!enrollment || saving) return;
    setAviso(''); setSalvando(true);
    try {
      await confirmTotp(enrollment.id, code);
      createdRef.current = null;

      // A sessão já está em AAL2: os códigos podem ser gerados.
      try {
        const list = await generateRecoveryCodes();
        setCodigos(list);
        setEtapa('recuperacao');
      } catch (error) {
        if (recoveryUnavailable(error)) { setFalhaCodigos('indisponivel'); setEtapa('indisponivel'); }
        else if (codesAlreadyExist(error)) { setFalhaCodigos('existem'); setEtapa('concluido'); }
        else { setFalhaCodigos('erro'); setEtapa('concluido'); }
      }
    } catch (error) {
      setAviso(error instanceof Error ? error.message : 'Código incorreto.');
      setCodigo('');
      codeRef.current?.focus();
    } finally {
      setSalvando(false);
    }
  }

  function close() {
    if (saving) return;
    // Remove o fator pendente para não deixar inscrição não verificada.
    const id = createdRef.current;
    if (id) removeFactor(id).catch(() => {});
    createdRef.current = null;
    onClose();
  }

  const title = step === 'codigo'
    ? 'Ativar autenticador'
    : step === 'recuperacao'
      ? 'Códigos de recuperação'
      : 'Segundo fator ativado';

  return (
    <Dialog isOpen={isOpen} onClose={close} title={title} allowClose={step !== 'recuperacao'}>
      {step === 'codigo' && (
        <>
          <p className='mt-2 text-body-2-regular text-text-tertiary'>
            Escaneie o QR code com Google Authenticator, 1Password ou outro app de códigos.
          </p>

          <div className='mt-4 flex min-h-44 items-center justify-center rounded-2xl bg-background-tertiary-default p-3'>
            {loading ? (
              <Spinner />
            ) : enrollment ? (
              // O Supabase devolve o QR como SVG em data URL; o CSP já permite data: em img-src.
              <img src={enrollment.qr} alt='QR code do autenticador' className='size-40' />
            ) : (
              <p className='text-body-2-regular text-text-tertiary'>Não foi possível gerar o QR code.</p>
            )}
          </div>

          {enrollment && (
            <div className='mt-4'>
              <p className='text-caption-1-semibold text-text-secondary'>Não consegue escanear?</p>
              <code className='mt-1 block break-all rounded-lg bg-background-tertiary-default px-3 py-2 text-caption-1-regular text-text-secondary'>
                {enrollment.secret}
              </code>
            </div>
          )}

          <form onSubmit={confirm} className='mt-5 flex flex-col gap-4'>
            <Input
              ref={codeRef}
              label='Código do app'
              inputMode='numeric'
              autoComplete='one-time-code'
              autoFocus
              maxLength={6}
              value={code}
              onChange={(value) => setCodigo(sanitizeTotpCode(value))}
              placeholder='000000'
              isDisabled={saving}
            />
            {notice && (
              <ErrorAlert>
                {notice}
              </ErrorAlert>
            )}
            <Button type='submit' disabled={!enrollment || saving || code.length !== 6} className='w-full'>
              <LoadingLabel loading={saving} text='Ativando…'>Ativar</LoadingLabel>
            </Button>
          </form>
        </>
      )}

      {step === 'recuperacao' && (
        <RecoveryCodes codes={codes} onDone={onActivated} />
      )}

      {step === 'concluido' && (
        <>
          <p className='mt-2 text-body-2-regular text-text-tertiary'>
            {codesFailure === 'existem'
              ? 'Segundo fator ativado. Você já tinha códigos de recuperação salvos, então eles continuam valendo.'
              : 'Segundo fator ativado, mas não foi possível gerar os códigos de recuperação agora. Gere em Conta → Perfil e segurança.'}
          </p>
          <Button onClick={onActivated} className='mt-5 w-full'>Concluir</Button>
        </>
      )}

      {step === 'indisponivel' && (
        <>
          <p className='mt-2 text-body-2-regular text-text-tertiary'>
            Segundo fator ativado. Os códigos de recuperação não estão disponíveis neste projeto; se perder o app, remova o fator pelo dashboard do Supabase.
          </p>
          <Button onClick={onActivated} className='mt-5 w-full'>Concluir</Button>
        </>
      )}
    </Dialog>
  );
}
