'use client';

import type { CryptoHighlight, MoneyHighlight } from '@/lib/analysis';
import { Delta, Money } from '@/components/ui/money';
import { MaskedValue } from '@/components/ui/masked-value';

// Frases dos destaques calculados na Edge Function (os números nunca vêm da
// IA). Valores do usuário passam por Valor/Money para respeitar o olho.

export function HighlightText({ d }: { d: MoneyHighlight }) {
  if (d.tipo === 'maior_categoria') {
    return (
      <>
        Seu maior gasto foi em <strong className='font-medium text-text-primary'>{d.rotulo}</strong>:{' '}
        <MaskedValue kind='brl' value={d.valor} /> ({d.pct.toFixed(0).replace('.', ',')}% das saídas).
      </>
    );
  }
  if (d.tipo === 'categoria_variacao') {
    return (
      <>
        <strong className='font-medium text-text-primary'>{d.rotulo}</strong> subiu <MaskedValue kind='pct' value={d.variacaoPct} /> em
        relação a {d.mesAnterior}.
      </>
    );
  }
  if (d.tipo === 'saidas' || d.tipo === 'entradas') {
    const label = d.tipo === 'saidas' ? 'saídas' : 'entradas';
    if (d.variacaoPct == null) return <>Sem {label} em {d.mesAnterior} para comparar.</>;
    return (
      <>
        Suas {label} estão <MaskedValue kind='pct' value={Math.abs(d.variacaoPct)} />{' '}
        {d.variacaoPct >= 0 ? 'maiores' : 'menores'} que em {d.mesAnterior}.
      </>
    );
  }
  if (d.tipo === 'media_diaria') {
    return <>Média de <MaskedValue kind='brl' value={d.valor} /> por dia nos {d.dias} dias do mês.</>;
  }
  if (d.tipo === 'maior_saida') {
    const [year, month, day] = d.data.split('-');
    return (
      <>
        Maior saída: <strong className='font-medium text-text-primary'>{d.descricao}</strong> —{' '}
        <MaskedValue kind='brl' value={d.valor} /> em {day}/{month}/{year}.
      </>
    );
  }
  if (d.tipo === 'conta_negativa') {
    return <>A conta <strong className='font-medium text-text-primary'>{d.nome}</strong> está negativa em <MaskedValue kind='brl' value={Math.abs(d.valor)} />.</>;
  }
  return d.saldo >= 0 ? (
    <>
      Você guardou <MaskedValue kind='brl' value={d.saldo} /> este mês
      {d.pct != null ? <> (<MaskedValue kind='pct' value={d.pct} /> das entradas)</> : null}.
    </>
  ) : (
    <>As saídas passaram as entradas em <MaskedValue kind='brl' value={Math.abs(d.saldo)} /> este mês.</>
  );
}

export function CryptoHighlightText({ d }: { d: CryptoHighlight }) {
  if (d.tipo === 'ativo_variacao') {
    return (
      <>
        <strong className='font-medium text-text-primary'>{d.nome}</strong> {d.positivo ? 'subiu' : 'caiu'}{' '}
        <MaskedValue kind='pct' value={Math.abs(d.variacaoPct)} /> em 30 dias.
      </>
    );
  }
  if (d.tipo === 'maior_posicao') {
    return (
      <>
        Sua maior posição é <strong className='font-medium text-text-primary'>{d.simbolo}</strong>, com{' '}
        <MaskedValue kind='pct' value={d.pesoPct} /> da carteira.
      </>
    );
  }
  if (d.tipo === 'resultado') {
    return (
      <>
        Resultado não realizado: <Money value={d.valor} />
        {d.pct != null ? <> (<Delta value={d.pct} />)</> : null}.
      </>
    );
  }
  return (
    <>
      A carteira está concentrada em <strong className='font-medium text-text-primary'>{d.simbolo}</strong> (
      <MaskedValue kind='pct' value={d.pesoPct} />).
    </>
  );
}
