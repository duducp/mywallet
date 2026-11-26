'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

// Garante que há usuário logado; senão volta para a tela de login (/).
export function useSessao() {
  const router = useRouter();
  const [pronto, setPronto] = useState(false);

  useEffect(() => {
    let vivo = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!vivo) return;
      if (!data.session) router.replace('/');
      else setPronto(true);
    });
    return () => { vivo = false; };
  }, [router]);

  return pronto;
}
