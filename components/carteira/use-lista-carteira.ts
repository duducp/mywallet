'use client';

import { useEffect, useMemo, useState } from 'react';
import { EPS, totalLancamento, type Lancamento, type Posicao } from '@/lib/carteira';
import type { FiltroCarteira } from '@/components/carteira/dialogo-filtros';

export type SecaoOrdem = 'posicoes' | 'lancamentos';
type Dir = 'asc' | 'desc';
type CampoL = 'data' | 'numero' | 'valor' | 'resultado' | 'cotacao' | 'quantidade';
type CampoP = 'custo' | 'lucro' | 'cotacao' | 'saldo' | 'ativo';

export const FILTRO_VAZIO: FiltroCarteira = { ativo: '', plataforma: '', de: '', ate: '' };
// A lista é renderizada em blocos; os cálculos continuam usando todos os
// lançamentos (custo médio e realizado).
const PAGINA_LANCAMENTOS = 50;
const OPCOES_L: { v: CampoL; t: string }[] = [
  { v: 'data', t: 'Data' },
  { v: 'numero', t: 'Número' },
  { v: 'valor', t: 'Valor investido/recebido' },
  { v: 'resultado', t: 'Resultado' },
  { v: 'cotacao', t: 'Cotação' },
  { v: 'quantidade', t: 'Quantidade' },
];
const OPCOES_P: { v: CampoP; t: string }[] = [
  { v: 'custo', t: 'Valor investido' },
  { v: 'lucro', t: 'Resultado' },
  { v: 'cotacao', t: 'Cotação' },
  { v: 'saldo', t: 'Quantidade' },
  { v: 'ativo', t: 'Ativo' },
];

// vazios ficam sempre no fim, qualquer que seja a direção
function comparar(a: number | string | null, b: number | string | null, dir: Dir): number {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  const r = a < b ? -1 : a > b ? 1 : 0;
  return dir === 'asc' ? r : -r;
}

/**
 * Filtros e ordenação da aba Cripto. Ativo e plataforma valem para posições e
 * lançamentos; o período só para os lançamentos; cada seção tem a sua ordem.
 */
export function useListaCarteira(lancs: Lancamento[], posicoes: Posicao[], resultado: Map<string, number>) {
  const [filtro, setFiltro] = useState<FiltroCarteira>(FILTRO_VAZIO);
  const [visiveisL, setVisiveisL] = useState(PAGINA_LANCAMENTOS);
  const [ordemL, setOrdemL] = useState<{ campo: CampoL; dir: Dir }>({ campo: 'data', dir: 'desc' });
  const [ordemP, setOrdemP] = useState<{ campo: CampoP; dir: Dir }>({ campo: 'custo', dir: 'desc' });
  // Qual seção o diálogo de filtros e o botão Ordem estão editando.
  const [secaoOrdem, setSecaoOrdem] = useState<SecaoOrdem>('posicoes');

  // Filtro ou ordenação novos voltam para o primeiro bloco da lista.
  useEffect(() => {
    setVisiveisL(PAGINA_LANCAMENTOS);
  }, [filtro, ordemL]);

  const ativos = useMemo(() => [...new Set(lancs.map((l) => l.simbolo))].sort(), [lancs]);
  const plataformas = useMemo(() => [...new Set(lancs.map((l) => l.plataforma))].sort(), [lancs]);

  const passaAP = (s: string, p: string) => (!filtro.ativo || s === filtro.ativo) && (!filtro.plataforma || p === filtro.plataforma);
  const nFiltros = [filtro.ativo, filtro.plataforma, filtro.de, filtro.ate].filter(Boolean).length;

  // lista de lançamentos: o período vale só aqui
  const lista = useMemo(() => {
    const chave = (l: Lancamento): number | string | null => {
      switch (ordemL.campo) {
        case 'data': return l.data;
        case 'numero': return l.numero ?? null;
        case 'valor': return totalLancamento(l);
        case 'resultado': return l.tipo === 'venda' ? (resultado.get(l.id) ?? null) : null;
        case 'cotacao': return l.cotacao;
        default: return l.quantidade;
      }
    };
    return lancs
      .filter((l) => passaAP(l.simbolo, l.plataforma) && (!filtro.de || l.data >= filtro.de) && (!filtro.ate || l.data <= filtro.ate))
      .sort((a, b) =>
        comparar(chave(a), chave(b), ordemL.dir) ||
        comparar(a.data, b.data, 'desc') ||
        comparar(a.numero ?? 0, b.numero ?? 0, 'desc'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lancs, filtro, ordemL, resultado]);

  const listaVisivel = useMemo(
    () => lista.slice(0, visiveisL),
    [lista, visiveisL],
  );

  const posAP = useMemo(
    () => posicoes.filter((p) => passaAP(p.simbolo, p.plataforma)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [posicoes, filtro]
  );
  const abertas = useMemo(() => {
    const chave = (p: Posicao): number | string | null =>
      ordemP.campo === 'custo' ? p.custo
        : ordemP.campo === 'lucro' ? p.lucro
        : ordemP.campo === 'cotacao' ? p.cotacao
        : ordemP.campo === 'saldo' ? p.saldo
        : p.simbolo;
    return posAP.filter((p) => Math.abs(p.saldo) > EPS).sort((a, b) => comparar(chave(a), chave(b), ordemP.dir));
  }, [posAP, ordemP]);

  const semCot = abertas.length - abertas.filter((p) => p.valorAtual != null).length;
  const opcoesOrdem = secaoOrdem === 'lancamentos' ? OPCOES_L : OPCOES_P;
  const ordemAtual = secaoOrdem === 'lancamentos' ? ordemL : ordemP;
  function mudarCampoOrdem(campo: string) {
    if (secaoOrdem === 'lancamentos') setOrdemL((o) => ({ ...o, campo: campo as CampoL }));
    else setOrdemP((o) => ({ ...o, campo: campo as CampoP }));
  }
  function mudarDirecao(dir: Dir) {
    if (secaoOrdem === 'lancamentos') setOrdemL((o) => ({ ...o, dir }));
    else setOrdemP((o) => ({ ...o, dir }));
  }

  return {
    filtro, setFiltro, nFiltros, ativos, plataformas,
    lista, listaVisivel, temMais: lista.length > visiveisL, carregarMais: () => setVisiveisL((n) => n + PAGINA_LANCAMENTOS),
    abertas, semCot,
    secaoOrdem, setSecaoOrdem, opcoesOrdem, ordemAtual, mudarCampoOrdem, mudarDirecao,
  };
}
