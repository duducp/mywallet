import type { SupabaseClient } from '@supabase/supabase-js';
import { buscarCotacoes, buscarLancamentos, completarCompra, type Lancamento } from '@/lib/supabase';
import { calcularCarteira, ordenar, EPS } from '@/lib/carteira';
import { categoriesOf, categoryLabel, type EntryType } from '@/lib/finance';
import { atualizarPrecos } from '@/lib/precos';
import { MOEDAS } from '@/lib/util';
import { historico, precos as precosCoinGecko, resolverIdNoServidor } from '@/lib/coingecko';
import type { Bloco } from '@/lib/chat-blocos';

// Ferramentas do assistente: definições enviadas à IA e execução no banco.
export type Resultado = { texto: string; mudou?: boolean; ui?: Bloco[] };

const num = (v: unknown): number | null =>
  v == null || v === '' ? null : Number.isFinite(Number(v)) ? Number(v) : null;
export const txt = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
export const dataOk = (d: string) => d.length === 10 && !isNaN(Date.parse(d));
const r2 = (v: number) => v.toFixed(2);
const q8 = (v: number) => Number(v.toFixed(8));

const semAcento = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

// Aceita o valor tecnico ('food'), o rotulo em pt-BR ('Alimentação') ou nada.
function categoriaValida(type: EntryType, bruta: string): string {
  const alvo = semAcento(bruta);
  if (!alvo) return 'other';
  const lista = categoriesOf(type);
  const achada = lista.find(
    (c) => semAcento(c.value) === alvo || semAcento(c.label) === alvo,
  );
  return achada?.value ?? 'other';
}

const mesOk = (m: string) => /^\d{4}-\d{2}$/.test(m);

// Tabela ainda não criada (código antes do SQL): o app continua funcionando.
const tabelaAusente = (e: { code?: string; message?: string } | null) =>
  e?.code === '42P01' || e?.code === 'PGRST205' || /relation .* does not exist/i.test(e?.message ?? '');

/**
 * Histórico de dinheiro em uma passada: totais (global e do mês), saldo por
 * conta e as transferências mais recentes. Transferência não é receita nem
 * despesa: só move o saldo entre contas.
 */
async function historicoDinheiro(sb: SupabaseClient, mes?: string) {
  let totalEntradas = 0;
  let totalSaidas = 0;
  let entradasMes = 0;
  let saidasMes = 0;
  let caixinha = 0;
  let disponivel = 0;
  const contas = new Map<string, number>();
  const transferencias: {
    id?: string; descricao?: string; de: string | null; para: string | null; valor: number; data?: string;
  }[] = [];

  const somarConta = (nome: string | null | undefined, valor: number) => {
    const conta = nome?.trim();
    if (!conta) return;
    contas.set(conta, (contas.get(conta) ?? 0) + valor);
  };

  for (let de = 0; ; de += 1000) {
    // Ordem fixa: páginas sem ORDER BY podem repetir ou pular linhas.
    const { data, error } = await sb
      .from('financial_entries')
      .select('id, type, amount, category, account, account_to, description, occurred_on')
      .order('occurred_on', { ascending: false })
      .order('created_at', { ascending: false })
      .range(de, de + 999);
    if (error) return null;

    for (const linha of data ?? []) {
      const e = linha as {
        id?: string; type?: string; amount?: number; category?: string; account?: string | null;
        account_to?: string | null; description?: string; occurred_on?: string;
      };
      const valor = Number(e.amount ?? 0);
      const noMes = !mes || (e.occurred_on ?? '').startsWith(mes);
      const ehCaixinha = e.category === 'savings';
      if (e.type === 'income') {
        disponivel += valor;
        if (ehCaixinha) caixinha -= valor;
        if (!ehCaixinha) {
          totalEntradas += valor;
          if (noMes) entradasMes += valor;
        }
        somarConta(e.account, valor);
      } else if (e.type === 'expense') {
        disponivel -= valor;
        if (ehCaixinha) caixinha += valor;
        if (!ehCaixinha) {
          totalSaidas += valor;
          if (noMes) saidasMes += valor;
        }
        somarConta(e.account, -valor);
      } else if (e.type === 'transfer') {
        somarConta(e.account, -valor);
        somarConta(e.account_to, valor);
        transferencias.push({
          id: e.id,
          descricao: e.description,
          de: e.account ?? null,
          para: e.account_to ?? null,
          valor: Number(r2(valor)),
          data: e.occurred_on,
        });
      }
    }
    if (!data || data.length < 1000) break;
  }

  return {
    global: {
      entradas: Number(r2(totalEntradas)),
      saidas: Number(r2(totalSaidas)),
      saldo: Number(r2(disponivel)),
      caixinha: Number(r2(caixinha)),
    },
    mes: mes
      ? { entradas: Number(r2(entradasMes)), saidas: Number(r2(saidasMes)), saldo: Number(r2(entradasMes - saidasMes)) }
      : null,
    contas: [...contas]
      .map(([conta, saldo]) => ({ conta, saldo: Number(r2(saldo)) }))
      .sort((a, b) => b.saldo - a.saldo || a.conta.localeCompare(b.conta, 'pt-BR')),
    transferencias: transferencias.slice(0, 5),
  };
}

const TOOLS = [
  {
    name: 'registrar_compra',
    description: 'Registra uma compra de criptomoeda. Precisa de simbolo, plataforma, data e pelo menos 2 entre valor_investido, quantidade e cotacao.',
    input_schema: {
      type: 'object',
      properties: {
        simbolo: { type: 'string', description: 'Simbolo da cripto, ex.: BTC' },
        plataforma: { type: 'string', description: 'Corretora ou plataforma, ex.: Binance' },
        data: { type: 'string', description: 'Data da compra no formato AAAA-MM-DD' },
        valor_investido: { type: 'number', description: 'Total pago bruto em reais, sem a taxa' },
        quantidade: { type: 'number', description: 'Quantidade de cripto comprada' },
        cotacao: { type: 'number', description: 'Preco em reais de 1 unidade na compra' },
        taxa: { type: 'number', description: 'Taxa cobrada pela corretora em reais (opcional). Nao inclua a taxa no valor.' },
      },
      required: ['simbolo', 'plataforma', 'data'],
    },
  },
  {
    name: 'registrar_venda',
    description: 'Registra a venda de um ativo em uma plataforma. A venda NAO se liga a uma compra especifica: ela baixa o saldo do ativo naquela plataforma e o saldo nunca pode ficar negativo. Precisa de simbolo, data, a quantidade (ou vender_tudo) e valor_recebido ou cotacao_venda.',
    input_schema: {
      type: 'object',
      properties: {
        simbolo: { type: 'string', description: 'Simbolo da cripto vendida' },
        plataforma: { type: 'string', description: 'Plataforma onde estava o saldo. Omita se o usuario so tem esse ativo em uma plataforma.' },
        data: { type: 'string', description: 'Data da venda AAAA-MM-DD' },
        quantidade: { type: 'number', description: 'Quantidade vendida' },
        vender_tudo: { type: 'boolean', description: 'true para vender todo o saldo do ativo naquela plataforma' },
        valor_recebido: { type: 'number', description: 'Total bruto recebido em reais, antes da taxa' },
        cotacao_venda: { type: 'number', description: 'Preco em reais de 1 unidade na venda' },
        taxa: { type: 'number', description: 'Taxa cobrada pela corretora em reais (opcional). Nao inclua a taxa no valor.' },
      },
      required: ['simbolo', 'data'],
    },
  },
  {
    name: 'registrar_ganho',
    description: 'Registra cripto recebida sem compra (airdrop, recompensa, staking ou transferencia recebida). Precisa de simbolo, plataforma, data, quantidade e valor ou cotacao no recebimento (se faltar, busca a cotacao atual na CoinGecko).',
    input_schema: {
      type: 'object',
      properties: {
        simbolo: { type: 'string', description: 'Simbolo da cripto recebida, ex.: SOL' },
        plataforma: { type: 'string', description: 'Carteira ou plataforma onde recebeu, ex.: Phantom' },
        data: { type: 'string', description: 'Data do recebimento no formato AAAA-MM-DD' },
        quantidade: { type: 'number', description: 'Quantidade recebida' },
        valor: { type: 'number', description: 'Valor de mercado recebido em reais (opcional se informar cotacao)' },
        cotacao: { type: 'number', description: 'Cotacao em reais no recebimento (opcional se informar valor)' },
      },
      required: ['simbolo', 'plataforma', 'data', 'quantidade'],
    },
  },
  {
    name: 'propor_lancamento',
    description: 'Propõe um lançamento lido de imagem/comprovante e pede confirmação no card. NÃO grava nada. Use quando precisar confirmar com o usuário; para lançamentos digitados por texto, registre direto.',
    input_schema: {
      type: 'object',
      properties: {
        operacao: { type: 'string', enum: ['compra', 'venda', 'ganho'] },
        simbolo: { type: 'string', description: 'Simbolo da cripto' },
        plataforma: { type: 'string', description: 'Plataforma ou corretora' },
        data: { type: 'string', description: 'Data no formato AAAA-MM-DD' },
        quantidade: { type: 'number', description: 'Quantidade' },
        valor: { type: 'number', description: 'Valor bruto em reais, sem a taxa' },
        cotacao: { type: 'number', description: 'Cotacao em reais' },
        taxa: { type: 'number', description: 'Taxa cobrada pela corretora em reais (opcional). Nao inclua a taxa no valor.' },
      },
      required: ['operacao', 'simbolo', 'plataforma', 'data', 'quantidade'],
    },
  },
  {
    name: 'registrar_movimentacao',
    description: 'Registra dinheiro no controle financeiro do MyWallet: entrada (dinheiro recebido), saida (dinheiro gasto), transferencia entre contas (movimento=transferencia, conta=origem, conta_destino=destino) ou caixinha (movimento=guardar_caixinha ou resgatar_caixinha, conta e valor). Nao use para compra ou venda de cripto.',
    input_schema: {
      type: 'object',
      properties: {
        movimento: { type: 'string', enum: ['entrada', 'saida', 'transferencia', 'guardar_caixinha', 'resgatar_caixinha'], description: 'entrada para dinheiro recebido, saida para dinheiro gasto, transferencia para mover entre contas, guardar_caixinha/resgatar_caixinha para a caixinha' },
        descricao: { type: 'string', description: 'Descricao curta, ex.: Salario de novembro, Mercado do mes. Na transferencia e na caixinha e opcional.' },
        valor: { type: 'number', description: 'Valor em reais, sempre positivo' },
        categoria: {
          type: 'string',
          description: 'Categoria. Entrada: salary, freelance, investment, gift, refund, other. Saida: housing, food, transport, health, education, leisure, shopping, bills, taxes, transfer (dinheiro enviado a outra pessoa), other. Omita para usar other.',
        },
        conta: { type: 'string', description: 'Conta ou carteira de onde saiu/entrou o dinheiro (opcional), ex.: Nubank. Em transferencia, e a conta de origem.' },
        conta_destino: { type: 'string', description: 'Conta de destino, so em transferencia (obrigatoria quando movimento=transferencia).' },
        data: { type: 'string', description: 'Data no formato AAAA-MM-DD. Padrao: hoje.' },
      },
      required: ['movimento', 'valor'],
    },
  },
  {
    name: 'atualizar_precos',
    description: 'Atualiza os precos de mercado na CoinGecko e devolve os precos atuais dos ativos em carteira (com saldo). Sem simbolos, atualiza todos.',
    input_schema: {
      type: 'object',
      properties: { simbolos: { type: 'array', items: { type: 'string' } } },
    },
  },
  {
    name: 'consultar_preco',
    description: 'Consulta o preco atual em reais de criptomoedas na CoinGecko, sem alterar nenhum dado do usuario.',
    input_schema: {
      type: 'object',
      properties: { simbolos: { type: 'array', items: { type: 'string' } } },
      required: ['simbolos'],
    },
  },
  {
    name: 'consultar_carteira',
    description: 'Mostra a carteira do usuario: saldo por ativo e plataforma, preco medio, lucro ou prejuizo, lucro realizado, os ultimos lancamentos (compras e vendas), o dinheiro disponivel, o valor da caixinha, o saldo por conta, as transferencias recentes e o patrimonio total (cripto + dinheiro disponivel; a caixinha fica a parte). Com o parametro mes, inclui entradas, saidas e saldo daquele mes.',
    input_schema: {
      type: 'object',
      properties: {
        mes: { type: 'string', description: 'Mes no formato AAAA-MM para ver entradas, saidas e saldo daquele mes (opcional)' },
      },
    },
  },
  {
    name: 'fora_do_escopo',
    description: 'Chame quando o pedido NAO for sobre os dados do usuario no MyWallet, criptomoedas ou o uso do app. Nao responda ao conteudo do pedido.',
    input_schema: { type: 'object', properties: {} },
  },
];

// formato de ferramentas da API compatível com OpenAI
export const FERRAMENTAS = TOOLS.map((t) => ({
  type: 'function',
  function: { name: t.name, description: t.description, parameters: t.input_schema },
}));

export async function executar(sb: SupabaseClient, uid: string, nome: string, input: Record<string, unknown>, hoje: string, token: string): Promise<Resultado> {
  try {
    if (nome === 'consultar_carteira') {
      const [ls, cs] = await Promise.all([buscarLancamentos(sb), buscarCotacoes(sb)]);
      const mes = txt(input.mes);
      const dinheiro = await historicoDinheiro(sb, mesOk(mes) ? mes : undefined);
      const { posicoes, resultado } = calcularCarteira(ls, cs);
      const abertas = posicoes.filter((p) => Math.abs(p.saldo) > EPS).map((p) => ({
        simbolo: p.simbolo, plataforma: p.plataforma, saldo: q8(p.saldo), preco_medio: p.medio, custo: p.custo,
        cotacao_atual: p.cotacao, valor_atual: p.valorAtual, lucro: p.lucro, lucro_pct: p.pct,
      }));
      const realizado = posicoes.reduce((s, p) => s + p.realizado, 0);
      const valorCripto = abertas.reduce((s, p) => s + (p.valor_atual ?? 0), 0);
      const saldoDinheiro = dinheiro?.global.saldo ?? 0;
      const saldoCaixinha = dinheiro?.global.caixinha ?? 0;
      const ultimos = ordenar(ls).reverse().slice(0, 40).map((l) => ({
        numero: l.numero, tipo: l.tipo, simbolo: l.simbolo, plataforma: l.plataforma, data: l.data,
        quantidade: l.quantidade, valor: l.valor, taxa: l.taxa, cotacao: l.cotacao,
        resultado: l.tipo === 'venda' ? resultado.get(l.id) ?? null : undefined,
      }));
      return {
        texto: JSON.stringify({
          posicoes_em_carteira: abertas,
          lucro_realizado_total: realizado,
          patrimonio_total: Number(r2(valorCripto + saldoDinheiro)),
          caixinha: Number(r2(saldoCaixinha)),
          patrimonio_com_caixinha: Number(r2(valorCripto + saldoDinheiro + saldoCaixinha)),
          dinheiro_em_conta: dinheiro?.global ?? null,
          saldo_por_conta: dinheiro?.contas ?? [],
          transferencias_recentes: dinheiro?.transferencias ?? [],
          ...(dinheiro?.mes ? { dinheiro_no_mes: { mes, ...dinheiro.mes } } : {}),
          ultimos_lancamentos: ultimos,
        }),
        ui: [{
          tipo: 'carteira',
          realizado,
          ...(dinheiro ? { dinheiro: dinheiro.global } : {}),
          posicoes: abertas.map((p) => ({
            simbolo: p.simbolo,
            plataforma: p.plataforma,
            saldo: p.saldo,
            valorAtual: p.valor_atual,
            lucro: p.lucro,
            lucroPct: p.lucro_pct,
            precoMedio: p.preco_medio,
            cotacao: p.cotacao_atual,
          })),
        }],
      };
    }

    if (nome === 'consultar_preco') {
      const simbolos = Array.isArray(input.simbolos)
        ? (input.simbolos as unknown[]).map((x) => String(x).toUpperCase()).slice(0, 5)
        : [];
      if (!simbolos.length) return { texto: 'Informe ao menos um simbolo.' };
      const ids = new Map<string, string>();
      for (const s of simbolos) {
        const cg = await resolverIdNoServidor({ coingecko_id: null, simbolo: s });
        if (cg) ids.set(s, cg);
      }
      if (!ids.size) return { texto: 'Nao achei essas moedas na CoinGecko.' };
      const r = await precosCoinGecko([...new Set(ids.values())]);
      if (!r.ok) return { texto: 'CoinGecko indisponivel (HTTP ' + r.status + ').' };
      const precos = await r.json();
      const saida: Record<string, number | null> = {};
      ids.forEach((cg, s) => { saida[s] = precos[cg]?.brl ?? null; });
      return {
        texto: JSON.stringify(saida),
        ui: [{
          tipo: 'cotacoes',
          itens: Object.entries(saida).map(([simbolo, preco]) => ({ simbolo, preco })),
        }],
      };
    }

    if (nome === 'registrar_compra') {
      const simbolo = txt(input.simbolo).toUpperCase();
      const plataformaDigitada = txt(input.plataforma);
      const data = txt(input.data) || hoje;
      const faltam = [!simbolo && 'simbolo', !plataformaDigitada && 'plataforma'].filter(Boolean);
      if (faltam.length) return { texto: 'Faltam dados: ' + faltam.join(', ') };
      if (!dataOk(data)) return { texto: 'Data invalida: ' + data };
      const c = completarCompra(num(input.valor_investido), num(input.quantidade), num(input.cotacao));
      if (!c || !isFinite(c.valor) || !isFinite(c.qtd) || !isFinite(c.cot) || c.valor <= 0 || c.qtd <= 0) {
        return { texto: 'Preciso de pelo menos 2 entre valor investido, quantidade e cotacao (valores positivos).' };
      }
      const taxa = Number(r2(Math.max(0, num(input.taxa) ?? 0)));
      const ls = await buscarLancamentos(sb);
      // usa a grafia que o usuario ja tem (Binance e binance sao a mesma plataforma)
      const plataforma = ls.find((l) => l.plataforma.toLowerCase() === plataformaDigitada.toLowerCase())?.plataforma ?? plataformaDigitada;
      const m = MOEDAS[simbolo];
      const nomeAtivo = m ? m.nome : ls.find((l) => l.simbolo === simbolo)?.nome ?? simbolo;
      const { data: criado, error } = await sb.from('lancamentos').insert({
        tipo: 'compra', plataforma, nome: nomeAtivo, simbolo,
        ...(m ? { coingecko_id: m.id } : {}),
        ...(input.confirmacao_id ? { confirmacao_id: String(input.confirmacao_id) } : {}),
        data, quantidade: q8(c.qtd), valor: Number(r2(c.valor)), taxa, cotacao: q8(c.cot),
      }).select('id').single();
      if (error) return { texto: 'Erro: ' + error.message };
      const detalheTaxa = taxa > 0 ? `, taxa R$ ${r2(taxa)}` : '';
      return {
        texto: `Compra registrada: ${simbolo} na ${plataforma} em ${data}. Valor R$ ${r2(c.valor)}${detalheTaxa}, quantidade ${q8(c.qtd)}, cotacao R$ ${r2(c.cot)}.`,
        mudou: true,
        ui: [{
          tipo: 'lancamento',
          id: criado?.id,
          operacao: 'compra',
          simbolo,
          plataforma,
          data,
          quantidade: q8(c.qtd),
          valor: Number(r2(c.valor)),
          taxa,
          cotacao: q8(c.cot),
        }],
      };
    }

    if (nome === 'registrar_venda') {
      const simbolo = txt(input.simbolo).toUpperCase();
      const plat = txt(input.plataforma);
      const data = txt(input.data) || hoje;
      if (!simbolo) return { texto: 'Preciso do simbolo do ativo vendido.' };
      if (!dataOk(data)) return { texto: 'Data invalida: ' + data };
      const ls = await buscarLancamentos(sb);
      const { posicoes } = calcularCarteira(ls, []);
      const doAtivo = posicoes.filter((p) => p.simbolo === simbolo);
      const resumo = (ps: typeof doAtivo) => JSON.stringify(ps.map((p) => ({ plataforma: p.plataforma, saldo: q8(p.saldo) })));
      const nomeAtivo = MOEDAS[simbolo]?.nome ?? ls.find((l) => l.simbolo === simbolo)?.nome ?? simbolo;
      const vazio = (plataforma: string) => ({
        simbolo, nome: nomeAtivo, plataforma, saldo: 0, custo: 0, medio: 0,
        cotacao: null, valorAtual: null, lucro: null, pct: null, realizado: 0,
      });
      let pos: (typeof posicoes)[number];
      if (plat) {
        pos = doAtivo.find((p) => p.plataforma.toLowerCase() === plat.toLowerCase()) ?? vazio(plat);
      } else {
        const comSaldo = doAtivo.filter((p) => p.saldo > EPS);
        if (comSaldo.length > 1) return { texto: 'Ha saldo desse ativo em mais de uma plataforma. Pergunte ao usuario qual: ' + resumo(comSaldo) };
        if (comSaldo.length === 1) pos = comSaldo[0];
        else {
          const ultima = [...ls].reverse().find((l) => l.simbolo === simbolo);
          if (!ultima) return { texto: `Preciso da plataforma onde a venda de ${simbolo} aconteceu.` };
          pos = doAtivo.find((p) => p.plataforma === ultima.plataforma) ?? vazio(ultima.plataforma);
        }
      }

      const qtdInformada = input.vender_tudo === true ? q8(pos.saldo) : num(input.quantidade);
      const c = completarCompra(num(input.valor_recebido), qtdInformada, num(input.cotacao_venda));
      if (!c || !isFinite(c.valor) || !isFinite(c.qtd) || !isFinite(c.cot) || c.valor <= 0 || c.qtd <= 0) {
        return { texto: 'Preciso da quantidade vendida (ou vender_tudo) e do valor recebido ou da cotacao de venda.' };
      }
      const taxa = Number(r2(Math.max(0, num(input.taxa) ?? 0)));
      if (taxa >= Number(r2(c.valor))) return { texto: 'A taxa nao pode ser maior ou igual ao valor da venda.' };
      const coingecko = MOEDAS[simbolo]?.id ?? ls.find((l) => l.simbolo === simbolo)?.coingecko_id ?? null;
      const novo: Lancamento = {
        id: '__novo__', tipo: 'venda', simbolo, nome: pos.nome, coingecko_id: coingecko, plataforma: pos.plataforma,
        data, quantidade: q8(c.qtd), valor: Number(r2(c.valor)), taxa, cotacao: q8(c.cot), created_at: new Date().toISOString(),
      };

      const lucro = calcularCarteira([...ls, novo], []).resultado.get('__novo__') ?? 0;
      const { data: criado, error } = await sb.from('lancamentos').insert({
        tipo: 'venda', plataforma: pos.plataforma, nome: pos.nome, simbolo,
        ...(coingecko ? { coingecko_id: coingecko } : {}),
        ...(input.confirmacao_id ? { confirmacao_id: String(input.confirmacao_id) } : {}),
        data, quantidade: novo.quantidade, valor: novo.valor, taxa: novo.taxa, cotacao: novo.cotacao,
      }).select('id').single();
      if (error) return { texto: 'Erro: ' + error.message };
      const detalheTaxa = taxa > 0 ? ` (taxa R$ ${r2(taxa)})` : '';
      return {
        texto: `Venda registrada: ${novo.quantidade} ${simbolo} na ${pos.plataforma} em ${data}. Recebido R$ ${r2(novo.valor - novo.taxa)}${detalheTaxa}, cotacao R$ ${r2(novo.cotacao)}, preco medio R$ ${r2(pos.medio)}, resultado R$ ${r2(lucro)}. Saldo restante: ${q8(pos.saldo - novo.quantidade)} ${simbolo}.`,
        mudou: true,
        ui: [{
          tipo: 'lancamento',
          id: criado?.id,
          operacao: 'venda',
          simbolo,
          plataforma: pos.plataforma,
          data,
          quantidade: novo.quantidade,
          valor: novo.valor,
          taxa: novo.taxa,
          cotacao: novo.cotacao,
        }],
      };
    }

    if (nome === 'registrar_ganho') {
      const simbolo = txt(input.simbolo).toUpperCase();
      const plataformaDigitada = txt(input.plataforma);
      const data = txt(input.data) || hoje;
      const qtd = num(input.quantidade);
      if (!simbolo || !plataformaDigitada || qtd == null || qtd <= 0) {
        return { texto: 'Preciso do simbolo, da plataforma, da data e de uma quantidade positiva.' };
      }
      if (!dataOk(data)) return { texto: 'Data invalida: ' + data };
      let valor = num(input.valor);
      let cotacao = num(input.cotacao);
      if ((valor == null || valor <= 0) && (cotacao == null || cotacao <= 0)) {
        const id = await resolverIdNoServidor({ coingecko_id: null, simbolo });
        if (!id) return { texto: 'Informe o valor ou a cotacao do recebimento.' };
        const [a, m, d] = data.split('-');
        const rh = await historico(id, `${d}-${m}-${a}`);
        if (rh.ok) {
          const jh = await rh.json();
          const ph = jh?.market_data?.current_price?.brl;
          if (ph != null && ph > 0) cotacao = Number(ph);
        }
        if (cotacao == null || cotacao <= 0) {
          const r = await precosCoinGecko([id]);
          if (!r.ok) return { texto: 'CoinGecko indisponivel (HTTP ' + r.status + '). Informe o valor manualmente.' };
          const j = await r.json();
          const p = j[id]?.brl;
          if (p == null || p <= 0) return { texto: 'Nao achei a cotacao atual. Informe o valor manualmente.' };
          cotacao = Number(p);
        }
      }
      if (cotacao == null || cotacao <= 0) cotacao = valor! / qtd;
      if (valor == null || valor <= 0) valor = qtd * cotacao;
      const ls = await buscarLancamentos(sb);
      const plataforma = ls.find((l) => l.plataforma.toLowerCase() === plataformaDigitada.toLowerCase())?.plataforma ?? plataformaDigitada;
      const m = MOEDAS[simbolo];
      const nomeAtivo = m ? m.nome : ls.find((l) => l.simbolo === simbolo)?.nome ?? simbolo;
      const quantidade = q8(qtd);
      const valorFinal = Number(r2(valor));
      const cotacaoFinal = q8(cotacao);
      const { data: criado, error } = await sb.from('lancamentos').insert({
        tipo: 'ganho', plataforma, nome: nomeAtivo, simbolo,
        ...(m ? { coingecko_id: m.id } : {}),
        ...(input.confirmacao_id ? { confirmacao_id: String(input.confirmacao_id) } : {}),
        data, quantidade, valor: valorFinal, cotacao: cotacaoFinal,
      }).select('id').single();
      if (error) return { texto: 'Erro: ' + error.message };
      return {
        texto: `Ganho registrado: ${quantidade} ${simbolo} na ${plataforma} em ${data}, valor de aquisicao R$ ${r2(valorFinal)}.`,
        mudou: true,
        ui: [{ tipo: 'lancamento', id: criado?.id, operacao: 'ganho', simbolo, plataforma, data, quantidade, valor: valorFinal, cotacao: cotacaoFinal }],
      };
    }

    if (nome === 'registrar_movimentacao') {
      const movimento = txt(input.movimento).toLowerCase();
      const transferencia = movimento === 'transferencia' || movimento === 'transferência';
      const guardarCaixinha = movimento === 'guardar_caixinha' || movimento === 'guardar';
      const resgatarCaixinha = movimento === 'resgatar_caixinha' || movimento === 'resgatar';
      const caixinha = guardarCaixinha || resgatarCaixinha;
      if (!transferencia && !caixinha && movimento !== 'entrada' && movimento !== 'saida') {
        return { texto: 'Preciso saber se e uma entrada, uma saida, uma transferencia ou uma caixinha.' };
      }
      const valor = num(input.valor);
      const data = txt(input.data) || hoje;
      if (valor == null || !isFinite(valor) || valor <= 0) return { texto: 'Preciso de um valor maior que zero.' };
      if (!dataOk(data)) return { texto: 'Data invalida: ' + data };
      const valorFinal = Number(r2(valor));
      const conta = txt(input.conta) || txt(input.conta_origem);

      if (caixinha) {
        if (!conta) return { texto: 'Preciso da conta de onde o dinheiro saiu (guardar) ou vai entrar (resgatar).' };
        const descricao = (txt(input.descricao) || (guardarCaixinha ? 'Caixinha' : 'Resgate da caixinha')).slice(0, 120);
        const { data: criado, error } = await sb.from('financial_entries').insert({
          type: guardarCaixinha ? 'expense' : 'income',
          description: descricao,
          amount: valorFinal,
          category: 'savings',
          account: conta,
          account_to: null,
          occurred_on: data,
        }).select('id').single();
        if (error) {
          return {
            texto: tabelaAusente(error)
              ? 'O controle de dinheiro ainda nao foi configurado no banco (falta rodar o SQL de financial_entries).'
              : 'Erro: ' + error.message,
          };
        }
        return {
          texto: `${guardarCaixinha ? 'Guardado' : 'Resgatado'} na caixinha: R$ ${r2(valorFinal)} (${conta}) em ${data}. A caixinha fica fora do patrimonio por padrao.`,
          mudou: true,
          ui: [{
            tipo: 'movimentacao',
            id: criado?.id,
            movimento: guardarCaixinha ? 'guardar_caixinha' : 'resgatar_caixinha',
            descricao,
            categoria: 'savings',
            conta,
            valor: valorFinal,
            data,
          }],
        };
      }

      if (transferencia) {
        const destino = txt(input.conta_destino) || txt(input.conta_para);
        if (!conta) return { texto: 'Preciso da conta de origem da transferencia.' };
        if (!destino) return { texto: 'Preciso da conta de destino da transferencia.' };
        if (conta.toLowerCase() === destino.toLowerCase()) {
          return { texto: 'A conta de origem e a de destino precisam ser diferentes.' };
        }
        const descricao = (txt(input.descricao) || `Transferencia de ${conta} para ${destino}`).slice(0, 120);
        const { data: criado, error } = await sb.from('financial_entries').insert({
          type: 'transfer',
          description: descricao,
          amount: valorFinal,
          category: 'transfer',
          account: conta,
          account_to: destino,
          occurred_on: data,
        }).select('id').single();
        if (error) {
          return {
            texto: tabelaAusente(error)
              ? 'O controle de dinheiro ainda nao foi configurado no banco (falta rodar o SQL de financial_entries).'
              : 'Erro: ' + error.message,
          };
        }
        return {
          texto: `Transferencia registrada: ${descricao} em ${data}, R$ ${r2(valorFinal)} (de ${conta} para ${destino}).`,
          mudou: true,
          ui: [{
            tipo: 'movimentacao',
            id: criado?.id,
            movimento: 'transferencia',
            descricao,
            categoria: 'transfer',
            conta,
            contaDestino: destino,
            valor: valorFinal,
            data,
          }],
        };
      }

      const type: EntryType = movimento === 'entrada' ? 'income' : 'expense';
      const descricao = txt(input.descricao).slice(0, 120);
      if (!descricao) return { texto: 'Preciso de uma descricao para a movimentacao.' };
      const categoria = categoriaValida(type, txt(input.categoria));
      const { data: criado, error } = await sb.from('financial_entries').insert({
        type,
        description: descricao,
        amount: valorFinal,
        category: categoria,
        account: conta || null,
        occurred_on: data,
      }).select('id').single();
      if (error) {
        return {
          texto: tabelaAusente(error)
            ? 'O controle de dinheiro ainda nao foi configurado no banco (falta rodar o SQL de financial_entries).'
            : 'Erro: ' + error.message,
        };
      }
      const rotulo = movimento === 'entrada' ? 'Entrada' : 'Saida';
      return {
        texto: `${rotulo} registrada: ${descricao} em ${data}, R$ ${r2(valorFinal)} (categoria: ${categoryLabel(type, categoria)}${conta ? `, conta: ${conta}` : ''}).`,
        mudou: true,
        ui: [{
          tipo: 'movimentacao',
          id: criado?.id,
          movimento,
          descricao,
          categoria,
          conta: conta || null,
          valor: valorFinal,
          data,
        }],
      };
    }

    if (nome === 'propor_lancamento') {
      const operacao = txt(input.operacao).toLowerCase();
      if (operacao !== 'compra' && operacao !== 'venda' && operacao !== 'ganho') {
        return { texto: 'Operacao invalida.' };
      }
      const simbolo = txt(input.simbolo).toUpperCase();
      const plataforma = txt(input.plataforma);
      const data = txt(input.data) || hoje;
      if (!simbolo || !plataforma) return { texto: 'Faltam o ativo ou a plataforma.' };
      if (!dataOk(data)) return { texto: 'Data invalida: ' + data };
      const c = completarCompra(num(input.valor), num(input.quantidade), num(input.cotacao));
      if (!c || !isFinite(c.valor) || !isFinite(c.qtd) || !isFinite(c.cot) || c.valor <= 0 || c.qtd <= 0 || c.cot <= 0) {
        return { texto: 'Preciso de pelo menos 2 entre valor, quantidade e cotacao (positivos).' };
      }
      const taxa = operacao === 'ganho' ? 0 : Number(r2(Math.max(0, num(input.taxa) ?? 0)));
      if (operacao === 'venda' && taxa >= Number(r2(c.valor))) {
        return { texto: 'A taxa nao pode ser maior ou igual ao valor da venda.' };
      }
      const id = crypto.randomUUID();
      return {
        texto: `Confirme o lancamento de ${q8(c.qtd)} ${simbolo} na ${plataforma} em ${data}.`,
        ui: [{
          tipo: 'confirmacao',
          id,
          operacao,
          simbolo,
          plataforma,
          data,
          quantidade: q8(c.qtd),
          valor: Number(r2(c.valor)),
          taxa,
          cotacao: q8(c.cot),
        }],
      };
    }

    if (nome === 'atualizar_precos') {
      const filtro = Array.isArray(input.simbolos) ? (input.simbolos as unknown[]).map((x) => String(x).toUpperCase()) : [];
      const [ls, cs] = await Promise.all([buscarLancamentos(sb), buscarCotacoes(sb)]);
      let simbolos = [...new Set(calcularCarteira(ls, cs).posicoes.filter((p) => Math.abs(p.saldo) > EPS).map((p) => p.simbolo))];
      if (filtro.length) simbolos = simbolos.filter((s) => filtro.includes(s));
      if (!simbolos.length) return { texto: 'Nada em carteira para atualizar.' };

      const n = await atualizarPrecos(token);
      if (n === 0) return { texto: 'Nao achei essas moedas na CoinGecko.' };

      const { data: globais } = await sb
        .from('precos_mercado')
        .select('simbolo, preco_brl')
        .in('simbolo', simbolos);
      const porSimbolo = new Map((globais ?? []).map((g) => [String(g.simbolo).toUpperCase(), Number(g.preco_brl)]));
      const linhas = simbolos
        .filter((s) => porSimbolo.has(s))
        .map((s) => ({ simbolo: s, preco: porSimbolo.get(s)! }));

      if (!linhas.length) return { texto: 'A atualizacao do mercado esta em andamento; os precos aparecem em instantes.' };
      return {
        texto: (n > 0 ? 'Precos atualizados: ' : 'Precos atuais: ') + linhas.map((l) => `${l.simbolo} R$ ${r2(l.preco)}`).join(', '),
        mudou: n > 0,
        ui: [{ tipo: 'cotacoes', itens: linhas }],
      };
    }

    return { texto: 'Ferramenta desconhecida: ' + nome };
  } catch (e) {
    return { texto: 'Erro: ' + (e as Error).message };
  }
}
