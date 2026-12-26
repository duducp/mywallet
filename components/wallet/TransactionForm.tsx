'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CartLargeLinear, CashOutLinear, GiftLinear, RefreshCircleLinear, TransferHorizontalLinear } from 'solar-icon-set';
import { isPlatformTransfer, type Transaction } from '@/lib/wallet';
import { createTransactions, fetchTransactions, hasPrice, updateTransaction } from '@/lib/transactions-data';
import { fetchEntryHabits } from '@/lib/finance-data';
import { draftOf, emptyDraft, isMove, recordsOf, resolveTransaction, usesBalance, withKind, type TransactionDraft, type TransactionKind } from '@/lib/transaction-form';
import { readCache, saveCache } from '@/lib/cache';
import { updatePricesInBackground } from '@/lib/prices';
import { resolveId, toFieldValue } from '@/lib/util';
import { fetchComSessao } from '@/lib/api';
import { brandOptions, brandsFor } from '@/lib/brands';
import { returnDestination } from '@/lib/return-to';
import { useFormCheck } from '@/lib/use-form-check';
import { useSession } from '@/lib/useSession';
import { Button } from '@/components/base/buttons/button';
import { ChoiceChips } from '@/components/ui/choice-chips';
import { ErrorAlert } from '@/components/ui/error-alert';
import { FormLayout, FormSkeleton, useDirtyNotice } from '@/components/ui/form-layout';
import { PageHeader } from '@/components/ui/page-header';
import { Surface } from '@/components/ui/surface';
import { useToast } from '@/components/ui/toast';
import { AssetFields, MoveFields, TradeFields, useWalletOptions } from '@/components/wallet/transaction-fields';
import { TransactionSummary } from '@/components/wallet/transaction-summary';

const KIND_OPTIONS = [
  { value: 'compra' as const, label: 'Compra', icon: CartLargeLinear },
  { value: 'venda' as const, label: 'Venda', icon: CashOutLinear },
  { value: 'swap' as const, label: 'Troca', icon: RefreshCircleLinear },
  { value: 'transfer' as const, label: 'Transferência', icon: TransferHorizontalLinear },
  { value: 'ganho' as const, label: 'Ganho', icon: GiftLinear },
];

const EDIT_TITLE: Record<Transaction['tipo'], string> = {
  compra: 'Editar compra', venda: 'Editar venda', ganho: 'Editar ganho',
};

const queryString = () => (typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null);

async function fetchQuoteOn(coinId: string, date: string): Promise<number> {
  const [year, month, day] = date.split('-');
  const r = await fetchComSessao(`/api/coingecko/history?id=${encodeURIComponent(coinId)}&date=${day}-${month}-${year}`);
  const body = await r.json();
  if (!r.ok) throw new Error(body.erro ?? 'Falha ao buscar a cotação na data.');
  const price = Number(body.preco);
  if (!Number.isFinite(price) || price <= 0) throw new Error('Cotação não encontrada.');
  return price;
}

type Props = {
  id?: string;
  /** Dentro de /new a página já mostra o cabeçalho com as abas. */
  hideHeader?: boolean;
  /** Avisa o pai que há dados não salvos (useExitGuard). */
  onDirtyChange?: (dirty: boolean) => void;
  /** Saída pedida pelo pai (com confirmação); sem ela, navega direto. */
  onExit?: () => void;
};

/** Cadastro e edição de cripto. As regras ficam em lib/transaction-form.ts. */
export default function TransactionForm({ id, hideHeader = false, onDirtyChange, onExit }: Props) {
  const router = useRouter();
  const sessionReady = useSession();
  const { show } = useToast();

  const [draft, setDraft] = useState<TransactionDraft>(() => emptyDraft(queryString()));
  // O que a tela trouxe preenchido não conta como dado digitado.
  const [initial, setInitial] = useState(draft);
  const [transactions, setTransactions] = useState<Transaction[]>(() => readCache()?.transactions ?? []);
  const [ready, setReady] = useState(() => !!readCache());
  const [accounts, setAccounts] = useState<string[]>([]);
  const [filled, setFilled] = useState(!id);
  const [loadError, setLoadError] = useState('');
  /** Lançamento que não existe ou não pode ser editado: tentar de novo não resolve. */
  const [blocked, setBlocked] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [fetchingQuote, setFetchingQuote] = useState(false);
  const [quoteError, setQuoteError] = useState('');
  const filledRef = useRef(!id);

  const resolved = useMemo(
    () => resolveTransaction(draft, { transactions, ready, id, accounts }),
    [draft, transactions, ready, id, accounts],
  );
  const { formRef, shown, check, reset } = useFormCheck(resolved.errors);
  const options = useWalletOptions(transactions);
  const accountOptions = useMemo(() => brandOptions(accounts, brandsFor('account')), [accounts]);
  const original = id ? transactions.find((l) => l.id === id) : undefined;

  const dirty = (Object.keys(draft) as (keyof TransactionDraft)[])
    .some((key) => key !== 'kind' && draft[key] !== initial[key]);
  useDirtyNotice(dirty, onDirtyChange);

  // Abre na hora com o cache da tela anterior e confirma com os dados atuais.
  useEffect(() => {
    let alive = true;

    function apply(list: Transaction[], fresh: boolean) {
      setTransactions(list);
      setReady(true);
      if (filledRef.current) return;
      const found = list.find((l) => l.id === id);
      if (!found) {
        if (fresh) setBlocked('Lançamento não encontrado.');
        return;
      }
      if (isPlatformTransfer(found)) {
        setBlocked('Transferência não pode ser editada. Apague e registre de novo.');
        return;
      }
      filledRef.current = true;
      setDraft(draftOf(found));
      setInitial(draftOf(found));
      setFilled(true);
    }

    const cached = readCache();
    if (cached) apply(cached.transactions, false);
    if (!sessionReady) return;
    fetchTransactions()
      .then((list) => {
        if (!alive) return;
        const current = readCache();
        if (current) saveCache(list, current.quotes);
        apply(list, true);
      })
      .catch((e: Error) => { if (alive && !readCache()) setLoadError(e.message); });
    return () => { alive = false; };
  }, [sessionReady, id, attempt]);

  // Só sugestões: sem elas o campo de conta continua livre.
  useEffect(() => {
    if (!sessionReady) return;
    let alive = true;
    fetchEntryHabits().then((habits) => { if (alive) setAccounts(habits.accounts); }).catch(() => {});
    return () => { alive = false; };
  }, [sessionReady]);

  const change = (patch: Partial<TransactionDraft>) => {
    setQuoteError('');
    setDraft((current) => ({ ...current, ...patch }));
  };

  function changeKind(kind: TransactionKind) {
    if (kind === draft.kind) return;
    setQuoteError('');
    reset();
    setDraft(withKind({ ...draft, symbol: resolved.symbol, platform: resolved.platform }, kind, resolved.positions));
  }

  async function fetchQuote() {
    const { symbol, quantity } = resolved;
    if (!symbol || fetchingQuote) return;
    if (!draft.date) { setQuoteError('Informe a data primeiro.'); return; }
    setQuoteError('');
    setFetchingQuote(true);
    try {
      const coinId = await resolveId({ coingecko_id: resolved.coinIdOf(symbol), symbol });
      if (!coinId) throw new Error('Moeda não encontrada na CoinGecko.');
      const price = await fetchQuoteOn(coinId, draft.date);
      change(draft.kind === 'swap'
        ? { amount: toFieldValue(Number((price * quantity).toFixed(2))) }
        : { quote: toFieldValue(price) });
    } catch (e) {
      setQuoteError((e as Error).message);
    } finally {
      setFetchingQuote(false);
    }
  }

  async function save() {
    if (saving || !check() || !resolved.rows) return;
    setSaving(true);
    let entering: Transaction;
    try {
      // Ativo fora do catálogo: descobre o id na CoinGecko para o cache global
      // conseguir buscar o preço.
      const rows = await Promise.all(resolved.rows.map(async (row) => ({
        ...row,
        coingecko_id: row.coingecko_id ?? await resolveId({ coingecko_id: null, symbol: row.simbolo }),
      })));
      const records = recordsOf(rows);
      await (id ? updateTransaction(id, records[0]) : createTransactions(records));
      entering = rows[rows.length - 1];
    } catch (e) {
      show('Erro ao salvar: ' + (e as Error).message, 'erro');
      setSaving(false);
      return;
    }

    // Ativo ainda sem preço: a atualização já inclui o que acabou de ser salvo.
    // Falha aqui não pode parecer erro ao salvar, senão a pessoa salva de novo.
    if (entering.coingecko_id && !(await hasPrice(entering.simbolo).catch(() => true))) updatePricesInBackground();
    show(id ? 'Lançamento atualizado.' : 'Lançamento salvo.', 'sucesso');
    router.push('/wallet?tab=crypto&section=transactions');
  }

  const close = () => {
    if (onExit) { onExit(); return; }
    router.push(returnDestination(queryString()?.get('from') ?? null));
  };

  const fields = { draft, resolved, errors: shown, onChange: change };
  const quoteProps = { onFetchQuote: fetchQuote, fetchingQuote, quoteError };
  const retry = () => { setLoadError(''); setAttempt((n) => n + 1); };
  // Compra e ganho não dependem do histórico; só o resto precisa dos saldos.
  const showLoadError = loadError && (!filled || (!ready && usesBalance(draft.kind)));

  return (
    <div className='pb-44 lg:pb-4'>
      {hideHeader ? null : (
        <PageHeader
          title={id
            ? `${original ? EDIT_TITLE[original.tipo] : 'Editar lançamento'}${original?.numero ? ` #${original.numero}` : ''}`
            : 'Novo lançamento'}
          subtitle={id ? 'Edite os valores e salve' : 'Compra, venda, troca, transferência ou ganho'}
          back={!!id}
          onBack={close}
          assistant={false}
        />
      )}

      {blocked ? <ErrorAlert className='rounded-2xl px-4 py-3'>{blocked}</ErrorAlert> : null}
      {showLoadError ? (
        <ErrorAlert className='mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3'>
          <span>{loadError}</span>
          <Button variant='secondary' size='small' onClick={retry}>Tentar de novo</Button>
        </ErrorAlert>
      ) : null}

      {!filled ? (loadError || blocked ? null : <FormSkeleton />) : (
        <FormLayout>
          <div ref={formRef} className='space-y-4'>
            <Surface className='space-y-5 p-5'>
              {id ? null : (
                <ChoiceChips label='Tipo de lançamento' value={draft.kind} options={KIND_OPTIONS} onChange={changeKind} />
              )}
              <div>
                <AssetFields {...fields} options={options} ready={ready} editing={!!id} />
              </div>
            </Surface>

            {isMove(draft.kind)
              ? <MoveFields {...fields} {...quoteProps} options={options} />
              : <TradeFields {...fields} {...quoteProps} accountOptions={accountOptions} />}
          </div>

          <TransactionSummary
            draft={draft}
            resolved={resolved}
            editing={!!id}
            saving={saving}
            onSave={save}
            onCancel={close}
          />
        </FormLayout>
      )}
    </div>
  );
}
