'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/base/buttons/button';
import { Input } from '@/components/base/input/input';
import { Dialog } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { CodigosRecuperacao } from '@/components/auth/CodigosRecuperacao';
import {
  codigosJaExistem,
  confirmarTotp,
  gerarCodigosRecuperacao,
  iniciarTotp,
  recuperacaoIndisponivel,
  removerFator,
} from '@/lib/mfa';

type Inscricao = { id: string; qr: string; segredo: string };
type Etapa = 'codigo' | 'recuperacao' | 'concluido' | 'indisponivel';

export function DialogTotp({ aberto, onFechar, onAtivado }: {
  aberto: boolean;
  onFechar: () => void;
  onAtivado: () => void;
}) {
  const codigoRef = useRef<HTMLInputElement>(null);
  const criadoRef = useRef<string | null>(null);
  const [inscricao, setInscricao] = useState<Inscricao | null>(null);
  const [codigo, setCodigo] = useState('');
  const [aviso, setAviso] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [etapa, setEtapa] = useState<Etapa>('codigo');
  const [codigos, setCodigos] = useState<string[]>([]);
  const [falhaCodigos, setFalhaCodigos] = useState<'existem' | 'indisponivel' | 'erro'>('erro');

  useEffect(() => {
    if (!aberto) return;
    let vivo = true;
    setInscricao(null); setCodigo(''); setAviso('');
    setEtapa('codigo'); setCodigos([]); setCarregando(true);
    iniciarTotp()
      .then((dados) => {
        // Fechou antes de a inscrição terminar: não deixa fator pendente.
        if (!vivo) { removerFator(dados.id).catch(() => {}); return; }
        criadoRef.current = dados.id;
        setInscricao({ id: dados.id, qr: dados.qr, segredo: dados.segredo });
      })
      .catch((erro) => {
        if (vivo) setAviso(erro instanceof Error ? erro.message : 'Não foi possível iniciar a ativação.');
      })
      .finally(() => { if (vivo) setCarregando(false); });
    return () => { vivo = false; };
  }, [aberto]);

  // Navegar para fora com o dialog aberto não pode deixar fator pendente.
  useEffect(() => () => {
    const id = criadoRef.current;
    if (id) removerFator(id).catch(() => {});
    criadoRef.current = null;
  }, []);

  async function confirmar(e: React.FormEvent) {
    e.preventDefault();
    if (!inscricao || salvando) return;
    setAviso(''); setSalvando(true);
    try {
      await confirmarTotp(inscricao.id, codigo);
      criadoRef.current = null;

      // A sessão já está em AAL2: os códigos podem ser gerados.
      try {
        const lista = await gerarCodigosRecuperacao();
        setCodigos(lista);
        setEtapa('recuperacao');
      } catch (erro) {
        if (recuperacaoIndisponivel(erro)) { setFalhaCodigos('indisponivel'); setEtapa('indisponivel'); }
        else if (codigosJaExistem(erro)) { setFalhaCodigos('existem'); setEtapa('concluido'); }
        else { setFalhaCodigos('erro'); setEtapa('concluido'); }
      }
    } catch (erro) {
      setAviso(erro instanceof Error ? erro.message : 'Código incorreto.');
      setCodigo('');
      codigoRef.current?.focus();
    } finally {
      setSalvando(false);
    }
  }

  function fechar() {
    if (salvando) return;
    // Remove o fator pendente para não deixar inscrição não verificada.
    const id = criadoRef.current;
    if (id) removerFator(id).catch(() => {});
    criadoRef.current = null;
    onFechar();
  }

  const titulo = etapa === 'codigo'
    ? 'Ativar autenticador'
    : etapa === 'recuperacao'
      ? 'Códigos de recuperação'
      : 'Segundo fator ativado';

  return (
    <Dialog aberto={aberto} onFechar={fechar} titulo={titulo} permiteFechar={etapa !== 'recuperacao'}>
      {etapa === 'codigo' && (
        <>
          <p className='mt-2 text-body-2-regular text-text-tertiary'>
            Escaneie o QR code com Google Authenticator, 1Password ou outro app de códigos.
          </p>

          <div className='mt-4 flex min-h-44 items-center justify-center rounded-2xl bg-background-tertiary-default p-3'>
            {carregando ? (
              <Spinner />
            ) : inscricao ? (
              // O Supabase devolve o QR como SVG em data URL; o CSP já permite data: em img-src.
              <img src={inscricao.qr} alt='QR code do autenticador' className='size-40' />
            ) : (
              <p className='text-body-2-regular text-text-tertiary'>Não foi possível gerar o QR code.</p>
            )}
          </div>

          {inscricao && (
            <div className='mt-4'>
              <p className='text-caption-1-semibold text-text-secondary'>Não consegue escanear?</p>
              <code className='mt-1 block break-all rounded-lg bg-background-tertiary-default px-3 py-2 text-caption-1-regular text-text-secondary'>
                {inscricao.segredo}
              </code>
            </div>
          )}

          <form onSubmit={confirmar} className='mt-5 flex flex-col gap-4'>
            <Input
              ref={codigoRef}
              label='Código do app'
              inputMode='numeric'
              autoComplete='one-time-code'
              autoFocus
              maxLength={6}
              value={codigo}
              onChange={(valor) => setCodigo(valor.replace(/\D/g, '').slice(0, 6))}
              placeholder='000000'
              isDisabled={salvando}
            />
            {aviso && (
              <div role='alert' className='rounded-lg bg-background-tertiary-error px-3 py-2 text-body-2-regular text-text-error-primary'>
                {aviso}
              </div>
            )}
            <Button type='submit' disabled={!inscricao || salvando || codigo.length !== 6} className='w-full'>
              {salvando ? <><Spinner className='me-1.5' /> Ativando…</> : 'Ativar'}
            </Button>
          </form>
        </>
      )}

      {etapa === 'recuperacao' && (
        <CodigosRecuperacao codigos={codigos} onConcluir={onAtivado} />
      )}

      {etapa === 'concluido' && (
        <>
          <p className='mt-2 text-body-2-regular text-text-tertiary'>
            {falhaCodigos === 'existem'
              ? 'Segundo fator ativado. Você já tinha códigos de recuperação salvos, então eles continuam valendo.'
              : 'Segundo fator ativado, mas não foi possível gerar os códigos de recuperação agora. Gere em Conta → Segundo fator.'}
          </p>
          <Button onClick={onAtivado} className='mt-5 w-full'>Concluir</Button>
        </>
      )}

      {etapa === 'indisponivel' && (
        <>
          <p className='mt-2 text-body-2-regular text-text-tertiary'>
            Segundo fator ativado. Os códigos de recuperação não estão disponíveis neste projeto; se perder o app, remova o fator pelo dashboard do Supabase.
          </p>
          <Button onClick={onAtivado} className='mt-5 w-full'>Concluir</Button>
        </>
      )}
    </Dialog>
  );
}
