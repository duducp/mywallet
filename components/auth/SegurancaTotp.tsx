'use client';

import { useCallback, useEffect, useState } from 'react';
import { ShieldKeyholeLinear } from 'solar-icon-set';
import { Button } from '@/components/base/buttons/button';
import { Dialog } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Surface } from '@/components/ui/surface';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { CodigosRecuperacao } from '@/components/auth/CodigosRecuperacao';
import {
  codigosJaExistem,
  gerarCodigosRecuperacao,
  listarFatores,
  regenerarCodigosRecuperacao,
  removerCodigosRecuperacao,
  removerFator,
  statusRecuperacao,
  type FatorTotp,
  type StatusRecuperacao,
} from '@/lib/mfa';
import { DialogTotp } from '@/components/auth/DialogTotp';
import { cx } from '@/utils/cx';

function dataCurta(iso: string) {
  return new Date(iso).toLocaleDateString('pt-BR');
}

export function SegurancaTotp({ className }: { className?: string }) {
  const { mostrar } = useToast();
  const [fatores, setFatores] = useState<FatorTotp[]>([]);
  const [recuperacao, setRecuperacao] = useState<StatusRecuperacao | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [carregado, setCarregado] = useState(false);
  const [erro, setErro] = useState('');
  const [dialogAberto, setDialogAberto] = useState(false);
  const [removerAlvo, setRemoverAlvo] = useState<FatorTotp | null>(null);
  const [removendo, setRemovendo] = useState(false);
  const [gerarAberto, setGerarAberto] = useState(false);
  const [gerando, setGerando] = useState(false);
  const [codigos, setCodigos] = useState<string[]>([]);
  const [mostrarCodigos, setMostrarCodigos] = useState(false);

  const carregar = useCallback(async () => {
    try {
      const [lista, status] = await Promise.all([listarFatores(), statusRecuperacao()]);
      setFatores(lista);
      setRecuperacao(status);
      setErro('');
      setCarregado(true);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível carregar o segundo fator.');
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => { carregar(); }, [carregar]);

  async function confirmarRemocao() {
    if (!removerAlvo || removendo) return;
    setRemovendo(true);
    try {
      if (recuperacao?.situacao === 'ok') {
        await removerCodigosRecuperacao();
      }
      await removerFator(removerAlvo.id);
      setRemoverAlvo(null);
      mostrar('Autenticador removido. O próximo login não pedirá código.', 'sucesso');
      await carregar();
    } catch (e) {
      mostrar(e instanceof Error ? e.message : 'Não foi possível remover o autenticador.', 'erro');
    } finally {
      setRemovendo(false);
    }
  }

  async function gerarCodigos() {
    if (gerando) return;
    setGerando(true);
    try {
      let lista: string[];
      if (recuperacao?.situacao === 'ok') {
        lista = await regenerarCodigosRecuperacao();
      } else {
        try {
          lista = await gerarCodigosRecuperacao();
        } catch (e) {
          // Já existe um conjunto: substitui só depois da confirmação do usuário.
          if (!codigosJaExistem(e)) throw e;
          lista = await regenerarCodigosRecuperacao();
        }
      }
      setCodigos(lista);
      setGerarAberto(false);
      setMostrarCodigos(true);
      await carregar();
    } catch (e) {
      mostrar(e instanceof Error ? e.message : 'Não foi possível gerar os códigos.', 'erro');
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
          {carregando ? '...' : carregado ? (fatores.length ? 'Ativado' : 'Desativado') : 'Indisponível'}
        </span>
      </div>

      {carregando ? (
        <div className='mt-4 space-y-2'>
          <Skeleton className='h-10 w-full rounded-xl' />
          <Skeleton className='h-10 w-40 rounded-xl' />
        </div>
      ) : (
        <>
          {erro && <div role='alert' className='mt-3 rounded-lg bg-background-tertiary-error px-3 py-2 text-body-2-regular text-text-error-primary'>{erro}</div>}

          {fatores.length === 0 ? (
            carregado ? (
              <Button onClick={() => setDialogAberto(true)} className='mt-4'>
                Ativar autenticador
              </Button>
            ) : (
              <Button variant='secondary' onClick={carregar} className='mt-4'>
                Tentar de novo
              </Button>
            )
          ) : (
            <>
              <ul className='mt-4 flex flex-col gap-2'>
                {fatores.map((fator) => (
                  <li key={fator.id} className='flex items-center justify-between gap-3 rounded-xl border border-separator-border px-3 py-2.5'>
                    <div className='min-w-0'>
                      <p className='truncate text-body-2-medium text-text-primary'>{fator.nome}</p>
                      <p className='mt-0.5 text-caption-1-regular text-text-tertiary'>
                        Criado em {dataCurta(fator.criadoEm)}
                        {fator.atualizadoEm ? ` · Atualizado em ${dataCurta(fator.atualizadoEm)}` : ''}
                      </p>
                    </div>
                    <Button variant='ghost' size='small' onClick={() => setRemoverAlvo(fator)}>
                      Remover
                    </Button>
                  </li>
                ))}
              </ul>

              <div className='mt-4 rounded-xl border border-separator-border p-3'>
                <p className='text-caption-1-semibold text-text-secondary'>Códigos de recuperação</p>
                <p className='mt-1 text-caption-1-regular text-text-tertiary'>
                  {recuperacao?.situacao === 'ok'
                    ? `${recuperacao.restantes} de ${recuperacao.total} ainda disponíveis.`
                    : recuperacao?.situacao === 'sem_codigos'
                      ? 'Nenhum código gerado ainda.'
                      : recuperacao?.situacao === 'indisponivel'
                        ? 'Indisponíveis neste projeto. Se perder o app, remova o fator pelo dashboard do Supabase.'
                        : 'Não foi possível consultar os códigos agora.'}
                </p>
                {(recuperacao?.situacao === 'ok' || recuperacao?.situacao === 'sem_codigos') && (
                  <Button variant='secondary' size='small' onClick={() => setGerarAberto(true)} className='mt-2'>
                    {recuperacao.situacao === 'sem_codigos' ? 'Gerar códigos' : 'Gerar novos códigos'}
                  </Button>
                )}
                {recuperacao?.situacao === 'erro' && (
                  <Button variant='secondary' size='small' onClick={carregar} className='mt-2'>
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

      <DialogTotp
        aberto={dialogAberto}
        onFechar={() => {
          setDialogAberto(false);
          carregar();
        }}
        onAtivado={async () => {
          setDialogAberto(false);
          mostrar('Segundo fator ativado.', 'sucesso');
          await carregar();
        }}
      />

      <Dialog
        aberto={!!removerAlvo}
        onFechar={() => { if (!removendo) setRemoverAlvo(null); }}
        titulo='Remover o segundo fator?'
      >
        <p className='mt-2 text-body-2-regular text-text-tertiary'>
          O autenticador e os códigos de recuperação serão removidos. Os próximos logins vão pedir apenas a senha ou o passkey.
        </p>
        <div className='mt-5 flex gap-2'>
          <Button variant='secondary' className='flex-1' onClick={() => setRemoverAlvo(null)} disabled={removendo}>
            Cancelar
          </Button>
          <Button variant='danger' className='flex-1' onClick={confirmarRemocao} disabled={removendo}>
            {removendo ? <><Spinner className='me-1.5' /> Removendo…</> : 'Remover'}
          </Button>
        </div>
      </Dialog>

      <Dialog
        aberto={gerarAberto}
        onFechar={() => { if (!gerando) setGerarAberto(false); }}
        titulo={recuperacao?.situacao === 'sem_codigos' ? 'Gerar códigos de recuperação?' : 'Gerar novos códigos?'}
      >
        <p className='mt-2 text-body-2-regular text-text-tertiary'>
          Se já existir um conjunto, ele deixa de funcionar na hora. Os novos códigos aparecem uma única vez.
        </p>
        <div className='mt-5 flex gap-2'>
          <Button variant='secondary' className='flex-1' onClick={() => setGerarAberto(false)} disabled={gerando}>
            Cancelar
          </Button>
          <Button className='flex-1' onClick={gerarCodigos} disabled={gerando}>
            {gerando ? <><Spinner className='me-1.5' /> Gerando…</> : 'Gerar'}
          </Button>
        </div>
      </Dialog>

      <Dialog
        aberto={mostrarCodigos}
        onFechar={() => {}}
        permiteFechar={false}
        titulo='Códigos de recuperação'
      >
        <CodigosRecuperacao
          codigos={codigos}
          onConcluir={() => {
            setMostrarCodigos(false);
            setCodigos([]);
            mostrar('Códigos gerados. Guarde-os em local seguro.', 'sucesso');
          }}
        />
      </Dialog>
    </Surface>
  );
}
