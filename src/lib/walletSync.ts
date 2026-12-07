import type { InvestmentHolding } from '../types';
import { cleanBrokerTicker, inferAssetMetadata, type ParsedBrokerPosition } from './brokerCsvImport';

export type CryptoChain = 'BTC' | 'ETH' | 'SOL';

export interface OnChainWalletResult {
  chain: CryptoChain;
  address: string;
  balance: number;
  provider: string;
}

const T212_STORAGE_KEY = 'prism_t212_config_v1';

export interface Trading212Config {
  apiKey: string;
  proxyUrl: string; // Ex: https://meu-t212-proxy.user.workers.dev
}

export function readTrading212Config(): Trading212Config {
  try {
    const raw = localStorage.getItem(T212_STORAGE_KEY);
    if (!raw) return { apiKey: '', proxyUrl: '' };
    const parsed = JSON.parse(raw) as Partial<Trading212Config>;
    return {
      apiKey: String(parsed.apiKey ?? '').trim(),
      proxyUrl: String(parsed.proxyUrl ?? '').trim(),
    };
  } catch {
    return { apiKey: '', proxyUrl: '' };
  }
}

export function saveTrading212Config(cfg: Trading212Config): void {
  try {
    localStorage.setItem(
      T212_STORAGE_KEY,
      JSON.stringify({
        apiKey: cfg.apiKey.trim(),
        proxyUrl: cfg.proxyUrl.trim().replace(/\/+$/, ''),
      })
    );
  } catch {
    // ignore
  }
}

async function fetchWithTimeout(
  url: string,
  init?: RequestInit,
  timeoutMs = 8000
): Promise<Response> {
  const controller = new AbortController();
  const id = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(id);
  }
}

/**
 * Lê o saldo público on-chain de uma carteira Bitcoin, Ethereum ou Solana
 * diretamente do browser — 0 chaves privadas, 0 API keys, 100% Read-Only.
 */
export async function fetchOnChainWalletBalance(
  chain: CryptoChain,
  rawAddress: string
): Promise<OnChainWalletResult> {
  const address = rawAddress.trim();
  if (!address) throw new Error('Endereço de carteira inválido.');

  if (chain === 'BTC') {
    const resp = await fetchWithTimeout(
      `https://blockstream.info/api/address/${encodeURIComponent(address)}`
    );
    if (!resp.ok) throw new Error('Endereço Bitcoin inválido ou API indisponível.');
    const data = (await resp.json()) as {
      chain_stats?: { funded_txo_sum?: number; spent_txo_sum?: number };
      mempool_stats?: { funded_txo_sum?: number; spent_txo_sum?: number };
    };
    const confirmedSats =
      (data.chain_stats?.funded_txo_sum ?? 0) - (data.chain_stats?.spent_txo_sum ?? 0);
    const mempoolSats =
      (data.mempool_stats?.funded_txo_sum ?? 0) - (data.mempool_stats?.spent_txo_sum ?? 0);
    const btc = Math.max(0, (confirmedSats + mempoolSats) / 1e8);
    return {
      chain: 'BTC',
      address,
      balance: Math.round(btc * 1e8) / 1e8,
      provider: 'Blockstream API',
    };
  }

  if (chain === 'ETH') {
    if (!/^0x[a-fA-F0-9]{40}$/.test(address)) {
      throw new Error('Endereço Ethereum deve começar por 0x e ter 42 caracteres.');
    }
    const resp = await fetchWithTimeout('https://ethereum-rpc.publicnode.com', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'eth_getBalance',
        params: [address, 'latest'],
      }),
    });
    if (!resp.ok) throw new Error('RPC Ethereum indisponível.');
    const data = (await resp.json()) as { result?: string; error?: { message?: string } };
    if (data.error || !data.result) {
      throw new Error(data.error?.message || 'Não foi possível ler o saldo ETH.');
    }
    const wei = BigInt(data.result);
    const eth = Number(wei) / 1e18;
    return {
      chain: 'ETH',
      address,
      balance: Math.round(eth * 1e6) / 1e6,
      provider: 'Ethereum PublicNode RPC',
    };
  }

  // SOL
  const resp = await fetchWithTimeout('https://api.mainnet-beta.solana.com', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'getBalance',
      params: [address],
    }),
  });
  if (!resp.ok) throw new Error('RPC Solana indisponível.');
  const data = (await resp.json()) as {
    result?: { value?: number };
    error?: { message?: string };
  };
  if (data.error || typeof data.result?.value !== 'number') {
    throw new Error(data.error?.message || 'Endereço Solana inválido.');
  }
  const sol = data.result.value / 1e9;
  return {
    chain: 'SOL',
    address,
    balance: Math.round(sol * 1e6) / 1e6,
    provider: 'Solana Mainnet RPC',
  };
}

interface Trading212PositionRaw {
  ticker: string;
  quantity: number;
  averagePrice: number;
  currentPrice: number;
  ppl?: number;
}

/**
 * Sincroniza posições abertas diretamente da API oficial Read-Only da Trading 212
 * através do proxy CORS pessoal (ex: Cloudflare Worker grátis do utilizador).
 */
export async function fetchTrading212Portfolio(
  config: Trading212Config,
  existingHoldings: InvestmentHolding[]
): Promise<ParsedBrokerPosition[]> {
  const apiKey = config.apiKey.trim();
  const proxy = config.proxyUrl.trim().replace(/\/+$/, '');
  if (!apiKey) throw new Error('Insere a tua API Key Read-Only da Trading 212.');

  const endpoint = proxy
    ? `${proxy}/api/v0/equity/portfolio`
    : 'https://live.trading212.com/api/v0/equity/portfolio';

  const resp = await fetchWithTimeout(
    endpoint,
    {
      method: 'GET',
      headers: {
        Authorization: apiKey,
      },
    },
    10000
  );

  if (resp.status === 401 || resp.status === 403) {
    throw new Error('API Key Trading 212 inválida ou sem permissão Read-Only de Portfolio.');
  }
  if (!resp.ok) {
    throw new Error(`Erro Trading 212 (HTTP ${resp.status}).`);
  }

  const list = (await resp.json()) as Trading212PositionRaw[];
  if (!Array.isArray(list)) {
    throw new Error('Resposta inesperada da API Trading 212.');
  }

  const existingBySym = new Map(existingHoldings.map((h) => [h.symbol.toUpperCase(), h]));

  return list
    .filter((p) => p && p.quantity > 0)
    .map((p, idx) => {
      const clean = cleanBrokerTicker(p.ticker);
      const isUs = p.ticker.toUpperCase().includes('_US_');
      const meta = inferAssetMetadata(p.ticker, clean, isUs ? 'USD' : 'EUR', idx);
      const match = existingBySym.get(meta.symbol.toUpperCase());

      return {
        id: `t212-${meta.symbol}-${idx}`,
        symbol: meta.symbol,
        tradingViewSymbol: match?.tradingViewSymbol || meta.tradingViewSymbol,
        name: match?.name || meta.name,
        assetType: match?.assetType || meta.assetType,
        quantity: Math.round(Number(p.quantity) * 1e6) / 1e6,
        avgBuyPrice: Math.round(Number(p.averagePrice) * 1e4) / 1e4,
        currentPrice: Math.round(Number(p.currentPrice) * 1e4) / 1e4,
        currency: meta.currency,
        broker: 'Trading 212',
        color: match?.color || meta.color,
        selected: true,
        existingId: match?.id,
      };
    });
}

export const CLOUDFLARE_WORKER_SNIPPET = `export default {
  async fetch(request) {
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, OPTIONS',
          'Access-Control-Allow-Headers': 'Authorization',
        },
      });
    }
    const url = new URL(request.url);
    const upstream = await fetch('https://live.trading212.com' + url.pathname, {
      headers: { Authorization: request.headers.get('Authorization') || '' },
    });
    const body = await upstream.text();
    return new Response(body, {
      status: upstream.status,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
    });
  },
};`;
