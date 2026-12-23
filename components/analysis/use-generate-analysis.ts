'use client';

import { useEffect, useRef, useState } from 'react';
import { generateAnalysis, type MarketAnalysis } from '@/lib/analysis';
import { useToast } from '@/components/ui/toast';

const STEPS = ['Lendo suas posições…', 'Buscando o histórico de 30 dias…', 'Analisando com IA…'];

/** Pede uma análise nova, girando o texto da etapa enquanto a função roda. */
export function useGenerateAnalysis(onGenerated: (analysis: MarketAnalysis) => void) {
  const { show } = useToast();
  const [generating, setGerando] = useState(false);
  const [error, setErro] = useState('');
  const [step, setEtapa] = useState(STEPS[0]);
  const timer = useRef<number | null>(null);

  useEffect(() => () => {
    if (timer.current) window.clearInterval(timer.current);
  }, []);

  async function generate() {
    if (generating) return;
    setErro('');
    setGerando(true);
    setEtapa(STEPS[0]);
    let position = 0;
    timer.current = window.setInterval(() => {
      position = (position + 1) % STEPS.length;
      setEtapa(STEPS[position]);
    }, 2200);

    try {
      onGenerated(await generateAnalysis());
      show('Análise atualizada.', 'sucesso');
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      if (timer.current) window.clearInterval(timer.current);
      timer.current = null;
      setGerando(false);
    }
  }

  return { generating, erro: error, step, generate };
}
