'use client';

import Link from 'next/link';
import { AltArrowRightLinear, MoneyBagLinear, WalletLinear } from 'solar-icon-set';
import type { Lancamento } from '@/lib/supabase';
import { totalLancamento, type Posicao } from '@/lib/carteira';
import { fmtData } from '@/lib/util';
import { Valor } from '@/components/ui/valor';
import { EmptyState } from '@/components/ui/empty-state';

const rotuloTipo = (t: string) => (t === 'compra' ? 'Compra' : t === 'venda' ? 'Venda' : 'Ganho');
const badgeTipo = (t: string) => t === 'compra'
  ? 'bg-accent-50 text-accent-700 dark:bg-accent-900/60 dark:text-accent-300'
  : t === 'ganho'
    ? 'bg-state-success-base text-state-success-text'
    : 'bg-background-tertiary-error text-text-error-primary';

function hrefLancamento(id: string, de?: string) {
  const params = new URLSearchParams({ tipo: 'lancamento', id });
  if (de) params.set('de', de);
  return `/detalhes?${params.toString()}`;
}

function hrefPosicao(simbolo: string, plataforma: string, de?: string) {
  const params = new URLSearchParams({ tipo: 'posicao', simbolo, plataforma });
  if (de) params.set('de', de);
  return `/detalhes?${params.toString()}`;
}

function maisRecentes(lancs: Lancamento[]) {
  return [...lancs].sort((a, b) => {
    if (a.data !== b.data) return a.data < b.data ? 1 : -1;
    return a.created_at < b.created_at ? 1 : -1;
  });
}

function LinhaLancamento({ lancamento, de }: { lancamento: Lancamento; de?: string }) {
  return (
    <Link
      href={hrefLancamento(lancamento.id, de)}
      className='flex items-center justify-between gap-3 rounded-xl border border-border-button-default bg-background-primary-default px-3 py-2.5 outline-none transition-colors hover:bg-background-tertiary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring'
    >
      <span className='flex min-w-0 items-center gap-2.5'>
        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-caption-1-semibold ${badgeTipo(lancamento.tipo)}`}>
          {rotuloTipo(lancamento.tipo)}
        </span>
        <span className='min-w-0'>
          <span className='block truncate text-body-2-medium text-text-primary'>
            #{lancamento.numero ?? '-'} · {fmtData(lancamento.data)}
          </span>
          <span className='block text-caption-1-regular text-text-tertiary'>
            <Valor tipo='qtd' valor={lancamento.quantidade} /> {lancamento.simbolo}
          </span>
        </span>
      </span>
      <span className='flex shrink-0 items-center gap-2'>
        <span className='text-body-2-medium tabular-nums text-text-primary'>
          <Valor tipo='brl' valor={totalLancamento(lancamento)} />
        </span>
        <AltArrowRightLinear size={16} className='text-text-tertiary' aria-hidden />
      </span>
    </Link>
  );
}

function ListaLancamentos({ lancs, vazio, de }: { lancs: Lancamento[]; vazio: string; de?: string }) {
  if (!lancs.length) {
    return <p className='text-body-2-regular text-text-tertiary'>{vazio}</p>;
  }
  return (
    <div className='flex flex-col gap-2'>
      {lancs.map((l) => <LinhaLancamento key={l.id} lancamento={l} de={de} />)}
    </div>
  );
}

export function RelacionadosLancamento({ lancamento, lancs, posicao, de }: {
  lancamento: Lancamento;
  lancs: Lancamento[];
  posicao: Posicao | null;
  de?: string;
}) {
  const relacionados = maisRecentes(
    lancs.filter((l) =>
      l.id !== lancamento.id
      && l.simbolo === lancamento.simbolo
      && l.plataforma === lancamento.plataforma,
    ),
  ).slice(0, 6);

  return (
    <>
      <h2 className='text-title-3-semibold text-text-primary'>Relacionados</h2>

      {posicao ? (
        <Link
          href={hrefPosicao(posicao.simbolo, posicao.plataforma, de)}
          className='mt-3 flex items-center justify-between gap-3 rounded-2xl border border-border-button-default bg-background-primary-default p-3.5 outline-none transition-colors hover:bg-background-tertiary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring'
        >
          <span className='flex min-w-0 items-center gap-2.5'>
            <span className='grid size-10 shrink-0 place-items-center rounded-xl bg-accent-50 text-accent-700 dark:bg-accent-900/60 dark:text-accent-300'>
              <WalletLinear size={18} aria-hidden />
            </span>
            <span className='min-w-0'>
              <span className='block truncate text-body-medium text-text-primary'>
                Posição em {posicao.simbolo}
              </span>
              <span className='block truncate text-caption-1-regular text-text-tertiary'>
                Saldo <Valor tipo='qtd' valor={posicao.saldo} /> · {posicao.plataforma}
              </span>
            </span>
          </span>
          <span className='flex shrink-0 items-center gap-2'>
            <span className='text-body-2-medium tabular-nums text-text-primary'>
              {posicao.valorAtual != null ? <Valor tipo='brl' valor={posicao.valorAtual} /> : '—'}
            </span>
            <AltArrowRightLinear size={16} className='text-text-tertiary' aria-hidden />
          </span>
        </Link>
      ) : null}

      <h3 className='mt-5 text-caption-1-semibold uppercase tracking-[0.06em] text-text-tertiary'>
        Outros lançamentos neste ativo e plataforma
      </h3>
      <div className='mt-2'>
        <ListaLancamentos
          lancs={relacionados}
          vazio='Nenhum outro lançamento deste ativo nesta plataforma.'
          de={de}
        />
      </div>
    </>
  );
}

export function RelacionadosPosicao({ posicao, lancs, de }: {
  posicao: Posicao;
  lancs: Lancamento[];
  de?: string;
}) {
  const relacionados = maisRecentes(
    lancs.filter((l) => l.simbolo === posicao.simbolo && l.plataforma === posicao.plataforma),
  );
  const visiveis = relacionados.slice(0, 8);
  const restantes = relacionados.length - visiveis.length;

  return (
    <>
      <h2 className='text-title-3-semibold text-text-primary'>
        Lançamentos desta posição
      </h2>
      <p className='mt-0.5 text-caption-1-regular text-text-tertiary'>
        {relacionados.length} {relacionados.length === 1 ? 'lançamento' : 'lançamentos'} em {posicao.simbolo} · {posicao.plataforma}
      </p>

      <div className='mt-3'>
        {visiveis.length ? (
          <div className='flex flex-col gap-2'>
            {visiveis.map((l) => <LinhaLancamento key={l.id} lancamento={l} de={de} />)}
          </div>
        ) : (
          <EmptyState
            icone={MoneyBagLinear}
            titulo='Nenhum lançamento encontrado'
            descricao='Esta posição não tem lançamentos vinculados.'
          />
        )}
      </div>

      {restantes > 0 ? (
        <p className='mt-2 text-caption-1-regular text-text-tertiary'>
          Mostrando os 8 mais recentes. Os demais continuam disponíveis na carteira.
        </p>
      ) : null}
    </>
  );
}
