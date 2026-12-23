'use client';

import type { DestaqueCripto, DestaqueDinheiro } from '@/lib/analise';
import { Delta, Money } from '@/components/ui/money';
import { Valor } from '@/components/ui/valor';

// Frases dos destaques calculados na Edge Function (os números nunca vêm da
// IA). Valores do usuário passam por Valor/Money para respeitar o olho.

export function TextoDestaque({ d }: { d: DestaqueDinheiro }) {
  if (d.tipo === 'maior_categoria') {
    return (
      <>
        Seu maior gasto foi em <strong className='font-medium text-text-primary'>{d.rotulo}</strong>:{' '}
        <Valor tipo='brl' valor={d.valor} /> ({d.pct.toFixed(0).replace('.', ',')}% das saídas).
      </>
    );
  }
  if (d.tipo === 'categoria_variacao') {
    return (
      <>
        <strong className='font-medium text-text-primary'>{d.rotulo}</strong> subiu <Valor tipo='pct' valor={d.variacaoPct} /> em
        relação a {d.mesAnterior}.
      </>
    );
  }
  if (d.tipo === 'saidas' || d.tipo === 'entradas') {
    const rotulo = d.tipo === 'saidas' ? 'saídas' : 'entradas';
    if (d.variacaoPct == null) return <>Sem {rotulo} em {d.mesAnterior} para comparar.</>;
    return (
      <>
        Suas {rotulo} estão <Valor tipo='pct' valor={Math.abs(d.variacaoPct)} />{' '}
        {d.variacaoPct >= 0 ? 'maiores' : 'menores'} que em {d.mesAnterior}.
      </>
    );
  }
  if (d.tipo === 'media_diaria') {
    return <>Média de <Valor tipo='brl' valor={d.valor} /> por dia nos {d.dias} dias do mês.</>;
  }
  if (d.tipo === 'maior_saida') {
    const [ano, mes, dia] = d.data.split('-');
    return (
      <>
        Maior saída: <strong className='font-medium text-text-primary'>{d.descricao}</strong> —{' '}
        <Valor tipo='brl' valor={d.valor} /> em {dia}/{mes}/{ano}.
      </>
    );
  }
  if (d.tipo === 'conta_negativa') {
    return <>A conta <strong className='font-medium text-text-primary'>{d.nome}</strong> está negativa em <Valor tipo='brl' valor={Math.abs(d.valor)} />.</>;
  }
  return d.saldo >= 0 ? (
    <>
      Você guardou <Valor tipo='brl' valor={d.saldo} /> este mês
      {d.pct != null ? <> (<Valor tipo='pct' valor={d.pct} /> das entradas)</> : null}.
    </>
  ) : (
    <>As saídas passaram as entradas em <Valor tipo='brl' valor={Math.abs(d.saldo)} /> este mês.</>
  );
}

export function TextoDestaqueCripto({ d }: { d: DestaqueCripto }) {
  if (d.tipo === 'ativo_variacao') {
    return (
      <>
        <strong className='font-medium text-text-primary'>{d.nome}</strong> {d.positivo ? 'subiu' : 'caiu'}{' '}
        <Valor tipo='pct' valor={Math.abs(d.variacaoPct)} /> em 30 dias.
      </>
    );
  }
  if (d.tipo === 'maior_posicao') {
    return (
      <>
        Sua maior posição é <strong className='font-medium text-text-primary'>{d.simbolo}</strong>, com{' '}
        <Valor tipo='pct' valor={d.pesoPct} /> da carteira.
      </>
    );
  }
  if (d.tipo === 'resultado') {
    return (
      <>
        Resultado não realizado: <Money valor={d.valor} />
        {d.pct != null ? <> (<Delta valor={d.pct} />)</> : null}.
      </>
    );
  }
  return (
    <>
      A carteira está concentrada em <strong className='font-medium text-text-primary'>{d.simbolo}</strong> (
      <Valor tipo='pct' valor={d.pesoPct} />).
    </>
  );
}
