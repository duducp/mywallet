'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAccounts } from '@/lib/accounts';
import { useSession } from '@/lib/useSession';
import { readMyProfile } from '@/lib/users';
import { Button } from '@/components/base/buttons/button';
import { Input } from '@/components/base/input/input';
import { Surface } from '@/components/ui/surface';
import { Skeleton } from '@/components/ui/skeleton';
import { LoadingLabel } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';

export function ProfileSection() {
  const ready = useSession();
  const { show } = useToast();
  const { accounts, active } = useAccounts();
  const email = accounts.find((c) => c.uid === active)?.email ?? '';
  const [name, setNome] = useState('');
  const [surname, setSobrenome] = useState('');
  const [loading, setCarregando] = useState(true);
  const [saving, setSalvando] = useState(false);

  useEffect(() => {
    if (!ready || !active) return;
    let alive = true;
    readMyProfile(active, email)
      .then((profile) => {
        if (!alive) return;
        setNome(profile.nome);
        setSobrenome(profile.sobrenome);
      })
      .catch(() => {})
      .finally(() => { if (alive) setCarregando(false); });
    return () => { alive = false; };
  }, [ready, active, email]);

  async function save() {
    const n = name.trim();
    const s = surname.trim();
    if (n.length < 2 || s.length < 2) {
      show('Preencha nome e sobrenome.', 'erro');
      return;
    }
    if (n.length > 60 || s.length > 60) {
      show('Nome e sobrenome devem ter no máximo 60 caracteres.', 'erro');
      return;
    }
    setSalvando(true);
    try {
      const { error } = await supabase.auth.updateUser({ data: { nome: n, sobrenome: s } });
      if (error) {
        show('Não foi possível salvar: ' + error.message, 'erro');
        return;
      }
      setNome(n);
      setSobrenome(s);
      show('Nome atualizado.', 'sucesso');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Surface className='p-6'>
      <h2 className='text-title-3-semibold text-text-primary'>Perfil</h2>
      <p className='mt-1 text-body-2-regular text-text-tertiary'>
        Seu nome aparece na administração de usuários.
      </p>

      {loading ? (
        <div className='mt-5 space-y-3'>
          <Skeleton className='h-11 w-full rounded-lg' />
          <Skeleton className='h-11 w-full rounded-lg' />
        </div>
      ) : (
        <div className='mt-5 flex flex-col gap-4'>
          <Input
            label='Nome'
            value={name}
            onChange={setNome}
            autoComplete='given-name'
            placeholder='Seu nome'
          />
          <Input
            label='Sobrenome'
            value={surname}
            onChange={setSobrenome}
            autoComplete='family-name'
            placeholder='Seu sobrenome'
          />
          <Button onClick={save} disabled={saving} className='w-full sm:w-auto'>
            <LoadingLabel loading={saving} text='Salvando'>Salvar nome</LoadingLabel>
          </Button>
        </div>
      )}
    </Surface>
  );
}
