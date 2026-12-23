'use client';

import { useMemo } from 'react';
import { AltArrowDownLinear, AltArrowRightLinear, AltArrowUpLinear } from 'solar-icon-set';
import type { Posicao } from '@/lib/carteira';
import type { PontoPreco } from '@/lib/historico-carteira';
import { cx } from '@/utils/cx';
import { Valor } from '@/components/ui/valor';
import { Money, Delta } from '@/components/ui/money';
import IconeCripto from '@/components/ui/IconeCripto';
import { BrandAvatar } from '@/components/ui/brand-avatar';
import { CompositionDonut } from '@/components/ui/composition-donut';
import { Sparkline } from '@/components/carteira/Sparkline';

function CartaoComposicao({
  titulo,
  itens,
  rotulo,
  className,
}: {
  titulo: string;
  itens: { rotulo: string; valor: number }[];
  rotulo: string;
  className?: string;
}) {
  return (
    <div
      className={cx(
        'rounded-3xl border border-border-button-default bg-background-secondary-default p-4 shadow-card',
        className,
      )}
    >
      <h3 className='mb-3 text-caption-1-semibold uppercase tracking-[0.08em] text-text-tertiary'>
        {titulo}
      </h3>
      <CompositionDonut itens={itens} rotulo={rotulo} />
    </div>
  );
}

function Celula({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className='min-w-0 text-right'>
      <p className='truncate text-caption-1-regular text-text-tertiary'>{rotulo}</p>
      <p className='truncate text-body-2-medium tabular-nums text-text-primary'>{children}</p>
    </div>
  );
}

function LinhaAtivo({
  posicao,
  serie,
  onAbrir,
}: {
  posicao: Posicao;
  serie: PontoPreco[] | undefined;
  onAbrir: (p: Posicao) => void;
}) {
  const p = posicao;
  const seteDias = serie && serie.length > 1 ? ((serie[serie.length - 1][1] - serie[0][1]) / serie[0][1]) * 100 : null;
  const positivo = (seteDias ?? 0) >= 0;

  return (
    <li>
      <button
        type='button'
        onClick={() => onAbrir(p)}
        aria-label={`Ver detalhes de ${p.simbolo} na ${p.plataforma}`}
        className={cx(
          'group grid w-full grid-cols-[auto_minmax(0,1fr)_auto_16px] items-center gap-x-2 rounded-2xl px-2 py-2.5 text-start outline-none transition-colors sm:gap-x-3 sm:px-3',
          'lg:grid-cols-[auto_minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,0.9fr)_minmax(0,1fr)_minmax(0,1fr)_56px_16px] lg:gap-x-4 lg:px-4',
          'hover:bg-background-tertiary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring',
        )}
      >
        <IconeCripto simbolo={p.simbolo} tamanho={34} />

        <div className='min-w-0'>
          <p className='truncate text-body-2-semibold text-text-primary'>{p.nome}</p>
          <p className='flex items-center gap-1 truncate text-caption-1-regular text-text-tertiary'>
            <span className='truncate'>
              {p.simbolo}
              <span className='hidden items-center gap-1 sm:inline-flex'>
                <span aria-hidden>·</span>
                <BrandAvatar name={p.plataforma} size={13} />
                {p.plataforma}
              </span>
            </span>
            {seteDias != null ? (
              <span
                aria-hidden
                title={seteDias >= 0 ? 'Tendência de alta em 7 dias' : 'Tendência de baixa em 7 dias'}
                className={cx('shrink-0 lg:hidden', positivo ? 'text-state-success-text' : 'text-text-error-primary')}
              >
                {positivo ? <AltArrowUpLinear size={11} /> : <AltArrowDownLinear size={11} />}
              </span>
            ) : null}
          </p>
        </div>

        <div className='min-w-0 text-right'>
          <p className='truncate text-body-2-semibold tabular-nums text-text-primary'>
            {p.valorAtual != null ? <Valor tipo='brl' valor={p.valorAtual} /> : '—'}
          </p>
          <p className='text-caption-1-semibold tabular-nums'>
            <Delta valor={p.pct} />
          </p>
        </div>

        <div className='hidden lg:block'>
          <Celula rotulo='Saldo'>
            <Valor tipo='qtd' valor={p.saldo} />
          </Celula>
        </div>
        <div className='hidden lg:block'>
          <Celula rotulo='Preço médio'>
            <Valor tipo='brl' valor={p.medio} />
          </Celula>
        </div>
        <div className='hidden lg:block'>
          <Celula rotulo='Resultado'>
            <Money valor={p.lucro} />
          </Celula>
        </div>

        <Sparkline pontos={serie} positivo={positivo} className='hidden w-14 lg:block' />

        <AltArrowRightLinear
          size={16}
          aria-hidden
          className='text-text-tertiary transition-transform group-hover:translate-x-0.5'
        />
      </button>
    </li>
  );
}

export function ListaAtivos({
  posicoes,
  series7d,
  plataformas,
  plataformaAtiva,
  onFiltrarPlataforma,
  onAbrir,
  acoes,
}: {
  posicoes: Posicao[];
  series7d: Map<string, PontoPreco[]>;
  plataformas: string[];
  plataformaAtiva: string;
  onFiltrarPlataforma: (plataforma: string) => void;
  onAbrir: (p: Posicao) => void;
  acoes?: React.ReactNode;
}) {
  const composicao = useMemo(() => {
    const mapa = new Map<string, number>();
    for (const posicao of posicoes) {
      mapa.set(posicao.simbolo, (mapa.get(posicao.simbolo) ?? 0) + (posicao.valorAtual ?? 0));
    }
    return [...mapa.entries()]
      .map(([rotulo, valor]) => ({ rotulo, valor }))
      .filter((item) => item.valor > 0);
  }, [posicoes]);

  const composicaoPlataformas = useMemo(() => {
    const mapa = new Map<string, number>();
    for (const posicao of posicoes) {
      mapa.set(posicao.plataforma, (mapa.get(posicao.plataforma) ?? 0) + (posicao.valorAtual ?? 0));
    }
    return [...mapa.entries()]
      .map(([rotulo, valor]) => ({ rotulo, valor }))
      .filter((item) => item.valor > 0);
  }, [posicoes]);

  const temComposicao = composicao.length >= 2;
  const temComposicaoPlataformas = composicaoPlataformas.length >= 2;
  const duasComposicoes = temComposicao && temComposicaoPlataformas;

  return (
    <section aria-label='Seus ativos'>
      <div className='mb-3 flex items-center justify-between gap-3'>
        <div className='min-w-0'>
          <h2 className='text-title-3-semibold text-text-primary'>Seus ativos</h2>
          <p className='text-caption-1-regular text-text-tertiary'>
            {posicoes.length} {posicoes.length === 1 ? 'ativo' : 'ativos'}
          </p>
        </div>
        {acoes ? <div className='flex shrink-0 items-center gap-2'>{acoes}</div> : null}
      </div>

      {(temComposicao || temComposicaoPlataformas) ? (
        <div className={cx('mb-3 grid gap-3', duasComposicoes && 'lg:grid-cols-2')}>
          {temComposicao ? (
            <CartaoComposicao
              titulo='Por ativo'
              itens={composicao}
              rotulo='Distribuição da carteira por ativo'
              className={duasComposicoes ? undefined : 'max-w-3xl'}
            />
          ) : null}
          {temComposicaoPlataformas ? (
            <CartaoComposicao
              titulo='Por plataforma'
              itens={composicaoPlataformas}
              rotulo='Distribuição da carteira por plataforma'
              className={duasComposicoes ? undefined : 'max-w-3xl'}
            />
          ) : null}
        </div>
      ) : null}

      {plataformas.length > 1 ? (
        <div
          role='group'
          aria-label='Filtrar ativos por plataforma'
          className='ticker-scroll -mx-4 mb-3 flex gap-1.5 overflow-x-auto px-4 pb-1 lg:mx-0 lg:px-0'
        >
          <Filtro ativo={!plataformaAtiva} onClick={() => onFiltrarPlataforma('')}>Todos</Filtro>
          {plataformas.map((nome) => (
            <Filtro key={nome} ativo={plataformaAtiva === nome} onClick={() => onFiltrarPlataforma(nome)}>
              <BrandAvatar name={nome} size={16} />
              {nome}
            </Filtro>
          ))}
        </div>
      ) : null}

      <ul className='divide-y divide-separator-border rounded-3xl border border-border-button-default bg-background-secondary-default p-1.5 shadow-card lg:p-1'>
        {posicoes.map((p) => (
          <LinhaAtivo
            key={p.simbolo + '|' + p.plataforma}
            posicao={p}
            serie={series7d.get(p.simbolo.toUpperCase())}
            onAbrir={onAbrir}
          />
        ))}
      </ul>
    </section>
  );
}

function Filtro({ ativo, onClick, children }: { ativo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type='button'
      aria-pressed={ativo}
      onClick={onClick}
      className={cx(
        'inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-caption-1-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring',
        ativo
          ? 'bg-accent-600 text-text-white'
          : 'bg-background-tertiary-default text-text-secondary hover:bg-background-tertiary-hover hover:text-text-primary',
      )}
    >
      {children}
    </button>
  );
}
