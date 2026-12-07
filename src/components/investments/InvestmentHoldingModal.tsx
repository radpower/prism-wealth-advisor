import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatEuro } from '../../lib/format';
import {
  convertToEur,
  fetchCryptoQuotes,
  fetchEquityQuote,
  POPULAR_ASSET_PRESETS,
  POPULAR_BROKERS,
  readMarketApiKeys,
  type AssetPreset,
} from '../../lib/marketData';
import type {
  InvestmentAssetType,
  InvestmentCurrency,
  InvestmentHolding,
} from '../../types';
import { Modal } from '../ui/Modal';

interface InvestmentHoldingModalProps {
  open: boolean;
  onClose: () => void;
  holdingToEdit: InvestmentHolding | null;
  prefillSymbol?: { symbol: string; tradingViewSymbol: string; name?: string } | null;
  usdToEur: number;
}

const ASSET_COLORS = [
  '#0071E3',
  '#6366F1',
  '#10B981',
  '#F59E0B',
  '#8B5CF6',
  '#EC4899',
  '#0EA5E9',
  '#EF4444',
  '#14B8A6',
  '#64748B',
];

export function InvestmentHoldingModal({
  open,
  onClose,
  holdingToEdit,
  prefillSymbol,
  usdToEur,
}: InvestmentHoldingModalProps) {
  const { household, repo, showToast, tx } = useApp();

  const [symbol, setSymbol] = useState('');
  const [tradingViewSymbol, setTradingViewSymbol] = useState('');
  const [name, setName] = useState('');
  const [assetType, setAssetType] = useState<InvestmentAssetType>('etf');
  const [quantity, setQuantity] = useState('');
  const [avgBuyPrice, setAvgBuyPrice] = useState('');
  const [currentPrice, setCurrentPrice] = useState('');
  const [currency, setCurrency] = useState<InvestmentCurrency>('EUR');
  const [broker, setBroker] = useState('XTB');
  const [color, setColor] = useState('#0071E3');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [fetchingPrice, setFetchingPrice] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setConfirmDelete(false);
    if (holdingToEdit) {
      setSymbol(holdingToEdit.symbol);
      setTradingViewSymbol(holdingToEdit.tradingViewSymbol);
      setName(holdingToEdit.name);
      setAssetType(holdingToEdit.assetType);
      setQuantity(String(holdingToEdit.quantity));
      setAvgBuyPrice(String(holdingToEdit.avgBuyPrice));
      setCurrentPrice(String(holdingToEdit.currentPrice));
      setCurrency(holdingToEdit.currency);
      setBroker(holdingToEdit.broker || 'XTB');
      setColor(holdingToEdit.color || '#0071E3');
      setNotes(holdingToEdit.notes || '');
    } else if (prefillSymbol) {
      const preset = POPULAR_ASSET_PRESETS.find(
        (p) =>
          p.symbol === prefillSymbol.symbol.toUpperCase() ||
          p.tradingViewSymbol === prefillSymbol.tradingViewSymbol.toUpperCase()
      );
      if (preset) {
        applyPreset(preset);
      } else {
        setSymbol(prefillSymbol.symbol.toUpperCase());
        setTradingViewSymbol(prefillSymbol.tradingViewSymbol.toUpperCase());
        setName(prefillSymbol.name || prefillSymbol.symbol.toUpperCase());
        setAssetType(prefillSymbol.tradingViewSymbol.startsWith('BINANCE:') ? 'crypto' : 'stock');
        setCurrency(prefillSymbol.tradingViewSymbol.endsWith('EUR') ? 'EUR' : 'USD');
        setQuantity('');
        setAvgBuyPrice('');
        setCurrentPrice('');
        setBroker('Trading 212');
        setColor('#0071E3');
        setNotes('');
      }
    } else {
      setSymbol('');
      setTradingViewSymbol('');
      setName('');
      setAssetType('etf');
      setQuantity('');
      setAvgBuyPrice('');
      setCurrentPrice('');
      setCurrency('EUR');
      setBroker('XTB');
      setColor('#0071E3');
      setNotes('');
    }
  }, [open, holdingToEdit, prefillSymbol]);

  const applyPreset = (p: AssetPreset) => {
    setSymbol(p.symbol);
    setTradingViewSymbol(p.tradingViewSymbol);
    setName(p.name);
    setAssetType(p.assetType);
    setCurrency(p.currency);
    setColor(p.color);
    setCurrentPrice(String(p.defaultPrice));
    if (!avgBuyPrice) setAvgBuyPrice(String(p.defaultPrice));
    if (p.popularBroker) setBroker(p.popularBroker);
  };

  const handleFetchLivePrice = async () => {
    const cleanSym = symbol.trim().toUpperCase();
    if (!cleanSym) {
      showToast(tx('Enter a ticker symbol first.', 'Indica primeiro o ticker do ativo.'), 'info');
      return;
    }
    setFetchingPrice(true);
    try {
      if (assetType === 'crypto') {
        const map = await fetchCryptoQuotes([cleanSym], usdToEur);
        const q = map.get(cleanSym);
        if (q) {
          const priceInAssetCurr = currency === 'USD' ? q.price / usdToEur : q.price;
          setCurrentPrice(priceInAssetCurr.toFixed(priceInAssetCurr < 10 ? 4 : 2));
          showToast(
            tx(
              `Live price updated via ${q.provider.toUpperCase()}!`,
              `Cotação atualizada via ${q.provider.toUpperCase()}!`
            )
          );
          return;
        }
      } else {
        const keys = readMarketApiKeys();
        const q = await fetchEquityQuote(
          {
            symbol: cleanSym,
            tradingViewSymbol: tradingViewSymbol || cleanSym,
            currency,
          },
          keys
        );
        if (q) {
          setCurrentPrice(q.price.toFixed(2));
          showToast(
            tx(
              `Live price updated via ${q.provider.toUpperCase()}!`,
              `Cotação atualizada via ${q.provider.toUpperCase()}!`
            )
          );
          return;
        }
        showToast(
          tx(
            'Add a free Finnhub or Twelve Data API key in "APIs" for live stock/ETF quotes.',
            'Adiciona uma chave grátis Finnhub ou Twelve Data em "APIs" para cotações de ações/ETFs ao vivo.'
          ),
          'info'
        );
        return;
      }
      showToast(tx('Quote not found for this symbol.', 'Cotação não encontrada para este ticker.'), 'error');
    } finally {
      setFetchingPrice(false);
    }
  };

  const qtyNum = Number(quantity.replace(',', '.')) || 0;
  const buyNum = Number(avgBuyPrice.replace(',', '.')) || 0;
  const curNum = Number(currentPrice.replace(',', '.')) || buyNum;
  const valueEur = convertToEur(qtyNum * curNum, currency, usdToEur);
  const costEur = convertToEur(qtyNum * buyNum, currency, usdToEur);
  const pnlEur = valueEur - costEur;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!household) return;
    const cleanSymbol = symbol.trim().toUpperCase();
    const cleanName = name.trim() || cleanSymbol;
    if (!cleanSymbol) {
      showToast(tx('Ticker symbol is required.', 'O ticker do ativo é obrigatório.'), 'error');
      return;
    }
    if (qtyNum <= 0) {
      showToast(tx('Quantity must be greater than 0.', 'A quantidade deve ser maior que 0.'), 'error');
      return;
    }

    const inferredTv =
      tradingViewSymbol.trim().toUpperCase() ||
      (assetType === 'crypto' ? `BINANCE:${cleanSymbol}EUR` : `NASDAQ:${cleanSymbol}`);

    setSaving(true);
    try {
      await repo.saveInvestment(
        household.id,
        {
          symbol: cleanSymbol,
          tradingViewSymbol: inferredTv,
          name: cleanName,
          assetType,
          quantity: qtyNum,
          avgBuyPrice: Math.max(0, buyNum),
          currentPrice: Math.max(0, curNum),
          currency,
          broker: broker.trim(),
          color,
          notes: notes.trim(),
        },
        holdingToEdit?.id
      );
      showToast(
        holdingToEdit
          ? tx(`${cleanSymbol} position updated.`, `Posição ${cleanSymbol} atualizada.`)
          : tx(`${cleanSymbol} added to portfolio!`, `${cleanSymbol} adicionado à carteira!`)
      );
      onClose();
    } catch (err) {
      console.error(err);
      showToast(tx('Could not save position.', 'Não foi possível guardar a posição.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!household || !holdingToEdit) return;
    setSaving(true);
    try {
      await repo.deleteInvestment(household.id, holdingToEdit.id);
      showToast(tx(`${holdingToEdit.symbol} removed.`, `${holdingToEdit.symbol} removido.`), 'info');
      onClose();
    } catch {
      showToast(tx('Could not remove position.', 'Não foi possível remover a posição.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        holdingToEdit
          ? tx(`Edit ${holdingToEdit.symbol}`, `Editar ${holdingToEdit.symbol}`)
          : tx('Add Investment Position', 'Adicionar Posição de Investimento')
      }
      subtitle={tx(
        'Track ETFs, stocks, crypto or commodities synced with TradingView & live APIs.',
        'Acompanha ETFs, ações, cripto ou matérias-primas ligados ao TradingView e APIs ao vivo.'
      )}
      maxWidthClass="sm:max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Atalhos rápidos de ativos populares */}
        {!holdingToEdit && (
          <div>
            <p className="text-[11.5px] font-semibold uppercase tracking-wider text-[#86868B] mb-2 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#0071E3]" />
              <span>{tx('Quick presets', 'Atalhos populares')}</span>
            </p>
            <div className="flex flex-wrap gap-1.5">
              {POPULAR_ASSET_PRESETS.slice(0, 12).map((p) => (
                <button
                  key={p.symbol}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className={`px-2.5 py-1 rounded-xl text-[11.5px] font-semibold transition-all cursor-pointer ${
                    symbol === p.symbol
                      ? 'bg-[#0071E3] text-white shadow-xs'
                      : 'surface-tile text-[#1D1D1F]'
                  }`}
                >
                  {p.symbol}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Ticker + TradingView Symbol */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[12px] font-semibold text-[#6E6E73] mb-1">
              {tx('Ticker Symbol', 'Ticker / Símbolo')} *
            </label>
            <input
              type="text"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value.toUpperCase())}
              placeholder="Ex: VWCE, NVDA, BTC"
              required
              maxLength={24}
              className="w-full h-10 px-3 rounded-xl surface-input text-[14px] font-semibold uppercase"
            />
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-[#6E6E73] mb-1">
              {tx('TradingView Symbol', 'Símbolo TradingView')}
            </label>
            <input
              type="text"
              value={tradingViewSymbol}
              onChange={(e) => setTradingViewSymbol(e.target.value.toUpperCase())}
              placeholder="Ex: XETR:VWCE, NASDAQ:NVDA"
              maxLength={40}
              className="w-full h-10 px-3 rounded-xl surface-input text-[13.5px] font-mono"
            />
          </div>
        </div>

        {/* Nome + Tipo + Moeda */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-1">
            <label className="block text-[12px] font-semibold text-[#6E6E73] mb-1">
              {tx('Asset Name', 'Nome do Ativo')}
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Vanguard All-World"
              maxLength={80}
              className="w-full h-10 px-3 rounded-xl surface-input text-[13.5px]"
            />
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-[#6E6E73] mb-1">
              {tx('Asset Class', 'Classe')}
            </label>
            <select
              value={assetType}
              onChange={(e) => setAssetType(e.target.value as InvestmentAssetType)}
              className="w-full h-10 px-3 rounded-xl surface-input text-[13.5px]"
            >
              <option value="etf">ETF</option>
              <option value="stock">{tx('Stock', 'Ação')}</option>
              <option value="crypto">{tx('Crypto', 'Cripto')}</option>
              <option value="bond">{tx('Bond / Savings Cert.', 'Obrigação / Certificados')}</option>
              <option value="commodity">{tx('Commodity / Gold', 'Matéria-Prima / Ouro')}</option>
              <option value="other">{tx('Other', 'Outro')}</option>
            </select>
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-[#6E6E73] mb-1">
              {tx('Quote Currency', 'Moeda')}
            </label>
            <div className="grid grid-cols-2 gap-1.5 h-10">
              {(['EUR', 'USD'] as InvestmentCurrency[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCurrency(c)}
                  className={`rounded-xl text-[13px] font-bold transition-all cursor-pointer ${
                    currency === c
                      ? 'bg-[#0071E3] text-white'
                      : 'surface-tile text-[#6E6E73]'
                  }`}
                >
                  {c === 'EUR' ? '€ EUR' : '$ USD'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Quantidade + Preço Médio + Preço Atual */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[12px] font-semibold text-[#6E6E73] mb-1">
              {tx('Quantity', 'Quantidade')} *
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="Ex: 10 ou 0.05"
              required
              className="w-full h-10 px-3 rounded-xl surface-input text-[14px] tabular-nums"
            />
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-[#6E6E73] mb-1">
              {tx(`Avg Buy (${currency})`, `Preço Médio (${currency})`)}
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={avgBuyPrice}
              onChange={(e) => setAvgBuyPrice(e.target.value)}
              placeholder="0.00"
              className="w-full h-10 px-3 rounded-xl surface-input text-[14px] tabular-nums"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[12px] font-semibold text-[#6E6E73]">
                {tx(`Current (${currency})`, `Atual (${currency})`)}
              </label>
              <button
                type="button"
                onClick={handleFetchLivePrice}
                disabled={fetchingPrice}
                className="text-[11px] font-semibold text-[#0071E3] hover:underline inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${fetchingPrice ? 'animate-spin' : ''}`} />
                <span>{tx('Live', 'Ao vivo')}</span>
              </button>
            </div>
            <input
              type="text"
              inputMode="decimal"
              value={currentPrice}
              onChange={(e) => setCurrentPrice(e.target.value)}
              placeholder="0.00"
              className="w-full h-10 px-3 rounded-xl surface-input text-[14px] tabular-nums"
            />
          </div>
        </div>

        {/* Preview rápido do valor */}
        {qtyNum > 0 && curNum > 0 && (
          <div className="surface-panel rounded-2xl p-3 flex items-center justify-between gap-3 text-[12.5px]">
            <div>
              <span className="text-[#86868B]">{tx('Estimated Value:', 'Valor Estimado:')} </span>
              <span className="font-bold text-[#1D1D1F] tabular-nums">
                {formatEuro(valueEur)}
              </span>
            </div>
            <div className="tabular-nums font-semibold">
              <span className={pnlEur >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500'}>
                {pnlEur >= 0 ? '+' : ''}
                {formatEuro(pnlEur)}
                {costEur > 0 ? ` (${((pnlEur / costEur) * 100).toFixed(1)}%)` : ''}
              </span>
            </div>
          </div>
        )}

        {/* Corretora / Broker */}
        <div>
          <label className="block text-[12px] font-semibold text-[#6E6E73] mb-1.5">
            {tx('Broker / Exchange', 'Corretora / Exchange')}
          </label>
          <div className="flex flex-wrap gap-1.5 mb-2">
            {POPULAR_BROKERS.slice(0, 7).map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBroker(b)}
                className={`px-2.5 py-1 rounded-lg text-[11.5px] font-semibold transition-all cursor-pointer ${
                  broker === b ? 'tint-blue' : 'surface-tile text-[#6E6E73]'
                }`}
              >
                {b}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={broker}
            onChange={(e) => setBroker(e.target.value)}
            placeholder="XTB, Trading 212, DEGIRO, Binance..."
            maxLength={50}
            className="w-full h-9 px-3 rounded-xl surface-input text-[13px]"
          />
        </div>

        {/* Cor + Notas */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[12px] font-semibold text-[#6E6E73] mb-1.5">
              {tx('Accent Color', 'Cor do Ativo')}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {ASSET_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  aria-label={c}
                  className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                    color === c ? 'scale-115 ring-2 ring-offset-2 ring-[#0071E3]' : 'opacity-80 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-[#6E6E73] mb-1">
              {tx('Notes / Strategy', 'Notas / Estratégia')}
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={tx('e.g. Monthly DCA, long term...', 'Ex: DCA mensal, longo prazo...')}
              maxLength={300}
              className="w-full h-9 px-3 rounded-xl surface-input text-[13px]"
            />
          </div>
        </div>

        {/* Ações */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/[0.06] dark:border-white/[0.08]">
          {holdingToEdit ? (
            confirmDelete ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={saving}
                  className="h-9 px-3 rounded-xl bg-red-600 text-white text-[12.5px] font-semibold cursor-pointer"
                >
                  {tx('Confirm Delete', 'Confirmar eliminação')}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="h-9 px-2.5 rounded-xl surface-tile text-[12.5px] text-[#6E6E73] cursor-pointer"
                >
                  {tx('Cancel', 'Cancelar')}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="h-9 px-3 rounded-xl surface-tile text-red-500 hover:bg-red-500/10 text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{tx('Delete', 'Apagar')}</span>
              </button>
            )
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-xl surface-tile text-[13px] font-semibold text-[#6E6E73] cursor-pointer"
            >
              {tx('Cancel', 'Cancelar')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-10 px-5 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 shadow-sm shadow-[#0071E3]/25 cursor-pointer disabled:opacity-60"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {holdingToEdit ? tx('Save Changes', 'Guardar') : tx('Add Position', 'Adicionar')}
              </span>
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
