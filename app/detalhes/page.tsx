'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { InfoCircleLinear, MoneyBagLinear, PenLinear, RefreshLinear } from 'solar-icon-set';
import { buscarCotacoes, buscarLancamentos, type Cotacao, type Lancamento } from '@/lib/supabase';
import { calcularCarteira } from '@/lib/carteira';
import { guardarCache, lerCache } from '@/lib/cache';
import { useSessao } from '@/lib/useSessao';
import { PageHeader } from '@/components/ui/page-header';
import { Surface } from '@/components/ui/surface';
import { Button } from '@/components/base/buttons/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { DadosLancamento, DadosPosicao } from '@/components/Detalhes';

function Conteudo() {
  const router = useRouter();
  const params = useSearchParams();
  const pronto = useSessao();
  const tipo = params.get('tipo');
  const id = params.get('id') ?? '';
  const simbolo = (params.get('simbolo') ?? '').toUpperCase();
  const plataforma = params.get('plataforma') ?? '';

  const [lancs, setLancs] = useState<Lancamento[]>(() => lerCache()?.lancs ?? []);
  const [cots, setCots] = useState<Cotacao[]>(() => lerCache()?.cots ?? []);
  const [carregando, setCarregando] = useState(() => !lerCache());
  const [erro, setErro] = useState('');
  const [tentativa, setTentativa] = useState(0);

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

  const carteira = useMemo(() => calcularCarteira(lancs, cots), [lancs, cots]);
  const lancamento = tipo === 'lancamento' ? lancs.find((l) => l.id === id) ?? null : null;
  const posicao = tipo === 'posicao'
    ? carteira.posicoes.find((p) => p.simbolo.toUpperCase() === simbolo && p.plataforma === plataforma) ?? null
    : null;
  const patrimonio = carteira.posicoes.reduce((s, p) => s + (p.valorAtual ?? 0), 0);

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
        onVoltar={() => router.push('/')}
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
          <Button variant='secondary' onClick={() => router.push('/')}>Voltar à carteira</Button>
        </EmptyState>
      ) : (
        <Surface className='p-5 lg:p-6'>
          {lancamento ? (
            <>
              <DadosLancamento
                lancamento={lancamento}
                resultado={carteira.resultado.get(lancamento.id) ?? null}
                pagina
              />
              <div className='mt-6 flex flex-col gap-2 sm:flex-row'>
                <Button
                  variant='secondary'
                  className='flex-1'
                  onClick={() => router.push('/')}
                >
                  Voltar
                </Button>
                <Button
                  className='flex-1'
                  leadingIcon={PenLinear}
                  onClick={() => router.push('/editar/' + lancamento.id)}
                >
                  Editar lançamento
                </Button>
              </div>
            </>
          ) : posicao ? (
            <>
              <DadosPosicao posicao={posicao} patrimonio={patrimonio} pagina />
              <div className='mt-6 flex flex-col gap-2 sm:flex-row'>
                <Button
                  variant='secondary'
                  className='flex-1'
                  onClick={() => router.push('/')}
                >
                  Voltar
                </Button>
                <Button
                  className='flex-1'
                  leadingIcon={MoneyBagLinear}
                  onClick={() => {
                    const q = new URLSearchParams({ tipo: 'venda', simbolo: posicao.simbolo, plataforma: posicao.plataforma });
                    router.push('/nova?' + q.toString());
                  }}
                >
                  Vender
                </Button>
              </div>
            </>
          ) : null}
        </Surface>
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
