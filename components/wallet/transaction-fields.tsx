'use client';

import { useMemo, type ComponentType, type ReactNode } from 'react';
import {
  BuildingsLinear,
  CardLinear,
  CashOutLinear,
  DollarMinimalisticLinear,
  HashtagLinear,
  RefreshCircleLinear,
  SaleLinear,
  TagPriceLinear,
  TransferHorizontalLinear,
} from 'solar-icon-set';
import type { Transaction } from '@/lib/wallet';
import { brandOptions, brandsFor } from '@/lib/brands';
import { COINS, onlyNumbers, toFieldValue } from '@/lib/util';
import { usesBalance, type DraftErrors, type NumberField, type ResolvedTransaction, type TransactionDraft } from '@/lib/transaction-form';
import { useValues } from '@/lib/privacy';
import { Button } from '@/components/base/buttons/button';
import { Input } from '@/components/base/input/input';
import CryptoIcon from '@/components/ui/CryptoIcon';
import { FilterSelect, type FilterOption } from '@/components/ui/filter-select';
import { FieldError, LabeledDateField, SectionTitle } from '@/components/ui/form-layout';
import { NativeSelect } from '@/components/ui/native-select';
import { LoadingLabel } from '@/components/ui/spinner';
import { Surface } from '@/components/ui/surface';

export type FieldsProps = {
  draft: TransactionDraft;
  resolved: ResolvedTransaction;
  errors: DraftErrors;
  onChange: (patch: Partial<TransactionDraft>) => void;
};

type IconComponent = ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;

/** Opções de ativo e plataforma: o que a pessoa já usou e depois o catálogo. */
export function useWalletOptions(transactions: Transaction[]) {
  return useMemo(() => {
    const used = [...new Set(transactions.map((l) => l.simbolo))].sort();
    const symbols = [...new Set([...used, ...Object.keys(COINS)])];
    const assets = symbols.map<FilterOption>((symbol) => ({
      value: symbol, label: symbol, detail: COINS[symbol]?.name, coin: symbol,
    }));
    // Exchanges primeiro; Nubank, Inter e afins (que também são contas) depois.
    const catalog = brandsFor('platform');
    const platforms = brandOptions([...new Set(transactions.map((l) => l.plataforma))].sort(), [
      ...catalog.filter((brand) => brand.contexts.length === 1),
      ...catalog.filter((brand) => brand.contexts.length > 1),
    ]);
    return { assets, platforms };
  }, [transactions]);
}

function DecimalInput({ value, onChange, icon, placeholder = '0,00', error, ...props }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  icon: IconComponent;
  placeholder?: string;
  hint?: ReactNode;
  error?: string;
}) {
  return (
    <Input
      {...props}
      leadingIcon={icon}
      type='text'
      inputMode='decimal'
      autoComplete='off'
      placeholder={placeholder}
      value={value}
      onChange={(next) => onChange(onlyNumbers(next))}
      isInvalid={!!error}
      errorMessage={error}
    />
  );
}

/** Ativo reconhecido a partir do texto digitado (“bitcoin” vira BTC). */
function AssetPreview({ symbol, name, detail }: { symbol: string; name: string; detail?: string }) {
  return (
    <div className='flex items-center gap-3'>
      <CryptoIcon symbol={symbol} />
      <div className='min-w-0'>
        <p className='truncate text-body-medium text-text-primary'>{name}</p>
        <p className='truncate text-body-2-regular text-text-tertiary'>{detail ?? symbol}</p>
      </div>
    </div>
  );
}

/** Escolha de um saldo existente: origem da venda, da troca e da transferência. */
function PositionSelect({ draft, resolved, errors, onChange, ready }: FieldsProps & { ready: boolean }) {
  const v = useValues();
  const { positions, position } = resolved;
  if (ready && !positions.length) {
    return (
      <p className='rounded-xl bg-background-tertiary-default px-3 py-2.5 text-body-2-regular text-text-secondary'>
        Você ainda não tem saldo em nenhum ativo. Registre uma compra primeiro.
      </p>
    );
  }
  return (
    <div>
      <label htmlFor='position-select' className='mb-1 block text-body-2-medium text-text-secondary'>
        {draft.kind === 'venda' ? 'Ativo e plataforma' : 'De qual saldo'}
      </label>
      <NativeSelect
        id='position-select'
        value={position ? positions.indexOf(position) : -1}
        disabled={!ready}
        aria-invalid={errors.asset ? true : undefined}
        aria-describedby={errors.asset ? 'position-error' : undefined}
        onChange={(ev) => {
          const next = positions[Number(ev.target.value)];
          onChange({ symbol: next?.symbol ?? '', platform: next?.platform ?? '' });
        }}
      >
        <option value={-1}>{ready ? 'Selecione...' : 'Carregando seus saldos...'}</option>
        {positions.map((p, i) => (
          <option key={`${p.symbol}-${p.platform}`} value={i}>{p.symbol} · {p.platform} (saldo {v.qty(p.balance)})</option>
        ))}
      </NativeSelect>
      <FieldError id='position-error'>{errors.asset}</FieldError>
    </div>
  );
}

/** Quem é o ativo: lista de saldos para o que sai, campos livres para o que entra. */
export function AssetFields({ options, ready, editing, ...props }: FieldsProps & {
  options: ReturnType<typeof useWalletOptions>;
  ready: boolean;
  editing: boolean;
}) {
  const { draft, resolved, errors, onChange } = props;
  const { symbol, platform, nameOf } = resolved;

  if (usesBalance(draft.kind)) {
    return editing
      ? <AssetPreview symbol={symbol} name={nameOf(symbol)} detail={`${symbol} · ${platform}`} />
      : <PositionSelect {...props} ready={ready} />;
  }

  return (
    <>
      <div className='grid gap-4 sm:grid-cols-2'>
        <FilterSelect
          label='Cripto (símbolo)'
          value={draft.symbol}
          onChange={(value) => onChange({ symbol: value })}
          options={options.assets}
          placeholder='BTC'
          error={errors.symbol}
        />
        <FilterSelect
          label='Plataforma'
          value={draft.platform}
          onChange={(value) => onChange({ platform: value })}
          options={options.platforms}
          placeholder='Binance'
          error={errors.platform}
        />
      </div>
      {symbol ? <div className='mt-4'><AssetPreview symbol={symbol} name={nameOf(symbol)} /></div> : null}
    </>
  );
}

const AMOUNT_LABEL = {
  compra: 'Valor da operação (R$) — sem taxa',
  venda: 'Valor bruto da venda (R$) — sem taxa',
  ganho: 'Valor de aquisição (R$)',
};

/** Valores de compra, venda e ganho. */
export function TradeFields({ accountOptions, onFetchQuote, fetchingQuote, quoteError, draft, resolved, errors, onChange }: FieldsProps & {
  accountOptions: FilterOption[];
  onFetchQuote: () => void;
  fetchingQuote: boolean;
  quoteError: string;
}) {
  const v = useValues();
  const kind = draft.kind as keyof typeof AMOUNT_LABEL;
  const { values, auto, mismatch, amount, fee, symbol, balance } = resolved;
  const feePct = amount > 0 && fee > 0 ? (fee / amount) * 100 : null;

  // Apagar o número calculado não digita nada: ele continua sendo o calculado.
  const edit = (field: NumberField) => (value: string) => onChange({ [field]: value });
  const hintOf = (field: NumberField, fallback?: ReactNode) => (auto === field && values[field] ? 'Calculado automaticamente' : fallback);

  return (
    <Surface className='p-5'>
      <SectionTitle icon={DollarMinimalisticLinear}>Valores</SectionTitle>
      <p className='mt-1 text-caption-1-regular text-text-tertiary'>
        Preencha dois entre valor, quantidade e cotação: o terceiro é calculado.
      </p>
      <div className='mt-4 grid gap-4 sm:grid-cols-2'>
        <LabeledDateField
          className='sm:col-span-2'
          label={kind === 'ganho' ? 'Data do ganho' : `Data da ${kind}`}
          value={draft.date}
          onChange={(date) => onChange({ date })}
          error={errors.date}
        />
        <DecimalInput
          label={AMOUNT_LABEL[kind]}
          icon={DollarMinimalisticLinear}
          value={values.amount}
          onChange={edit('amount')}
          hint={hintOf('amount')}
          error={errors.amount}
        />
        <div>
          <DecimalInput
            label='Quantidade'
            icon={HashtagLinear}
            placeholder='0,00000000'
            value={values.quantity}
            onChange={edit('quantity')}
            hint={hintOf('quantity', kind === 'compra' ? 'Se a taxa foi cobrada em cripto, informe o que sobrou.' : undefined)}
            error={errors.quantity}
          />
          {kind === 'venda' && balance > 0 ? (
            <Button
              variant='secondary'
              size='small'
              leadingIcon={CashOutLinear}
              // O valor recebido é o que a pessoa sabe; quem se ajusta é a cotação.
              onClick={() => onChange({ quantity: toFieldValue(balance), ...(draft.amount.trim() ? { quote: '' } : {}) })}
              className='mt-2'
            >
              Vender tudo ({v.qty(balance)})
            </Button>
          ) : null}
        </div>
        <div>
          <DecimalInput
            label={kind === 'ganho' ? 'Cotação no recebimento (R$)' : 'Cotação (R$)'}
            icon={TagPriceLinear}
            value={values.quote}
            onChange={edit('quote')}
            hint={mismatch != null
              ? `Pelo valor e pela quantidade, seria ${v.marketBrl(mismatch)}.`
              : hintOf('quote')}
            error={errors.quote ?? (quoteError || undefined)}
          />
          {draft.amount.trim() && draft.quantity.trim() ? null : (
            <Button variant='secondary' size='small' leadingIcon={RefreshCircleLinear} onClick={onFetchQuote} disabled={fetchingQuote || !symbol} className='mt-2'>
              <LoadingLabel loading={fetchingQuote} text='Buscando'>Buscar cotação na data</LoadingLabel>
            </Button>
          )}
        </div>
        {kind !== 'ganho' ? (
          <DecimalInput
            label='Taxa (R$)'
            icon={SaleLinear}
            value={draft.fee}
            onChange={(value) => onChange({ fee: value })}
            hint={feePct != null
              ? `≈ ${feePct < 0.01 ? '< 0,01' : feePct.toFixed(2).replace('.', ',')}% do valor.`
              : 'Deixe vazio se não houver.'}
            error={errors.fee}
          />
        ) : null}
        {kind !== 'ganho' ? (
          <div className='sm:col-span-2'>
            <FilterSelect
              label={kind === 'compra' ? 'Pago com a conta (opcional)' : 'Recebido na conta (opcional)'}
              icon={CardLinear}
              value={draft.account}
              onChange={(value) => onChange({ account: value })}
              options={accountOptions}
              placeholder='Nubank'
              hint={kind === 'compra'
                ? 'O total sai do saldo dessa conta. Em branco, seu dinheiro não muda.'
                : 'O total entra no saldo dessa conta. Em branco, seu dinheiro não muda.'}
            />
          </div>
        ) : null}
      </div>
    </Surface>
  );
}

/** O que sai e o que entra numa troca de ativos ou transferência de plataforma. */
export function MoveFields({ options, onFetchQuote, fetchingQuote, quoteError, draft, resolved, errors, onChange }: FieldsProps & {
  options: ReturnType<typeof useWalletOptions>;
  onFetchQuote: () => void;
  fetchingQuote: boolean;
  quoteError: string;
}) {
  const v = useValues();
  const isSwap = draft.kind === 'swap';
  const { symbol, balance, quantity } = resolved;

  return (
    <Surface className='p-5'>
      <SectionTitle icon={isSwap ? RefreshCircleLinear : TransferHorizontalLinear}>
        {isSwap ? 'O que você trocou' : 'Para onde foi'}
      </SectionTitle>
      <p className='mt-1 text-caption-1-regular text-text-tertiary'>
        {isSwap
          ? 'Grava uma venda e uma compra pelo mesmo valor, sem mexer no seu dinheiro.'
          : 'O custo acompanha o ativo: não conta como venda nem gera lucro.'}
      </p>
      <div className='mt-4 grid gap-4 sm:grid-cols-2'>
        <LabeledDateField
          className='sm:col-span-2'
          label={isSwap ? 'Data da troca' : 'Data da transferência'}
          value={draft.date}
          onChange={(date) => onChange({ date })}
          error={errors.date}
        />
        <div>
          <DecimalInput
            label={`Quantidade ${isSwap ? 'entregue' : 'enviada'}${symbol ? ` (${symbol})` : ''}`}
            icon={HashtagLinear}
            placeholder='0,00000000'
            value={draft.quantity}
            onChange={(value) => onChange({ quantity: value })}
            error={errors.quantity}
          />
          {balance > 0 ? (
            <Button variant='secondary' size='small' leadingIcon={CashOutLinear} onClick={() => onChange({ quantity: toFieldValue(balance) })} className='mt-2'>
              Usar tudo ({v.qty(balance)})
            </Button>
          ) : null}
        </div>
        {isSwap ? (
          <>
            <div>
              <DecimalInput
                label='Valor da troca (R$)'
                icon={DollarMinimalisticLinear}
                value={draft.amount}
                onChange={(value) => onChange({ amount: value })}
                hint='Quanto valia em reais no momento.'
                error={errors.amount ?? (quoteError || undefined)}
              />
              <Button variant='secondary' size='small' leadingIcon={RefreshCircleLinear} onClick={onFetchQuote} disabled={fetchingQuote || !symbol || !(quantity > 0)} className='mt-2'>
                <LoadingLabel loading={fetchingQuote} text='Buscando'>Calcular pela cotação na data</LoadingLabel>
              </Button>
            </div>
            <FilterSelect
              label='Cripto recebida'
              value={draft.toSymbol}
              onChange={(value) => onChange({ toSymbol: value })}
              options={options.assets.filter((option) => option.value !== symbol)}
              placeholder='USDT'
              hint={draft.toSymbol.trim() && resolved.toSymbol !== draft.toSymbol.trim().toUpperCase() ? `Será registrada como ${resolved.toSymbol}.` : undefined}
              error={errors.toSymbol}
            />
            <DecimalInput
              label='Quantidade recebida'
              icon={HashtagLinear}
              placeholder='0,00000000'
              value={draft.received}
              onChange={(value) => onChange({ received: value })}
              hint='Já descontada a taxa da corretora.'
              error={errors.received}
            />
          </>
        ) : (
          <DecimalInput
            label={`Taxa de rede${symbol ? ` (${symbol})` : ''}`}
            icon={SaleLinear}
            placeholder='0,00000000'
            value={draft.networkFee}
            onChange={(value) => onChange({ networkFee: value })}
            hint='Opcional. Sai da quantidade que chega ao destino.'
            error={errors.networkFee}
          />
        )}
        <div className='sm:col-span-2'>
          <FilterSelect
            label={isSwap ? 'Plataforma onde recebeu' : 'Plataforma de destino'}
            icon={BuildingsLinear}
            value={draft.toPlatform}
            onChange={(value) => onChange({ toPlatform: value })}
            options={options.platforms.filter((option) => isSwap || option.value !== resolved.platform)}
            placeholder={isSwap ? resolved.platform || 'Binance' : 'Ledger'}
            hint={isSwap ? 'Em branco, a mesma plataforma de origem.' : undefined}
            error={errors.toPlatform}
          />
        </div>
      </div>
    </Surface>
  );
}
