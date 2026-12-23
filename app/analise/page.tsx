'use client';

import { useEffect, useState } from 'react';
import { MagicStickLinear, RefreshLinear, WalletLinear, WalletMoneyLinear, WidgetLinear } from 'solar-icon-set';
import { cx } from '@/utils/cx';
import { useSessao } from '@/lib/useSessao';
import { buscarAnaliseSalva, type AnaliseMercado } from '@/lib/analise';
import { PageHeader } from '@/components/ui/page-header';
import { IconeBotao } from '@/components/ui/icone-botao';
import { Surface } from '@/components/ui/surface';
import { Spinner } from '@/components/ui/spinner';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/base/buttons/button';
import { AlertaErro } from '@/components/ui/alerta-erro';
import { classeNavSecao, classeNavSecoes } from '@/components/ui/nav-secoes';
import { NumerosAnalise } from '@/components/analysis/NumerosAnalise';
import { Panorama } from '@/components/analysis/Panorama';
import { AtivosAnalise } from '@/components/analysis/AtivosAnalise';
import { DinheiroCard } from '@/components/analysis/DinheiroCard';
import { useSecaoVisivel } from '@/components/analysis/use-secao-visivel';
import { useGerarAnalise } from '@/components/analysis/use-gerar-analise';

const SECOES_ANALISE = [
  { id: 'panorama', rotulo: 'Panorama', icone: WidgetLinear },
  { id: 'ativos', rotulo: 'Ativos', icone: WalletLinear },
  { id: 'dinheiro', rotulo: 'Dinheiro', icone: WalletMoneyLinear },
] as const;

type SecaoAnalise = (typeof SECOES_ANALISE)[number]['id'];
const IDS_SECOES = SECOES_ANALISE.map((secao) => secao.id);

export default function AnalisePage() {
  const pronto = useSessao();
  const [analise, setAnalise] = useState<AnaliseMercado | null>(null);
  const [carregandoInicial, setCarregandoInicial] = useState(true);
  const { gerando: carregando, erro, etapa, gerar } = useGerarAnalise(setAnalise);
  const [secaoAtiva, setSecaoAtiva] = useSecaoVisivel<SecaoAnalise>(IDS_SECOES, 'panorama', analise);

  // Seções só aparecem quando há dados para elas.
  const secoes = SECOES_ANALISE.filter((secao) =>
    (secao.id !== 'dinheiro' || !!analise?.dinheiro) &&
    (secao.id !== 'ativos' || !!analise?.ativos.length),
  );

  // Carrega a última análise salva, sem gastar IA.
  useEffect(() => {
    if (!pronto) return;
    let vivo = true;
    (async () => {
      try {
        const salva = await buscarAnaliseSalva().catch(() => null);
        if (vivo && salva) setAnalise(salva);
      } finally {
        if (vivo) setCarregandoInicial(false);
      }
    })();
    return () => { vivo = false; };
  }, [pronto]);

  if (!pronto) return null;

  const comSidebar = Boolean(analise) && !carregandoInicial && !carregando;

  return (
    <div className='w-full pb-4'>
      <PageHeader
        titulo='Análises'
        subtitulo='Cenários a partir das suas posições, preços e dinheiro'
        acoes={
          carregando ? (
            <span role='status' aria-label='Gerando análise' className='grid size-10 place-items-center text-text-secondary'>
              <Spinner className='size-4' />
            </span>
          ) : (
            <IconeBotao
              icone={analise ? RefreshLinear : MagicStickLinear}
              rotulo={analise ? 'Atualizar análise' : 'Gerar análise'}
              onClick={gerar}
              disabled={carregandoInicial}
              tamanho={20}
            />
          )
        }
      />

      <div className={cx('w-full', comSidebar ? 'lg:grid lg:grid-cols-[220px_minmax(0,720px)] lg:items-start lg:gap-8' : 'mx-auto max-w-[900px]')}>
        {comSidebar ? (
          <nav
            aria-label='Seções da análise'
            className={classeNavSecoes}
          >
            {secoes.map(({ id, rotulo, icone: Icone }) => {
              const ativa = secaoAtiva === id;
              return (
                <a
                  key={id}
                  href={`#${id}`}
                  onClick={() => setSecaoAtiva(id)}
                  aria-current={ativa ? 'location' : undefined}
                  className={classeNavSecao(ativa)}
                >
                  <Icone size={18} aria-hidden />
                  {rotulo}
                </a>
              );
            })}
          </nav>
        ) : null}

        <div className='min-w-0'>
      <Surface className='mb-4 flex items-start gap-2.5 p-4'>
        <MagicStickLinear size={18} className='mt-0.5 shrink-0 text-accent-600 dark:text-accent-400' />
        <p className='text-caption-1-regular text-text-secondary'>
          A IA combina suas posições com preço atual, variação de 7/30 dias, RSI e faixa de 30 dias, e lê o seu dinheiro do mês (entradas, saídas, categorias e contas). São cenários, não garantias.
          Conteúdo educativo — não é recomendação de investimento.
        </p>
      </Surface>

      {erro ? (
        <AlertaErro className='mb-4 rounded-2xl px-4 py-3'>{erro}</AlertaErro>
      ) : null}

      {carregandoInicial ? (
        <Surface className='flex items-center gap-3 p-4' aria-busy>
          <Spinner className='text-accent-600' />
          <div>
            <p className='text-body-medium text-text-primary'>Carregando última análise</p>
            <p className='text-caption-1-regular text-text-tertiary'>Buscando o que foi salvo na sua conta…</p>
          </div>
        </Surface>
      ) : carregando ? (
        <div className='space-y-3' aria-busy>
          <Surface className='flex items-center gap-3 p-4'>
            <Spinner className='text-accent-600' />
            <div>
              <p className='text-body-medium text-text-primary'>Gerando análise</p>
              <p className='text-caption-1-regular text-text-tertiary'>{etapa}</p>
            </div>
          </Surface>
          <div className='grid gap-3 sm:grid-cols-2'>
            <Skeleton className='h-48 w-full rounded-3xl' />
            <Skeleton className='h-48 w-full rounded-3xl' />
          </div>
        </div>
      ) : analise ? (
        <div className='space-y-4'>
          <NumerosAnalise analise={analise} />
          <Panorama analise={analise} />
          {analise.ativos.length ? <AtivosAnalise ativos={analise.ativos} /> : null}
          {analise.dinheiro ? <DinheiroCard d={analise.dinheiro} /> : null}

          <p className='px-1 text-caption-1-regular text-text-tertiary'>{analise.aviso}</p>
        </div>
      ) : (
        <EmptyState
          icone={MagicStickLinear}
          titulo='Entenda o momento dos seus ativos e do seu dinheiro'
          descricao='A análise usa suas posições, o preço atual e o histórico de 30 dias, além do fluxo de dinheiro do mês, para montar cenários e sugestões. Nada é enviado sem você pedir.'
        >
          <Button onClick={gerar} leadingIcon={MagicStickLinear}>Gerar análise agora</Button>
        </EmptyState>
      )}
        </div>
      </div>
    </div>
  );
}
