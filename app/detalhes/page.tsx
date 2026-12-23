'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { InfoCircleLinear, MoneyBagLinear, PenLinear, RefreshLinear } from 'solar-icon-set';
import type { Cotacao, Lancamento } from '@/lib/carteira';
import { buscarCotacoes, buscarLancamentos } from '@/lib/lancamentos-data';
import { calcularCarteira } from '@/lib/carteira';
import { guardarCache, lerCache } from '@/lib/cache';
import { useSessao } from '@/lib/useSessao';
import { PageHeader } from '@/components/ui/page-header';
import { Surface } from '@/components/ui/surface';
import { Button } from '@/components/base/buttons/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { DadosLancamento, DadosPosicao } from '@/components/details/Detalhes';
import { DicaAtivo } from '@/components/details/DicaAtivo';
import { RelacionadosLancamento, RelacionadosPosicao } from '@/components/details/Relacionados';
import { InsightsLancamento, InsightsPosicao } from '@/components/details/Insights';
import { buscarAnaliseSalva, type AnaliseMercado } from '@/lib/analise';
import { comRetorno, destinoRetorno } from '@/lib/retorno';

function Conteudo() {
  const router = useRouter();
  const params = useSearchParams();
  const pronto = useSessao();
  const retorno = destinoRetorno(params.get('de'), '/carteira?aba=cripto');
  const tipo = params.get('tipo');
  const id = params.get('id') ?? '';
  const simbolo = (params.get('simbolo') ?? '').toUpperCase();
  const plataforma = params.get('plataforma') ?? '';

  const [lancs, setLancs] = useState<Lancamento[]>(() => lerCache()?.lancs ?? []);
  const [cots, setCots] = useState<Cotacao[]>(() => lerCache()?.cots ?? []);
  const [carregando, setCarregando] = useState(() => !lerCache());
  const [erro, setErro] = useState('');
  const [tentativa, setTentativa] = useState(0);
  const [analise, setAnalise] = useState<AnaliseMercado | null>(null);
  const [analiseCarregando, setAnaliseCarregando] = useState(true);

  useEffect(() => {
    if (!pronto) return;
    const cache = lerCache();
    if (cache) {
      setLancs(cache.lancs);
      setCots(cache.cots);
      setCarregando(false);
      return;
    }
    let vivo = true;
    setCarregando(true);
    setErro('');
    Promise.all([buscarLancamentos(), buscarCotacoes()])
      .then(([novosLancs, novasCots]) => {
        if (!vivo) return;
        guardarCache(novosLancs, novasCots);
        setLancs(novosLancs);
        setCots(novasCots);
      })
      .catch((e: Error) => { if (vivo) setErro(e.message); })
      .finally(() => { if (vivo) setCarregando(false); });
    return () => { vivo = false; };
  }, [pronto, tentativa]);

  useEffect(() => {
    if (!pronto) return;
    let vivo = true;
    setAnaliseCarregando(true);
    buscarAnaliseSalva()
      .then((nova) => { if (vivo) setAnalise(nova); })
      .catch(() => { if (vivo) setAnalise(null); })
      .finally(() => { if (vivo) setAnaliseCarregando(false); });
    return () => { vivo = false; };
  }, [pronto, tentativa]);

  const carteira = useMemo(() => calcularCarteira(lancs, cots), [lancs, cots]);
  const lancamento = tipo === 'lancamento' ? lancs.find((l) => l.id === id) ?? null : null;
  const posicao = tipo === 'posicao'
    ? carteira.posicoes.find((p) => p.simbolo.toUpperCase() === simbolo && p.plataforma === plataforma) ?? null
    : null;
  const patrimonio = carteira.posicoes.reduce((s, p) => s + (p.valorAtual ?? 0), 0);
  const posicaoDoLancamento = lancamento
    ? carteira.posicoes.find(
      (p) => p.simbolo === lancamento.simbolo && p.plataforma === lancamento.plataforma,
    ) ?? null
    : null;
  const simboloDetalhe = (lancamento?.simbolo ?? posicao?.simbolo ?? '').toUpperCase();
  const ativoAnalise = simboloDetalhe
    ? analise?.ativos.find((a) => a.simbolo.toUpperCase() === simboloDetalhe) ?? null
    : null;

  if (!pronto || carregando) {
    return (
      <div className='mx-auto w-full max-w-3xl pb-8'>
        <Skeleton className='mb-5 h-8 w-40' />
        <Surface className='space-y-4 p-5 lg:p-6' aria-busy>
          <Skeleton className='h-12 w-56' />
          <Skeleton className='h-48 w-full rounded-2xl' />
        </Surface>
      </div>
    );
  }

  const titulo = lancamento
    ? `Lançamento #${lancamento.numero ?? '-'}`
    : posicao
      ? `${posicao.simbolo} · ${posicao.plataforma}`
      : 'Detalhes';
  const subtitulo = lancamento
    ? `${lancamento.simbolo} · ${lancamento.plataforma}`
    : posicao
      ? posicao.nome
      : 'Detalhes completos';

  return (
    <div className='mx-auto w-full max-w-3xl pb-8'>
      <PageHeader
        titulo={titulo}
        subtitulo={subtitulo}
        voltar
        onVoltar={() => router.push(retorno)}
      />

      {erro ? (
        <EmptyState
          icone={RefreshLinear}
          titulo='Não consegui carregar os detalhes'
          descricao='Verifique sua conexão e tente de novo.'
        >
          <Button variant='secondary' onClick={() => setTentativa((n) => n + 1)} leadingIcon={RefreshLinear}>
            Tentar de novo
          </Button>
        </EmptyState>
      ) : !lancamento && !posicao ? (
        <EmptyState
          icone={InfoCircleLinear}
          titulo='Detalhes não encontrados'
          descricao='Esse item pode ter sido removido ou o link está incompleto.'
        >
          <Button variant='secondary' onClick={() => router.push(retorno)}>Voltar à carteira</Button>
        </EmptyState>
      ) : (
        <>
          <Surface className='p-5 lg:p-6'>
            {lancamento ? (
              <>
                <DadosLancamento
                  lancamento={lancamento}
                  resultado={carteira.resultado.get(lancamento.id) ?? null}
                  pagina
                />
                <Button
                  className='mt-6 w-full'
                  leadingIcon={PenLinear}
                  onClick={() => router.push(comRetorno('/editar/' + lancamento.id, retorno))}
                >
                  Editar lançamento
                </Button>
              </>
            ) : posicao ? (
              <>
                <DadosPosicao posicao={posicao} patrimonio={patrimonio} pagina />
                <Button
                  className='mt-6 w-full'
                  leadingIcon={MoneyBagLinear}
                  onClick={() => {
                    const q = new URLSearchParams({ tipo: 'venda', simbolo: posicao.simbolo, plataforma: posicao.plataforma, de: retorno, aba: 'cripto' });
                    router.push('/nova?' + q.toString());
                  }}
                >
                  Vender
                </Button>
              </>
            ) : null}
          </Surface>

          {simboloDetalhe ? (
            <Surface className='mt-4 p-5 lg:p-6'>
              <DicaAtivo
                ativo={ativoAnalise}
                geradoEm={analise?.geradoEm ?? null}
                carregando={analiseCarregando}
                onAbrir={() => router.push('/analise')}
              />
            </Surface>
          ) : null}

          <Surface className='mt-4 p-5 lg:p-6'>
            {lancamento ? (
              <InsightsLancamento
                lancamento={lancamento}
                lancs={lancs}
                posicao={posicaoDoLancamento}
              />
            ) : posicao ? (
              <InsightsPosicao posicao={posicao} lancs={lancs} patrimonio={patrimonio} />
            ) : null}
          </Surface>

          <Surface className='mt-4 p-5 lg:p-6'>
            {lancamento ? (
              <RelacionadosLancamento
                lancamento={lancamento}
                lancs={lancs}
                posicao={posicaoDoLancamento}
                de={retorno}
              />
            ) : posicao ? (
              <RelacionadosPosicao posicao={posicao} lancs={lancs} de={retorno} />
            ) : null}
          </Surface>
        </>
      )}
    </div>
  );
}

export default function DetalhesPage() {
  return (
    <Suspense fallback={<div className='mx-auto w-full max-w-3xl pb-8'><Skeleton className='h-64 w-full rounded-3xl' /></div>}>
      <Conteudo />
    </Suspense>
  );
}
