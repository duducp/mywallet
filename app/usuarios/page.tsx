'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircleLinear, CloseCircleLinear, RefreshLinear } from 'solar-icon-set';
import { useSessao } from '@/lib/useSessao';
import { useShell } from '@/components/ui/shell-context';
import { useContas } from '@/lib/contas';
import {
  definirStatusUsuario,
  iniciais,
  listarUsuarios,
  nomeCompleto,
  type StatusUsuario,
  type Usuario,
} from '@/lib/usuarios';
import { Button } from '@/components/base/buttons/button';
import { Input } from '@/components/base/input/input';
import { PageHeader } from '@/components/ui/page-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Surface } from '@/components/ui/surface';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';

type Filtro = 'pendentes' | 'aprovados' | 'rejeitados' | 'todos';

const FILTROS: { valor: Filtro; rotulo: string }[] = [
  { valor: 'pendentes', rotulo: 'Pendentes' },
  { valor: 'aprovados', rotulo: 'Aprovados' },
  { valor: 'rejeitados', rotulo: 'Rejeitados' },
  { valor: 'todos', rotulo: 'Todos' },
];

const ROTULO_STATUS: Record<StatusUsuario, string> = {
  pendente: 'Pendente',
  aprovado: 'Aprovado',
  rejeitado: 'Rejeitado',
};

const ESTILO_STATUS: Record<StatusUsuario, string> = {
  pendente: 'bg-state-warning-base text-state-warning-text',
  aprovado: 'bg-state-success-base text-state-success-text',
  rejeitado: 'bg-background-tertiary-error text-text-error-primary',
};

export default function Usuarios() {
  const router = useRouter();
  const pronto = useSessao();
  const { admin } = useShell();
  const { ativa } = useContas();
  const { mostrar } = useToast();
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('pendentes');
  const [busca, setBusca] = useState('');
  const [acaoUid, setAcaoUid] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro('');
    try {
      setUsuarios(await listarUsuarios());
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    if (!pronto || !admin) return;
    void carregar();
  }, [pronto, admin, carregar]);

  const contagem = useMemo(() => ({
    pendentes: usuarios.filter((u) => u.status === 'pendente').length,
    aprovados: usuarios.filter((u) => u.status === 'aprovado').length,
    rejeitados: usuarios.filter((u) => u.status === 'rejeitado').length,
  }), [usuarios]);

  const lista = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    const status: StatusUsuario | null =
      filtro === 'pendentes' ? 'pendente'
        : filtro === 'aprovados' ? 'aprovado'
          : filtro === 'rejeitados' ? 'rejeitado'
            : null;
    return usuarios.filter((u) => {
      if (status && u.status !== status) return false;
      if (!termo) return true;
      return `${u.nome} ${u.sobrenome}`.toLowerCase().includes(termo)
        || u.email.toLowerCase().includes(termo);
    });
  }, [usuarios, filtro, busca]);

  async function mudarStatus(u: Usuario, status: StatusUsuario) {
    if (acaoUid) return;
    setAcaoUid(u.id);
    try {
      await definirStatusUsuario(u.id, status);
      mostrar(`Acesso de ${nomeCompleto(u)} atualizado.`, 'sucesso');
      await carregar();
    } catch (e) {
      mostrar((e as Error).message, 'erro');
    } finally {
      setAcaoUid(null);
    }
  }

  if (!pronto) return null;

  if (!admin) {
    return (
      <div className='w-full pb-4'>
        <PageHeader titulo='Usuários' voltar onVoltar={() => router.push('/')} privacidade={false} />
        <Surface className='p-6 text-center'>
          <p className='text-title-3-semibold text-text-primary'>Acesso restrito</p>
          <p className='mt-2 text-body-2-regular text-text-tertiary'>
            Somente administradores podem gerenciar usuários.
          </p>
        </Surface>
      </div>
    );
  }

  return (
    <div className='w-full pb-4'>
      <PageHeader
        titulo='Usuários'
        subtitulo='Aprove, rejeite ou revogue acessos'
        voltar
        onVoltar={() => router.push('/conta')}
        privacidade={false}
      />

      <div className='flex flex-col gap-4'>
        <div className='grid grid-cols-3 gap-2'>
          {([
            ['Pendentes', contagem.pendentes],
            ['Aprovados', contagem.aprovados],
            ['Rejeitados', contagem.rejeitados],
          ] as const).map(([rotulo, valor]) => (
            <Surface key={rotulo} className='p-4 text-center'>
              <p className='text-title-3-semibold text-text-primary'>{valor}</p>
              <p className='text-caption-1-regular text-text-tertiary'>{rotulo}</p>
            </Surface>
          ))}
        </div>

        <Surface className='p-6'>
          <div className='flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between'>
            <SegmentedControl
              valor={filtro}
              onChange={setFiltro}
              rotulo='Filtrar usuários'
              opcoes={FILTROS}
              className='overflow-x-auto'
            />
            <div className='w-full sm:max-w-xs'>
              <Input
                label='Buscar'
                type='search'
                value={busca}
                onChange={setBusca}
                placeholder='Nome ou e-mail'
              />
            </div>
          </div>

          {erro ? (
            <div className='mt-4 rounded-xl border border-border-error-default/40 bg-background-tertiary-error px-3 py-2 text-body-2-regular text-text-error-primary'>
              <p>{erro}</p>
              <p className='mt-2 text-caption-1-regular'>
                Se a tabela ainda não existir, rode <code>scripts/usuarios.sql</code> no Supabase.
              </p>
              <Button variant='secondary' leadingIcon={RefreshLinear} className='mt-3' onClick={() => { void carregar(); }}>
                Tentar de novo
              </Button>
            </div>
          ) : carregando ? (
            <div className='mt-4 space-y-2'>
              <Skeleton className='h-16 w-full rounded-xl' />
              <Skeleton className='h-16 w-full rounded-xl' />
              <Skeleton className='h-16 w-full rounded-xl' />
            </div>
          ) : lista.length === 0 ? (
            <p className='mt-4 text-body-2-regular text-text-tertiary'>
              Nenhum usuário neste filtro.
            </p>
          ) : (
            <ul className='mt-4 flex flex-col divide-y divide-separator-border'>
              {lista.map((u) => {
                const eu = u.id === ativa;
                const outroAdmin = u.admin && !eu;
                return (
                  <li key={u.id} className='flex flex-col gap-3 py-3 sm:flex-row sm:items-center'>
                    <div className='flex min-w-0 flex-1 items-center gap-3'>
                      <span className='grid size-9 shrink-0 place-items-center rounded-full bg-background-tertiary-default text-caption-1-semibold text-text-primary'>
                        {iniciais(u)}
                      </span>
                      <div className='min-w-0'>
                        <p className='truncate text-body-2-medium text-text-primary'>{nomeCompleto(u)}</p>
                        <p className='truncate text-caption-1-regular text-text-tertiary'>{u.email}</p>
                        <p className='text-caption-1-regular text-text-tertiary'>
                          Desde {new Date(u.criado_em).toLocaleDateString('pt-BR')}
                        </p>
                      </div>
                    </div>

                    <div className='flex flex-wrap items-center gap-2'>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-caption-1-semibold ${ESTILO_STATUS[u.status]}`}>
                        {ROTULO_STATUS[u.status]}
                      </span>
                      {eu ? (
                        <span className='text-caption-1-semibold text-text-tertiary'>Você</span>
                      ) : outroAdmin ? (
                        <span className='text-caption-1-semibold text-text-tertiary'>Admin</span>
                      ) : (
                        <>
                          {u.status !== 'aprovado' ? (
                            <Button size='small' variant='secondary' leadingIcon={CheckCircleLinear} disabled={!!acaoUid} onClick={() => { void mudarStatus(u, 'aprovado'); }}>
                              Aprovar
                            </Button>
                          ) : null}
                          {u.status !== 'rejeitado' ? (
                            <Button size='small' variant='ghost' leadingIcon={CloseCircleLinear} disabled={!!acaoUid} onClick={() => { void mudarStatus(u, 'rejeitado'); }}>
                              Rejeitar
                            </Button>
                          ) : null}
                          {u.status === 'aprovado' ? (
                            <Button size='small' variant='ghost' disabled={!!acaoUid} onClick={() => { void mudarStatus(u, 'pendente'); }}>
                              Revogar
                            </Button>
                          ) : null}
                          {acaoUid === u.id ? <Spinner className='size-4' /> : null}
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Surface>
      </div>
    </div>
  );
}
