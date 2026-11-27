'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase, buscarCotacoes, buscarLancamentos } from '@/lib/supabase';
import { lerCache } from '@/lib/cache';
import { MOEDAS, hoje, lerNumero, paraCampo, soNumeros } from '@/lib/util';
import { useSessao } from '@/lib/useSessao';
import IconeCripto from '@/components/IconeCripto';
import CampoData from '@/components/CampoData';
import { Button } from '@/components/base/buttons/button';
import { Input } from '@/components/base/input/input';
import { PageHeader } from '@/components/ui/page-header';
import { Surface } from '@/components/ui/surface';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';

function ler(simbolo: string) {
  try { return decodeURIComponent(simbolo).toUpperCase(); } catch { return simbolo.toUpperCase(); }
}

export default function FormCotacao({ simbolo }: { simbolo: string }) {
  const s = ler(simbolo);
  const router = useRouter();
  const pronto = useSessao();
  const { mostrar } = useToast();
  const [cot, setCot] = useState(() => {
    const c = lerCache()?.cots.find((x) => x.simbolo === s);
    return c ? paraCampo(c.cotacao) : '';
  });
  const [data, setData] = useState(hoje());
  const [nome, setNome] = useState(() => lerCache()?.lancs.find((l) => l.simbolo === s)?.nome ?? s);
  const [existe, setExiste] = useState(true);
  const [aviso, setAviso] = useState('');
  const [salvando, setSalvando] = useState(false);
  const tocou = useRef(false);

  useEffect(() => {
    if (!pronto) return;
    Promise.all([buscarCotacoes(), buscarLancamentos()])
      .then(([cs, ls]) => {
        const c = cs.find((x) => x.simbolo === s);
        if (c && !tocou.current) setCot(paraCampo(c.cotacao));
        const l = ls.find((x) => x.simbolo === s);
        setNome(l?.nome ?? s);
        setExiste(!!l);
      })
      .catch((e) => setAviso((e as Error).message));
  }, [pronto, s]);

  async function salvar() {
    setAviso('');
    const v = lerNumero(cot);
    if (v == null || v <= 0) { setAviso('Informe uma cotação maior que zero.'); return; }
    if (!data) { setAviso('Informe uma data válida (dd/mm/aaaa).'); return; }
    setSalvando(true);
    const { data: u } = await supabase.auth.getUser();
    const uid = u.user?.id;
    if (!uid) { setAviso('Sessão inválida. Entre de novo.'); setSalvando(false); return; }
    const { error } = await supabase.from('cotacoes_atuais').upsert(
      { user_id: uid, simbolo: s, cotacao: v, data_cotacao: data, ...(MOEDAS[s] ? { coingecko_id: MOEDAS[s].id } : {}) },
      { onConflict: 'user_id,simbolo' }
    );
    if (error) { setAviso('Erro ao salvar: ' + error.message); setSalvando(false); return; }
    mostrar('Cotação atualizada.', 'sucesso');
    router.push('/');
  }

  return (
    <div className='mx-auto w-full max-w-[560px] pb-4'>
      <PageHeader
        titulo='Atualizar cotação'
        subtitulo={`${nome} (${s})`}
        voltar
        onVoltar={() => router.push('/')}
      />

      <Surface className='p-6'>
        <div className='mb-5 flex items-center gap-3'>
          <IconeCripto simbolo={s} />
          <div>
            <div className='text-body-medium text-text-primary'>{nome}</div>
            <div className='text-body-2-regular text-text-tertiary'>{s}</div>
          </div>
        </div>

        {!existe && (
          <div className='mb-4 rounded-lg bg-background-tertiary-default px-3 py-2 text-body-2-regular text-text-secondary'>
            Você ainda não tem lançamentos de {s}.
          </div>
        )}

        <div className='flex flex-col gap-4'>
          <Input
            label='Cotação atual (R$)'
            type='text'
            autoComplete='off'
            placeholder='0,00'
            value={cot}
            onChange={(v) => { tocou.current = true; setCot(soNumeros(v)); }}
          />
          <div>
            <span className='mb-1 block text-body-2-medium text-text-primary'>Data da cotação</span>
            <CampoData value={data} onChange={setData} />
          </div>
        </div>

        {aviso && (
          <div role='alert' className='mt-4 rounded-lg bg-background-tertiary-error px-3 py-2 text-body-2-regular text-text-error-primary'>
            {aviso}
          </div>
        )}
      </Surface>

      <div className='mt-5'>
        <Button onClick={salvar} disabled={salvando} className='w-full'>
          {salvando ? <><Spinner className='me-1.5' /> Salvar</> : 'Salvar'}
        </Button>
      </div>
    </div>
  );
}
