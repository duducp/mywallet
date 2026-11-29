import { calcularCarteira, EPS } from './carteira.ts';
import { MOEDAS, mercado, resolverId } from '../_shared/coingecko.ts';
import { admin, getAppSecret } from '../_shared/supabase.ts';
import { cors, json } from '../_shared/http.ts';
import type { AnaliseMercado, AtivoAnalise, Cotacao, DestaqueCripto, DestaqueDinheiro, DinheiroAnalise, Lancamento, Risco, SaudeDinheiro, Sugestao, Tendencia } from './tipos.ts';

const BASE_URL = Deno.env.get('DEEPSEEK_BASE_URL') || 'https://api.deepseek.com';
const MODELO = Deno.env.get('DEEPSEEK_MODEL') || 'deepseek-flash';
const AVISO =
  'Conteúdo educativo gerado por IA a partir de dados históricos. Não é recomendação de investimento. Criptomoedas são voláteis e podem perder valor; a decisão é sua.';
const INTERVALO_MIN = 50;
const COOLDOWN_MS = 5 * 60_000;
const LIMITE_ANALISES_DIA = 24;

class LimiteError extends Error {
  status = 429;
}

type Metrica = Omit<AtivoAnalise, 'tendencia' | 'sugestao' | 'confianca' | 'suporte' | 'resistencia' | 'cenario_positivo' | 'cenario_negativo' | 'motivo'>;
type Ponto = { t: number; p: number };

const cacheSeries = new Map<string, { expira: number; pontos: Ponto[] }>();

function rsi(precos: number[], periodo = 14): number | null {
  if (precos.length < periodo + 1) return null;
  let ganhos = 0;
  let perdas = 0;
  for (let i = precos.length - periodo; i < precos.length; i++) {
    const d = precos[i] - precos[i - 1];
    if (d >= 0) ganhos += d;
    else perdas -= d;
  }
  if (perdas === 0) return 100;
  return 100 - 100 / (1 + ganhos / perdas);
}

async function serie(id: string): Promise<Ponto[] | null> {
  const agora = Date.now();
  const salvo = cacheSeries.get(id);
  if (salvo && salvo.expira > agora) return salvo.pontos;
  try {
    const r = await mercado(id, 30);
    if (!r.ok) return null;
    const j = await r.json();
    const pontos = (Array.isArray(j.prices) ? j.prices : [])
      .map((p: unknown) => ({ t: Number((p as unknown[])[0]), p: Number((p as unknown[])[1]) }))
      .filter((p: Ponto) => Number.isFinite(p.t) && Number.isFinite(p.p) && p.p > 0);
    if (pontos.length < 2) return null;
    cacheSeries.set(id, { expira: agora + 5 * 60_000, pontos });
    return pontos;
  } catch {
    return null;
  }
}

function precoPerto(pontos: Ponto[], alvo: number): number | null {
  let melhor: Ponto | null = null;
  for (const p of pontos) {
    if (!melhor || Math.abs(p.t - alvo) < Math.abs(melhor.t - alvo)) melhor = p;
  }
  return melhor?.p ?? null;
}

function fechamentosDiarios(pontos: Ponto[]): number[] {
  const porDia = new Map<string, number>();
  for (const p of pontos) porDia.set(new Date(p.t).toISOString().slice(0, 10), p.p);
  return [...porDia.values()];
}

function numero(v: unknown): number | null {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function texto(v: unknown, limite = 400): string {
  return typeof v === 'string' ? v.slice(0, limite) : '';
}

function normalizarTendencia(v: unknown): Tendencia {
  return v === 'alta' || v === 'baixa' || v === 'lateral' ? v : 'lateral';
}

function normalizarSugestao(v: unknown): Sugestao {
  return v === 'comprar_aos_poucos' || v === 'vender_parcial' || v === 'aguardar' || v === 'manter' ? v : 'manter';
}

function normalizarRisco(v: unknown): Risco {
  return v === 'baixo' || v === 'alto' || v === 'medio' ? v : 'medio';
}

function normalizarSaude(v: unknown): SaudeDinheiro {
  return v === 'boa' || v === 'critica' || v === 'atencao' ? v : 'atencao';
}

const MESES_PT = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

const CATEGORIAS_PT: Record<string, string> = {
  salary: 'Salário',
  freelance: 'Freelance',
  investment: 'Investimentos',
  gift: 'Presente',
  refund: 'Reembolso',
  housing: 'Moradia',
  food: 'Alimentação',
  transport: 'Transporte',
  health: 'Saúde',
  education: 'Educação',
  leisure: 'Lazer',
  shopping: 'Compras',
  bills: 'Contas',
  taxes: 'Impostos',
  other: 'Outros',
};

type EntradaDinheiro = {
  type: string;
  amount: number;
  category: string;
  account: string | null;
  account_to: string | null;
  occurred_on: string;
  description: string;
};

const mesDe = (iso: string) => (iso ?? '').slice(0, 7);

function mesAnteriorDe(mes: string): string {
  const [ano, numero] = mes.split('-').map(Number);
  const data = new Date(ano, (numero ?? 1) - 2, 1);
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}`;
}

function rotuloMes(mes: string): string {
  const [ano, numero] = mes.split('-').map(Number);
  return `${MESES_PT[(numero ?? 1) - 1] ?? ''} de ${ano}`;
}

/**
 * Retrato do dinheiro do usuário: mês atual, mês anterior, categorias de saída
 * e saldo por conta. Transferências só movem saldo entre contas.
 */
async function dinheiroDoUsuario(userId: string) {
  const linhas: EntradaDinheiro[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await admin
      .from('financial_entries')
      .select('type, amount, category, account, account_to, occurred_on, description')
      .eq('user_id', userId)
      .order('occurred_on', { ascending: true })
      .order('id', { ascending: true })
      .range(de, de + 999);
    if (error) {
      console.error('analise dinheiro:', error.message);
      return null;
    }
    linhas.push(...((data ?? []) as EntradaDinheiro[]));
    if (!data || data.length < 1000) break;
  }
  if (!linhas.length) return null;

  const agora = new Date();
  const mesAtual = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}`;
  const mesAnterior = mesAnteriorDe(mesAtual);

  const somas = new Map<string, { entradas: number; saidas: number }>();
  const categorias = new Map<string, number>();
  const categoriasAnterior = new Map<string, number>();
  const contas = new Map<string, number>();
  let maiorSaida: { descricao: string; valor: number; data: string } | null = null;

  const somar = (mapa: Map<string, number>, chave: string | null | undefined, valor: number) => {
    const nome = chave?.trim();
    if (!nome) return;
    mapa.set(nome, (mapa.get(nome) ?? 0) + valor);
  };

  for (const linha of linhas) {
    const mes = mesDe(linha.occurred_on);
    const chave = linha.type === 'income' ? 'income' : linha.type === 'expense' ? 'expense' : 'transfer';
    const valor = Number(linha.amount) || 0;

    if (chave === 'transfer') {
      somar(contas, linha.account, -valor);
      somar(contas, linha.account_to, valor);
      continue;
    }

    const registro = somas.get(mes) ?? { entradas: 0, saidas: 0 };
    if (chave === 'income') registro.entradas += valor;
    else registro.saidas += valor;
    somas.set(mes, registro);

    somar(contas, linha.account, chave === 'income' ? valor : -valor);

    if (chave === 'expense' && (mes === mesAtual || mes === mesAnterior)) {
      const rotulo = CATEGORIAS_PT[linha.category] ?? linha.category;
      if (mes === mesAtual) {
        categorias.set(rotulo, (categorias.get(rotulo) ?? 0) + valor);
        if (!maiorSaida || valor > maiorSaida.valor) {
          maiorSaida = { descricao: linha.description || 'Movimentação', valor, data: linha.occurred_on };
        }
      } else {
        categoriasAnterior.set(rotulo, (categoriasAnterior.get(rotulo) ?? 0) + valor);
      }
    }
  }

  const atual = somas.get(mesAtual) ?? { entradas: 0, saidas: 0 };
  const anterior = somas.get(mesAnterior);
  const totalSaidas = atual.saidas;
  const r2 = (valor: number) => Number(valor.toFixed(2));
  const saldo = r2(atual.entradas - atual.saidas);
  const economiaPct = atual.entradas > 0 ? r2((saldo / atual.entradas) * 100) : null;

  const categoriasOrdenadas = [...categorias.entries()]
    .map(([rotulo, valor]) => ({
      rotulo,
      valor: r2(valor),
      pct: totalSaidas > 0 ? r2((valor / totalSaidas) * 100) : 0,
    }))
    .sort((a, b) => b.valor - a.valor)
    .slice(0, 5);

  // Destaques calculados aqui: os números da frase nunca vêm da IA.
  const variacao = (agora: number, antes: number) =>
    antes > 0 ? r2(((agora - antes) / antes) * 100) : null;
  const destaques: DestaqueDinheiro[] = [];
  const maior = categoriasOrdenadas[0];
  if (maior) {
    destaques.push({ tipo: 'maior_categoria', rotulo: maior.rotulo, valor: maior.valor, pct: maior.pct });
  }

  // Categoria que mais cresceu em relação ao mês passado.
  let subiu: { rotulo: string; variacaoPct: number } | null = null;
  for (const categoria of categoriasOrdenadas) {
    const antes = categoriasAnterior.get(categoria.rotulo) ?? 0;
    if (antes <= 0) continue;
    const variacaoPct = r2(((categoria.valor - antes) / antes) * 100);
    if (variacaoPct > 0 && (!subiu || variacaoPct > subiu.variacaoPct)) {
      subiu = { rotulo: categoria.rotulo, variacaoPct };
    }
  }
  if (subiu) {
    destaques.push({
      tipo: 'categoria_variacao',
      rotulo: subiu.rotulo,
      variacaoPct: subiu.variacaoPct,
      mesAnterior: rotuloMes(mesAnterior),
    });
  }

  if (anterior) {
    destaques.push({
      tipo: 'saidas',
      variacaoPct: variacao(atual.saidas, anterior.saidas),
      mesAnterior: rotuloMes(mesAnterior),
    });
    destaques.push({
      tipo: 'entradas',
      variacaoPct: variacao(atual.entradas, anterior.entradas),
      mesAnterior: rotuloMes(mesAnterior),
    });
  }

  destaques.push({ tipo: 'economia', saldo, pct: economiaPct });

  const dias = Math.max(1, agora.getDate());
  if (atual.saidas > 0) {
    destaques.push({ tipo: 'media_diaria', valor: r2(atual.saidas / dias), dias });
  }

  if (maiorSaida) {
    destaques.push({
      tipo: 'maior_saida',
      descricao: maiorSaida.descricao,
      valor: r2(maiorSaida.valor),
      data: maiorSaida.data,
    });
  }

  const contasOrdenadas = [...contas.entries()]
    .map(([nome, saldo]) => ({ nome, saldo: r2(saldo) }))
    .sort((a, b) => b.saldo - a.saldo);
  const negativa = [...contasOrdenadas].filter((conta) => conta.saldo < 0).sort((a, b) => a.saldo - b.saldo)[0];
  if (negativa) {
    destaques.push({ tipo: 'conta_negativa', nome: negativa.nome, valor: negativa.saldo });
  }

  return {
    mes: {
      rotulo: rotuloMes(mesAtual),
      entradas: r2(atual.entradas),
      saidas: r2(atual.saidas),
      saldo,
      economiaPct,
    },
    anterior: anterior
      ? {
          rotulo: rotuloMes(mesAnterior),
          entradas: r2(anterior.entradas),
          saidas: r2(anterior.saidas),
          saldo: r2(anterior.entradas - anterior.saidas),
        }
      : null,
    categorias: categoriasOrdenadas,
    destaques,
    contas: contasOrdenadas,
  };
}

function normalizarLancamento(l: Record<string, unknown>): Lancamento {
  return {
    ...(l as unknown as Lancamento),
    numero: Number(l.numero),
    quantidade: Number(l.quantidade),
    valor: Number(l.valor),
    taxa: Number(l.taxa ?? 0),
    cotacao: Number(l.cotacao),
  };
}

async function lancamentosDoUsuario(userId: string): Promise<Lancamento[]> {
  const todos: Lancamento[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await admin
      .from('lancamentos')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .range(de, de + 999);
    if (error) {
      console.error('analise lancamentos:', error.message);
      throw new Error('Não consegui ler os seus lançamentos agora.');
    }
    todos.push(...(data ?? []).map(normalizarLancamento));
    if (!data || data.length < 1000) break;
  }
  return todos;
}

async function cotacoesGlobais(): Promise<Cotacao[]> {
  const { data, error } = await admin
    .from('precos_mercado')
    .select('simbolo, preco_brl, atualizado_em, coingecko_id');
  if (error) {
    console.error('analise precos:', error.message);
    throw new Error('Não consegui ler os preços agora.');
  }
  return (data ?? []).map((g) => ({
    simbolo: g.simbolo,
    cotacao: Number(g.preco_brl),
    data_cotacao: String(g.atualizado_em ?? '').slice(0, 10),
    coingecko_id: g.coingecko_id,
  }));
}

async function gerarPara(userId: string, manual = true): Promise<AnaliseMercado> {
  const chave = await getAppSecret('deepseek_api_key');
  if (!chave) throw new Error('A análise ainda não foi configurada (falta a chave DeepSeek no Vault).');

  const { data: anterior } = await admin
    .from('analises_mercado')
    .select('atualizado_em')
    .eq('user_id', userId)
    .maybeSingle();
  if (anterior?.atualizado_em && Date.now() - new Date(anterior.atualizado_em).getTime() < COOLDOWN_MS) {
    throw new LimiteError('A análise foi atualizada há menos de 5 minutos. Tente de novo em instantes.');
  }

  if (manual) {
    const desde = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
    const { count, error } = await admin
      .from('analises_uso')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .gte('criado_em', desde);
    if (error) {
      console.error('analises_uso count:', error.message);
    } else if ((count ?? 0) >= LIMITE_ANALISES_DIA) {
      throw new LimiteError('Você chegou ao limite diário de 24 análises. Tente de novo amanhã.');
    }
  }

  const [lancs, cots, dinheiro] = await Promise.all([
    lancamentosDoUsuario(userId),
    cotacoesGlobais(),
    dinheiroDoUsuario(userId),
  ]);
  const { posicoes } = calcularCarteira(lancs, cots);
  const abertas = posicoes
    .filter((p) => Math.abs(p.saldo) > EPS)
    .sort((a, b) => (b.valorAtual ?? 0) - (a.valorAtual ?? 0))
    .slice(0, 10);

  if (!abertas.length && !dinheiro) {
    throw new Error('Você ainda não tem dados para analisar. Registre uma compra ou uma movimentação de dinheiro.');
  }

  const total = abertas.reduce((s, p) => s + Math.abs(p.valorAtual ?? p.custo), 0) || 1;

  const metricas: Metrica[] = [];
  for (const p of abertas) {
    const id =
      cots.find((c) => c.simbolo.toUpperCase() === p.simbolo.toUpperCase())?.coingecko_id ??
      lancs.find((l) => l.simbolo.toUpperCase() === p.simbolo.toUpperCase())?.coingecko_id ??
      MOEDAS[p.simbolo.toUpperCase()]?.id ??
      (await resolverId({ coingecko_id: null, simbolo: p.simbolo }));

    const pontos = id ? await serie(id) : null;
    const ultimoPonto = pontos?.[pontos.length - 1] ?? null;
    const ultimo = ultimoPonto?.p ?? null;
    const preco7 = pontos && ultimoPonto ? precoPerto(pontos, ultimoPonto.t - 7 * 86400000) : null;
    const preco30 = pontos?.[0]?.p ?? null;
    const diarios = pontos ? fechamentosDiarios(pontos) : null;
    const precoAtual = p.cotacao ?? ultimo;

    metricas.push({
      simbolo: p.simbolo,
      nome: p.nome,
      plataforma: p.plataforma,
      saldo: p.saldo,
      precoMedio: p.medio,
      precoAtual,
      valorAtual: p.valorAtual,
      lucro: p.lucro,
      lucroPct: p.pct,
      peso: (Math.abs(p.valorAtual ?? p.custo) / total) * 100,
      variacao7d: precoAtual != null && preco7 ? ((precoAtual - preco7) / preco7) * 100 : null,
      variacao30d: precoAtual != null && preco30 ? ((precoAtual - preco30) / preco30) * 100 : null,
      rsi14: diarios ? rsi(diarios) : null,
      minimo30: pontos ? Math.min(...pontos.map((ponto) => ponto.p)) : null,
      maximo30: pontos ? Math.max(...pontos.map((ponto) => ponto.p)) : null,
    });
  }

  // Destaques de cripto calculados aqui (nada vem da IA).
  const destaquesCripto: DestaqueCripto[] = [];
  const com30 = metricas.filter((m) => m.variacao30d != null);
  const melhor = [...com30].sort((a, b) => (b.variacao30d ?? 0) - (a.variacao30d ?? 0))[0];
  const pior = [...com30].sort((a, b) => (a.variacao30d ?? 0) - (b.variacao30d ?? 0))[0];
  if (melhor) {
    destaquesCripto.push({
      tipo: 'ativo_variacao',
      simbolo: melhor.simbolo,
      nome: melhor.nome,
      variacaoPct: Number((melhor.variacao30d ?? 0).toFixed(2)),
      janela: '30d',
      positivo: true,
    });
  }
  if (pior && pior.simbolo !== melhor?.simbolo) {
    destaquesCripto.push({
      tipo: 'ativo_variacao',
      simbolo: pior.simbolo,
      nome: pior.nome,
      variacaoPct: Number((pior.variacao30d ?? 0).toFixed(2)),
      janela: '30d',
      positivo: false,
    });
  }
  const maiorPos = [...metricas].sort((a, b) => b.peso - a.peso)[0];
  if (maiorPos) {
    destaquesCripto.push({
      tipo: 'maior_posicao',
      simbolo: maiorPos.simbolo,
      nome: maiorPos.nome,
      pesoPct: Number(maiorPos.peso.toFixed(2)),
    });
  }
  if (metricas.length) {
    const lucroTotal = metricas.reduce((soma, m) => soma + (m.lucro ?? 0), 0);
    const custoTotal = metricas.reduce((soma, m) => soma + m.precoMedio * m.saldo, 0);
    destaquesCripto.push({
      tipo: 'resultado',
      valor: Number(lucroTotal.toFixed(2)),
      pct: custoTotal > 0 ? Number(((lucroTotal / custoTotal) * 100).toFixed(2)) : null,
    });
  }
  if (maiorPos && metricas.length > 1 && maiorPos.peso >= 50) {
    destaquesCripto.push({
      tipo: 'concentracao',
      simbolo: maiorPos.simbolo,
      pesoPct: Number(maiorPos.peso.toFixed(2)),
    });
  }

  const resumoDados = metricas.map((m) => ({
    simbolo: m.simbolo,
    nome: m.nome,
    plataforma: m.plataforma,
    saldo: Number(m.saldo.toFixed(8)),
    preco_medio: Number(m.precoMedio.toFixed(2)),
    preco_atual: m.precoAtual != null ? Number(m.precoAtual.toFixed(2)) : null,
    valor_atual: m.valorAtual != null ? Number(m.valorAtual.toFixed(2)) : null,
    lucro_reais: m.lucro != null ? Number(m.lucro.toFixed(2)) : null,
    lucro_pct: m.lucroPct != null ? Number(m.lucroPct.toFixed(2)) : null,
    peso_carteira_pct: Number(m.peso.toFixed(2)),
    variacao_7d_pct: m.variacao7d != null ? Number(m.variacao7d.toFixed(2)) : null,
    variacao_30d_pct: m.variacao30d != null ? Number(m.variacao30d.toFixed(2)) : null,
    rsi_14: m.rsi14 != null ? Number(m.rsi14.toFixed(1)) : null,
    minimo_30d: m.minimo30 != null ? Number(m.minimo30.toFixed(2)) : null,
    maximo_30d: m.maximo30 != null ? Number(m.maximo30.toFixed(2)) : null,
  }));

  const sistema = `Você é um analista financeiro do MyWallet, em português do Brasil.
Analise SOMENTE os dados fornecidos: posições de cripto (com métricas de preço dos últimos 30 dias) e o fluxo de dinheiro em reais.

DINHEIRO
- Use o bloco "Dinheiro" (mês atual, mês anterior, categorias de saída e saldo por conta).
- Transferências entre contas NÃO são receita nem despesa: ignore no fluxo.
- Avalie taxa de economia (saldo ÷ entradas), maiores categorias de saída, diferença para o mês anterior e contas negativas.
- Se não vier o bloco Dinheiro, NÃO inclua o campo "dinheiro" na resposta.

CRIPTO
- Considere concentração, preço médio, lucro/prejuízo, RSI, tendência de 7/30 dias, distância de suporte/resistência.
- Se não houver ativos, devolva "ativos": [].

Regras gerais:
- Não prometa retornos e não trate cenários como certeza. Use linguagem probabilística.
- "Prever" significa descrever cenários prováveis e gatilhos, não garantir o futuro.
- Sugestões de cripto permitidas: manter, comprar_aos_poucos, vender_parcial, aguardar.
- Se os dados forem insuficientes para um ativo, seja conservador (aguardar/manter) e explique.
- Responda APENAS com JSON válido, sem markdown, no formato:
{
  "resumo": "2 a 4 frases sobre a carteira e o momento",
  "risco": "baixo|medio|alto",
  "diversificacao": "1 a 2 frases sobre concentração e correlação",
  "alertas": ["até 4 alertas curtos"],
  "ativos": [
    {
      "simbolo": "BTC",
      "tendencia": "alta|baixa|lateral",
      "sugestao": "manter|comprar_aos_poucos|vender_parcial|aguardar",
      "confianca": 0,
      "suporte": 0,
      "resistencia": 0,
      "cenario_positivo": "o que pode acontecer se X",
      "cenario_negativo": "o que pode acontecer se Y",
      "motivo": "justificativa curta ligada aos dados"
    }
  ],
  "dinheiro": {
    "resumo": "2 a 3 frases sobre o fluxo do mês",
    "saude": "boa|atencao|critica",
    "alertas": ["até 3 alertas curtos"],
    "sugestoes": ["até 3 ações práticas e educativas"]
  }
}
Inclua exatamente um item em "ativos" para cada símbolo recebido.`;

  const usuario = `Dados da carteira (JSON):\n${JSON.stringify(resumoDados)}\n\nDados de dinheiro (JSON):\n${JSON.stringify(dinheiro)}\n\nGere a análise.`;

  const r = await fetch(`${BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', Authorization: `Bearer ${chave}` },
    body: JSON.stringify({
      model: MODELO,
      messages: [
        { role: 'system', content: sistema },
        { role: 'user', content: usuario },
      ],
      temperature: 0.4,
      max_tokens: 2200,
      thinking: { type: 'disabled' },
    }),
  });
  if (!r.ok) {
    const t = await r.text();
    console.error('analise: IA', r.status, t.slice(0, 300));
    throw new Error('A análise está indisponível agora. Tente de novo em instantes.');
  }

  const j = await r.json();
  const conteudo = String(j.choices?.[0]?.message?.content ?? '').trim();
  let bruto: Record<string, unknown> = {};
  try {
    bruto = JSON.parse(conteudo.replace(/^```json\s*|```$/g, '').trim());
  } catch {
    throw new Error('A IA não devolveu uma análise válida. Tente de novo.');
  }

  const modeloAtivos = Array.isArray(bruto.ativos) ? bruto.ativos as Record<string, unknown>[] : [];
  const porSimbolo = new Map(modeloAtivos.map((a) => [String(a.simbolo ?? '').toUpperCase(), a]));

  const ativos: AtivoAnalise[] = metricas.map((m) => {
    const a = porSimbolo.get(m.simbolo.toUpperCase()) ?? {};
    return {
      ...m,
      tendencia: normalizarTendencia(a.tendencia),
      sugestao: normalizarSugestao(a.sugestao),
      confianca: Math.max(0, Math.min(100, numero(a.confianca) ?? 50)),
      suporte: numero(a.suporte),
      resistencia: numero(a.resistencia),
      cenario_positivo: texto(a.cenario_positivo, 400) || 'Cenário não detalhado pela IA.',
      cenario_negativo: texto(a.cenario_negativo, 400) || 'Cenário não detalhado pela IA.',
      motivo: texto(a.motivo, 400) || 'Sem justificativa detalhada.',
    };
  });

  const dinheiroIA = (bruto.dinheiro ?? {}) as Record<string, unknown>;
  const dinheiroAnalise: DinheiroAnalise | undefined = dinheiro
    ? {
        resumo: texto(dinheiroIA.resumo, 800) || 'Sem resumo do dinheiro.',
        saude: normalizarSaude(dinheiroIA.saude),
        alertas: (Array.isArray(dinheiroIA.alertas) ? dinheiroIA.alertas : [])
          .map((a) => texto(a, 200)).filter(Boolean).slice(0, 3),
        sugestoes: (Array.isArray(dinheiroIA.sugestoes) ? dinheiroIA.sugestoes : [])
          .map((a) => texto(a, 240)).filter(Boolean).slice(0, 3),
        mes: dinheiro.mes,
        anterior: dinheiro.anterior,
        categorias: dinheiro.categorias,
        destaques: dinheiro.destaques,
        contas: dinheiro.contas,
      }
    : undefined;

  const analise: AnaliseMercado = {
    geradoEm: new Date().toISOString(),
    resumo: texto(bruto.resumo, 1200) || 'Não foi possível resumir a carteira.',
    risco: normalizarRisco(bruto.risco),
    diversificacao: texto(bruto.diversificacao, 600) || 'Concentração não detalhada.',
    alertas: (Array.isArray(bruto.alertas) ? bruto.alertas : []).map((a) => texto(a, 200)).filter(Boolean).slice(0, 4),
    ativos,
    ...(destaquesCripto.length ? { destaques: destaquesCripto } : {}),
    ...(dinheiroAnalise ? { dinheiro: dinheiroAnalise } : {}),
    aviso: AVISO,
  };

  const { error } = await admin.from('analises_mercado').upsert({
    user_id: userId,
    analise,
    gerado_em: analise.geradoEm,
    atualizado_em: new Date().toISOString(),
  }, { onConflict: 'user_id' });
  if (error) {
    console.error('analise salvar:', error.message);
    throw new Error('Não consegui salvar a análise agora.');
  }

  if (manual) {
    const { error: erroUso } = await admin.from('analises_uso').insert({ user_id: userId });
    if (erroUso) console.error('analises_uso insert:', erroUso.message);
  }

  return analise;
}

async function gerarLote() {
  const inicio = Date.now();
  // Quem tem posições de cripto ou movimentações de dinheiro entra no lote.
  const [{ data: deCripto }, { data: deDinheiro }] = await Promise.all([
    admin.from('lancamentos').select('user_id').limit(5000),
    admin.from('financial_entries').select('user_id').limit(5000),
  ]);

  const usuarios = [...new Set(
    [...(deCripto ?? []), ...(deDinheiro ?? [])].map((linha) => String(linha.user_id)),
  )];
  const { data: ultimas } = await admin
    .from('analises_mercado')
    .select('user_id, atualizado_em')
    .in('user_id', usuarios);

  const ultimo = new Map((ultimas ?? []).map((a) => [String(a.user_id), String(a.atualizado_em)]));
  const limite = Date.now() - INTERVALO_MIN * 60_000;
  const pendentes = usuarios
    .filter((id) => {
      const quando = ultimo.get(id);
      return !quando || new Date(quando).getTime() < limite;
    })
    .sort((a, b) => (ultimo.get(a) ?? '').localeCompare(ultimo.get(b) ?? ''));

  let gerados = 0;
  let pulados = usuarios.length - pendentes.length;
  const erros: { user_id: string; erro: string }[] = [];

  for (const id of pendentes) {
    if (Date.now() - inicio > 100_000) break;
    try {
      await gerarPara(id, false);
      gerados++;
    } catch (e) {
      const mensagem = (e as Error).message;
      if (/dados para analisar/i.test(mensagem)) {
        pulados++;
      } else {
        console.error('analise lote', id, mensagem);
        erros.push({ user_id: id, erro: mensagem });
      }
    }
  }

  return json({ ok: true, usuarios: usuarios.length, gerados, pulados, erros });
}

// O token já foi validado por admin.auth.getUser; aqui só lemos o claim `aal`.
// Usuários com fator verificado só recebem dados da carteira em AAL2.
function jwtAal(token: string): string {
  try {
    const parte = token.split('.')[1] ?? '';
    const json = atob(parte.replace(/-/g, '+').replace(/_/g, '/'));
    const claims = JSON.parse(json) as { aal?: unknown };
    return typeof claims.aal === 'string' ? claims.aal : 'aal1';
  } catch {
    return 'aal1';
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors() });

  const cronSecret = (await getAppSecret('analises_secret')) ?? '';
  const segredo = req.headers.get('x-cron-secret') ?? '';
  const autorizacao = req.headers.get('authorization') ?? '';
  const token = autorizacao.replace(/^Bearer\s+/i, '');

  if (cronSecret && segredo === cronSecret) {
    try {
      return await gerarLote();
    } catch (e) {
      console.error('analise lote:', e);
      return json({ ok: false, erro: (e as Error).message }, 500);
    }
  }

  if (!token) return json({ erro: 'Não autenticado.' }, 401);

  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return json({ erro: 'Sessão inválida. Entre de novo.' }, 401);

  const temFator = (data.user.factors ?? []).some(
    (f) => f.status === 'verified' && f.factor_type !== 'recovery_code',
  );
  if (temFator && jwtAal(token) !== 'aal2') {
    return json({ erro: 'Confirme o segundo fator antes de gerar a análise.' }, 403);
  }

  const { data: perfil, error: erroPerfil } = await admin
    .from('usuarios')
    .select('status')
    .eq('id', data.user.id)
    .maybeSingle();
  if (!erroPerfil && perfil?.status !== 'aprovado') {
    return json({ erro: 'Cadastro aguardando aprovação.' }, 403);
  }

  try {
    const analise = await gerarPara(data.user.id);
    return json(analise);
  } catch (e) {
    console.error('analise:', e);
    const status = e instanceof LimiteError ? e.status : 500;
    return json({ erro: (e as Error).message }, status);
  }
});
