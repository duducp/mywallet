'use client';

import { useEffect, useRef, useState } from 'react';
import { gerarAnalise, type AnaliseMercado } from '@/lib/analise';
import { useToast } from '@/components/ui/toast';

const ETAPAS = ['Lendo suas posições…', 'Buscando o histórico de 30 dias…', 'Analisando com IA…'];

/** Pede uma análise nova, girando o texto da etapa enquanto a função roda. */
export function useGerarAnalise(onGerada: (analise: AnaliseMercado) => void) {
  const { mostrar } = useToast();
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState('');
  const [etapa, setEtapa] = useState(ETAPAS[0]);
  const timer = useRef<number | null>(null);

  useEffect(() => () => {
    if (timer.current) window.clearInterval(timer.current);
  }, []);

  async function gerar() {
    if (gerando) return;
    setErro('');
    setGerando(true);
    setEtapa(ETAPAS[0]);
    let indice = 0;
    timer.current = window.setInterval(() => {
      indice = (indice + 1) % ETAPAS.length;
      setEtapa(ETAPAS[indice]);
    }, 2200);

    try {
      onGerada(await gerarAnalise());
      mostrar('Análise atualizada.', 'sucesso');
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      if (timer.current) window.clearInterval(timer.current);
      timer.current = null;
      setGerando(false);
    }
  }

  return { gerando, erro, etapa, gerar };
}
