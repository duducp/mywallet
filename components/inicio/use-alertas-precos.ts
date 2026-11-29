'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Cotacao, Lancamento } from '@/lib/supabase';
import { calcularCarteira, EPS, resumoCarteira } from '@/lib/carteira';
import { MOEDAS } from '@/lib/util';
import {
  lerModoAlerta,
  precosSilenciados,
  reativarPrecos,
  silenciarPrecos,
  silenciadoAte,
} from '@/lib/alertas-precos';
import {
  guardarHistoricoPrecos,
  lerHistoricoPrecos,
  LIMITE_HISTORICO_PRECOS,
  type MudancaPreco,
  type ResumoPrecos,
} from '@/lib/historico-precos';
import { useToast } from '@/components/ui/toast';
import { useValores } from '@/lib/privacidade';

type Opcoes = {
  lancs: Lancamento[];
  cots: Cotacao[];
  versao: number;
  visivel: boolean;
  bloqueado: boolean;
};

export function useAlertasPrecos({ lancs, cots, versao, visivel, bloqueado }: Opcoes) {
  const { mostrar } = useToast();
  const v = useValores();
  const brlRef = useRef(v.brlMercado);
  useEffect(() => { brlRef.current = v.brlMercado; }, [v]);

  const [atualizacoes, setAtualizacoes] = useState<ResumoPrecos[]>([]);
  const [indiceAtualizacao, setIndiceAtualizacao] = useState(0);
  const [modalAberto, setModalAberto] = useState(false);
  const [mostrarTodosAtivos, setMostrarTodosAtivos] = useState(false);
  const [silencioAte, setSilencioAte] = useState(0);

  const atualizacoesRef = useRef<ResumoPrecos[]>([]);
  const modalAbertoRef = useRef(false);
  const ultimoResumoVistoRef = useRef<number | null>(null);
  const anteriorRef = useRef<{ lancs: Lancamento[]; cots: Cotacao[] } | null>(null);
  const ultimaVersaoRef = useRef(0);

  const abrirResumo = useCallback(() => {
    const ultima = atualizacoesRef.current[atualizacoesRef.current.length - 1];
    if (!ultima) return;
    ultimoResumoVistoRef.current = ultima.quando;
    modalAbertoRef.current = true;
    setIndiceAtualizacao(atualizacoesRef.current.length - 1);
    setModalAberto(true);
  }, []);

  // Preferências e histórico salvos.
  useEffect(() => {
    setSilencioAte(silenciadoAte());
    const historico = lerHistoricoPrecos();
    if (!historico.length) return;
    ultimoResumoVistoRef.current = historico[historico.length - 1]?.quando ?? null;
    atualizacoesRef.current = historico;
    setAtualizacoes(historico);
    setIndiceAtualizacao(historico.length - 1);
  }, []);

  // Compara apenas cargas novas: `versao` evita alertar na primeira carga.
  useEffect(() => {
    // Contrato de `useDadosCarteira`: `lancs`, `cots` e `versao` chegam no
    // mesmo commit. Sem isso, o snapshot anterior poderia ficar defasado.
    if (versao === ultimaVersaoRef.current) return;
    ultimaVersaoRef.current = versao;
    const antes = anteriorRef.current;
    anteriorRef.current = { lancs, cots };
    if (!antes) return;

    const antigas = new Map(antes.cots.map((x) => [x.simbolo.toUpperCase(), x.cotacao]));
    const { posicoes: posAntes } = calcularCarteira(antes.lancs, antes.cots);
    const { posicoes: posDepois } = calcularCarteira(lancs, cots);
    const saldoPor = new Map<string, number>();
    for (const p of posDepois) {
      const s = p.simbolo.toUpperCase();
      saldoPor.set(s, (saldoPor.get(s) ?? 0) + p.saldo);
    }

    const nomes = new Map(lancs.map((l) => [l.simbolo.toUpperCase(), l.nome]));
    const mudancas: MudancaPreco[] = [];
    for (const cot of cots) {
      const simbolo = cot.simbolo.toUpperCase();
      const ant = antigas.get(simbolo);
      if (ant == null || Math.abs(ant - cot.cotacao) < 1e-9) continue;
      const saldo = saldoPor.get(simbolo) ?? 0;
      if (Math.abs(saldo) <= EPS) continue;
      mudancas.push({
        simbolo,
        nome: nomes.get(simbolo) ?? MOEDAS[simbolo]?.nome ?? simbolo,
        anterior: ant,
        novo: cot.cotacao,
        variacao: ant > 0 ? ((cot.cotacao - ant) / ant) * 100 : 0,
        saldo,
        impacto: (cot.cotacao - ant) * saldo,
      });
    }
    mudancas.sort((a, b) => Math.abs(b.impacto) - Math.abs(a.impacto));
    if (!mudancas.length) return;

    const resumo: ResumoPrecos = {
      mudancas,
      antes: resumoCarteira(posAntes),
      depois: resumoCarteira(posDepois),
      quando: Date.now(),
    };
    const ultima = atualizacoesRef.current[atualizacoesRef.current.length - 1];
    const repetida = ultima != null
      && ultima.depois.atual === resumo.depois.atual
      && ultima.mudancas.length === resumo.mudancas.length
      && ultima.mudancas.every((m, i) => m.simbolo === resumo.mudancas[i].simbolo && m.novo === resumo.mudancas[i].novo);
    if (repetida) return;

    const lista = [...atualizacoesRef.current, resumo].slice(-LIMITE_HISTORICO_PRECOS);
    atualizacoesRef.current = lista;
    setAtualizacoes(lista);
    guardarHistoricoPrecos(lista);
    setIndiceAtualizacao(lista.length - 1);

    const modo = lerModoAlerta();
    // Desativado: sem aviso, mas o resumo entra no histórico (o gráfico no
    // cabeçalho continua abrindo) e as cotações seguem atualizando.
    if (modo === 'off') {
      ultimoResumoVistoRef.current = resumo.quando;
      return;
    }
    if (precosSilenciados()) {
      ultimoResumoVistoRef.current = resumo.quando;
      return;
    }
    // Assistente (ou outro modal) aberto: guarda a atualização e deixa o efeito
    // de liberação avisar quando a tela voltar a ficar livre.
    if (bloqueado) return;

    if (modo === 'toast') {
      ultimoResumoVistoRef.current = resumo.quando;
      const primeiro = resumo.mudancas[0];
      const texto = resumo.mudancas.length === 1 && primeiro
        ? `Preços atualizados: ${primeiro.simbolo} agora ${brlRef.current(primeiro.novo)}`
        : `Preços atualizados: ${resumo.mudancas.length} ativos`;
      mostrar(texto, 'info', { duracao: 60_000, acao: { rotulo: 'Ver', onClick: abrirResumo } });
    } else {
      const podeAbrir = document.visibilityState === 'visible'
        && (!document.querySelector('[role="dialog"]') || modalAbertoRef.current);
      if (podeAbrir) {
        ultimoResumoVistoRef.current = resumo.quando;
        modalAbertoRef.current = true;
        setModalAberto(true);
      }
    }
  }, [versao, lancs, cots, mostrar, abrirResumo, bloqueado]);

  // Libera o resumo quando a aba volta a ficar visível e não há outro diálogo.
  // Lê os refs para o snapshot atômico; os estados ficam nas deps apenas como
  // gatilho de reexecução.
  useEffect(() => {
    if (!visivel || bloqueado) return;
    const lista = atualizacoesRef.current;
    if (!lista.length) return;
    const ultima = lista[lista.length - 1];
    if (!ultima || ultima.quando === ultimoResumoVistoRef.current) return;
    const modo = lerModoAlerta();
    if (modo === 'off') {
      ultimoResumoVistoRef.current = ultima.quando;
      return;
    }
    if (precosSilenciados()) return;

    if (modo === 'toast') {
      ultimoResumoVistoRef.current = ultima.quando;
      const primeiro = ultima.mudancas[0];
      const texto = ultima.mudancas.length === 1 && primeiro
        ? `Preços atualizados: ${primeiro.simbolo} agora ${brlRef.current(primeiro.novo)}`
        : `Preços atualizados: ${ultima.mudancas.length} ativos`;
      mostrar(texto, 'info', { duracao: 60_000, acao: { rotulo: 'Ver', onClick: abrirResumo } });
      return;
    }

    if (modalAbertoRef.current) return;
    ultimoResumoVistoRef.current = ultima.quando;
    modalAbertoRef.current = true;
    setIndiceAtualizacao(lista.length - 1);
    setModalAberto(true);
  }, [atualizacoes, visivel, bloqueado, modalAberto, mostrar, abrirResumo]);

  useEffect(() => { setMostrarTodosAtivos(false); }, [indiceAtualizacao]);

  function fecharResumo() {
    modalAbertoRef.current = false;
    setModalAberto(false);
    setMostrarTodosAtivos(false);
  }

  function reativar() {
    reativarPrecos();
    setSilencioAte(0);
    mostrar('Alertas de preço reativados.', 'info');
  }

  function silenciar(ms: number, rotulo: string) {
    silenciarPrecos(ms);
    setSilencioAte(Date.now() + ms);
    fecharResumo();
    mostrar(`Alertas de preço silenciados por ${rotulo}.`, 'info', {
      acao: { rotulo: 'Reativar', onClick: reativar },
    });
  }

  const resumoAtual = atualizacoes[indiceAtualizacao] ?? null;
  const deltaAtualizacao = resumoAtual ? resumoAtual.depois.atual - resumoAtual.antes.atual : 0;
  const pctAtualizacao = resumoAtual && resumoAtual.antes.atual > 0
    ? (deltaAtualizacao / resumoAtual.antes.atual) * 100
    : 0;
  const temMaisAtivos = (resumoAtual?.mudancas.length ?? 0) > 5;
  const mudancasVisiveis = resumoAtual
    ? (mostrarTodosAtivos && temMaisAtivos ? resumoAtual.mudancas : resumoAtual.mudancas.slice(0, 5))
    : [];

  return {
    atualizacoes,
    indiceAtualizacao,
    resumoAtual,
    deltaAtualizacao,
    pctAtualizacao,
    temMaisAtivos,
    mudancasVisiveis,
    modalAberto,
    abrirResumo,
    fecharResumo,
    mostrarTodosAtivos,
    alternarTodos: () => setMostrarTodosAtivos((atual) => !atual),
    irPara: (indice: number) => setIndiceAtualizacao(Math.max(0, Math.min(atualizacoes.length - 1, indice))),
    silencioAte,
    silenciar,
    reativar,
  };
}

export type AlertasPrecos = ReturnType<typeof useAlertasPrecos>;
