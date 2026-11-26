'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { supabase, buscarCotacoes, buscarLancamentos } from '@/lib/supabase';
import { lerCache } from '@/lib/cache';
import { MOEDAS, hoje, lerNumero, paraCampo, soNumeros } from '@/lib/util';
import { useSessao } from '@/lib/useSessao';
import IconeCripto from '@/components/IconeCripto';
import CampoData from '@/components/CampoData';

function ler(simbolo: string) {
  try { return decodeURIComponent(simbolo).toUpperCase(); } catch { return simbolo.toUpperCase(); }
}

export default function FormCotacao({ simbolo }: { simbolo: string }) {
  const s = ler(simbolo);
  const router = useRouter();
  const pronto = useSessao();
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
    router.push('/');
  }

  return (
    <div className='pagina'>
      <div className='pagina-topo'>
        <button className='sec voltar' onClick={() => router.push('/')} aria-label='Voltar'><ArrowLeft size={18} /></button>
        <div>
          <h1>Atualizar cotação</h1>
          <div className='sub'>{nome} ({s})</div>
        </div>
      </div>

      <div className='card'>
        <div className='ativo-sel' style={{ marginTop: 0, marginBottom: 16 }}>
          <IconeCripto simbolo={s} />
          <div>{nome}<div className='sub'>{s}</div></div>
        </div>
        {!existe && <div className='previa' style={{ marginTop: 0, marginBottom: 16 }}>Você ainda não tem lançamentos de {s}.</div>}
        <div className='campos'>
          <div>
            <label>Cotação atual (R$)</label>
            <input type='text' inputMode='decimal' autoComplete='off' placeholder='0,00' value={cot} onChange={(e) => { tocou.current = true; setCot(soNumeros(e.target.value)); }} />
          </div>
          <div>
            <label>Data da cotação</label>
            <CampoData value={data} onChange={setData} />
          </div>
        </div>
        <div className='aviso'>{aviso}</div>
      </div>

      <div className='rodape-acoes'>
        <button onClick={salvar} disabled={salvando}>{salvando ? 'Salvando...' : 'Salvar'}</button>
      </div>
    </div>
  );
}
