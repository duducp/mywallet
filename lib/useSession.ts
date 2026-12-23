'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

// Garante que há usuário logado; sem sessão volta para a tela de login (/).
// Em `/account`, o próprio botão “Sair” decide o destino (ex.: `/accounts`).
export function useSession() {
  const router = useRouter();
  const pathname = usePathname();
  const [ready, setPronto] = useState(false);

  useEffect(() => {
    let alive = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      if (!data.session) {
        router.replace('/');
        return;
      }
      setPronto(true);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        setPronto(false);
        if (!pathname.startsWith('/account')) router.replace('/');
        return;
      }
      setPronto(true);
    });

    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, [pathname, router]);

  return ready;
}
