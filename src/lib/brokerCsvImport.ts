import type { InvestmentAssetType, InvestmentCurrency, InvestmentHolding } from '../types';
import { POPULAR_ASSET_PRESETS } from './marketData';

export interface ParsedBrokerPosition {
  id: string;
  symbol: string;
  tradingViewSymbol: string;
  name: string;
  assetType: InvestmentAssetType;
  quantity: number;
  avgBuyPrice: number;
  currentPrice: number;
  currency: InvestmentCurrency;
  broker: string;
  color: string;
  selected: boolean;
  existingId?: string; // Se já existe na carteira, permite atualizar em vez de duplicar
}

export interface BrokerCsvParseResult {
  detectedBroker: string;
  positions: ParsedBrokerPosition[];
  skippedRows: number;
}

const PRESET_BY_SYMBOL = new Map(
  POPULAR_ASSET_PRESETS.map((p) => [p.symbol.toUpperCase(), p])
);

const PALETTE = [
  '#0071E3',
  '#6366F1',
  '#10B981',
  '#F59E0B',
  '#8B5CF6',
  '#0EA5E9',
  '#EC4899',
  '#14B8A6',
];

function norm(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function detectDelimiter(lines: string[]): string {
  const counts: Record<string, number> = { ';': 0, ',': 0, '\t': 0 };
  for (const line of lines.slice(0, 10)) {
    counts[';'] += (line.match(/;/g) || []).length;
    counts[','] += (line.match(/,/g) || []).length;
    counts['\t'] += (line.match(/\t/g) || []).length;
  }
  if (counts[';'] >= counts[','] && counts[';'] >= counts['\t'] && counts[';'] > 0) return ';';
  if (counts['\t'] > counts[','] && counts['\t'] > 0) return '\t';
  return ',';
}

function parseNum(raw: string | undefined): number {
  if (!raw) return NaN;
  let s = raw.replace(/[€$£\s\u00A0%]/g, '').trim();
  if (!s || s === '-' || s === '--') return NaN;
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  if (lastComma > lastDot) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (lastDot > lastComma) {
    s = s.replace(/,/g, '');
  } else if (lastComma !== -1) {
    s = s.replace(',', '.');
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

/**
 * Limpa tickers de corretoras (ex: "AAPL_US_EQ" -> "AAPL", "VWCE.DE" -> "VWCE", "BTC-EUR" -> "BTC")
 */
export function cleanBrokerTicker(raw: string): string {
  let sym = raw.trim().toUpperCase();
  sym = sym.replace(/_US_EQ$|_EQ$|_L_EQ$|_DE_EQ$|_NL_EQ$/i, '');
  if (sym.includes('.')) {
    const [base] = sym.split('.');
    if (base.length >= 2) sym = base;
  }
  if (sym.includes('-')) {
    const [base] = sym.split('-');
    if (base.length >= 2) sym = base;
  }
  return sym.replace(/[^A-Z0-9]/g, '').slice(0, 16);
}

export function inferAssetMetadata(
  rawSymbol: string,
  rawName: string,
  currencyHint: InvestmentCurrency,
  index = 0
): {
  symbol: string;
  tradingViewSymbol: string;
  name: string;
  assetType: InvestmentAssetType;
  currency: InvestmentCurrency;
  color: string;
} {
  const symbol = cleanBrokerTicker(rawSymbol) || 'ASSET';
  const preset = PRESET_BY_SYMBOL.get(symbol);
  if (preset) {
    return {
      symbol: preset.symbol,
      tradingViewSymbol: preset.tradingViewSymbol,
      name: rawName.trim() || preset.name,
      assetType: preset.assetType,
      currency: currencyHint || preset.currency,
      color: preset.color,
    };
  }

  const lowerName = norm(rawName);
  const isCrypto = ['BTC', 'ETH', 'SOL', 'XRP', 'ADA', 'BNB', 'DOGE', 'DOT', 'LINK', 'AVAX', 'LTC', 'SUI'].includes(
    symbol
  );
  const isEtf =
    lowerName.includes('etf') ||
    lowerName.includes('ishares') ||
    lowerName.includes('vanguard') ||
    lowerName.includes('amundi') ||
    lowerName.includes('spdr') ||
    lowerName.includes('xtrackers') ||
    lowerName.includes('invesco') ||
    ['VWCE', 'SXR8', 'IWDA', 'EUNL', 'CSPX', 'VUAA', 'QDVE', 'SPY', 'QQQ', 'VOO'].includes(symbol);

  const assetType: InvestmentAssetType = isCrypto ? 'crypto' : isEtf ? 'etf' : 'stock';
  const tradingViewSymbol = isCrypto
    ? `BINANCE:${symbol}EUR`
    : rawSymbol.toUpperCase().endsWith('.DE')
    ? `XETR:${symbol}`
    : rawSymbol.toUpperCase().endsWith('.AS') || rawSymbol.toUpperCase().endsWith('.LS')
    ? `EURONEXT:${symbol}`
    : isEtf && currencyHint === 'EUR'
    ? `XETR:${symbol}`
    : `NASDAQ:${symbol}`;

  return {
    symbol,
    tradingViewSymbol,
    name: rawName.trim() || symbol,
    assetType,
    currency: currencyHint,
    color: PALETTE[index % PALETTE.length],
  };
}

/**
 * Faz parse inteligente de ficheiros CSV exportados de:
 * - Trading 212 (History CSV: Action, Ticker, Name, No. of shares, Price / share, Currency)
 * - DEGIRO (Portfolio CSV: Product, Symbol/ISIN, Amount, Closing, Value in EUR)
 * - XTB (Open Positions CSV: Symbol, Volume, Open price, Market price)
 * - Revolut (Trading CSV: Ticker, Type, Quantity, Price per share, Currency)
 * - Trade Republic / IBKR / Genérico (Symbol, Name, Quantity, AvgPrice, CurrentPrice, Currency, Broker)
 */
export function parseBrokerPortfolioCsv(
  csvText: string,
  existingHoldings: InvestmentHolding[]
): BrokerCsvParseResult {
  const cleanText = csvText.replace(/^\uFEFF/, '');
  const rawLines = cleanText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (rawLines.length < 2) {
    return { detectedBroker: 'Desconhecido', positions: [], skippedRows: 0 };
  }

  const delimiter = detectDelimiter(rawLines);
  // Procura a linha de cabeçalho (alguns CSVs da XTB/DEGIRO têm 1-3 linhas de título antes do header)
  let headerIdx = 0;
  for (let i = 0; i < Math.min(6, rawLines.length); i++) {
    const cols = splitCsvLine(rawLines[i], delimiter).map(norm);
    const hasSymbolCol = cols.some((c) =>
      ['ticker', 'symbol', 'simbolo', 'symbol/isin', 'product', 'produto', 'ativo'].some((k) =>
        c.includes(k)
      )
    );
    const hasQtyCol = cols.some((c) =>
      ['shares', 'quantity', 'quantidade', 'amount', 'volume', 'unidades', 'qty'].some((k) =>
        c.includes(k)
      )
    );
    if (hasSymbolCol && hasQtyCol) {
      headerIdx = i;
      break;
    }
  }

  const headers = splitCsvLine(rawLines[headerIdx], delimiter).map(norm);
  const findCol = (candidates: string[]): number =>
    headers.findIndex((h) => candidates.some((c) => h === c || h.includes(c)));

  const actionIdx = findCol(['action', 'type', 'tipo', 'operacao']);
  const tickerIdx = findCol(['ticker', 'symbol', 'simbolo', 'symbol/isin', 'isin']);
  const nameIdx = findCol(['name', 'nome', 'product', 'produto', 'description', 'instrument']);
  const qtyIdx = findCol([
    'no. of shares',
    'quantity',
    'quantidade',
    'volume',
    'amount',
    'unidades',
    'qty',
  ]);
  const priceIdx = findCol([
    'price / share',
    'price per share',
    'open price',
    'avgprice',
    'avg buy',
    'preco medio',
    'closing',
    'price',
    'preco',
  ]);
  const curPriceIdx = findCol(['market price', 'currentprice', 'current price', 'closing', 'preco atual']);
  const currIdx = findCol(['currency (price / share)', 'currency', 'moeda']);
  const brokerIdx = findCol(['broker', 'corretora', 'exchange']);

  // Detetar corretora automaticamente pelos cabeçalhos
  let detectedBroker = 'Corretora (CSV)';
  if (headers.includes('no. of shares') && headers.includes('action')) {
    detectedBroker = 'Trading 212';
  } else if (headers.some((h) => h.includes('symbol/isin')) || headers.includes('product')) {
    detectedBroker = 'DEGIRO';
  } else if (headers.includes('volume') && headers.includes('open price')) {
    detectedBroker = 'XTB';
  } else if (headers.includes('price per share') && headers.includes('type')) {
    detectedBroker = 'Revolut';
  } else if (headers.includes('avgprice') || headers.includes('broker')) {
    detectedBroker = 'Prism CSV';
  }

  const isTransactionLog =
    actionIdx !== -1 && (detectedBroker === 'Trading 212' || detectedBroker === 'Revolut');

  // Acumulador por símbolo (permite agregar histórico de compras/vendas em posições abertas)
  const agg = new Map<
    string,
    {
      rawSymbol: string;
      name: string;
      qty: number;
      totalCost: number;
      lastPrice: number;
      currency: InvestmentCurrency;
      broker: string;
    }
  >();

  let skippedRows = 0;

  for (let i = headerIdx + 1; i < rawLines.length; i++) {
    const cols = splitCsvLine(rawLines[i], delimiter);
    const rawSym = (tickerIdx !== -1 ? cols[tickerIdx] : '') || (nameIdx !== -1 ? cols[nameIdx] : '');
    const rawName = (nameIdx !== -1 ? cols[nameIdx] : '') || rawSym;
    const qty = parseNum(qtyIdx !== -1 ? cols[qtyIdx] : '');
    const buyPrice = parseNum(priceIdx !== -1 ? cols[priceIdx] : '');
    const curPrice = parseNum(curPriceIdx !== -1 ? cols[curPriceIdx] : '');
    const rawCurr = (currIdx !== -1 ? cols[currIdx] : 'EUR').toUpperCase();
    const currency: InvestmentCurrency = rawCurr.includes('USD') ? 'USD' : 'EUR';
    const rowBroker =
      (brokerIdx !== -1 && cols[brokerIdx]?.trim()) || detectedBroker;

    const cleanSym = cleanBrokerTicker(rawSym);
    if (!cleanSym || !Number.isFinite(qty) || qty <= 0) {
      skippedRows++;
      continue;
    }

    // Se for histórico de transações (Trading 212 / Revolut), filtrar compras vs vendas
    if (isTransactionLog) {
      const act = norm(cols[actionIdx] || '');
      const isBuy = act.includes('buy') || act.includes('compra');
      const isSell = act.includes('sell') || act.includes('venda');
      if (!isBuy && !isSell) {
        skippedRows++;
        continue;
      }
      const existing = agg.get(cleanSym) ?? {
        rawSymbol: rawSym,
        name: rawName,
        qty: 0,
        totalCost: 0,
        lastPrice: Number.isFinite(buyPrice) ? buyPrice : 0,
        currency,
        broker: rowBroker,
      };
      const unitP = Number.isFinite(buyPrice) ? buyPrice : existing.lastPrice;
      if (isBuy) {
        existing.qty += qty;
        existing.totalCost += qty * unitP;
        if (unitP > 0) existing.lastPrice = unitP;
      } else if (isSell && existing.qty > 0) {
        const avgBefore = existing.totalCost / existing.qty;
        existing.qty = Math.max(0, existing.qty - qty);
        existing.totalCost = existing.qty * avgBefore;
        if (unitP > 0) existing.lastPrice = unitP;
      }
      agg.set(cleanSym, existing);
    } else {
      // Snapshot direto de posições abertas (DEGIRO, XTB, Prism CSV)
      const unitBuy = Number.isFinite(buyPrice) && buyPrice >= 0 ? buyPrice : Number.isFinite(curPrice) ? curPrice : 0;
      const unitCur = Number.isFinite(curPrice) && curPrice > 0 ? curPrice : unitBuy;
      const existing = agg.get(cleanSym);
      if (existing) {
        existing.qty += qty;
        existing.totalCost += qty * unitBuy;
        if (unitCur > 0) existing.lastPrice = unitCur;
      } else {
        agg.set(cleanSym, {
          rawSymbol: rawSym,
          name: rawName,
          qty,
          totalCost: qty * unitBuy,
          lastPrice: unitCur,
          currency,
          broker: rowBroker,
        });
      }
    }
  }

  const existingBySym = new Map(existingHoldings.map((h) => [h.symbol.toUpperCase(), h]));
  const positions: ParsedBrokerPosition[] = [];
  let idx = 0;

  agg.forEach((entry) => {
    if (entry.qty <= 0.000001) return;
    const meta = inferAssetMetadata(entry.rawSymbol, entry.name, entry.currency, idx++);
    const avgBuy = entry.qty > 0 ? entry.totalCost / entry.qty : entry.lastPrice;
    const match = existingBySym.get(meta.symbol.toUpperCase());

    positions.push({
      id: `csv-${meta.symbol}-${idx}`,
      symbol: meta.symbol,
      tradingViewSymbol: match?.tradingViewSymbol || meta.tradingViewSymbol,
      name: meta.name,
      assetType: match?.assetType || meta.assetType,
      quantity: Math.round(entry.qty * 1000000) / 1000000,
      avgBuyPrice: Math.round(avgBuy * 10000) / 10000,
      currentPrice: Math.round((entry.lastPrice || avgBuy) * 10000) / 10000,
      currency: meta.currency,
      broker: entry.broker,
      color: match?.color || meta.color,
      selected: true,
      existingId: match?.id,
    });
  });

  positions.sort((a, b) => b.quantity * b.currentPrice - a.quantity * a.currentPrice);
  return { detectedBroker, positions, skippedRows };
}

/**
 * Gera e descarrega um ficheiro CSV modelo pronto a preencher no Excel/Sheets.
 */
export function downloadPortfolioCsvTemplate(): void {
  const lines = [
    'Symbol,Name,Quantity,AvgPrice,CurrentPrice,Currency,Broker',
    'VWCE,Vanguard FTSE All-World Acc,10,125.50,132.00,EUR,XTB',
    'SXR8,iShares Core S&P 500 Acc,2,560.00,598.00,EUR,DEGIRO',
    'NVDA,NVIDIA Corp.,5,115.00,138.00,USD,Trading 212',
    'BTC,Bitcoin,0.015,72000,85000,EUR,Binance',
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'prism-portfolio-template.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
