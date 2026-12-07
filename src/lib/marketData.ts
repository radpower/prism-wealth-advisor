import type { InvestmentAssetType, InvestmentCurrency, InvestmentHolding } from '../types';

export type MarketProviderId =
  | 'binance'
  | 'coingecko'
  | 'frankfurter'
  | 'feargreed'
  | 'finnhub'
  | 'twelvedata'
  | 'alphavantage';

export interface MarketQuote {
  symbol: string;
  price: number; // Na moeda `currency`
  changePct24h: number | null;
  high24h?: number | null;
  low24h?: number | null;
  volume24h?: number | null;
  currency: InvestmentCurrency;
  provider: MarketProviderId | 'manual';
  updatedAt: number;
}

export interface MarketApiKeys {
  finnhubKey: string;
  twelveDataKey: string;
  alphaVantageKey: string;
}

export interface FearGreedIndex {
  value: number;
  classification: string;
  updatedAt: number;
}

export interface MarketPulseItem {
  symbol: string;
  name: string;
  tradingViewSymbol: string;
  price: number;
  currency: InvestmentCurrency;
  changePct24h: number;
  high24h?: number;
  low24h?: number;
  provider: MarketProviderId;
}

export interface AssetPreset {
  symbol: string;
  tradingViewSymbol: string;
  name: string;
  assetType: InvestmentAssetType;
  currency: InvestmentCurrency;
  color: string;
  defaultPrice: number;
  popularBroker?: string;
}

export const POPULAR_ASSET_PRESETS: AssetPreset[] = [
  {
    symbol: 'VWCE',
    tradingViewSymbol: 'XETR:VWCE',
    name: 'Vanguard FTSE All-World Acc',
    assetType: 'etf',
    currency: 'EUR',
    color: '#0071E3',
    defaultPrice: 132.0,
    popularBroker: 'XTB',
  },
  {
    symbol: 'SXR8',
    tradingViewSymbol: 'XETR:SXR8',
    name: 'iShares Core S&P 500 Acc',
    assetType: 'etf',
    currency: 'EUR',
    color: '#6366F1',
    defaultPrice: 598.0,
    popularBroker: 'DEGIRO',
  },
  {
    symbol: 'IWDA',
    tradingViewSymbol: 'EURONEXT:IWDA',
    name: 'iShares Core MSCI World Acc',
    assetType: 'etf',
    currency: 'EUR',
    color: '#0EA5E9',
    defaultPrice: 103.5,
    popularBroker: 'DEGIRO',
  },
  {
    symbol: 'QDVE',
    tradingViewSymbol: 'XETR:QDVE',
    name: 'iShares S&P 500 Info Tech',
    assetType: 'etf',
    currency: 'EUR',
    color: '#8B5CF6',
    defaultPrice: 31.8,
    popularBroker: 'XTB',
  },
  {
    symbol: 'NVDA',
    tradingViewSymbol: 'NASDAQ:NVDA',
    name: 'NVIDIA Corp.',
    assetType: 'stock',
    currency: 'USD',
    color: '#10B981',
    defaultPrice: 138.0,
    popularBroker: 'Trading 212',
  },
  {
    symbol: 'AAPL',
    tradingViewSymbol: 'NASDAQ:AAPL',
    name: 'Apple Inc.',
    assetType: 'stock',
    currency: 'USD',
    color: '#64748B',
    defaultPrice: 230.0,
    popularBroker: 'Trading 212',
  },
  {
    symbol: 'MSFT',
    tradingViewSymbol: 'NASDAQ:MSFT',
    name: 'Microsoft Corp.',
    assetType: 'stock',
    currency: 'USD',
    color: '#0284C7',
    defaultPrice: 425.0,
    popularBroker: 'Trading 212',
  },
  {
    symbol: 'AMZN',
    tradingViewSymbol: 'NASDAQ:AMZN',
    name: 'Amazon.com Inc.',
    assetType: 'stock',
    currency: 'USD',
    color: '#F97316',
    defaultPrice: 208.0,
    popularBroker: 'Interactive Brokers',
  },
  {
    symbol: 'TSLA',
    tradingViewSymbol: 'NASDAQ:TSLA',
    name: 'Tesla Inc.',
    assetType: 'stock',
    currency: 'USD',
    color: '#EF4444',
    defaultPrice: 340.0,
    popularBroker: 'Trading 212',
  },
  {
    symbol: 'EDP',
    tradingViewSymbol: 'EURONEXT:EDP',
    name: 'EDP — Energias de Portugal',
    assetType: 'stock',
    currency: 'EUR',
    color: '#14B8A6',
    defaultPrice: 3.45,
    popularBroker: 'XTB',
  },
  {
    symbol: 'GALP',
    tradingViewSymbol: 'EURONEXT:GALP',
    name: 'Galp Energia SGPS',
    assetType: 'stock',
    currency: 'EUR',
    color: '#EA580C',
    defaultPrice: 16.5,
    popularBroker: 'XTB',
  },
  {
    symbol: 'BTC',
    tradingViewSymbol: 'BINANCE:BTCEUR',
    name: 'Bitcoin',
    assetType: 'crypto',
    currency: 'EUR',
    color: '#F59E0B',
    defaultPrice: 85000,
    popularBroker: 'Binance',
  },
  {
    symbol: 'ETH',
    tradingViewSymbol: 'BINANCE:ETHEUR',
    name: 'Ethereum',
    assetType: 'crypto',
    currency: 'EUR',
    color: '#6366F1',
    defaultPrice: 3100,
    popularBroker: 'Binance',
  },
  {
    symbol: 'SOL',
    tradingViewSymbol: 'BINANCE:SOLEUR',
    name: 'Solana',
    assetType: 'crypto',
    currency: 'EUR',
    color: '#8B5CF6',
    defaultPrice: 185,
    popularBroker: 'Binance',
  },
  {
    symbol: 'XRP',
    tradingViewSymbol: 'BINANCE:XRPEUR',
    name: 'XRP (Ripple)',
    assetType: 'crypto',
    currency: 'EUR',
    color: '#0EA5E9',
    defaultPrice: 2.1,
    popularBroker: 'Binance',
  },
  {
    symbol: 'GOLD',
    tradingViewSymbol: 'TVC:GOLD',
    name: 'Ouro Spot (XAU)',
    assetType: 'commodity',
    currency: 'USD',
    color: '#D97706',
    defaultPrice: 2650,
    popularBroker: 'DEGIRO',
  },
];

export const POPULAR_BROKERS = [
  'XTB',
  'Trading 212',
  'DEGIRO',
  'Interactive Brokers',
  'Trade Republic',
  'Revolut',
  'Binance',
  'Coinbase',
  'Kraken',
  'Banco / Certificados',
];

const API_KEYS_STORAGE = 'prism_market_api_keys_v1';
const FX_CACHE_STORAGE = 'prism_fx_usd_eur_v1';
const WATCHLIST_STORAGE = 'prism_tradingview_watchlist_v1';

export interface WatchlistItem {
  symbol: string;
  tradingViewSymbol: string;
  label: string;
}

export const DEFAULT_WATCHLIST: WatchlistItem[] = [
  { symbol: 'SPX', tradingViewSymbol: 'FOREXCOM:SPXUSD', label: 'S&P 500' },
  { symbol: 'NDX', tradingViewSymbol: 'FOREXCOM:NSXUSD', label: 'NASDAQ 100' },
  { symbol: 'VWCE', tradingViewSymbol: 'XETR:VWCE', label: 'VWCE All-World' },
  { symbol: 'BTC', tradingViewSymbol: 'BINANCE:BTCEUR', label: 'Bitcoin / EUR' },
  { symbol: 'ETH', tradingViewSymbol: 'BINANCE:ETHEUR', label: 'Ethereum / EUR' },
  { symbol: 'NVDA', tradingViewSymbol: 'NASDAQ:NVDA', label: 'NVIDIA' },
  { symbol: 'EURUSD', tradingViewSymbol: 'FX:EURUSD', label: 'EUR / USD' },
  { symbol: 'GOLD', tradingViewSymbol: 'TVC:GOLD', label: 'Gold (XAU)' },
];

export function readWatchlist(): WatchlistItem[] {
  try {
    const raw = localStorage.getItem(WATCHLIST_STORAGE);
    if (!raw) return DEFAULT_WATCHLIST;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed as WatchlistItem[];
  } catch {
    // ignore
  }
  return DEFAULT_WATCHLIST;
}

export function saveWatchlist(items: WatchlistItem[]): void {
  try {
    localStorage.setItem(WATCHLIST_STORAGE, JSON.stringify(items.slice(0, 24)));
  } catch {
    // ignore
  }
}

export function readMarketApiKeys(): MarketApiKeys {
  try {
    const raw = localStorage.getItem(API_KEYS_STORAGE);
    if (!raw) return { finnhubKey: '', twelveDataKey: '', alphaVantageKey: '' };
    const parsed = JSON.parse(raw) as Partial<MarketApiKeys>;
    return {
      finnhubKey: String(parsed.finnhubKey ?? '').trim(),
      twelveDataKey: String(parsed.twelveDataKey ?? '').trim(),
      alphaVantageKey: String(parsed.alphaVantageKey ?? '').trim(),
    };
  } catch {
    return { finnhubKey: '', twelveDataKey: '', alphaVantageKey: '' };
  }
}

export function saveMarketApiKeys(keys: MarketApiKeys): void {
  try {
    localStorage.setItem(
      API_KEYS_STORAGE,
      JSON.stringify({
        finnhubKey: keys.finnhubKey.trim(),
        twelveDataKey: keys.twelveDataKey.trim(),
        alphaVantageKey: keys.alphaVantageKey.trim(),
      })
    );
  } catch {
    // ignore
  }
}

const COINGECKO_IDS: Record<string, string> = {
  BTC: 'bitcoin',
  ETH: 'ethereum',
  SOL: 'solana',
  XRP: 'ripple',
  BNB: 'binancecoin',
  ADA: 'cardano',
  DOGE: 'dogecoin',
  DOT: 'polkadot',
  LINK: 'chainlink',
  AVAX: 'avalanche-2',
  MATIC: 'matic-network',
  POL: 'polygon-ecosystem-token',
  LTC: 'litecoin',
  SUI: 'sui',
  TON: 'the-open-network',
  PAXG: 'pax-gold',
};

async function fetchWithTimeout(url: string, timeoutMs = 7000): Promise<Response> {
  const controller = new AbortController();
  const id = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    window.clearTimeout(id);
  }
}

/**
 * Obtém a taxa oficial USD -> EUR do Banco Central Europeu (Frankfurter API — 100% grátis, sem API key).
 */
export async function fetchUsdToEurRate(): Promise<{ rate: number; live: boolean }> {
  try {
    const cachedRaw = localStorage.getItem(FX_CACHE_STORAGE);
    if (cachedRaw) {
      const cached = JSON.parse(cachedRaw) as { rate: number; ts: number };
      if (Date.now() - cached.ts < 30 * 60 * 1000 && cached.rate > 0.5 && cached.rate < 2) {
        return { rate: cached.rate, live: true };
      }
    }
  } catch {
    // ignore
  }

  try {
    const resp = await fetchWithTimeout('https://api.frankfurter.app/latest?from=USD&to=EUR', 6000);
    if (resp.ok) {
      const data = (await resp.json()) as { rates?: { EUR?: number } };
      const rate = Number(data?.rates?.EUR);
      if (Number.isFinite(rate) && rate > 0.5 && rate < 2) {
        try {
          localStorage.setItem(FX_CACHE_STORAGE, JSON.stringify({ rate, ts: Date.now() }));
        } catch {
          // ignore
        }
        return { rate, live: true };
      }
    }
  } catch {
    // fallback
  }
  return { rate: 0.92, live: false };
}

/**
 * Obtém o índice Fear & Greed (Alternative.me — 100% grátis, CORS aberto).
 */
export async function fetchFearAndGreedIndex(): Promise<FearGreedIndex | null> {
  try {
    const resp = await fetchWithTimeout('https://api.alternative.me/fng/?limit=1', 6000);
    if (!resp.ok) return null;
    const json = (await resp.json()) as {
      data?: Array<{ value?: string; value_classification?: string }>;
    };
    const item = json.data?.[0];
    if (!item?.value) return null;
    const value = Number(item.value);
    if (!Number.isFinite(value)) return null;
    return {
      value,
      classification: item.value_classification || 'Neutral',
      updatedAt: Date.now(),
    };
  } catch {
    return null;
  }
}

interface BinanceTicker24h {
  symbol: string;
  lastPrice: string;
  priceChangePercent: string;
  highPrice: string;
  lowPrice: string;
  quoteVolume: string;
}

/**
 * Obtém cotações Crypto em tempo real via Binance Public REST API (sem API key),
 * com fallback automático para CoinGecko se necessário.
 */
export async function fetchCryptoQuotes(
  symbols: string[],
  usdToEur: number
): Promise<Map<string, MarketQuote>> {
  const out = new Map<string, MarketQuote>();
  const unique = Array.from(
    new Set(symbols.map((s) => s.trim().toUpperCase()).filter(Boolean))
  );
  if (unique.length === 0) return out;

  // 1. Tenta Binance Public API (pares *EUR e *USDT)
  try {
    const pairList: string[] = [];
    for (const sym of unique) {
      pairList.push(`${sym}EUR`);
      pairList.push(`${sym}USDT`);
    }
    // Fazemos pedido individual seguro ou batch com fallback: Binance retorna erro se um símbolo não existir no batch.
    // Por isso pedimos primeiro apenas os pares suportados mais comuns, ou em paralelo controlado.
    const results = await Promise.allSettled(
      unique.map(async (sym) => {
        // Tenta par EUR primeiro
        let resp = await fetchWithTimeout(
          `https://api.binance.com/api/v3/ticker/24hr?symbol=${encodeURIComponent(sym)}EUR`,
          5500
        );
        let isEur = true;
        if (!resp.ok) {
          isEur = false;
          resp = await fetchWithTimeout(
            `https://api.binance.com/api/v3/ticker/24hr?symbol=${encodeURIComponent(sym)}USDT`,
            5500
          );
        }
        if (!resp.ok) return null;
        const data = (await resp.json()) as BinanceTicker24h;
        const last = Number(data.lastPrice);
        if (!Number.isFinite(last) || last <= 0) return null;
        const factor = isEur ? 1 : usdToEur;
        return {
          symbol: sym,
          price: last * factor,
          changePct24h: Number(data.priceChangePercent) || 0,
          high24h: Number(data.highPrice) * factor || null,
          low24h: Number(data.lowPrice) * factor || null,
          volume24h: Number(data.quoteVolume) * factor || null,
          currency: 'EUR' as InvestmentCurrency,
          provider: 'binance' as MarketProviderId,
          updatedAt: Date.now(),
        } satisfies MarketQuote;
      })
    );

    for (const r of results) {
      if (r.status === 'fulfilled' && r.value) {
        out.set(r.value.symbol, r.value);
      }
    }
  } catch {
    // continua para fallback CoinGecko
  }

  // 2. Fallback CoinGecko para qualquer símbolo em falta
  const missing = unique.filter((s) => !out.has(s) && COINGECKO_IDS[s]);
  if (missing.length > 0) {
    try {
      const ids = missing.map((s) => COINGECKO_IDS[s]).join(',');
      const resp = await fetchWithTimeout(
        `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(
          ids
        )}&vs_currencies=eur&include_24hr_change=true`,
        6500
      );
      if (resp.ok) {
        const data = (await resp.json()) as Record<
          string,
          { eur?: number; eur_24h_change?: number }
        >;
        for (const sym of missing) {
          const id = COINGECKO_IDS[sym];
          const entry = data[id];
          if (entry && typeof entry.eur === 'number' && entry.eur > 0) {
            out.set(sym, {
              symbol: sym,
              price: entry.eur,
              changePct24h: typeof entry.eur_24h_change === 'number' ? entry.eur_24h_change : null,
              currency: 'EUR',
              provider: 'coingecko',
              updatedAt: Date.now(),
            });
          }
        }
      }
    } catch {
      // ignore
    }
  }

  return out;
}

/**
 * Obtém cotação de Ações / ETFs usando as chaves API opcionais configuradas pelo utilizador
 * (Finnhub, Twelve Data ou Alpha Vantage).
 */
export async function fetchEquityQuote(
  holding: Pick<InvestmentHolding, 'symbol' | 'tradingViewSymbol' | 'currency'>,
  keys: MarketApiKeys
): Promise<MarketQuote | null> {
  const sym = holding.symbol.trim().toUpperCase();

  // 1. Finnhub (excelente para ações/ETFs EUA, 60 req/min grátis)
  if (keys.finnhubKey) {
    try {
      const resp = await fetchWithTimeout(
        `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(
          sym
        )}&token=${encodeURIComponent(keys.finnhubKey)}`,
        6000
      );
      if (resp.ok) {
        const data = (await resp.json()) as {
          c?: number;
          dp?: number;
          h?: number;
          l?: number;
        };
        if (typeof data.c === 'number' && data.c > 0) {
          return {
            symbol: sym,
            price: data.c,
            changePct24h: typeof data.dp === 'number' ? data.dp : null,
            high24h: typeof data.h === 'number' ? data.h : null,
            low24h: typeof data.l === 'number' ? data.l : null,
            currency: holding.currency,
            provider: 'finnhub',
            updatedAt: Date.now(),
          };
        }
      }
    } catch {
      // tenta próximo provider
    }
  }

  // 2. Twelve Data (suporta ETFs europeus como VWCE:XETR e ações US)
  if (keys.twelveDataKey) {
    try {
      const tdSymbol = holding.tradingViewSymbol.includes(':')
        ? `${sym}:${holding.tradingViewSymbol.split(':')[0]}`
        : sym;
      let resp = await fetchWithTimeout(
        `https://api.twelvedata.com/quote?symbol=${encodeURIComponent(
          tdSymbol
        )}&apikey=${encodeURIComponent(keys.twelveDataKey)}`,
        6500
      );
      let data = resp.ok ? ((await resp.json()) as Record<string, unknown>) : null;
      if (!data || data.status === 'error' || !data.close) {
        resp = await fetchWithTimeout(
          `https://api.twelvedata.com/quote?symbol=${encodeURIComponent(
            sym
          )}&apikey=${encodeURIComponent(keys.twelveDataKey)}`,
          6500
        );
        data = resp.ok ? ((await resp.json()) as Record<string, unknown>) : null;
      }
      if (data && data.close) {
        const price = Number(data.close);
        if (Number.isFinite(price) && price > 0) {
          return {
            symbol: sym,
            price,
            changePct24h: Number.isFinite(Number(data.percent_change))
              ? Number(data.percent_change)
              : null,
            high24h: Number.isFinite(Number(data.high)) ? Number(data.high) : null,
            low24h: Number.isFinite(Number(data.low)) ? Number(data.low) : null,
            currency: data.currency === 'USD' ? 'USD' : holding.currency,
            provider: 'twelvedata',
            updatedAt: Date.now(),
          };
        }
      }
    } catch {
      // tenta próximo provider
    }
  }

  // 3. Alpha Vantage
  if (keys.alphaVantageKey) {
    try {
      const resp = await fetchWithTimeout(
        `https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=${encodeURIComponent(
          sym
        )}&apikey=${encodeURIComponent(keys.alphaVantageKey)}`,
        7000
      );
      if (resp.ok) {
        const data = (await resp.json()) as {
          'Global Quote'?: {
            '05. price'?: string;
            '10. change percent'?: string;
            '03. high'?: string;
            '04. low'?: string;
          };
        };
        const gq = data['Global Quote'];
        const price = Number(gq?.['05. price']);
        if (Number.isFinite(price) && price > 0) {
          const pctRaw = (gq?.['10. change percent'] ?? '').replace('%', '');
          return {
            symbol: sym,
            price,
            changePct24h: Number.isFinite(Number(pctRaw)) ? Number(pctRaw) : null,
            high24h: Number.isFinite(Number(gq?.['03. high'])) ? Number(gq?.['03. high']) : null,
            low24h: Number.isFinite(Number(gq?.['04. low'])) ? Number(gq?.['04. low']) : null,
            currency: holding.currency,
            provider: 'alphavantage',
            updatedAt: Date.now(),
          };
        }
      }
    } catch {
      // ignore
    }
  }

  return null;
}

/**
 * Atualiza todas as cotações da carteira usando os conectores ativos.
 */
export async function fetchPortfolioQuotes(
  holdings: InvestmentHolding[],
  keys: MarketApiKeys
): Promise<{
  quotes: Map<string, MarketQuote>;
  usdToEur: number;
  fxLive: boolean;
  activeProviders: MarketProviderId[];
}> {
  const { rate: usdToEur, live: fxLive } = await fetchUsdToEurRate();
  const quotes = new Map<string, MarketQuote>();
  const providerSet = new Set<MarketProviderId>();
  if (fxLive) providerSet.add('frankfurter');

  const cryptoHoldings = holdings.filter(
    (h) => h.assetType === 'crypto' || Boolean(COINGECKO_IDS[h.symbol.toUpperCase()])
  );
  const equityHoldings = holdings.filter(
    (h) => !cryptoHoldings.some((c) => c.id === h.id)
  );

  const [cryptoMap, equityResults] = await Promise.all([
    fetchCryptoQuotes(
      cryptoHoldings.map((h) => h.symbol),
      usdToEur
    ),
    keys.finnhubKey || keys.twelveDataKey || keys.alphaVantageKey
      ? Promise.all(equityHoldings.map((h) => fetchEquityQuote(h, keys)))
      : Promise.resolve([]),
  ]);

  cryptoMap.forEach((q, sym) => {
    quotes.set(sym, q);
    if (q.provider !== 'manual') providerSet.add(q.provider);
  });

  for (const eq of equityResults) {
    if (eq) {
      quotes.set(eq.symbol, eq);
      if (eq.provider !== 'manual') providerSet.add(eq.provider);
    }
  }

  return {
    quotes,
    usdToEur,
    fxLive,
    activeProviders: Array.from(providerSet),
  };
}

/**
 * Obtém um pulso rápido de mercado (BTC, ETH, SOL, BNB, XRP, Ouro PAXG) em tempo real via Binance/CoinGecko.
 */
export async function fetchLiveMarketPulse(usdToEur: number): Promise<MarketPulseItem[]> {
  const targets = [
    { symbol: 'BTC', name: 'Bitcoin', tv: 'BINANCE:BTCEUR' },
    { symbol: 'ETH', name: 'Ethereum', tv: 'BINANCE:ETHEUR' },
    { symbol: 'SOL', name: 'Solana', tv: 'BINANCE:SOLEUR' },
    { symbol: 'XRP', name: 'XRP', tv: 'BINANCE:XRPEUR' },
    { symbol: 'BNB', name: 'BNB', tv: 'BINANCE:BNBEUR' },
    { symbol: 'PAXG', name: 'Gold (PAXG)', tv: 'BINANCE:PAXGUSDT' },
  ];

  const map = await fetchCryptoQuotes(
    targets.map((t) => t.symbol),
    usdToEur
  );

  const items: MarketPulseItem[] = [];
  for (const t of targets) {
    const q = map.get(t.symbol);
    if (q) {
      items.push({
        symbol: t.symbol,
        name: t.name,
        tradingViewSymbol: t.tv,
        price: q.price,
        currency: q.currency,
        changePct24h: q.changePct24h ?? 0,
        high24h: q.high24h ?? undefined,
        low24h: q.low24h ?? undefined,
        provider: q.provider === 'manual' ? 'binance' : q.provider,
      });
    }
  }
  return items;
}

/**
 * Testa a conectividade de cada API de mercado e mede a latência real.
 */
export async function testMarketProvider(
  provider: MarketProviderId,
  apiKey?: string
): Promise<{ ok: boolean; latencyMs: number; detail: string }> {
  const start = performance.now();
  try {
    if (provider === 'binance') {
      const resp = await fetchWithTimeout(
        'https://api.binance.com/api/v3/ticker/price?symbol=BTCEUR',
        5500
      );
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const d = (await resp.json()) as { price?: string };
      return {
        ok: true,
        latencyMs: Math.round(performance.now() - start),
        detail: `BTC/EUR = €${Number(d.price).toLocaleString('pt-PT', { maximumFractionDigits: 0 })}`,
      };
    }

    if (provider === 'coingecko') {
      const resp = await fetchWithTimeout(
        'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=eur',
        6000
      );
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const d = (await resp.json()) as { bitcoin?: { eur?: number } };
      return {
        ok: true,
        latencyMs: Math.round(performance.now() - start),
        detail: `BTC = €${Number(d.bitcoin?.eur ?? 0).toLocaleString('pt-PT')}`,
      };
    }

    if (provider === 'frankfurter') {
      const resp = await fetchWithTimeout(
        'https://api.frankfurter.app/latest?from=USD&to=EUR',
        5500
      );
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const d = (await resp.json()) as { rates?: { EUR?: number } };
      return {
        ok: true,
        latencyMs: Math.round(performance.now() - start),
        detail: `1 USD = €${Number(d.rates?.EUR ?? 0).toFixed(4)} (BCE)`,
      };
    }

    if (provider === 'feargreed') {
      const resp = await fetchWithTimeout('https://api.alternative.me/fng/?limit=1', 5500);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const d = (await resp.json()) as {
        data?: Array<{ value?: string; value_classification?: string }>;
      };
      const item = d.data?.[0];
      return {
        ok: true,
        latencyMs: Math.round(performance.now() - start),
        detail: `${item?.value ?? '?'}/100 · ${item?.value_classification ?? ''}`,
      };
    }

    if (provider === 'finnhub') {
      if (!apiKey?.trim()) return { ok: false, latencyMs: 0, detail: 'API Key em falta' };
      const resp = await fetchWithTimeout(
        `https://finnhub.io/api/v1/quote?symbol=AAPL&token=${encodeURIComponent(apiKey.trim())}`,
        6000
      );
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const d = (await resp.json()) as { c?: number; error?: string };
      if (!d.c || d.error) throw new Error(d.error || 'Chave inválida');
      return {
        ok: true,
        latencyMs: Math.round(performance.now() - start),
        detail: `AAPL = $${d.c.toFixed(2)}`,
      };
    }

    if (provider === 'twelvedata') {
      if (!apiKey?.trim()) return { ok: false, latencyMs: 0, detail: 'API Key em falta' };
      const resp = await fetchWithTimeout(
        `https://api.twelvedata.com/price?symbol=AAPL&apikey=${encodeURIComponent(apiKey.trim())}`,
        6000
      );
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const d = (await resp.json()) as { price?: string; message?: string };
      if (!d.price) throw new Error(d.message || 'Chave inválida');
      return {
        ok: true,
        latencyMs: Math.round(performance.now() - start),
        detail: `AAPL = $${Number(d.price).toFixed(2)}`,
      };
    }

    if (provider === 'alphavantage') {
      if (!apiKey?.trim()) return { ok: false, latencyMs: 0, detail: 'API Key em falta' };
      const resp = await fetchWithTimeout(
        `https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=AAPL&apikey=${encodeURIComponent(
          apiKey.trim()
        )}`,
        6500
      );
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const d = (await resp.json()) as {
        'Global Quote'?: { '05. price'?: string };
        Information?: string;
        Note?: string;
      };
      const price = d['Global Quote']?.['05. price'];
      if (!price) throw new Error(d.Information || d.Note || 'Limite/Chave inválida');
      return {
        ok: true,
        latencyMs: Math.round(performance.now() - start),
        detail: `AAPL = $${Number(price).toFixed(2)}`,
      };
    }

    return { ok: false, latencyMs: 0, detail: 'Provider desconhecido' };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Math.round(performance.now() - start),
      detail: err instanceof Error ? err.message : 'Erro de rede',
    };
  }
}

/**
 * Converte um montante na moeda do ativo para EUR usando a taxa USD->EUR atual.
 */
export function convertToEur(
  amount: number,
  currency: InvestmentCurrency,
  usdToEur: number
): number {
  return currency === 'USD' ? amount * usdToEur : amount;
}
