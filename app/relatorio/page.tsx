'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { DocumentTextLinear, PrinterLinear } from 'solar-icon-set';
import { EPS, resumoCarteira, totalLancamento } from '@/lib/carteira';
import { categoryLabel, monthLabel, summaryOf } from '@/lib/finance';
import { useDadosCarteira } from '@/lib/use-carteira';
import { useFinancialEntries } from '@/lib/use-finance';
import { useSessao } from '@/lib/useSessao';
import { Button } from '@/components/base/buttons/button';
import { PageHeader } from '@/components/ui/page-header';
import { Surface } from '@/components/ui/surface';
import { Money } from '@/components/ui/money';
import { Valor } from '@/components/ui/valor';
import { Spinner } from '@/components/ui/spinner';
import { EmptyState } from '@/components/ui/empty-state';

const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

const anoAtual = new Date().getFullYear();
const ANOS = [anoAtual, anoAtual - 1, anoAtual - 2, anoAtual - 3];

const brl = (valor: number) => valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function Secao({ titulo, descricao, children }: { titulo: string; descricao?: string; children: React.ReactNode }) {
  return (
    <Surface className='mb-4 p-4 lg:p-5'>
      <h2 className='text-title-3-semibold text-text-primary'>{titulo}</h2>
      {descricao ? <p className='mt-0.5 text-caption-1-regular text-text-tertiary'>{descricao}</p> : null}
      <div className='mt-4'>{children}</div>
    </Surface>
  );
}

function Tabela({ colunas, linhas }: {
  colunas: string[];
  linhas: { chave: string; celulas: React.ReactNode[]; destaque?: boolean }[];
}) {
  return (
    <div className='overflow-x-auto'>
      <table className='w-full min-w-[520px] border-collapse text-body-2-regular'>
        <thead>
          <tr className='border-b border-separator-border text-caption-1-medium uppercase tracking-[0.06em] text-text-tertiary'>
            {colunas.map((coluna, indice) => (
              <th key={coluna} className={indice === 0 ? 'py-2 pe-3 text-left' : 'py-2 ps-3 text-right'}>{coluna}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.map((linha) => (
            <tr key={linha.chave} className={linha.destaque ? 'border-t border-separator-border font-medium' : 'border-b border-separator-border/60'}>
              {linha.celulas.map((celula, indice) => (
                <td key={indice} className={indice === 0 ? 'py-2 pe-3 text-left text-text-secondary' : 'py-2 ps-3 text-right tabular-nums text-text-primary'}>
                  {celula}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function RelatorioPage() {
  const router = useRouter();
  const pronto = useSessao();
  const [ano, setAno] = useState(anoAtual);
  const { lancs, posicoes, resultado, carregando: carregandoCripto } = useDadosCarteira();
  const { entries, loading: carregandoDinheiro } = useFinancialEntries({ silencioso: true });
  const anoRef = String(ano);
  const carregando = !pronto || carregandoCripto || carregandoDinheiro;

  const meses = useMemo(() => {
    const base = Array.from({ length: 12 }, (_, indice) => ({
      key: `${anoRef}-${String(indice + 1).padStart(2, '0')}`,
      mes: indice + 1,
      entradas: 0,
      saidas: 0,
      compras: 0,
      vendas: 0,
      resultado: 0,
    }));
    const porMes = new Map(base.map((linha) => [linha.key, linha]));

    for (const entry of entries) {
      if (!entry.occurred_on.startsWith(anoRef)) continue;
      const linha = porMes.get(entry.occurred_on.slice(0, 7));
      if (!linha) continue;
      if (entry.category === 'savings') continue;
      if (entry.type === 'income') linha.entradas += entry.amount;
      else if (entry.type === 'expense') linha.saidas += entry.amount;
    }

    for (const lancamento of lancs) {
      if (!lancamento.data.startsWith(anoRef)) continue;
      const linha = porMes.get(lancamento.data.slice(0, 7));
      if (!linha) continue;
      if (lancamento.tipo === 'compra') linha.compras += totalLancamento(lancamento);
      else if (lancamento.tipo === 'venda') {
        linha.vendas += totalLancamento(lancamento);
        linha.resultado += resultado.get(lancamento.id) ?? 0;
      }
    }
    return base;
  }, [entries, lancs, resultado, anoRef]);

  const totais = useMemo(() => meses.reduce((soma, linha) => ({
    entradas: soma.entradas + linha.entradas,
    saidas: soma.saidas + linha.saidas,
    compras: soma.compras + linha.compras,
    vendas: soma.vendas + linha.vendas,
    resultado: soma.resultado + linha.resultado,
  }), { entradas: 0, saidas: 0, compras: 0, vendas: 0, resultado: 0 }), [meses]);

  const categorias = useMemo(() => {
    const mapa = new Map<string, number>();
    for (const entry of entries) {
      if (!entry.occurred_on.startsWith(anoRef) || entry.type !== 'expense') continue;
      const rotulo = categoryLabel('expense', entry.category);
      mapa.set(rotulo, (mapa.get(rotulo) ?? 0) + entry.amount);
    }
    return [...mapa.entries()]
      .map(([rotulo, valor]) => ({ rotulo, valor }))
      .sort((a, b) => b.valor - a.valor);
  }, [entries, anoRef]);

  const ativos = useMemo(() => {
    const mapa = new Map<string, { simbolo: string; nome: string; quantidade: number; venda: number; custo: number; resultado: number }>();
    for (const lancamento of lancs) {
      if (!lancamento.data.startsWith(anoRef) || lancamento.tipo !== 'venda') continue;
      const lucro = resultado.get(lancamento.id) ?? null;
      const total = totalLancamento(lancamento);
      const atual = mapa.get(lancamento.simbolo) ?? {
        simbolo: lancamento.simbolo,
        nome: lancamento.nome,
        quantidade: 0,
        venda: 0,
        custo: 0,
        resultado: 0,
      };
      atual.quantidade += lancamento.quantidade;
      atual.venda += total;
      if (lucro != null) {
        atual.resultado += lucro;
        atual.custo += total - lucro;
      }
      mapa.set(lancamento.simbolo, atual);
    }
    return [...mapa.values()].sort((a, b) => b.venda - a.venda);
  }, [lancs, resultado, anoRef]);

  const abertas = useMemo(
    () => posicoes.filter((p) => Math.abs(p.saldo) > EPS).sort((a, b) => (b.valorAtual ?? 0) - (a.valorAtual ?? 0)),
    [posicoes],
  );
  const resumoAtual = useMemo(() => resumoCarteira(posicoes), [posicoes]);
  const dinheiroAtual = useMemo(() => summaryOf(entries).balance, [entries]);

  const temDados = totais.entradas || totais.saidas || totais.compras || totais.vendas;

  return (
    <div className='pb-4'>
      <PageHeader
        titulo='Relatório anual'
        subtitulo={`Resumo de ${ano} para acompanhar e declarar`}
        acoes={
          <div className='flex items-center gap-2 print:hidden'>
            <select
              aria-label='Ano do relatório'
              className='h-10 rounded-xl border border-border-button-default bg-background-primary-default px-3 text-body-2-medium text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring'
              value={ano}
              onChange={(e) => setAno(Number(e.target.value))}
            >
              {ANOS.map((opcao) => <option key={opcao} value={opcao}>{opcao}</option>)}
            </select>
            <Button variant='secondary' size='small' leadingIcon={PrinterLinear} onClick={() => window.print()}>
              PDF
            </Button>
          </div>
        }
      />

      <div id='relatorio'>
        <div className='mb-4 hidden print:block'>
          <h1 className='text-title-1-semibold text-text-primary'>Relatório anual — {ano}</h1>
          <p className='mt-1 text-body-2-regular text-text-secondary'>
            Resumo de cripto e dinheiro para conferência e declaração.
          </p>
        </div>

        {carregando ? (
          <Surface className='flex items-center gap-3 p-4' aria-busy>
            <Spinner className='text-accent-600' />
            <p className='text-body-2-regular text-text-secondary'>Carregando seus dados…</p>
          </Surface>
        ) : !temDados ? (
          <EmptyState
            icone={DocumentTextLinear}
            titulo={`Nada registrado em ${ano}`}
            descricao='Escolha outro ano ou registre lançamentos e movimentações para montar o relatório.'
          >
            <Button onClick={() => router.push('/nova')}>Novo lançamento</Button>
          </EmptyState>
        ) : (
          <>
            <Surface className='mb-4 grid grid-cols-2 gap-4 p-4 sm:grid-cols-4'>
              <div>
                <p className='text-caption-1-medium uppercase tracking-[0.06em] text-text-tertiary'>Entradas</p>
                <p className='mt-1 text-title-3-semibold tabular-nums text-text-primary'><Money valor={totais.entradas} tom='neutro' /></p>
              </div>
              <div>
                <p className='text-caption-1-medium uppercase tracking-[0.06em] text-text-tertiary'>Saídas</p>
                <p className='mt-1 text-title-3-semibold tabular-nums text-text-primary'><Money valor={totais.saidas} tom='neutro' /></p>
              </div>
              <div>
                <p className='text-caption-1-medium uppercase tracking-[0.06em] text-text-tertiary'>Saldo do ano</p>
                <p className='mt-1 text-title-3-semibold tabular-nums text-text-primary'><Money valor={totais.entradas - totais.saidas} /></p>
              </div>
              <div>
                <p className='text-caption-1-medium uppercase tracking-[0.06em] text-text-tertiary'>Resultado cripto</p>
                <p className='mt-1 text-title-3-semibold tabular-nums text-text-primary'><Money valor={totais.resultado} /></p>
              </div>
            </Surface>

            <Secao titulo='Dinheiro por mês' descricao='Entradas e saídas de todas as contas; transferências não entram.'>
              <Tabela
                colunas={['Mês', 'Entradas', 'Saídas', 'Saldo']}
                linhas={[...meses.map((linha) => ({
                  chave: linha.key,
                  celulas: [
                    monthLabel(linha.key),
                    <Money key='e' valor={linha.entradas} tom='neutro' />,
                    <Money key='s' valor={linha.saidas} tom='neutro' />,
                    <Money key='b' valor={linha.entradas - linha.saidas} />,
                  ],
                })), {
                  chave: 'total',
                  destaque: true,
                  celulas: [
                    'Total do ano',
                    <Money key='te' valor={totais.entradas} tom='neutro' />,
                    <Money key='ts' valor={totais.saidas} tom='neutro' />,
                    <Money key='tb' valor={totais.entradas - totais.saidas} />,
                  ],
                }]}
              />
            </Secao>

            {categorias.length ? (
              <Secao titulo='Saídas por categoria' descricao='Onde o dinheiro foi gasto no ano.'>
                <Tabela
                  colunas={['Categoria', 'Valor', 'Participação']}
                  linhas={categorias.map((categoria) => ({
                    chave: categoria.rotulo,
                    celulas: [
                      categoria.rotulo,
                      <Money key='v' valor={categoria.valor} tom='neutro' />,
                      totais.saidas > 0 ? `${((categoria.valor / totais.saidas) * 100).toFixed(1).replace('.', ',')}%` : '—',
                    ],
                  }))}
                />
              </Secao>
            ) : null}

            <Secao titulo='Cripto por mês' descricao='Compras, vendas e resultado realizado.'>
              <Tabela
                colunas={['Mês', 'Compras', 'Vendas', 'Resultado']}
                linhas={[...meses.map((linha) => ({
                  chave: linha.key,
                  celulas: [
                    monthLabel(linha.key),
                    <Money key='c' valor={linha.compras} tom='neutro' />,
                    <Money key='v' valor={linha.vendas} tom='neutro' />,
                    <Money key='r' valor={linha.resultado} />,
                  ],
                })), {
                  chave: 'total',
                  destaque: true,
                  celulas: [
                    'Total do ano',
                    <Money key='tc' valor={totais.compras} tom='neutro' />,
                    <Money key='tv' valor={totais.vendas} tom='neutro' />,
                    <Money key='tr' valor={totais.resultado} />,
                  ],
                }]}
              />
            </Secao>

            {ativos.length ? (
              <Secao titulo='Cripto por ativo' descricao='Somente as vendas do ano; o custo vem da posição na data da venda.'>
                <Tabela
                  colunas={['Ativo', 'Quantidade vendida', 'Valor de venda', 'Custo', 'Resultado']}
                  linhas={ativos.map((ativo) => ({
                    chave: ativo.simbolo,
                    celulas: [
                      <span key='a'>{ativo.nome} <span className='text-text-tertiary'>({ativo.simbolo})</span></span>,
                      <Valor key='q' tipo='qtd' valor={ativo.quantidade} />,
                      <Money key='v' valor={ativo.venda} tom='neutro' />,
                      <Money key='c' valor={ativo.custo} tom='neutro' />,
                      <Money key='r' valor={ativo.resultado} />,
                    ],
                  }))}
                />
              </Secao>
            ) : null}

            {abertas.length ? (
              <Secao titulo='Posições atuais' descricao='Retrato de hoje, não só do ano — útil para conferir o patrimônio.'>
                <Tabela
                  colunas={['Ativo', 'Quantidade', 'Valor atual']}
                  linhas={[
                    ...abertas.map((posicao) => ({
                      chave: posicao.simbolo + posicao.plataforma,
                      celulas: [
                        <span key='a'>{posicao.nome} <span className='text-text-tertiary'>({posicao.simbolo} · {posicao.plataforma})</span></span>,
                        <Valor key='q' tipo='qtd' valor={posicao.saldo} />,
                        posicao.valorAtual != null ? <Valor key='v' tipo='brl' valor={posicao.valorAtual} /> : '—',
                      ],
                    })),
                    {
                      chave: 'total',
                      destaque: true,
                      celulas: ['Total em cripto', '', <Valor key='t' tipo='brl' valor={resumoAtual.atual} />],
                    },
                  ]}
                />
                <p className='mt-3 text-caption-1-regular text-text-tertiary'>
                  Dinheiro em conta hoje: {brl(dinheiroAtual)} · Patrimônio total: {brl(resumoAtual.atual + dinheiroAtual)}
                </p>
              </Secao>
            ) : null}

            <Surface className='p-4'>
              <p className='text-caption-1-regular text-text-tertiary'>
                Relatório informativo gerado a partir dos seus lançamentos. Não substitui a apuração oficial
                nem a orientação de um contador; confira os valores antes de declarar.
              </p>
            </Surface>
          </>
        )}
      </div>
    </div>
  );
}
