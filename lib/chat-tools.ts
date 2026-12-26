import type { SupabaseClient } from '@supabase/supabase-js';
import type { Transaction } from '@/lib/wallet';
import { fetchQuotes, fetchTransactions } from '@/lib/transactions-data';
import { calculateWallet, isPlatformTransfer, isSale, validPurchase, sortTransactions, EPS } from '@/lib/wallet';
import {
  accountBalances, PIGGY_BANK_CATEGORY, piggyBankBalance, cashBalance, categoriesOf, categoryLabel, summaryOf,
  type EntryType, type FinancialEntry,
} from '@/lib/finance';
import { fetchFinancialEntries } from '@/lib/finance-data';
import { updatePrices } from '@/lib/prices';
import { canonicalPlatform, COINS } from '@/lib/util';
import { history, prices as coinGeckoPrices, resolveIdOnServer } from '@/lib/coingecko';
import type { Block } from '@/lib/chat-blocks';

// Ferramentas do assistente: definições enviadas à IA e execução no banco.
export type ToolResult = { text: string; changed?: boolean; ui?: Block[] };

const num = (v: unknown): number | null =>
  v == null || v === '' ? null : Number.isFinite(Number(v)) ? Number(v) : null;
export const txt = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
export const isValidDate = (d: string) => d.length === 10 && !isNaN(Date.parse(d));
const r2 = (v: number) => v.toFixed(2);
const n2 = (v: number) => Number(v.toFixed(2));
const q8 = (v: number) => Number(v.toFixed(8));

const stripAccents = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

// Aceita o valor tecnico ('food'), o rotulo em pt-BR ('Alimentação') ou nada.
function validCategory(type: EntryType, rawValue: string): string {
  const target = stripAccents(rawValue);
  if (!target) return 'other';
  const list = categoriesOf(type);
  const found = list.find(
    (c) => stripAccents(c.value) === target || stripAccents(c.label) === target,
  );
  return found?.value ?? 'other';
}

const isValidMonth = (m: string) => /^\d{4}-\d{2}$/.test(m);

// Tabela ainda não criada (código antes do SQL): o app continua funcionando.
const isMissingTable = (e: { code?: string; message?: string } | null) =>
  e?.code === '42P01' || e?.code === 'PGRST205' || /relation .* does not exist/i.test(e?.message ?? '');

/**
 * Retrato do dinheiro com as mesmas regras do app (lib/finance): totais sem
 * caixinha, saldo disponível, caixinha, saldo por conta e as transferências
 * mais recentes. Tabela ausente ou erro de leitura devolve null.
 */
async function moneyHistory(sb: SupabaseClient, month?: string) {
  let entries: FinancialEntry[];
  try {
    entries = await fetchFinancialEntries(sb);
  } catch {
    return null;
  }
  const total = summaryOf(entries);
  const ofMonth = month ? summaryOf(entries, month) : null;
  return {
    global: {
      entradas: n2(total.income),
      saidas: n2(total.expense),
      saldo: n2(cashBalance(entries)),
      caixinha: n2(piggyBankBalance(entries)),
    },
    mes: ofMonth ? { entradas: n2(ofMonth.income), saidas: n2(ofMonth.expense), saldo: n2(ofMonth.balance) } : null,
    contas: accountBalances(entries).map(({ account, balance }) => ({ conta: account, saldo: n2(balance) })),
    // fetchFinancialEntries já vem da mais recente para a mais antiga.
    transferencias: entries
      .filter((e) => e.type === 'transfer')
      .slice(0, 5)
      .map((e) => ({ id: e.id, descricao: e.description, de: e.account, para: e.account_to, valor: n2(e.amount), data: e.occurred_on })),
  };
}

const MISSING_MONEY_TABLE_ERROR =
  'O controle de dinheiro ainda nao foi configurado no banco (falta rodar o SQL de financial_entries).';

/** Grava uma movimentação e traduz a falta da tabela numa mensagem útil. */
async function insertEntry(sb: SupabaseClient, row: Record<string, unknown>) {
  const { data, error } = await sb.from('financial_entries').insert(row).select('id').single();
  if (error) return { erro: isMissingTable(error) ? MISSING_MONEY_TABLE_ERROR : 'Erro: ' + error.message };
  return { id: data?.id as string | undefined };
}

const assetNameOf = (symbol: string, ls: Transaction[]) =>
  COINS[symbol]?.name ?? ls.find((l) => l.simbolo === symbol)?.nome ?? symbol;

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
export const TOOL_DEFINITIONS = TOOLS.map((t) => ({
  type: 'function',
  function: { name: t.name, description: t.description, parameters: t.input_schema },
}));

export async function execute(sb: SupabaseClient, uid: string, name: string, input: Record<string, unknown>, today: string, token: string): Promise<ToolResult> {
  try {
    if (name === 'consultar_carteira') {
      const [ls, cs] = await Promise.all([fetchTransactions(sb), fetchQuotes(sb)]);
      const month = txt(input.mes);
      const money = await moneyHistory(sb, isValidMonth(month) ? month : undefined);
      const { positions, result } = calculateWallet(ls, cs);
      const openPositions = positions.filter((p) => Math.abs(p.balance) > EPS).map((p) => ({
        simbolo: p.symbol, plataforma: p.platform, saldo: q8(p.balance), preco_medio: p.average, custo: p.cost,
        cotacao_atual: p.quote, valor_atual: p.currentValue, lucro: p.profit, lucro_pct: p.pct,
      }));
      const realized = positions.reduce((s, p) => s + p.realized, 0);
      const cryptoValue = openPositions.reduce((s, p) => s + (p.valor_atual ?? 0), 0);
      const moneyBalance = money?.global.saldo ?? 0;
      const piggyBankTotal = money?.global.caixinha ?? 0;
      const recentItems = sortTransactions(ls).reverse().slice(0, 40).map((l) => ({
        numero: l.numero,
        tipo: isPlatformTransfer(l) ? (l.tipo === 'venda' ? 'transferencia_enviada' : 'transferencia_recebida') : l.tipo,
        simbolo: l.simbolo, plataforma: l.plataforma, data: l.data,
        quantidade: l.quantidade, valor: l.valor, taxa: l.taxa, cotacao: l.cotacao,
        ...(l.conta ? { conta: l.conta } : {}),
        resultado: isSale(l) ? result.get(l.id) ?? null : undefined,
      }));
      return {
        text: JSON.stringify({
          posicoes_em_carteira: openPositions,
          lucro_realizado_total: realized,
          patrimonio_total: n2(cryptoValue + moneyBalance),
          caixinha: n2(piggyBankTotal),
          patrimonio_com_caixinha: n2(cryptoValue + moneyBalance + piggyBankTotal),
          dinheiro_em_conta: money?.global ?? null,
          saldo_por_conta: money?.contas ?? [],
          transferencias_recentes: money?.transferencias ?? [],
          ...(money?.mes ? { dinheiro_no_mes: { mes: month, ...money.mes } } : {}),
          ultimos_lancamentos: recentItems,
        }),
        ui: [{
          tipo: 'carteira',
          realizado: realized,
          ...(money ? { dinheiro: money.global } : {}),
          posicoes: openPositions.map((p) => ({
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

    if (name === 'consultar_preco') {
      const symbols = Array.isArray(input.simbolos)
        ? (input.simbolos as unknown[]).map((x) => String(x).toUpperCase()).slice(0, 5)
        : [];
      if (!symbols.length) return { text: 'Informe ao menos um simbolo.' };
      const ids = new Map<string, string>();
      for (const s of symbols) {
        const cg = await resolveIdOnServer({ coingecko_id: null, symbol: s });
        if (cg) ids.set(s, cg);
      }
      if (!ids.size) return { text: 'Nao achei essas moedas na CoinGecko.' };
      const r = await coinGeckoPrices([...new Set(ids.values())]);
      if (!r.ok) return { text: 'CoinGecko indisponivel (HTTP ' + r.status + ').' };
      const prices = await r.json();
      const expenseValue: Record<string, number | null> = {};
      ids.forEach((cg, s) => { expenseValue[s] = prices[cg]?.brl ?? null; });
      return {
        text: JSON.stringify(expenseValue),
        ui: [{
          tipo: 'cotacoes',
          itens: Object.entries(expenseValue).map(([symbol, price]) => ({ simbolo: symbol, preco: price })),
        }],
      };
    }

    if (name === 'registrar_compra') {
      const symbol = txt(input.simbolo).toUpperCase();
      const typedPlatform = txt(input.plataforma);
      const data = txt(input.data) || today;
      const missing = [!symbol && 'simbolo', !typedPlatform && 'plataforma'].filter(Boolean);
      if (missing.length) return { text: 'Faltam dados: ' + missing.join(', ') };
      if (!isValidDate(data)) return { text: 'Data invalida: ' + data };
      const c = validPurchase(num(input.valor_investido), num(input.quantidade), num(input.cotacao));
      if (!c) {
        return { text: 'Preciso de pelo menos 2 entre valor investido, quantidade e cotacao (valores positivos).' };
      }
      const fee = n2(Math.max(0, num(input.taxa) ?? 0));
      const ls = await fetchTransactions(sb);
      // usa a grafia que o usuario ja tem (Binance e binance sao a mesma plataforma)
      const platform = canonicalPlatform(typedPlatform, ls.map((l) => l.plataforma));
      const m = COINS[symbol];
      const assetName = assetNameOf(symbol, ls);
      const { data: created, error } = await sb.from('lancamentos').insert({
        tipo: 'compra', plataforma: platform, nome: assetName, simbolo: symbol,
        ...(m ? { coingecko_id: m.id } : {}),
        ...(input.confirmacao_id ? { confirmacao_id: String(input.confirmacao_id) } : {}),
        data, quantidade: q8(c.qty), valor: n2(c.valor), taxa: fee, cotacao: q8(c.quote),
      }).select('id').single();
      if (error) return { text: 'Erro: ' + error.message };
      const feeDetail = fee > 0 ? `, taxa R$ ${r2(fee)}` : '';
      return {
        text: `Compra registrada: ${symbol} na ${platform} em ${data}. Valor R$ ${r2(c.valor)}${feeDetail}, quantidade ${q8(c.qty)}, cotacao R$ ${r2(c.quote)}.`,
        changed: true,
        ui: [{
          tipo: 'lancamento',
          id: created?.id,
          operacao: 'compra',
          simbolo: symbol,
          plataforma: platform,
          data,
          quantidade: q8(c.qty),
          valor: n2(c.valor),
          taxa: fee,
          cotacao: q8(c.quote),
        }],
      };
    }

    if (name === 'registrar_venda') {
      const symbol = txt(input.simbolo).toUpperCase();
      const plat = txt(input.plataforma);
      const data = txt(input.data) || today;
      if (!symbol) return { text: 'Preciso do simbolo do ativo vendido.' };
      if (!isValidDate(data)) return { text: 'Data invalida: ' + data };
      const ls = await fetchTransactions(sb);
      const { positions } = calculateWallet(ls, []);
      const ofAsset = positions.filter((p) => p.symbol === symbol);
      const summary = (ps: typeof ofAsset) => JSON.stringify(ps.map((p) => ({ plataforma: p.platform, saldo: q8(p.balance) })));
      const assetName = assetNameOf(symbol, ls);
      const empty = (platform: string) => ({
        symbol, name: assetName, platform, balance: 0, cost: 0, average: 0,
        quote: null, currentValue: null, profit: null, pct: null, realized: 0,
      });
      let pos: (typeof positions)[number];
      if (plat) {
        pos = ofAsset.find((p) => p.platform.toLowerCase() === plat.toLowerCase()) ?? empty(plat);
      } else {
        const withBalance = ofAsset.filter((p) => p.balance > EPS);
        if (withBalance.length > 1) return { text: 'Ha saldo desse ativo em mais de uma plataforma. Pergunte ao usuario qual: ' + summary(withBalance) };
        if (withBalance.length === 1) pos = withBalance[0];
        else {
          const lastItem = [...ls].reverse().find((l) => l.simbolo === symbol);
          if (!lastItem) return { text: `Preciso da plataforma onde a venda de ${symbol} aconteceu.` };
          pos = ofAsset.find((p) => p.platform === lastItem.plataforma) ?? empty(lastItem.plataforma);
        }
      }

      const givenQty = input.vender_tudo === true ? q8(pos.balance) : num(input.quantidade);
      const c = validPurchase(num(input.valor_recebido), givenQty, num(input.cotacao_venda));
      if (!c) {
        return { text: 'Preciso da quantidade vendida (ou vender_tudo) e do valor recebido ou da cotacao de venda.' };
      }
      const fee = n2(Math.max(0, num(input.taxa) ?? 0));
      if (fee >= n2(c.valor)) return { text: 'A taxa nao pode ser maior ou igual ao valor da venda.' };
      const coingecko = COINS[symbol]?.id ?? ls.find((l) => l.simbolo === symbol)?.coingecko_id ?? null;
      const next: Transaction = {
        id: '__novo__', tipo: 'venda', simbolo: symbol, nome: pos.name, coingecko_id: coingecko, plataforma: pos.platform,
        data, quantidade: q8(c.qty), valor: n2(c.valor), taxa: fee, cotacao: q8(c.quote), created_at: new Date().toISOString(),
      };

      const profit = calculateWallet([...ls, next], []).result.get('__novo__') ?? 0;
      const { data: created, error } = await sb.from('lancamentos').insert({
        tipo: 'venda', plataforma: pos.platform, nome: pos.name, simbolo: symbol,
        ...(coingecko ? { coingecko_id: coingecko } : {}),
        ...(input.confirmacao_id ? { confirmacao_id: String(input.confirmacao_id) } : {}),
        data, quantidade: next.quantidade, valor: next.valor, taxa: next.taxa, cotacao: next.cotacao,
      }).select('id').single();
      if (error) return { text: 'Erro: ' + error.message };
      const feeDetail = fee > 0 ? ` (taxa R$ ${r2(fee)})` : '';
      return {
        text: `Venda registrada: ${next.quantidade} ${symbol} na ${pos.platform} em ${data}. Recebido R$ ${r2(next.valor - next.taxa)}${feeDetail}, cotacao R$ ${r2(next.cotacao)}, preco medio R$ ${r2(pos.average)}, resultado R$ ${r2(profit)}. Saldo restante: ${q8(pos.balance - next.quantidade)} ${symbol}.`,
        changed: true,
        ui: [{
          tipo: 'lancamento',
          id: created?.id,
          operacao: 'venda',
          simbolo: symbol,
          plataforma: pos.platform,
          data,
          quantidade: next.quantidade,
          valor: next.valor,
          taxa: next.taxa,
          cotacao: next.cotacao,
        }],
      };
    }

    if (name === 'registrar_ganho') {
      const symbol = txt(input.simbolo).toUpperCase();
      const typedPlatform = txt(input.plataforma);
      const data = txt(input.data) || today;
      const qty = num(input.quantidade);
      if (!symbol || !typedPlatform || qty == null || qty <= 0) {
        return { text: 'Preciso do simbolo, da plataforma, da data e de uma quantidade positiva.' };
      }
      if (!isValidDate(data)) return { text: 'Data invalida: ' + data };
      let value = num(input.valor);
      let quote = num(input.cotacao);
      if ((value == null || value <= 0) && (quote == null || quote <= 0)) {
        const id = await resolveIdOnServer({ coingecko_id: null, symbol });
        if (!id) return { text: 'Informe o valor ou a cotacao do recebimento.' };
        const [a, m, d] = data.split('-');
        const rh = await history(id, `${d}-${m}-${a}`);
        if (rh.ok) {
          const jh = await rh.json();
          const ph = jh?.market_data?.current_price?.brl;
          if (ph != null && ph > 0) quote = Number(ph);
        }
        if (quote == null || quote <= 0) {
          const r = await coinGeckoPrices([id]);
          if (!r.ok) return { text: 'CoinGecko indisponivel (HTTP ' + r.status + '). Informe o valor manualmente.' };
          const j = await r.json();
          const p = j[id]?.brl;
          if (p == null || p <= 0) return { text: 'Nao achei a cotacao atual. Informe o valor manualmente.' };
          quote = Number(p);
        }
      }
      if (quote == null || quote <= 0) quote = value! / qty;
      if (value == null || value <= 0) value = qty * quote;
      const ls = await fetchTransactions(sb);
      const platform = canonicalPlatform(typedPlatform, ls.map((l) => l.plataforma));
      const m = COINS[symbol];
      const assetName = assetNameOf(symbol, ls);
      const quantity = q8(qty);
      const finalValue = n2(value);
      const finalQuote = q8(quote);
      const { data: created, error } = await sb.from('lancamentos').insert({
        tipo: 'ganho', plataforma: platform, nome: assetName, simbolo: symbol,
        ...(m ? { coingecko_id: m.id } : {}),
        ...(input.confirmacao_id ? { confirmacao_id: String(input.confirmacao_id) } : {}),
        data, quantidade: quantity, valor: finalValue, cotacao: finalQuote,
      }).select('id').single();
      if (error) return { text: 'Erro: ' + error.message };
      return {
        text: `Ganho registrado: ${quantity} ${symbol} na ${platform} em ${data}, valor de aquisicao R$ ${r2(finalValue)}.`,
        changed: true,
        ui: [{ tipo: 'lancamento', id: created?.id, operacao: 'ganho', simbolo: symbol, plataforma: platform, data, quantidade: quantity, valor: finalValue, cotacao: finalQuote }],
      };
    }

    if (name === 'registrar_movimentacao') {
      const movement = txt(input.movimento).toLowerCase();
      const isTransfer = movement === 'transferencia' || movement === 'transferência';
      const saveToPiggyBank = movement === 'guardar_caixinha' || movement === 'guardar';
      const withdrawFromPiggyBank = movement === 'resgatar_caixinha' || movement === 'resgatar';
      const piggyBank = saveToPiggyBank || withdrawFromPiggyBank;
      if (!isTransfer && !piggyBank && movement !== 'entrada' && movement !== 'saida') {
        return { text: 'Preciso saber se e uma entrada, uma saida, uma transferencia ou uma caixinha.' };
      }
      const value = num(input.valor);
      const data = txt(input.data) || today;
      if (value == null || !isFinite(value) || value <= 0) return { text: 'Preciso de um valor maior que zero.' };
      if (!isValidDate(data)) return { text: 'Data invalida: ' + data };
      const finalValue = n2(value);
      const account = txt(input.conta) || txt(input.conta_origem);

      if (piggyBank) {
        if (!account) return { text: 'Preciso da conta de onde o dinheiro saiu (guardar) ou vai entrar (resgatar).' };
        const description = (txt(input.descricao) || (saveToPiggyBank ? 'Caixinha' : 'Resgate da caixinha')).slice(0, 120);
        const created = await insertEntry(sb, {
          type: saveToPiggyBank ? 'expense' : 'income',
          description,
          amount: finalValue,
          category: PIGGY_BANK_CATEGORY,
          account,
          account_to: null,
          occurred_on: data,
        });
        if ('erro' in created) return { text: created.erro! };
        return {
          text: `${saveToPiggyBank ? 'Guardado' : 'Resgatado'} na caixinha: R$ ${r2(finalValue)} (${account}) em ${data}. A caixinha fica fora do patrimonio por padrao.`,
          changed: true,
          ui: [{
            tipo: 'movimentacao',
            id: created?.id,
            movimento: saveToPiggyBank ? 'guardar_caixinha' : 'resgatar_caixinha',
            descricao: description,
            categoria: PIGGY_BANK_CATEGORY,
            conta: account,
            valor: finalValue,
            data,
          }],
        };
      }

      if (isTransfer) {
        const destination = txt(input.conta_destino) || txt(input.conta_para);
        if (!account) return { text: 'Preciso da conta de origem da transferencia.' };
        if (!destination) return { text: 'Preciso da conta de destino da transferencia.' };
        if (account.toLowerCase() === destination.toLowerCase()) {
          return { text: 'A conta de origem e a de destino precisam ser diferentes.' };
        }
        const description = (txt(input.descricao) || `Transferencia de ${account} para ${destination}`).slice(0, 120);
        const created = await insertEntry(sb, {
          type: 'transfer',
          description,
          amount: finalValue,
          category: 'transfer',
          account,
          account_to: destination,
          occurred_on: data,
        });
        if ('erro' in created) return { text: created.erro! };
        return {
          text: `Transferencia registrada: ${description} em ${data}, R$ ${r2(finalValue)} (de ${account} para ${destination}).`,
          changed: true,
          ui: [{
            tipo: 'movimentacao',
            id: created?.id,
            movimento: 'transferencia',
            descricao: description,
            categoria: 'transfer',
            conta: account,
            contaDestino: destination,
            valor: finalValue,
            data,
          }],
        };
      }

      const type: EntryType = movement === 'entrada' ? 'income' : 'expense';
      const description = txt(input.descricao).slice(0, 120);
      if (!description) return { text: 'Preciso de uma descricao para a movimentacao.' };
      const category = validCategory(type, txt(input.categoria));
      const created = await insertEntry(sb, {
        type,
        description,
        amount: finalValue,
        category,
        account: account || null,
        occurred_on: data,
      });
      if ('erro' in created) return { text: created.erro! };
      const label = movement === 'entrada' ? 'Entrada' : 'Saida';
      return {
        text: `${label} registrada: ${description} em ${data}, R$ ${r2(finalValue)} (categoria: ${categoryLabel(type, category)}${account ? `, conta: ${account}` : ''}).`,
        changed: true,
        ui: [{
          tipo: 'movimentacao',
          id: created?.id,
          movimento: movement,
          descricao: description,
          categoria: category,
          conta: account || null,
          valor: finalValue,
          data,
        }],
      };
    }

    if (name === 'propor_lancamento') {
      const operation = txt(input.operacao).toLowerCase();
      if (operation !== 'compra' && operation !== 'venda' && operation !== 'ganho') {
        return { text: 'Operacao invalida.' };
      }
      const symbol = txt(input.simbolo).toUpperCase();
      const platform = txt(input.plataforma);
      const data = txt(input.data) || today;
      if (!symbol || !platform) return { text: 'Faltam o ativo ou a plataforma.' };
      if (!isValidDate(data)) return { text: 'Data invalida: ' + data };
      const c = validPurchase(num(input.valor), num(input.quantidade), num(input.cotacao));
      if (!c) {
        return { text: 'Preciso de pelo menos 2 entre valor, quantidade e cotacao (positivos).' };
      }
      const fee = operation === 'ganho' ? 0 : n2(Math.max(0, num(input.taxa) ?? 0));
      if (operation === 'venda' && fee >= n2(c.valor)) {
        return { text: 'A taxa nao pode ser maior ou igual ao valor da venda.' };
      }
      const id = crypto.randomUUID();
      return {
        text: `Confirme o lancamento de ${q8(c.qty)} ${symbol} na ${platform} em ${data}.`,
        ui: [{
          tipo: 'confirmacao',
          id,
          operacao: operation,
          simbolo: symbol,
          plataforma: platform,
          data,
          quantidade: q8(c.qty),
          valor: n2(c.valor),
          taxa: fee,
          cotacao: q8(c.quote),
        }],
      };
    }

    if (name === 'atualizar_precos') {
      const filter = Array.isArray(input.simbolos) ? (input.simbolos as unknown[]).map((x) => String(x).toUpperCase()) : [];
      const [ls, cs] = await Promise.all([fetchTransactions(sb), fetchQuotes(sb)]);
      let symbols = [...new Set(calculateWallet(ls, cs).positions.filter((p) => Math.abs(p.balance) > EPS).map((p) => p.symbol))];
      if (filter.length) symbols = symbols.filter((s) => filter.includes(s));
      if (!symbols.length) return { text: 'Nada em carteira para atualizar.' };

      const n = await updatePrices(token);
      if (n === 0) return { text: 'Nao achei essas moedas na CoinGecko.' };

      const { data: globalRows } = await sb
        .from('precos_mercado')
        .select('simbolo, preco_brl')
        .in('simbolo', symbols);
      const bySymbol = new Map((globalRows ?? []).map((g) => [String(g.simbolo).toUpperCase(), Number(g.preco_brl)]));
      const rows = symbols
        .filter((s) => bySymbol.has(s))
        .map((s) => ({ simbolo: s, preco: bySymbol.get(s)! }));

      if (!rows.length) return { text: 'A atualizacao do mercado esta em andamento; os precos aparecem em instantes.' };
      return {
        text: (n > 0 ? 'Precos atualizados: ' : 'Precos atuais: ') + rows.map((l) => `${l.simbolo} R$ ${r2(l.preco)}`).join(', '),
        changed: n > 0,
        ui: [{ tipo: 'cotacoes', itens: rows }],
      };
    }

    return { text: 'Ferramenta desconhecida: ' + name };
  } catch (e) {
    return { text: 'Erro: ' + (e as Error).message };
  }
}
