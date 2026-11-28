'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogoMyWallet } from '@/components/ui/logo';
import { supabase } from '@/lib/supabase';
import { destinoAposSair, useContas } from '@/lib/contas';
import {
  confirmarTotp,
  listarFatores,
  statusRecuperacao,
  verificarCodigoRecuperacao,
  type FatorTotp,
  type StatusRecuperacao,
} from '@/lib/mfa';
import { Button } from '@/components/base/buttons/button';
import { Input } from '@/components/base/input/input';
import { Surface } from '@/components/ui/surface';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';

export function Verificacao2FA({ onVerificado }: { onVerificado?: () => void }) {
  const router = useRouter();
  const { mostrar } = useToast();
  const { contas, ativa } = useContas();
  const codigoRef = useRef<HTMLInputElement>(null);
  const [fator, setFator] = useState<FatorTotp | null>(null);
  const [recuperacao, setRecuperacao] = useState<StatusRecuperacao | null>(null);
  const [modo, setModo] = useState<'totp' | 'recuperacao'>('totp');
  const [codigo, setCodigo] = useState('');
  const [aviso, setAviso] = useState('');
  const [verificando, setVerificando] = useState(false);
  const [saindo, setSaindo] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [falhou, setFalhou] = useState(false);
  const tentativa = useRef(0);

  const carregar = useCallback(async () => {
    const minha = ++tentativa.current;
    setCarregando(true);
    setFalhou(false);
    setAviso('');
    const [fatoresRes, statusRes] = await Promise.allSettled([listarFatores(), statusRecuperacao()]);
    if (minha !== tentativa.current) return;
    if (fatoresRes.status === 'fulfilled') setFator(fatoresRes.value[0] ?? null);
    else setFalhou(true);
    if (statusRes.status === 'fulfilled') setRecuperacao(statusRes.value);
    setCarregando(false);
  }, []);

  useEffect(() => { carregar(); }, [carregar]);

  async function verificar(e: React.FormEvent) {
    e.preventDefault();
    if (verificando) return;
    setAviso('');
    setVerificando(true);
    try {
      if (modo === 'totp') {
        if (!fator) return;
        await confirmarTotp(fator.id, codigo);
      } else {
        await verificarCodigoRecuperacao(codigo);
        mostrar(
          'Você entrou com um código de recuperação. Remova o autenticador perdido em Conta → Segundo fator.',
          'info',
          { duracao: 12000 },
        );
      }
      onVerificado?.();
    } catch (erro) {
      setAviso(erro instanceof Error ? erro.message : 'Não foi possível verificar o código.');
      setCodigo('');
      codigoRef.current?.focus();
    } finally {
      setVerificando(false);
    }
  }

  async function sair() {
    if (saindo) return;
    setSaindo(true);
    const destino = destinoAposSair(contas, ativa);
    try {
      await supabase.auth.signOut();
    } finally {
      router.replace(destino);
    }
  }

  const temRecuperacao = recuperacao?.situacao === 'ok' && recuperacao.restantes > 0;
  const podeDigitar = modo === 'recuperacao' || (!!fator && !falhou);
  const rotulo = modo === 'recuperacao' ? 'Código de recuperação' : 'Código de 6 dígitos';
  const dica = carregando
    ? 'Carregando suas opções de verificação…'
    : falhou
      ? 'Não foi possível carregar seus fatores de segurança.'
      : modo === 'recuperacao'
        ? 'Um dos 10 códigos que você guardou ao ativar o segundo fator.'
        : fator
          ? `Digite o código do ${fator.nome}.`
          : 'Nenhum autenticador encontrado nesta conta.';

  return (
    <div className='flex min-h-dvh w-full items-center justify-center px-4 pb-[calc(var(--spacing)*10_+_env(safe-area-inset-bottom))] pt-[calc(var(--spacing)*10_+_env(safe-area-inset-top))]'>
      <div className='w-full max-w-[400px]'>
        <div className='mb-8 flex flex-col items-center text-center'>
          <div className='mb-4 grid size-12 place-items-center rounded-2xl bg-accent-600 text-text-white shadow-sm'>
            <LogoMyWallet size={24} />
          </div>
          <h1 className='text-title-2-semibold text-text-primary'>Verificação em duas etapas</h1>
          <p className='mt-1 text-body-regular text-text-tertiary'>{dica}</p>
        </div>

        <Surface className='p-6 sm:p-7'>
          {carregando ? (
            <div role='status' className='flex flex-col items-center gap-2 py-6'>
              <Spinner />
              <span className='text-body-2-regular text-text-tertiary'>Carregando…</span>
            </div>
          ) : falhou && !temRecuperacao && modo === 'totp' ? (
            <div className='text-center'>
              <Button variant='secondary' className='w-full' onClick={carregar}>Tentar de novo</Button>
            </div>
          ) : (
            <>
              {podeDigitar && (
                <form onSubmit={verificar} className='flex flex-col gap-4'>
                  <Input
                    ref={codigoRef}
                    label={rotulo}
                    inputMode={modo === 'totp' ? 'numeric' : 'text'}
                    autoComplete={modo === 'totp' ? 'one-time-code' : 'off'}
                    maxLength={modo === 'totp' ? 6 : 32}
                    value={codigo}
                    onChange={(valor) => setCodigo(
                      modo === 'totp' ? valor.replace(/\D/g, '').slice(0, 6) : valor
                    )}
                    placeholder={modo === 'totp' ? '000000' : 'xxxx-xxxx-xxxx-xxxx'}
                    autoFocus
                  />
                  <Button
                    type='submit'
                    disabled={verificando || (modo === 'totp' ? codigo.length !== 6 : !codigo.trim())}
                    className='w-full'
                  >
                    {verificando ? <><Spinner className='me-1.5' /> Verificando…</> : 'Verificar'}
                  </Button>
                </form>
              )}

              {aviso && (
                <div role='alert' className='mt-4 rounded-lg bg-background-tertiary-error px-3 py-2 text-body-2-regular text-text-error-primary'>
                  {aviso}
                </div>
              )}

              <div className='mt-5 flex flex-col gap-3 border-t border-separator-border pt-4'>
                {falhou && (
                  <>
                    <p className='text-center text-caption-1-regular text-text-tertiary'>
                      Não foi possível carregar a lista de autenticadores.
                    </p>
                    <Button variant='secondary' className='w-full' disabled={verificando} onClick={carregar}>
                      Tentar de novo
                    </Button>
                  </>
                )}
                {modo === 'totp' && temRecuperacao && (
                  <Button
                    variant='secondary'
                    className='w-full'
                    disabled={verificando}
                    onClick={() => { setModo('recuperacao'); setCodigo(''); setAviso(''); }}
                  >
                    Usar código de recuperação
                  </Button>
                )}
                {modo === 'recuperacao' && (
                  <Button
                    variant='secondary'
                    className='w-full'
                    disabled={verificando}
                    onClick={() => { setModo('totp'); setCodigo(''); setAviso(''); }}
                  >
                    Voltar para o código do app
                  </Button>
                )}
                {modo === 'recuperacao' ? (
                  <p className='text-center text-caption-1-regular text-text-tertiary'>
                    Se o código não funcionar, remova o fator perdido em Authentication → Users no dashboard do Supabase.
                  </p>
                ) : recuperacao?.situacao === 'erro' ? (
                  <p className='text-center text-caption-1-regular text-text-tertiary'>
                    Não foi possível consultar seus códigos de recuperação.
                  </p>
                ) : !temRecuperacao ? (
                  <p className='text-center text-caption-1-regular text-text-tertiary'>
                    Sem códigos de recuperação? Remova o fator perdido em Authentication → Users no dashboard do Supabase.
                  </p>
                ) : null}
              </div>
            </>
          )}

          <Button variant='ghost' onClick={sair} disabled={saindo} className='mt-4 w-full'>
            {saindo ? 'Saindo…' : 'Sair'}
          </Button>
        </Surface>
      </div>
    </div>
  );
}
