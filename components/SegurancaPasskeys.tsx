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
  erroCancelado,
  listarPasskeys,
  registrarPasskey,
  removerPasskey,
  renomearPasskey,
  suportaPasskey,
  type Passkey,
} from '@/lib/passkeys';
import { cx } from '@/utils/cx';

function dataCurta(iso: string) {
  return new Date(iso).toLocaleDateString('pt-BR');
}

export function SegurancaPasskeys({ className }: { className?: string }) {
  const { mostrar } = useToast();
  const [passkeys, setPasskeys] = useState<Passkey[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [carregado, setCarregado] = useState(false);
  const [atualizando, setAtualizando] = useState(false);
  const [suportado, setSuportado] = useState(false);
  const [erro, setErro] = useState('');
  const [adicionando, setAdicionando] = useState(false);
  const [renomearAlvo, setRenomearAlvo] = useState<Passkey | null>(null);
  const [nome, setNome] = useState('');
  const [salvandoNome, setSalvandoNome] = useState(false);
  const [removerAlvo, setRemoverAlvo] = useState<Passkey | null>(null);
  const [removendo, setRemovendo] = useState(false);

  const carregar = useCallback(async () => {
    setAtualizando(true);
    try {
      setPasskeys(await listarPasskeys());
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
    setSuportado(suportaPasskey());
    carregar();
  }, [carregar]);

  async function adicionar() {
    if (adicionando) return;
    setAdicionando(true);
    try {
      await registrarPasskey();
      mostrar('Passkey adicionada.', 'sucesso');
      await carregar();
    } catch (e) {
      if (erroCancelado(e)) {
        mostrar('Cadastro de passkey cancelado.', 'info');
      } else {
        setErro(e instanceof Error ? e.message : 'Não foi possível adicionar a passkey.');
      }
    } finally {
      setAdicionando(false);
    }
  }

  function abrirRenomear(passkey: Passkey) {
    setRenomearAlvo(passkey);
    setNome(passkey.nome);
  }

  async function salvarNome(e: React.FormEvent) {
    e.preventDefault();
    if (!renomearAlvo || salvandoNome) return;
    setSalvandoNome(true);
    try {
      await renomearPasskey(renomearAlvo.id, nome);
      setRenomearAlvo(null);
      mostrar('Passkey renomeada.', 'sucesso');
      await carregar();
    } catch (erro) {
      mostrar(erro instanceof Error ? erro.message : 'Não foi possível renomear.', 'erro');
    } finally {
      setSalvandoNome(false);
    }
  }

  async function confirmarRemocao() {
    if (!removerAlvo || removendo) return;
    setRemovendo(true);
    try {
      await removerPasskey(removerAlvo.id);
      setRemoverAlvo(null);
      mostrar('Passkey removida.', 'sucesso');
      await carregar();
    } catch (e) {
      mostrar(e instanceof Error ? e.message : 'Não foi possível remover a passkey.', 'erro');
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
          aria-label={carregado ? `${passkeys.length} passkeys cadastradas` : 'Passkeys indisponíveis'}
          className='shrink-0 rounded-full bg-background-tertiary-default px-2 py-0.5 text-caption-1-regular text-text-secondary'
        >
          {carregando ? '...' : carregado ? passkeys.length : 'Indisponível'}
        </span>
      </div>

      {carregando ? (
        <div className='mt-4 space-y-2'>
          <Skeleton className='h-12 w-full rounded-xl' />
          <Skeleton className='h-10 w-40 rounded-xl' />
        </div>
      ) : (
        <>
          {!suportado && (
            <div className='mt-3 rounded-lg bg-background-tertiary-default px-3 py-2 text-body-2-regular text-text-secondary'>
              Este navegador não oferece suporte a passkeys.
            </div>
          )}

          {erro && (
            <div role='alert' className='mt-3 rounded-lg bg-background-tertiary-error px-3 py-2 text-body-2-regular text-text-error-primary'>
              {erro}
            </div>
          )}

          {passkeys.length > 0 ? (
            <ul className='mt-4 flex flex-col gap-2'>
              {passkeys.map((passkey) => (
                <li key={passkey.id} className='rounded-xl border border-separator-border px-3 py-2.5'>
                  <div className='flex items-start justify-between gap-3'>
                    <div className='min-w-0'>
                      <p className='truncate text-body-2-medium text-text-primary'>{passkey.nome}</p>
                      <p className='mt-0.5 text-caption-1-regular text-text-tertiary'>
                        Criada em {dataCurta(passkey.criadaEm)}
                        {passkey.ultimoUsoEm ? ` · Último uso em ${dataCurta(passkey.ultimoUsoEm)}` : ' · Ainda não usada'}
                      </p>
                    </div>
                  </div>
                  <div className='mt-2 flex gap-2'>
                    <Button
                      variant='secondary'
                      size='small'
                      onClick={() => abrirRenomear(passkey)}
                      aria-label={`Renomear ${passkey.nome}`}
                    >
                      Renomear
                    </Button>
                    <Button
                      variant='ghost'
                      size='small'
                      onClick={() => setRemoverAlvo(passkey)}
                      aria-label={`Remover ${passkey.nome}`}
                    >
                      Remover
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : erro ? null : carregado ? (
            <p className='mt-4 text-body-2-regular text-text-tertiary'>
              Nenhuma passkey cadastrada. Você continua entrando com e-mail e senha.
            </p>
          ) : null}

          {erro && (
            <Button variant='secondary' size='small' onClick={carregar} disabled={atualizando} className='mt-4'>
              {atualizando ? (
                <>
                  <Spinner className='me-1.5' /> Tentando…
                </>
              ) : (
                'Tentar de novo'
              )}
            </Button>
          )}

          <Button onClick={adicionar} disabled={!suportado || adicionando} className='mt-4'>
            {adicionando ? (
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
        aberto={!!renomearAlvo}
        onFechar={() => {
          if (!salvandoNome) setRenomearAlvo(null);
        }}
        titulo='Renomear passkey'
      >
        <form onSubmit={salvarNome} className='mt-4 flex flex-col gap-4'>
          <Input
            label='Nome'
            value={nome}
            onChange={setNome}
            maxLength={120}
            placeholder='Ex.: MacBook do trabalho'
            autoFocus
          />
          <div className='flex gap-2'>
            <Button type='button' variant='secondary' className='flex-1' onClick={() => setRenomearAlvo(null)} disabled={salvandoNome}>
              Cancelar
            </Button>
            <Button type='submit' className='flex-1' disabled={salvandoNome || !nome.trim()}>
              {salvandoNome ? (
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

      <Dialog
        aberto={!!removerAlvo}
        onFechar={() => {
          if (!removendo) setRemoverAlvo(null);
        }}
        titulo='Remover passkey?'
      >
        <p className='mt-2 text-body-2-regular text-text-tertiary'>
          “{removerAlvo?.nome}” deixa de entrar nesta conta. Se for a única forma de login sem senha, você ainda pode usar e-mail e senha.
        </p>
        <div className='mt-5 flex gap-2'>
          <Button variant='secondary' className='flex-1' onClick={() => setRemoverAlvo(null)} disabled={removendo}>
            Cancelar
          </Button>
          <Button variant='danger' className='flex-1' onClick={confirmarRemocao} disabled={removendo}>
            {removendo ? (
              <>
                <Spinner className='me-1.5' /> Removendo…
              </>
            ) : (
              'Remover'
            )}
          </Button>
        </div>
      </Dialog>
    </Surface>
  );
}
