'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircleLinear, CloseCircleLinear, RefreshLinear } from 'solar-icon-set';
import { useSession } from '@/lib/useSession';
import { useShell } from '@/components/shell/shell-context';
import { useAccounts } from '@/lib/accounts';
import {
  setUserStatus,
  initials,
  listUsers,
  fullName,
  type UserStatus,
  type User,
} from '@/lib/users';
import { fmtInstantDate } from '@/lib/format';
import { Button } from '@/components/base/buttons/button';
import { Input } from '@/components/base/input/input';
import { PageHeader } from '@/components/ui/page-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Surface } from '@/components/ui/surface';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { Badge } from '@/components/ui/badge';
import { ErrorAlert } from '@/components/ui/error-alert';

type Filter = 'pendentes' | 'aprovados' | 'rejeitados' | 'todos';

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'pendentes', label: 'Pendentes' },
  { value: 'aprovados', label: 'Aprovados' },
  { value: 'rejeitados', label: 'Rejeitados' },
  { value: 'todos', label: 'Todos' },
];

const STATUS_LABEL: Record<UserStatus, string> = {
  pendente: 'Pendente',
  aprovado: 'Aprovado',
  rejeitado: 'Rejeitado',
};

const STATUS_STYLE: Record<UserStatus, string> = {
  pendente: 'bg-state-warning-base text-state-warning-text',
  aprovado: 'bg-state-success-base text-state-success-text',
  rejeitado: 'bg-background-tertiary-error text-text-error-primary',
};

export default function Users() {
  const ready = useSession();
  const { admin } = useShell();
  const { active } = useAccounts();
  const { show } = useToast();
  const [users, setUsuarios] = useState<User[]>([]);
  const [loading, setCarregando] = useState(true);
  const [error, setErro] = useState('');
  const [filter, setFiltro] = useState<Filter>('pendentes');
  const [search, setBusca] = useState('');
  const [actionUid, setAcaoUid] = useState<string | null>(null);

  const load = useCallback(async () => {
    setCarregando(true);
    setErro('');
    try {
      setUsuarios(await listUsers());
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    if (!ready || !admin) return;
    void load();
  }, [ready, admin, load]);

  const count = useMemo(() => ({
    pendingItems: users.filter((u) => u.status === 'pendente').length,
    approvedUsers: users.filter((u) => u.status === 'aprovado').length,
    rejectedUsers: users.filter((u) => u.status === 'rejeitado').length,
  }), [users]);

  const list = useMemo(() => {
    const searchTerm = search.trim().toLowerCase();
    const status: UserStatus | null =
      filter === 'pendentes' ? 'pendente'
        : filter === 'aprovados' ? 'aprovado'
          : filter === 'rejeitados' ? 'rejeitado'
            : null;
    return users.filter((u) => {
      if (status && u.status !== status) return false;
      if (!searchTerm) return true;
      return `${u.nome} ${u.sobrenome}`.toLowerCase().includes(searchTerm)
        || u.email.toLowerCase().includes(searchTerm);
    });
  }, [users, filter, search]);

  async function changeStatus(u: User, status: UserStatus) {
    if (actionUid) return;
    setAcaoUid(u.id);
    try {
      await setUserStatus(u.id, status);
      show(`Acesso de ${fullName(u)} atualizado.`, 'sucesso');
      await load();
    } catch (e) {
      show((e as Error).message, 'erro');
    } finally {
      setAcaoUid(null);
    }
  }

  if (!ready) return null;

  if (!admin) {
    return (
      <div className='w-full pb-4'>
        <PageHeader title='Usuários' privacy={false} />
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
        title='Usuários'
        subtitle='Aprove, rejeite ou revogue acessos'
        privacy={false}
      />

      <div className='flex flex-col gap-4'>
        <div className='grid grid-cols-3 gap-2'>
          {([
            ['Pendentes', count.pendingItems],
            ['Aprovados', count.approvedUsers],
            ['Rejeitados', count.rejectedUsers],
          ] as const).map(([label, value]) => (
            <Surface key={label} className='p-4 text-center'>
              <p className='text-title-3-semibold text-text-primary'>{value}</p>
              <p className='text-caption-1-regular text-text-tertiary'>{label}</p>
            </Surface>
          ))}
        </div>

        <Surface className='p-6'>
          <div className='flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between'>
            <SegmentedControl
              value={filter}
              onChange={setFiltro}
              label='Filtrar usuários'
              options={FILTERS}
              className='overflow-x-auto'
            />
            <div className='w-full sm:max-w-xs'>
              <Input
                label='Buscar'
                type='search'
                value={search}
                onChange={setBusca}
                placeholder='Nome ou e-mail'
              />
            </div>
          </div>

          {error ? (
            <ErrorAlert className='mt-4'>
              <p>{error}</p>
              <p className='mt-2 text-caption-1-regular'>
                Se a tabela ainda não existir, rode <code>scripts/users.sql</code> no Supabase.
              </p>
              <Button variant='secondary' leadingIcon={RefreshLinear} className='mt-3' onClick={() => { void load(); }}>
                Tentar de novo
              </Button>
            </ErrorAlert>
          ) : loading ? (
            <div className='mt-4 space-y-2'>
              <Skeleton className='h-16 w-full rounded-xl' />
              <Skeleton className='h-16 w-full rounded-xl' />
              <Skeleton className='h-16 w-full rounded-xl' />
            </div>
          ) : list.length === 0 ? (
            <p className='mt-4 text-body-2-regular text-text-tertiary'>
              Nenhum usuário neste filtro.
            </p>
          ) : (
            <ul className='mt-4 flex flex-col divide-y divide-separator-border'>
              {list.map((u) => {
                const me = u.id === active;
                const otherAdmin = u.admin && !me;
                return (
                  <li key={u.id} className='flex flex-col gap-3 py-3 sm:flex-row sm:items-center'>
                    <div className='flex min-w-0 flex-1 items-center gap-3'>
                      <span className='grid size-9 shrink-0 place-items-center rounded-full bg-background-tertiary-default text-caption-1-semibold text-text-primary'>
                        {initials(u)}
                      </span>
                      <div className='min-w-0'>
                        <p className='truncate text-body-2-medium text-text-primary'>{fullName(u)}</p>
                        <p className='truncate text-caption-1-regular text-text-tertiary'>{u.email}</p>
                        <p className='text-caption-1-regular text-text-tertiary'>
                          Desde {fmtInstantDate(u.criado_em)}
                        </p>
                      </div>
                    </div>

                    <div className='flex flex-wrap items-center gap-2'>
                      <Badge compact className={STATUS_STYLE[u.status]}>
                        {STATUS_LABEL[u.status]}
                      </Badge>
                      {me ? (
                        <span className='text-caption-1-semibold text-text-tertiary'>Você</span>
                      ) : otherAdmin ? (
                        <span className='text-caption-1-semibold text-text-tertiary'>Admin</span>
                      ) : (
                        <>
                          {u.status !== 'aprovado' ? (
                            <Button size='small' variant='secondary' leadingIcon={CheckCircleLinear} disabled={!!actionUid} onClick={() => { void changeStatus(u, 'aprovado'); }}>
                              Aprovar
                            </Button>
                          ) : null}
                          {u.status !== 'rejeitado' ? (
                            <Button size='small' variant='ghost' leadingIcon={CloseCircleLinear} disabled={!!actionUid} onClick={() => { void changeStatus(u, 'rejeitado'); }}>
                              Rejeitar
                            </Button>
                          ) : null}
                          {u.status === 'aprovado' ? (
                            <Button size='small' variant='ghost' disabled={!!actionUid} onClick={() => { void changeStatus(u, 'pendente'); }}>
                              Revogar
                            </Button>
                          ) : null}
                          {actionUid === u.id ? <Spinner className='size-4' /> : null}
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
