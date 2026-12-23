'use client';

import { useEffect, useState } from 'react';
import { MagicStickLinear, RefreshLinear, WalletLinear, WalletMoneyLinear, WidgetLinear } from 'solar-icon-set';
import { cx } from '@/utils/cx';
import { useSession } from '@/lib/useSession';
import { fetchSavedAnalysis, type MarketAnalysis } from '@/lib/analysis';
import { PageHeader } from '@/components/ui/page-header';
import { IconButton } from '@/components/ui/icon-button';
import { Surface } from '@/components/ui/surface';
import { Spinner } from '@/components/ui/spinner';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/base/buttons/button';
import { ErrorAlert } from '@/components/ui/error-alert';
import { sectionNavItemClass, sectionNavClass } from '@/components/ui/section-nav';
import { AnalysisNumbers } from '@/components/analysis/AnalysisNumbers';
import { Overview } from '@/components/analysis/Overview';
import { AnalysisAssets } from '@/components/analysis/AnalysisAssets';
import { MoneyCard } from '@/components/analysis/MoneyCard';
import { useVisibleSection } from '@/components/analysis/use-visible-section';
import { useGenerateAnalysis } from '@/components/analysis/use-generate-analysis';

const ANALYSIS_SECTIONS = [
  { id: 'overview', rotulo: 'Panorama', icon: WidgetLinear },
  { id: 'assets', rotulo: 'Ativos', icon: WalletLinear },
  { id: 'money', rotulo: 'Dinheiro', icon: WalletMoneyLinear },
] as const;

type AnalysisSection = (typeof ANALYSIS_SECTIONS)[number]['id'];
const SECTION_IDS = ANALYSIS_SECTIONS.map((section) => section.id);

export default function AnalysisPage() {
  const ready = useSession();
  const [analysis, setAnalise] = useState<MarketAnalysis | null>(null);
  const [initialLoading, setCarregandoInicial] = useState(true);
  const { generating: loading, erro: error, step, generate } = useGenerateAnalysis(setAnalise);
  const [activeSection, setSecaoAtiva] = useVisibleSection<AnalysisSection>(SECTION_IDS, 'overview', analysis);

  // Seções só aparecem quando há dados para elas.
  const sections = ANALYSIS_SECTIONS.filter((section) =>
    (section.id !== 'money' || !!analysis?.dinheiro) &&
    (section.id !== 'assets' || !!analysis?.ativos.length),
  );

  // Carrega a última análise salva, sem gastar IA.
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    (async () => {
      try {
        const savedItem = await fetchSavedAnalysis().catch(() => null);
        if (alive && savedItem) setAnalise(savedItem);
      } finally {
        if (alive) setCarregandoInicial(false);
      }
    })();
    return () => { alive = false; };
  }, [ready]);

  if (!ready) return null;

  const withSidebar = Boolean(analysis) && !initialLoading && !loading;

  return (
    <div className='w-full pb-4'>
      <PageHeader
        title='Análises'
        subtitle='Cenários a partir das suas posições, preços e dinheiro'
        actions={
          loading ? (
            <span role='status' aria-label='Gerando análise' className='grid size-10 place-items-center text-text-secondary'>
              <Spinner className='size-4' />
            </span>
          ) : (
            <IconButton
              icon={analysis ? RefreshLinear : MagicStickLinear}
              label={analysis ? 'Atualizar análise' : 'Gerar análise'}
              onClick={generate}
              disabled={initialLoading}
              dimension={20}
            />
          )
        }
      />

      <div className={cx('w-full', withSidebar ? 'lg:grid lg:grid-cols-[220px_minmax(0,720px)] lg:items-start lg:gap-8' : 'mx-auto max-w-[900px]')}>
        {withSidebar ? (
          <nav
            aria-label='Seções da análise'
            className={sectionNavClass}
          >
            {sections.map(({ id, rotulo: label, icon: IconComponent }) => {
              const active = activeSection === id;
              return (
                <a
                  key={id}
                  href={`#${id}`}
                  onClick={() => setSecaoAtiva(id)}
                  aria-current={active ? 'location' : undefined}
                  className={sectionNavItemClass(active)}
                >
                  <IconComponent size={18} aria-hidden />
                  {label}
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

      {error ? (
        <ErrorAlert className='mb-4 rounded-2xl px-4 py-3'>{error}</ErrorAlert>
      ) : null}

      {initialLoading ? (
        <Surface className='flex items-center gap-3 p-4' aria-busy>
          <Spinner className='text-accent-600' />
          <div>
            <p className='text-body-medium text-text-primary'>Carregando última análise</p>
            <p className='text-caption-1-regular text-text-tertiary'>Buscando o que foi salvo na sua conta…</p>
          </div>
        </Surface>
      ) : loading ? (
        <div className='space-y-3' aria-busy>
          <Surface className='flex items-center gap-3 p-4'>
            <Spinner className='text-accent-600' />
            <div>
              <p className='text-body-medium text-text-primary'>Gerando análise</p>
              <p className='text-caption-1-regular text-text-tertiary'>{step}</p>
            </div>
          </Surface>
          <div className='grid gap-3 sm:grid-cols-2'>
            <Skeleton className='h-48 w-full rounded-3xl' />
            <Skeleton className='h-48 w-full rounded-3xl' />
          </div>
        </div>
      ) : analysis ? (
        <div className='space-y-4'>
          <AnalysisNumbers analysis={analysis} />
          <Overview analysis={analysis} />
          {analysis.ativos.length ? <AnalysisAssets assets={analysis.ativos} /> : null}
          {analysis.dinheiro ? <MoneyCard d={analysis.dinheiro} /> : null}

          <p className='px-1 text-caption-1-regular text-text-tertiary'>{analysis.aviso}</p>
        </div>
      ) : (
        <EmptyState
          icon={MagicStickLinear}
          title='Entenda o momento dos seus ativos e do seu dinheiro'
          description='A análise usa suas posições, o preço atual e o histórico de 30 dias, além do fluxo de dinheiro do mês, para montar cenários e sugestões. Nada é enviado sem você pedir.'
        >
          <Button onClick={generate} leadingIcon={MagicStickLinear}>Gerar análise agora</Button>
        </EmptyState>
      )}
        </div>
      </div>
    </div>
  );
}
