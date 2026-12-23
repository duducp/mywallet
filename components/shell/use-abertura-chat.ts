'use client';

import { useEffect, useRef } from 'react';
import { lerAssistenteInicio } from '@/lib/assistente-inicio';

/**
 * Preferência deste aparelho: ao abrir o app já mostra o assistente (drawer
 * no desktop, tela cheia no mobile). Vale em qualquer tela menos o próprio
 * assistente e formulários, uma vez por carregamento; navegar depois não
 * reabre. Voltar de um segundo plano longo (5 min) abre de novo, como se
 * tivesse acabado de acessar; o limite evita abrir em trocas rápidas de app.
 */
export function useAberturaAutomaticaChat(pathname: string, emFormulario: boolean, abrir: () => void) {
  const jaAbriu = useRef(false);
  const abrirRef = useRef(abrir);
  abrirRef.current = abrir;

  const permitido = () => lerAssistenteInicio() && pathname !== '/assistente' && !emFormulario;

  useEffect(() => {
    if (jaAbriu.current) return;
    jaAbriu.current = true;
    if (permitido()) abrirRef.current();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, emFormulario]);

  useEffect(() => {
    const LIMITE_MS = 5 * 60_000;
    let ocultoDesde: number | null = null;

    const aoMudar = () => {
      if (document.visibilityState === 'hidden') {
        ocultoDesde = Date.now();
        return;
      }
      if (document.visibilityState !== 'visible') return;
      const desde = ocultoDesde;
      ocultoDesde = null;
      if (desde === null || Date.now() - desde < LIMITE_MS) return;
      if (permitido()) abrirRef.current();
    };

    document.addEventListener('visibilitychange', aoMudar);
    return () => document.removeEventListener('visibilitychange', aoMudar);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, emFormulario]);
}
