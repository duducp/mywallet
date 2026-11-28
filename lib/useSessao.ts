'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

// Garante que há usuário logado; sem sessão volta para a tela de login (/).
// Em `/conta`, o próprio botão “Sair” decide o destino (ex.: `/contas`).
export function useSessao() {
  const router = useRouter();
  const pathname = usePathname();
  const [pronto, setPronto] = useState(false);

  useEffect(() => {
    let vivo = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!vivo) return;
      if (!data.session) {
        router.replace('/');
        return;
      }
      setPronto(true);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_evento, sessao) => {
      if (!sessao) {
        setPronto(false);
        if (!pathname.startsWith('/conta')) router.replace('/');
        return;
      }
      setPronto(true);
    });

    return () => {
      vivo = false;
      sub.subscription.unsubscribe();
    };
  }, [pathname, router]);

  return pronto;
}
