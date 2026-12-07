import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  CandlestickChart,
  Edit3,
  FileSpreadsheet,
  Gauge,
  Globe2,
  Landmark,
  LineChart,
  Link2,
  PieChart,
  PlugZap,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatEuro } from '../../lib/format';
import {
  convertToEur,
  fetchFearAndGreedIndex,
  fetchLiveMarketPulse,
  fetchPortfolioQuotes,
  readMarketApiKeys,
  readWatchlist,
  saveWatchlist,
  type FearGreedIndex,
  type MarketProviderId,
  type MarketPulseItem,
  type MarketQuote,
  type WatchlistItem,
} from '../../lib/marketData';
import type { InvestmentAssetType, InvestmentHolding } from '../../types';
import { AnimatedEuro } from '../ui/AnimatedEuro';
import { ErrorBoundary } from '../ui/ErrorBoundary';
import { CompoundDcaCard } from './CompoundDcaCard';
import { InvestmentHoldingModal } from './InvestmentHoldingModal';
import { MarketApiConnectionsModal } from './MarketApiConnectionsModal';
import { PortfolioSyncModal } from './PortfolioSyncModal';
import {
  TradingViewAdvancedChart,
  TradingViewMarketOverview,
  TradingViewSymbolInfo,
  TradingViewTechnicalAnalysis,
  TradingViewTickerTape,
} from './TradingViewWidgets';

type InvestSubTab = 'portfolio' | 'terminal' | 'radar';
type AssetFilter = 'all' | InvestmentAssetType;
type HoldingSort = 'value' | 'pnl' | 'change24h';

interface EnrichedHolding {
  holding: InvestmentHolding;
  liveQuote: MarketQuote | null;
  effectivePrice: number; // Na moeda do ativo (ou EUR se Binance/CoinGecko devolveu EUR)
  effectiveCurrency: 'EUR' | 'USD';
  priceEur: number;
  valueEur: number;
  costEur: number;
  pnlEur: number;
  pnlPct: number;
  changePct24h: number | null;
  dayChangeEur: number;
  weightPct: number;
}

const ASSET_TYPE_META: Record<
  InvestmentAssetType,
  { en: string; pt: string; color: string }
> = {
  etf: { en: 'ETFs', pt: 'ETFs', color: '#0071E3' },
  stock: { en: 'Stocks', pt: 'Ações', color: '#10B981' },
  crypto: { en: 'Crypto', pt: 'Cripto', color: '#F59E0B' },
  bond: { en: 'Bonds', pt: 'Obrigações', color: '#6366F1' },
  commodity: { en: 'Commodities', pt: 'Ouro / MP', color: '#D97706' },
  other: { en: 'Other', pt: 'Outros', color: '#64748B' },
};

const PROVIDER_LABELS: Record<MarketProviderId, string> = {
  binance: 'Binance',
  coingecko: 'CoinGecko',
  frankfurter: 'BCE FX',
  feargreed: 'F&G',
  finnhub: 'Finnhub',
  twelvedata: 'TwelveData',
  alphavantage: 'AlphaVantage',
};

export function InvestmentsSection() {
  const { household, investments, bankAccounts, repo, lang, tx, showToast } = useApp();

  const [subTab, setSubTab] = useState<InvestSubTab>('portfolio');
  const [assetFilter, setAssetFilter] = useState<AssetFilter>('all');
  const [sortBy, setSortBy] = useState<HoldingSort>('value');

  // Dados ao vivo das APIs
  const [quotes, setQuotes] = useState<Map<string, MarketQuote>>(() => new Map());
  const [usdToEur, setUsdToEur] = useState<number>(0.92);
  const [fxLive, setFxLive] = useState<boolean>(false);
  const [activeProviders, setActiveProviders] = useState<MarketProviderId[]>([]);
  const [fearGreed, setFearGreed] = useState<FearGreedIndex | null>(null);
  const [marketPulse, setMarketPulse] = useState<MarketPulseItem[]>([]);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  // Terminal TradingView
  const [selectedTvSymbol, setSelectedTvSymbol] = useState<string>(() =>
    investments[0]?.tradingViewSymbol || 'NASDAQ:NVDA'
  );
  const [customSymbolInput, setCustomSymbolInput] = useState('');
  const [chartInterval, setChartInterval] = useState<string>('D');
  const [taInterval, setTaInterval] = useState<'1h' | '4h' | '1D' | '1W'>('1D');
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>(readWatchlist);

  // Modais
  const [holdingModalOpen, setHoldingModalOpen] = useState(false);
  const [editHolding, setEditHolding] = useState<InvestmentHolding | null>(null);
  const [prefillSymbol, setPrefillSymbol] = useState<{
    symbol: string;
    tradingViewSymbol: string;
    name?: string;
  } | null>(null);
  const [apiModalOpen, setApiModalOpen] = useState(false);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [applyingTemplate, setApplyingTemplate] = useState<string | null>(null);

  // Sliding pill para os 3 sub-separadores
  const trackRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Partial<Record<InvestSubTab, HTMLButtonElement | null>>>({});
  const [pill, setPill] = useState({ left: 0, width: 0, ready: false });

  useLayoutEffect(() => {
    const update = () => {
      const btn = btnRefs.current[subTab];
      if (!btn) return;
      setPill({ left: btn.offsetLeft, width: btn.offsetWidth, ready: true });
    };
    update();
    const ro = new ResizeObserver(update);
    if (trackRef.current) ro.observe(trackRef.current);
    window.addEventListener('resize', update);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [subTab, lang]);

  // Sincronização automática de cotações ao montar / alterar carteira
  const refreshAllMarketData = useCallback(
    async (silent = false) => {
      setRefreshing(true);
      try {
        const keys = readMarketApiKeys();
        const [portfolioRes, fgRes] = await Promise.all([
          fetchPortfolioQuotes(investments, keys),
          fetchFearAndGreedIndex(),
        ]);

        setQuotes(portfolioRes.quotes);
        setUsdToEur(portfolioRes.usdToEur);
        setFxLive(portfolioRes.fxLive);
        setActiveProviders(portfolioRes.activeProviders);
        if (fgRes) setFearGreed(fgRes);
        setLastUpdated(new Date());

        const pulse = await fetchLiveMarketPulse(portfolioRes.usdToEur);
        if (pulse.length > 0) setMarketPulse(pulse);

        if (!silent) {
          showToast(
            tx(
              `Market feeds synced (${portfolioRes.quotes.size} live quotes).`,
              `Cotações sincronizadas (${portfolioRes.quotes.size} em tempo real).`
            )
          );
        }
      } catch (err) {
        console.error('Erro ao atualizar cotações:', err);
        if (!silent) {
          showToast(
            tx('Could not refresh live quotes.', 'Não foi possível atualizar as cotações.'),
            'error'
          );
        }
      } finally {
        setRefreshing(false);
      }
    },
    [investments, showToast, tx]
  );

  useEffect(() => {
    void refreshAllMarketData(true);
  }, [refreshAllMarketData]);

  // Enriquece posições com cotações ao vivo + conversão EUR
  const enrichedHoldings = useMemo<EnrichedHolding[]>(() => {
    const raw = investments.map((h) => {
      const liveQuote = quotes.get(h.symbol.toUpperCase()) ?? null;
      const effectivePrice = liveQuote ? liveQuote.price : h.currentPrice;
      const effectiveCurrency = liveQuote ? liveQuote.currency : h.currency;
      const priceEur = convertToEur(effectivePrice, effectiveCurrency, usdToEur);
      const valueEur = h.quantity * priceEur;
      const costEur = convertToEur(h.quantity * h.avgBuyPrice, h.currency, usdToEur);
      const pnlEur = valueEur - costEur;
      const pnlPct = costEur > 0 ? (pnlEur / costEur) * 100 : 0;
      const changePct24h = liveQuote?.changePct24h ?? null;
      const dayChangeEur =
        changePct24h !== null ? valueEur - valueEur / (1 + changePct24h / 100) : 0;

      return {
        holding: h,
        liveQuote,
        effectivePrice,
        effectiveCurrency,
        priceEur,
        valueEur,
        costEur,
        pnlEur,
        pnlPct,
        changePct24h,
        dayChangeEur,
        weightPct: 0,
      };
    });

    const totalVal = raw.reduce((s, x) => s + x.valueEur, 0);
    return raw.map((x) => ({
      ...x,
      weightPct: totalVal > 0 ? (x.valueEur / totalVal) * 100 : 0,
    }));
  }, [investments, quotes, usdToEur]);

  const totals = useMemo(() => {
    const portfolioEur = enrichedHoldings.reduce((s, x) => s + x.valueEur, 0);
    const costEur = enrichedHoldings.reduce((s, x) => s + x.costEur, 0);
    const pnlEur = portfolioEur - costEur;
    const pnlPct = costEur > 0 ? (pnlEur / costEur) * 100 : 0;
    const dayChangeEur = enrichedHoldings.reduce((s, x) => s + x.dayChangeEur, 0);
    const dayChangePct =
      portfolioEur - dayChangeEur > 0
        ? (dayChangeEur / (portfolioEur - dayChangeEur)) * 100
        : 0;
    const cashAndBanksEur = bankAccounts.reduce((s, a) => s + a.balance, 0);
    const netWorthEur = portfolioEur + cashAndBanksEur;

    const sortedByPnl = [...enrichedHoldings].sort((a, b) => b.pnlPct - a.pnlPct);
    const topPerformer = sortedByPnl[0] ?? null;

    return {
      portfolioEur,
      costEur,
      pnlEur,
      pnlPct,
      dayChangeEur,
      dayChangePct,
      cashAndBanksEur,
      netWorthEur,
      topPerformer,
    };
  }, [enrichedHoldings, bankAccounts]);

  // Alocação por classe e por corretora
  const allocationByType = useMemo(() => {
    const map = new Map<InvestmentAssetType, number>();
    for (const item of enrichedHoldings) {
      map.set(
        item.holding.assetType,
        (map.get(item.holding.assetType) ?? 0) + item.valueEur
      );
    }
    return Array.from(map.entries())
      .map(([type, valueEur]) => ({
        type,
        valueEur,
        pct: totals.portfolioEur > 0 ? (valueEur / totals.portfolioEur) * 100 : 0,
        meta: ASSET_TYPE_META[type],
      }))
      .sort((a, b) => b.valueEur - a.valueEur);
  }, [enrichedHoldings, totals.portfolioEur]);

  const allocationByBroker = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of enrichedHoldings) {
      const b = item.holding.broker.trim() || tx('Other', 'Outro');
      map.set(b, (map.get(b) ?? 0) + item.valueEur);
    }
    return Array.from(map.entries())
      .map(([broker, valueEur]) => ({
        broker,
        valueEur,
        pct: totals.portfolioEur > 0 ? (valueEur / totals.portfolioEur) * 100 : 0,
      }))
      .sort((a, b) => b.valueEur - a.valueEur);
  }, [enrichedHoldings, totals.portfolioEur, tx]);

  const filteredHoldings = useMemo(() => {
    const base =
      assetFilter === 'all'
        ? enrichedHoldings
        : enrichedHoldings.filter((x) => x.holding.assetType === assetFilter);

    return [...base].sort((a, b) => {
      if (sortBy === 'pnl') return b.pnlPct - a.pnlPct;
      if (sortBy === 'change24h') return (b.changePct24h ?? -999) - (a.changePct24h ?? -999);
      return b.valueEur - a.valueEur;
    });
  }, [enrichedHoldings, assetFilter, sortBy]);

  // Ticker Tape dinâmico (índices globais + top ativos da carteira)
  const tickerSymbols = useMemo(() => {
    const base = [
      { proName: 'FOREXCOM:SPXUSD', title: 'S&P 500' },
      { proName: 'FOREXCOM:NSXUSD', title: 'NASDAQ 100' },
      { proName: 'FX:EURUSD', title: 'EUR/USD' },
      { proName: 'BINANCE:BTCEUR', title: 'BTC/EUR' },
      { proName: 'BINANCE:ETHEUR', title: 'ETH/EUR' },
      { proName: 'TVC:GOLD', title: 'Gold' },
    ];
    const seen = new Set(base.map((b) => b.proName));
    for (const h of investments.slice(0, 6)) {
      if (!seen.has(h.tradingViewSymbol)) {
        seen.add(h.tradingViewSymbol);
        base.push({ proName: h.tradingViewSymbol, title: h.symbol });
      }
    }
    return base;
  }, [investments]);

  const openInTerminal = (tvSymbol: string) => {
    setSelectedTvSymbol(tvSymbol);
    setSubTab('terminal');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLoadCustomSymbol = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customSymbolInput.trim().toUpperCase();
    if (!cleaned) return;
    setSelectedTvSymbol(cleaned);
    setCustomSymbolInput('');
  };

  const isSelectedInWatchlist = watchlist.some(
    (w) => w.tradingViewSymbol.toUpperCase() === selectedTvSymbol.toUpperCase()
  );

  const handleToggleWatchlist = () => {
    const upper = selectedTvSymbol.toUpperCase();
    if (isSelectedInWatchlist) {
      const next = watchlist.filter((w) => w.tradingViewSymbol.toUpperCase() !== upper);
      setWatchlist(next);
      saveWatchlist(next);
      showToast(tx('Removed from watchlist.', 'Removido da watchlist.'), 'info');
    } else {
      const shortSym = upper.includes(':') ? upper.split(':')[1] : upper;
      const next: WatchlistItem[] = [
        ...watchlist,
        { symbol: shortSym, tradingViewSymbol: upper, label: shortSym },
      ];
      setWatchlist(next);
      saveWatchlist(next);
      showToast(tx(`${shortSym} added to watchlist!`, `${shortSym} adicionado à watchlist!`));
    }
  };

  const activeHoldingForTerminal = useMemo(
    () =>
      enrichedHoldings.find(
        (x) =>
          x.holding.tradingViewSymbol.toUpperCase() === selectedTvSymbol.toUpperCase() ||
          x.holding.symbol.toUpperCase() === selectedTvSymbol.toUpperCase()
      ) ?? null,
    [enrichedHoldings, selectedTvSymbol]
  );

  const openNewHolding = (prefill?: {
    symbol: string;
    tradingViewSymbol: string;
    name?: string;
  }) => {
    setEditHolding(null);
    setPrefillSymbol(prefill ?? null);
    setHoldingModalOpen(true);
  };

  const openEditHolding = (h: InvestmentHolding) => {
    setPrefillSymbol(null);
    setEditHolding(h);
    setHoldingModalOpen(true);
  };

  const fgColor =
    !fearGreed
      ? '#6E6E73'
      : fearGreed.value >= 60
      ? '#10B981'
      : fearGreed.value <= 40
      ? '#EF4444'
      : '#F59E0B';

  return (
    <div className="space-y-5 sm:space-y-6 animate-fade-in">
      {/* Cabeçalho + Sub-abas + Ações */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="font-display text-[24px] sm:text-[26px] font-bold tracking-[-0.03em] text-[#1D1D1F] leading-tight">
              {tx('Investments & Trading', 'Investimentos & Trading')}
            </h2>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold tint-emerald">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>
                {activeProviders.length > 0
                  ? activeProviders.map((p) => PROVIDER_LABELS[p]).join(' · ')
                  : 'TradingView Live'}
              </span>
            </span>
          </div>
          <p className="text-[13.5px] text-[#6E6E73] mt-0.5">
            {tx(
              'Real-time portfolio tracking, multi-API market feeds & interactive TradingView terminal.',
              'Carteira em tempo real, APIs de mercado ao vivo e terminal interativo TradingView.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Sub-tabs com Sliding Pill */}
          <div
            ref={trackRef}
            role="tablist"
            data-no-swipe="true"
            className="relative inline-flex surface-pill-bar p-1 rounded-2xl overflow-x-auto no-scrollbar"
          >
            {pill.ready && (
              <span
                aria-hidden="true"
                className="sliding-pill-indicator surface-pill-active absolute top-1 bottom-1 left-0 rounded-xl pointer-events-none"
                style={{
                  transform: `translate3d(${pill.left}px, 0, 0)`,
                  width: `${pill.width}px`,
                }}
              />
            )}
            {(
              [
                { id: 'portfolio', label: tx('Portfolio', 'Carteira'), Icon: PieChart },
                { id: 'terminal', label: 'TradingView', Icon: CandlestickChart },
                { id: 'radar', label: tx('Radar & APIs', 'Radar & APIs'), Icon: Globe2 },
              ] as Array<{ id: InvestSubTab; label: string; Icon: typeof PieChart }>
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                ref={(el) => {
                  btnRefs.current[id] = el;
                }}
                type="button"
                role="tab"
                aria-selected={subTab === id}
                onClick={() => setSubTab(id)}
                className={`relative z-10 px-3 py-1.5 rounded-xl text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  subTab === id
                    ? 'text-[#1D1D1F]'
                    : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void refreshAllMarketData(false)}
            disabled={refreshing}
            title={
              lastUpdated
                ? `${tx('Last synced', 'Última atualização')}: ${lastUpdated.toLocaleTimeString('pt-PT', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}`
                : tx('Refresh live quotes', 'Atualizar cotações')
            }
            className="h-9 px-3 rounded-xl surface-tile text-[12.5px] font-semibold text-[#1D1D1F] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{tx('Sync', 'Atualizar')}</span>
          </button>

          <button
            type="button"
            onClick={() => setSyncModalOpen(true)}
            className="h-9 px-3 rounded-xl tint-emerald text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>{tx('Connect Portfolio', 'Ligar Portfólio')}</span>
          </button>

          <button
            type="button"
            onClick={() => setApiModalOpen(true)}
            className="h-9 px-3 rounded-xl surface-tile text-[12.5px] font-semibold text-[#1D1D1F] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <PlugZap className="w-3.5 h-3.5 text-[#0071E3]" />
            <span>APIs</span>
          </button>

          <button
            type="button"
            onClick={() => openNewHolding()}
            className="h-9 px-3.5 rounded-xl bg-gradient-to-b from-[#0A84FF] to-[#0066E0] hover:from-[#1E90FF] hover:to-[#0071E3] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 btn-shimmer shadow-sm shadow-[#0071E3]/25 cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={2.4} />
            <span>{tx('Position', 'Ativo')}</span>
          </button>
        </div>
      </div>

      {/* TradingView Live Ticker Tape (Sempre visível no topo da aba Investimentos) */}
      <div className="rounded-2xl overflow-hidden border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#131722] shadow-xs">
        <TradingViewTickerTape symbols={tickerSymbols} />
      </div>

      {/* ====================================================================
          SUB-ABA 1: CARTEIRA & ANÁLISE PATRIMONIAL
         ==================================================================== */}
      {subTab === 'portfolio' && (
        <div className="space-y-5 animate-subtab stagger-children">
          {/* 4 KPI Cards Principais */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {/* Valor da Carteira */}
            <div className="apple-card rounded-[24px] p-4 sm:p-5 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold text-[#6E6E73]">
                  {tx('Portfolio Value', 'Valor da Carteira')}
                </span>
                <div className="w-8 h-8 rounded-xl tint-blue flex items-center justify-center">
                  <TrendingUp className="w-4 h-4" />
                </div>
              </div>
              <div>
                <p className="font-display text-[26px] font-bold tracking-[-0.03em] text-[#1D1D1F] tabular-nums money-sensitive leading-tight">
                  <AnimatedEuro value={totals.portfolioEur} />
                </p>
                <div className="flex items-center gap-1.5 mt-1.5 text-[11.5px] font-semibold tabular-nums">
                  {totals.dayChangeEur !== 0 ? (
                    <span
                      className={`inline-flex items-center gap-0.5 ${
                        totals.dayChangeEur >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-red-500'
                      }`}
                    >
                      {totals.dayChangeEur >= 0 ? (
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      ) : (
                        <ArrowDownRight className="w-3.5 h-3.5" />
                      )}
                      <span className="money-sensitive">
                        {totals.dayChangeEur >= 0 ? '+' : ''}
                        {formatEuro(totals.dayChangeEur)}
                      </span>
                      <span>
                        ({totals.dayChangePct >= 0 ? '+' : ''}
                        {totals.dayChangePct.toFixed(2)}% 24h)
                      </span>
                    </span>
                  ) : (
                    <span className="text-[#86868B]">
                      {investments.length}{' '}
                      {investments.length === 1 ? tx('position', 'posição') : tx('positions', 'posições')}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Lucro / Prejuízo Total */}
            <div className="apple-card rounded-[24px] p-4 sm:p-5 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold text-[#6E6E73]">
                  {tx('Total Return (P&L)', 'Rentabilidade Total')}
                </span>
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                    totals.pnlEur >= 0 ? 'tint-emerald' : 'tint-red'
                  }`}
                >
                  {totals.pnlEur >= 0 ? (
                    <ArrowUpRight className="w-4 h-4" />
                  ) : (
                    <ArrowDownRight className="w-4 h-4" />
                  )}
                </div>
              </div>
              <div>
                <p
                  className={`font-display text-[26px] font-bold tracking-[-0.03em] tabular-nums money-sensitive leading-tight ${
                    totals.pnlEur >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-red-500'
                  }`}
                >
                  {totals.pnlEur >= 0 ? '+' : ''}
                  {formatEuro(totals.pnlEur)}
                </p>
                <p className="text-[12px] font-semibold text-[#6E6E73] mt-1.5 tabular-nums">
                  {totals.pnlPct >= 0 ? '+' : ''}
                  {totals.pnlPct.toFixed(2)}% {tx('since purchase', 'desde a compra')}
                </p>
              </div>
            </div>

            {/* Capital Investido */}
            <div className="apple-card rounded-[24px] p-4 sm:p-5 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold text-[#6E6E73]">
                  {tx('Cost Basis', 'Capital Investido')}
                </span>
                <div className="w-8 h-8 rounded-xl tint-indigo flex items-center justify-center">
                  <Activity className="w-4 h-4" />
                </div>
              </div>
              <div>
                <p className="font-display text-[26px] font-bold tracking-[-0.03em] text-[#1D1D1F] tabular-nums money-sensitive leading-tight">
                  <AnimatedEuro value={totals.costEur} />
                </p>
                <p className="text-[11.5px] text-[#86868B] mt-1.5 tabular-nums">
                  1 USD = €{usdToEur.toFixed(4)} {fxLive ? '(BCE)' : ''}
                </p>
              </div>
            </div>

            {/* Património Líquido Total (Carteira + Bancos) */}
            <div className="apple-card rounded-[24px] p-4 sm:p-5 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold text-[#6E6E73]">
                  {tx('Total Net Worth', 'Património Total')}
                </span>
                <div className="w-8 h-8 rounded-xl tint-amber flex items-center justify-center">
                  <Landmark className="w-4 h-4" />
                </div>
              </div>
              <div>
                <p className="font-display text-[26px] font-bold tracking-[-0.03em] text-[#1D1D1F] tabular-nums money-sensitive leading-tight">
                  <AnimatedEuro value={totals.netWorthEur} />
                </p>
                <p className="text-[11.5px] text-[#86868B] mt-1.5 tabular-nums money-sensitive">
                  {tx('Cash & Banks:', 'Bancos & Carteira:')} {formatEuro(totals.cashAndBanksEur)}
                </p>
              </div>
            </div>
          </div>

          {/* Bento Row: Alocação de Ativos + Sentimento & Destaque */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Alocação por Classe & Corretora */}
            <div className="lg:col-span-2 apple-card rounded-[26px] p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-[15.5px] font-bold text-[#1D1D1F]">
                    {tx('Asset Allocation & Brokers', 'Alocação & Corretoras')}
                  </h3>
                  <p className="text-[12px] text-[#86868B]">
                    {tx(
                      'Distribution across asset classes and brokers in EUR.',
                      'Distribuição por classe de ativo e corretora em EUR.'
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSubTab('terminal')}
                  className="h-8 px-3 rounded-xl tint-blue text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CandlestickChart className="w-3.5 h-3.5" />
                  <span>{tx('Open Terminal', 'Abrir Terminal')}</span>
                </button>
              </div>

              {allocationByType.length === 0 ? (
                <p className="text-[13px] text-[#86868B] py-4">
                  {tx(
                    'Add your first position to see portfolio allocation.',
                    'Adiciona o teu primeiro ativo para ver a distribuição da carteira.'
                  )}
                </p>
              ) : (
                <>
                  {/* Barra segmentada */}
                  <div className="h-3.5 w-full rounded-full overflow-hidden flex gap-0.5 bg-black/[0.05] dark:bg-white/[0.06]">
                    {allocationByType.map((slice) => (
                      <div
                        key={slice.type}
                        style={{
                          width: `${Math.max(2, slice.pct)}%`,
                          backgroundColor: slice.meta.color,
                        }}
                        title={`${tx(slice.meta.en, slice.meta.pt)}: ${slice.pct.toFixed(1)}%`}
                        className="h-full first:rounded-l-full last:rounded-r-full transition-all duration-500"
                      />
                    ))}
                  </div>

                  {/* Legenda de classes */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {allocationByType.map((slice) => (
                      <div
                        key={slice.type}
                        className="surface-panel rounded-2xl p-2.5 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: slice.meta.color }}
                          />
                          <div className="min-w-0">
                            <p className="text-[12.5px] font-semibold text-[#1D1D1F] truncate">
                              {tx(slice.meta.en, slice.meta.pt)}
                            </p>
                            <p className="text-[11px] text-[#86868B] tabular-nums money-sensitive">
                              {formatEuro(slice.valueEur)}
                            </p>
                          </div>
                        </div>
                        <span className="text-[12px] font-bold text-[#1D1D1F] tabular-nums shrink-0">
                          {slice.pct.toFixed(0)}%
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Corretoras */}
                  {allocationByBroker.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-black/[0.05] dark:border-white/[0.07]">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#86868B] mr-1">
                        {tx('Brokers:', 'Corretoras:')}
                      </span>
                      {allocationByBroker.map((b) => (
                        <span
                          key={b.broker}
                          className="px-2.5 py-1 rounded-xl surface-tile text-[11.5px] font-semibold text-[#1D1D1F] inline-flex items-center gap-1.5 tabular-nums"
                        >
                          <span>{b.broker}</span>
                          <span className="text-[#86868B]">{b.pct.toFixed(0)}%</span>
                        </span>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Sentimento de Mercado (Fear & Greed) + Top Performer */}
            <div className="apple-card rounded-[26px] p-4 sm:p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Gauge className="w-4 h-4 text-[#0071E3]" />
                    <h3 className="font-display text-[15px] font-bold text-[#1D1D1F]">
                      {tx('Market Sentiment', 'Sentimento de Mercado')}
                    </h3>
                  </div>
                  <span className="text-[10.5px] font-semibold text-[#86868B]">
                    Fear &amp; Greed
                  </span>
                </div>

                {fearGreed ? (
                  <div className="surface-panel rounded-2xl p-3.5 space-y-2">
                    <div className="flex items-baseline justify-between">
                      <span
                        className="font-display text-[28px] font-extrabold tabular-nums leading-none"
                        style={{ color: fgColor }}
                      >
                        {fearGreed.value}
                      </span>
                      <span
                        className="text-[12.5px] font-bold px-2.5 py-0.5 rounded-full"
                        style={{
                          backgroundColor: `${fgColor}1F`,
                          color: fgColor,
                        }}
                      >
                        {fearGreed.classification}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-gradient-to-r from-red-500 via-amber-400 to-emerald-500 relative">
                      <span
                        className="w-3.5 h-3.5 rounded-full bg-white border-2 border-[#1D1D1F] shadow-md absolute top-1/2 -translate-y-1/2 -translate-x-1/2 transition-all"
                        style={{ left: `${Math.min(98, Math.max(2, fearGreed.value))}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="surface-panel rounded-2xl p-3.5 text-[12px] text-[#86868B]">
                    {tx('Loading live sentiment index...', 'A carregar índice de sentimento...')}
                  </div>
                )}
              </div>

              {totals.topPerformer && (
                <button
                  type="button"
                  onClick={() => openInTerminal(totals.topPerformer!.holding.tradingViewSymbol)}
                  className="surface-tile rounded-2xl p-3 text-left flex items-center justify-between gap-2 cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#86868B]">
                      {tx('Top Performer', 'Melhor Posição')}
                    </p>
                    <p className="text-[14px] font-bold text-[#1D1D1F] truncate mt-0.5">
                      {totals.topPerformer.holding.symbol} · {totals.topPerformer.holding.name}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-xl text-[12px] font-bold tabular-nums shrink-0 ${
                      totals.topPerformer.pnlPct >= 0 ? 'tint-emerald' : 'tint-red'
                    }`}
                  >
                    {totals.topPerformer.pnlPct >= 0 ? '+' : ''}
                    {totals.topPerformer.pnlPct.toFixed(1)}%
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Lista de Posições da Carteira */}
          <section className="apple-card rounded-[26px] p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {/* Filtros */}
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: tx('All', 'Tudo') },
                    { id: 'etf', label: 'ETFs' },
                    { id: 'stock', label: tx('Stocks', 'Ações') },
                    { id: 'crypto', label: tx('Crypto', 'Cripto') },
                    { id: 'commodity', label: tx('Commodities', 'Ouro') },
                  ] as Array<{ id: AssetFilter; label: string }>
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setAssetFilter(f.id)}
                    className={`px-3 py-1.5 rounded-full text-[12px] font-semibold transition-all cursor-pointer ${
                      assetFilter === f.id
                        ? 'bg-[#0071E3] text-white shadow-xs shadow-[#0071E3]/25'
                        : 'surface-tile text-[#6E6E73] hover:text-[#1D1D1F]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {/* Ordenação */}
              <div className="flex items-center gap-1.5 text-[12px]">
                <span className="text-[#86868B] font-medium">{tx('Sort:', 'Ordenar:')}</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as HoldingSort)}
                  className="h-8 px-2.5 rounded-xl surface-input text-[12px] font-semibold"
                >
                  <option value="value">{tx('Value (€)', 'Maior Valor')}</option>
                  <option value="pnl">{tx('Return %', 'Rentabilidade %')}</option>
                  <option value="change24h">{tx('24h Change', 'Variação 24h')}</option>
                </select>
              </div>
            </div>

            {filteredHoldings.length === 0 ? (
              <div className="surface-panel rounded-2xl p-5 sm:p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-2xl tint-blue flex items-center justify-center shrink-0">
                      <LineChart className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-[15px] font-bold text-[#1D1D1F]">
                        {tx('Start Your Investment Portfolio', 'Começa o Teu Portfólio de Investimentos')}
                      </p>
                      <p className="text-[12.5px] text-[#6E6E73] mt-0.5">
                        {tx(
                          'Connect a broker CSV, read an on-chain crypto wallet, link Trading 212 API, or start with a 1-click blueprint.',
                          'Importa um CSV de corretora, liga uma wallet cripto on-chain, usa a API da Trading 212 ou testa já um portfólio modelo.'
                        )}
                      </p>
                    </div>
                  </div>
                </div>

                {/* 3 Métodos de Ligação Rápida */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSyncModalOpen(true)}
                    className="surface-tile rounded-2xl p-3.5 text-left flex items-start gap-2.5 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-[#0071E3] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[13px] font-bold text-[#1D1D1F]">
                        {tx('Import Broker CSV', 'Importar CSV Corretora')}
                      </p>
                      <p className="text-[11px] text-[#86868B]">
                        XTB · DEGIRO · Trading 212 · Revolut
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSyncModalOpen(true)}
                    className="surface-tile rounded-2xl p-3.5 text-left flex items-start gap-2.5 cursor-pointer"
                  >
                    <Wallet className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[13px] font-bold text-[#1D1D1F]">
                        {tx('Crypto Wallet / T212 API', 'Wallet Cripto / API T212')}
                      </p>
                      <p className="text-[11px] text-[#86868B]">
                        BTC · ETH · SOL On-Chain &amp; Read-Only
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => openNewHolding()}
                    className="surface-tile rounded-2xl p-3.5 text-left flex items-start gap-2.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[13px] font-bold text-[#1D1D1F]">
                        {tx('Add Position Manually', 'Adicionar Ativo Manual')}
                      </p>
                      <p className="text-[11px] text-[#86868B]">
                        {tx('With 1-click presets & live quotes', 'Com atalhos e cotações ao vivo')}
                      </p>
                    </div>
                  </button>
                </div>

                {/* Portfólios Modelo (1-Clique para testar) */}
                {investments.length === 0 && (
                  <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.08] space-y-2.5">
                    <p className="text-[11.5px] font-bold uppercase tracking-wider text-[#86868B] flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#0071E3]" />
                      <span>
                        {tx(
                          'Or load a starter blueprint (you can edit/delete anytime)',
                          'Ou carrega um portfólio modelo para começar (editável/apagável a qualquer momento)'
                        )}
                      </span>
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {[
                        {
                          id: 'all-world',
                          title: tx('Global ETF Simple', 'ETF Global Simples'),
                          desc: '100% VWCE · XTB',
                          items: [
                            {
                              symbol: 'VWCE',
                              tradingViewSymbol: 'XETR:VWCE',
                              name: 'Vanguard FTSE All-World Acc',
                              assetType: 'etf' as const,
                              quantity: 5,
                              avgBuyPrice: 132,
                              currentPrice: 132,
                              currency: 'EUR' as const,
                              broker: 'XTB',
                              color: '#0071E3',
                              notes: 'DCA mensal global',
                            },
                          ],
                        },
                        {
                          id: 'balanced',
                          title: tx('Core + Bitcoin', 'Clássico + Bitcoin'),
                          desc: 'VWCE + SXR8 + BTC',
                          items: [
                            {
                              symbol: 'VWCE',
                              tradingViewSymbol: 'XETR:VWCE',
                              name: 'Vanguard FTSE All-World Acc',
                              assetType: 'etf' as const,
                              quantity: 5,
                              avgBuyPrice: 132,
                              currentPrice: 132,
                              currency: 'EUR' as const,
                              broker: 'XTB',
                              color: '#0071E3',
                              notes: 'Base global',
                            },
                            {
                              symbol: 'SXR8',
                              tradingViewSymbol: 'XETR:SXR8',
                              name: 'iShares Core S&P 500 Acc',
                              assetType: 'etf' as const,
                              quantity: 1,
                              avgBuyPrice: 598,
                              currentPrice: 598,
                              currency: 'EUR' as const,
                              broker: 'DEGIRO',
                              color: '#6366F1',
                              notes: 'Exposição EUA',
                            },
                            {
                              symbol: 'BTC',
                              tradingViewSymbol: 'BINANCE:BTCEUR',
                              name: 'Bitcoin',
                              assetType: 'crypto' as const,
                              quantity: 0.005,
                              avgBuyPrice: 85000,
                              currentPrice: 85000,
                              currency: 'EUR' as const,
                              broker: 'Binance',
                              color: '#F59E0B',
                              notes: 'Satélite cripto',
                            },
                          ],
                        },
                        {
                          id: 'growth',
                          title: tx('Tech & Crypto', 'Tech & Cripto'),
                          desc: 'NVDA + AAPL + SOL + BTC',
                          items: [
                            {
                              symbol: 'NVDA',
                              tradingViewSymbol: 'NASDAQ:NVDA',
                              name: 'NVIDIA Corp.',
                              assetType: 'stock' as const,
                              quantity: 3,
                              avgBuyPrice: 138,
                              currentPrice: 138,
                              currency: 'USD' as const,
                              broker: 'Trading 212',
                              color: '#10B981',
                              notes: 'AI Growth',
                            },
                            {
                              symbol: 'AAPL',
                              tradingViewSymbol: 'NASDAQ:AAPL',
                              name: 'Apple Inc.',
                              assetType: 'stock' as const,
                              quantity: 2,
                              avgBuyPrice: 230,
                              currentPrice: 230,
                              currency: 'USD' as const,
                              broker: 'Trading 212',
                              color: '#64748B',
                              notes: 'Core Tech',
                            },
                            {
                              symbol: 'SOL',
                              tradingViewSymbol: 'BINANCE:SOLEUR',
                              name: 'Solana',
                              assetType: 'crypto' as const,
                              quantity: 2,
                              avgBuyPrice: 185,
                              currentPrice: 185,
                              currency: 'EUR' as const,
                              broker: 'Binance',
                              color: '#8B5CF6',
                              notes: 'Cripto growth',
                            },
                          ],
                        },
                      ].map((tpl) => (
                        <button
                          key={tpl.id}
                          type="button"
                          disabled={applyingTemplate !== null}
                          onClick={async () => {
                            if (!household) return;
                            setApplyingTemplate(tpl.id);
                            try {
                              for (const item of tpl.items) {
                                await repo.saveInvestment(household.id, item);
                              }
                              showToast(
                                tx(
                                  `Blueprint "${tpl.title}" added!`,
                                  `Portfólio modelo "${tpl.title}" adicionado!`
                                )
                              );
                            } catch {
                              showToast(
                                tx('Could not load blueprint.', 'Não foi possível carregar o modelo.'),
                                'error'
                              );
                            } finally {
                              setApplyingTemplate(null);
                            }
                          }}
                          className="surface-elevated hover:border-[#0071E3]/50 rounded-2xl p-3 text-left transition-all cursor-pointer disabled:opacity-50"
                        >
                          <p className="text-[13px] font-bold text-[#1D1D1F]">{tpl.title}</p>
                          <p className="text-[11px] text-[#86868B] mt-0.5">{tpl.desc}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredHoldings.map((item) => {
                  const { holding, liveQuote, valueEur, pnlEur, pnlPct, changePct24h, weightPct } =
                    item;
                  const isPositive = pnlEur >= 0;
                  return (
                    <div
                      key={holding.id}
                      className="surface-tile rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
                    >
                      {/* Esquerda: Identidade */}
                      <button
                        type="button"
                        onClick={() => openInTerminal(holding.tradingViewSymbol)}
                        className="flex items-center gap-3 min-w-0 text-left flex-1 cursor-pointer"
                      >
                        <div
                          className="w-11 h-11 rounded-2xl flex items-center justify-center text-white font-display font-extrabold text-[12px] tracking-tight shrink-0 shadow-xs"
                          style={{ backgroundColor: holding.color || '#0071E3' }}
                        >
                          {holding.symbol.slice(0, 4)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[14.5px] font-bold text-[#1D1D1F] group-hover:text-[#0071E3] transition-colors">
                              {holding.symbol}
                            </span>
                            {liveQuote && (
                              <span
                                title={`Live via ${liveQuote.provider}`}
                                className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded-md text-[10px] font-bold tint-emerald"
                              >
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                LIVE
                              </span>
                            )}
                            {holding.broker && (
                              <span className="px-2 py-0.5 rounded-md surface-elevated text-[10.5px] font-semibold text-[#6E6E73]">
                                {holding.broker}
                              </span>
                            )}
                          </div>
                          <p className="text-[12px] text-[#6E6E73] truncate">
                            {holding.name} ·{' '}
                            <span className="tabular-nums">
                              {holding.quantity} ×{' '}
                              {item.effectiveCurrency === 'USD' ? '$' : '€'}
                              {item.effectivePrice.toLocaleString('pt-PT', {
                                minimumFractionDigits: item.effectivePrice < 10 ? 2 : 2,
                                maximumFractionDigits: item.effectivePrice < 10 ? 4 : 2,
                              })}
                            </span>
                          </p>
                        </div>
                      </button>

                      {/* Direita: Valor, P&L, 24h e Ações */}
                      <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-5 pt-2 sm:pt-0 border-t sm:border-t-0 border-black/[0.05] dark:border-white/[0.06]">
                        {changePct24h !== null && (
                          <span
                            className={`px-2 py-0.5 rounded-lg text-[11px] font-bold tabular-nums ${
                              changePct24h >= 0 ? 'tint-emerald' : 'tint-red'
                            }`}
                          >
                            {changePct24h >= 0 ? '+' : ''}
                            {changePct24h.toFixed(2)}% 24h
                          </span>
                        )}

                        <div className="text-right tabular-nums">
                          <p className="text-[14.5px] font-bold text-[#1D1D1F] money-sensitive">
                            {formatEuro(valueEur)}
                          </p>
                          <p
                            className={`text-[11.5px] font-semibold ${
                              isPositive
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-red-500'
                            }`}
                          >
                            <span className="money-sensitive">
                              {isPositive ? '+' : ''}
                              {formatEuro(pnlEur)}
                            </span>{' '}
                            ({isPositive ? '+' : ''}
                            {pnlPct.toFixed(1)}%)
                          </p>
                        </div>

                        <div className="hidden md:block text-right w-11 tabular-nums">
                          <span className="text-[11.5px] font-semibold text-[#86868B]">
                            {weightPct.toFixed(1)}%
                          </span>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openInTerminal(holding.tradingViewSymbol)}
                            title={tx('Open in TradingView', 'Abrir no TradingView')}
                            className="w-8 h-8 rounded-xl surface-elevated text-[#6E6E73] hover:text-[#0071E3] flex items-center justify-center cursor-pointer"
                          >
                            <CandlestickChart className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditHolding(holding)}
                            title={tx('Edit position', 'Editar posição')}
                            className="w-8 h-8 rounded-xl surface-elevated text-[#6E6E73] hover:text-[#1D1D1F] flex items-center justify-center cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
          {/* Simulador DCA & Juros Compostos */}
          <CompoundDcaCard initialPortfolioEur={totals.portfolioEur} />
        </div>
      )}

      {/* ====================================================================
          SUB-ABA 2: TERMINAL TRADINGVIEW PRO
         ==================================================================== */}
      {subTab === 'terminal' && (
        <ErrorBoundary resetKey={selectedTvSymbol} scopeLabel="TradingView Terminal">
          <div className="space-y-4 animate-subtab">
            {/* Barra de Seleção de Símbolos (Carteira + Watchlist + Pesquisa livre) */}
            <div className="apple-card rounded-[24px] p-3.5 sm:p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <form
                  onSubmit={handleLoadCustomSymbol}
                  className="flex items-center gap-2 flex-1 max-w-md"
                >
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-[#86868B] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={customSymbolInput}
                      onChange={(e) => setCustomSymbolInput(e.target.value)}
                      placeholder={tx(
                        'Symbol (e.g. NASDAQ:AAPL, XETR:VWCE, BINANCE:BTCEUR)',
                        'Símbolo (ex: NASDAQ:AAPL, XETR:VWCE, BINANCE:BTCEUR)'
                      )}
                      className="w-full h-9 pl-8 pr-3 rounded-xl surface-input text-[12.5px] font-mono uppercase"
                    />
                  </div>
                  <button
                    type="submit"
                    className="h-9 px-3.5 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[12px] font-semibold cursor-pointer shrink-0"
                  >
                    {tx('Load', 'Abrir')}
                  </button>
                </form>

                <div className="flex items-center gap-2 flex-wrap">
                  {/* Timeframe do Gráfico */}
                  <div className="inline-flex surface-pill-bar p-0.5 rounded-xl text-[11px] font-bold">
                    {[
                      { id: '15', label: '15m' },
                      { id: '60', label: '1H' },
                      { id: '240', label: '4H' },
                      { id: 'D', label: '1D' },
                      { id: 'W', label: '1W' },
                    ].map((tf) => (
                      <button
                        key={tf.id}
                        type="button"
                        onClick={() => setChartInterval(tf.id)}
                        className={`px-2 py-1 rounded-lg transition-colors cursor-pointer ${
                          chartInterval === tf.id
                            ? 'surface-pill-active text-[#1D1D1F]'
                            : 'text-[#86868B] hover:text-[#1D1D1F]'
                        }`}
                      >
                        {tf.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handleToggleWatchlist}
                    className={`h-8 px-2.5 rounded-xl text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                      isSelectedInWatchlist ? 'tint-amber' : 'surface-tile text-[#6E6E73]'
                    }`}
                  >
                    <Star
                      className="w-3.5 h-3.5"
                      fill={isSelectedInWatchlist ? 'currentColor' : 'none'}
                    />
                    <span>{tx('Watchlist', 'Favorito')}</span>
                  </button>
                </div>
              </div>

              {/* Chips da Carteira + Watchlist */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {investments.map((h) => {
                  const active =
                    selectedTvSymbol.toUpperCase() === h.tradingViewSymbol.toUpperCase();
                  return (
                    <button
                      key={`hold-${h.id}`}
                      type="button"
                      onClick={() => setSelectedTvSymbol(h.tradingViewSymbol)}
                      className={`px-2.5 py-1 rounded-xl text-[11.5px] font-bold inline-flex items-center gap-1.5 shrink-0 transition-all cursor-pointer ${
                        active
                          ? 'bg-[#0071E3] text-white shadow-xs'
                          : 'surface-tile text-[#1D1D1F]'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: active ? '#FFFFFF' : h.color }}
                      />
                      <span>{h.symbol}</span>
                    </button>
                  );
                })}

                {investments.length > 0 && (
                  <span className="w-px h-4 bg-black/10 dark:bg-white/15 mx-1 shrink-0" />
                )}

                {watchlist.map((w) => {
                  const active =
                    selectedTvSymbol.toUpperCase() === w.tradingViewSymbol.toUpperCase();
                  return (
                    <button
                      key={`wl-${w.tradingViewSymbol}`}
                      type="button"
                      onClick={() => setSelectedTvSymbol(w.tradingViewSymbol)}
                      className={`px-2.5 py-1 rounded-xl text-[11.5px] font-semibold shrink-0 transition-all cursor-pointer ${
                        active
                          ? 'bg-[#0071E3] text-white shadow-xs'
                          : 'surface-panel text-[#6E6E73] hover:text-[#1D1D1F]'
                      }`}
                    >
                      {w.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Cabeçalho Live Quote do TradingView */}
            <div className="rounded-[24px] overflow-hidden border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#131722] shadow-xs">
              <TradingViewSymbolInfo symbol={selectedTvSymbol} />
            </div>

            {/* Grid Principal: Gráfico Avançado (8 cols) + Análise Técnica & Posição (4 cols) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-8 apple-card rounded-[26px] p-2.5 sm:p-3 overflow-hidden">
                <TradingViewAdvancedChart
                  symbol={selectedTvSymbol}
                  interval={chartInterval}
                  height={560}
                />
              </div>

              <div className="lg:col-span-4 space-y-4">
                {/* Card de Posição na Carteira (ou CTA para adicionar) */}
                <div className="apple-card rounded-[24px] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11.5px] font-bold uppercase tracking-wider text-[#86868B]">
                      {tx('Your Position', 'A Tua Posição')}
                    </span>
                    <span className="text-[11px] font-mono text-[#6E6E73]">
                      {selectedTvSymbol}
                    </span>
                  </div>

                  {activeHoldingForTerminal ? (
                    <div className="space-y-2.5">
                      <div className="flex items-baseline justify-between">
                        <span className="font-display text-[22px] font-bold text-[#1D1D1F] tabular-nums money-sensitive">
                          {formatEuro(activeHoldingForTerminal.valueEur)}
                        </span>
                        <span
                          className={`text-[12.5px] font-bold tabular-nums ${
                            activeHoldingForTerminal.pnlEur >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-red-500'
                          }`}
                        >
                          {activeHoldingForTerminal.pnlEur >= 0 ? '+' : ''}
                          {activeHoldingForTerminal.pnlPct.toFixed(1)}%
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-[11.5px]">
                        <div className="surface-panel rounded-xl p-2">
                          <p className="text-[#86868B]">{tx('Quantity', 'Quantidade')}</p>
                          <p className="font-bold text-[#1D1D1F] tabular-nums">
                            {activeHoldingForTerminal.holding.quantity}
                          </p>
                        </div>
                        <div className="surface-panel rounded-xl p-2">
                          <p className="text-[#86868B]">{tx('Avg Buy', 'Preço Médio')}</p>
                          <p className="font-bold text-[#1D1D1F] tabular-nums">
                            {activeHoldingForTerminal.holding.currency === 'USD' ? '$' : '€'}
                            {activeHoldingForTerminal.holding.avgBuyPrice}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => openEditHolding(activeHoldingForTerminal.holding)}
                        className="w-full h-9 rounded-xl surface-tile text-[12.5px] font-semibold text-[#1D1D1F] cursor-pointer"
                      >
                        {tx('Edit Position', 'Editar Posição')}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <p className="text-[12.5px] text-[#6E6E73]">
                        {tx(
                          'You don’t hold this asset in your portfolio yet.',
                          'Ainda não tens este ativo registado na tua carteira.'
                        )}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          const shortSym = selectedTvSymbol.includes(':')
                            ? selectedTvSymbol.split(':')[1].replace(/(EUR|USDT|USD)$/, '') ||
                              selectedTvSymbol.split(':')[1]
                            : selectedTvSymbol;
                          openNewHolding({
                            symbol: shortSym,
                            tradingViewSymbol: selectedTvSymbol,
                          });
                        }}
                        className="w-full h-9 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{tx('Add to Portfolio', 'Adicionar à Carteira')}</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* TradingView Technical Analysis Gauge */}
                <div className="rounded-[24px] border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#131722] p-3.5 space-y-2 overflow-hidden shadow-xs">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[12px] font-bold text-[#1D1D1F]">
                      {tx('Technical Rating', 'Análise Técnica')}
                    </span>
                    <div className="inline-flex surface-pill-bar p-0.5 rounded-lg text-[10.5px] font-bold">
                      {(['1h', '4h', '1D', '1W'] as const).map((intv) => (
                        <button
                          key={intv}
                          type="button"
                          onClick={() => setTaInterval(intv)}
                          className={`px-1.5 py-0.5 rounded-md cursor-pointer ${
                            taInterval === intv
                              ? 'surface-pill-active text-[#1D1D1F]'
                              : 'text-[#86868B]'
                          }`}
                        >
                          {intv}
                        </button>
                      ))}
                    </div>
                  </div>
                  <TradingViewTechnicalAnalysis
                    symbol={selectedTvSymbol}
                    interval={taInterval}
                    height={390}
                  />
                </div>
              </div>
            </div>
          </div>
        </ErrorBoundary>
      )}

      {/* ====================================================================
          SUB-ABA 3: RADAR DE MERCADO & LIGAÇÕES API
         ==================================================================== */}
      {subTab === 'radar' && (
        <div className="space-y-5 animate-subtab">
          {/* Live Market Pulse via Binance / CoinGecko API */}
          <section className="apple-card rounded-[26px] p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-[15.5px] font-bold text-[#1D1D1F]">
                  {tx('Live API Market Pulse', 'Pulso de Mercado (APIs ao Vivo)')}
                </h3>
                <p className="text-[12px] text-[#86868B]">
                  {tx(
                    'Click any asset to inspect live candlesticks & technicals in TradingView.',
                    'Clica em qualquer ativo para abrir o gráfico e análise técnica no TradingView.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setApiModalOpen(true)}
                className="h-8 px-3 rounded-xl tint-blue text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <PlugZap className="w-3.5 h-3.5" />
                <span>{tx('Configure APIs', 'Configurar APIs')}</span>
              </button>
            </div>

            {marketPulse.length === 0 ? (
              <div className="surface-panel rounded-2xl p-5 text-center text-[13px] text-[#86868B]">
                {tx('Fetching real-time quotes from Binance & ECB...', 'A carregar cotações da Binance & BCE...')}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                {marketPulse.map((p) => {
                  const pos = p.changePct24h >= 0;
                  return (
                    <button
                      key={p.symbol}
                      type="button"
                      onClick={() => openInTerminal(p.tradingViewSymbol)}
                      className="surface-tile rounded-2xl p-3 text-left flex flex-col justify-between gap-2 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[13px] font-extrabold text-[#1D1D1F]">
                          {p.symbol}
                        </span>
                        <span
                          className={`text-[10.5px] font-bold px-1.5 py-0.5 rounded-md tabular-nums ${
                            pos ? 'tint-emerald' : 'tint-red'
                          }`}
                        >
                          {pos ? '+' : ''}
                          {p.changePct24h.toFixed(1)}%
                        </span>
                      </div>
                      <div>
                        <p className="text-[14px] font-bold text-[#1D1D1F] tabular-nums">
                          {p.currency === 'USD' ? '$' : '€'}
                          {p.price.toLocaleString('pt-PT', {
                            maximumFractionDigits: p.price > 100 ? 0 : 2,
                          })}
                        </p>
                        <p className="text-[10.5px] text-[#86868B] truncate">{p.name}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* TradingView Global Market Overview */}
          <section className="apple-card rounded-[26px] p-4 sm:p-5 space-y-3">
            <div>
              <h3 className="font-display text-[15.5px] font-bold text-[#1D1D1F]">
                {tx('Global Markets Overview (TradingView)', 'Mercados Globais (TradingView)')}
              </h3>
              <p className="text-[12px] text-[#86868B]">
                {tx(
                  'Indices, European ETFs, US Stocks, Crypto & Gold in real time.',
                  'Índices, ETFs Europeus, Ações EUA, Cripto e Ouro em tempo real.'
                )}
              </p>
            </div>
            <TradingViewMarketOverview />
          </section>
        </div>
      )}

      {/* Modais */}
      <InvestmentHoldingModal
        open={holdingModalOpen}
        onClose={() => setHoldingModalOpen(false)}
        holdingToEdit={editHolding}
        prefillSymbol={prefillSymbol}
        usdToEur={usdToEur}
      />

      <MarketApiConnectionsModal
        open={apiModalOpen}
        onClose={() => setApiModalOpen(false)}
        onKeysSaved={() => void refreshAllMarketData(false)}
      />

      <PortfolioSyncModal
        open={syncModalOpen}
        onClose={() => setSyncModalOpen(false)}
        usdToEur={usdToEur}
        onSynced={() => void refreshAllMarketData(false)}
      />
    </div>
  );
}
