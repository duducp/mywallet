'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { limparCache } from '@/lib/cache';
import Login from '@/components/Login';
import Painel from '@/components/Painel';

export default function Home() {
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setCarregando(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((evento, s) => {
      // link de redefinir senha que caiu na raiz: leva para a tela de nova senha
      if (evento === 'PASSWORD_RECOVERY') router.replace('/redefinir-senha');
      if (!s) limparCache();
      setSession(s);
    });
    return () => sub.subscription.unsubscribe();
  }, [router]);

  if (carregando) return null;
  return session ? <Painel email={session.user.email ?? ''} /> : <Login />;
}
