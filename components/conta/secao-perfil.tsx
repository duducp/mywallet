'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useContas } from '@/lib/contas';
import { useSessao } from '@/lib/useSessao';
import { lerMeuPerfil } from '@/lib/usuarios';
import { Button } from '@/components/base/buttons/button';
import { Input } from '@/components/base/input/input';
import { Surface } from '@/components/ui/surface';
import { Skeleton } from '@/components/ui/skeleton';
import { RotuloCarregando } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';

export function SecaoPerfil() {
  const pronto = useSessao();
  const { mostrar } = useToast();
  const { contas, ativa } = useContas();
  const email = contas.find((c) => c.uid === ativa)?.email ?? '';
  const [nome, setNome] = useState('');
  const [sobrenome, setSobrenome] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!pronto || !ativa) return;
    let vivo = true;
    lerMeuPerfil(ativa, email)
      .then((perfil) => {
        if (!vivo) return;
        setNome(perfil.nome);
        setSobrenome(perfil.sobrenome);
      })
      .catch(() => {})
      .finally(() => { if (vivo) setCarregando(false); });
    return () => { vivo = false; };
  }, [pronto, ativa, email]);

  async function salvar() {
    const n = nome.trim();
    const s = sobrenome.trim();
    if (n.length < 2 || s.length < 2) {
      mostrar('Preencha nome e sobrenome.', 'erro');
      return;
    }
    if (n.length > 60 || s.length > 60) {
      mostrar('Nome e sobrenome devem ter no máximo 60 caracteres.', 'erro');
      return;
    }
    setSalvando(true);
    try {
      const { error } = await supabase.auth.updateUser({ data: { nome: n, sobrenome: s } });
      if (error) {
        mostrar('Não foi possível salvar: ' + error.message, 'erro');
        return;
      }
      setNome(n);
      setSobrenome(s);
      mostrar('Nome atualizado.', 'sucesso');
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

      {carregando ? (
        <div className='mt-5 space-y-3'>
          <Skeleton className='h-11 w-full rounded-lg' />
          <Skeleton className='h-11 w-full rounded-lg' />
        </div>
      ) : (
        <div className='mt-5 flex flex-col gap-4'>
          <Input
            label='Nome'
            value={nome}
            onChange={setNome}
            autoComplete='given-name'
            placeholder='Seu nome'
          />
          <Input
            label='Sobrenome'
            value={sobrenome}
            onChange={setSobrenome}
            autoComplete='family-name'
            placeholder='Seu sobrenome'
          />
          <Button onClick={salvar} disabled={salvando} className='w-full sm:w-auto'>
            <RotuloCarregando carregando={salvando} texto='Salvando'>Salvar nome</RotuloCarregando>
          </Button>
        </div>
      )}
    </Surface>
  );
}
