import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Loader2,
  PlugZap,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  readMarketApiKeys,
  saveMarketApiKeys,
  testMarketProvider,
  type MarketApiKeys,
  type MarketProviderId,
} from '../../lib/marketData';
import { Modal } from '../ui/Modal';

interface MarketApiConnectionsModalProps {
  open: boolean;
  onClose: () => void;
  onKeysSaved: () => void;
}

interface TestState {
  loading: boolean;
  ok?: boolean;
  latencyMs?: number;
  detail?: string;
}

export function MarketApiConnectionsModal({
  open,
  onClose,
  onKeysSaved,
}: MarketApiConnectionsModalProps) {
  const { tx, showToast } = useApp();
  const [keys, setKeys] = useState<MarketApiKeys>(readMarketApiKeys);
  const [tests, setTests] = useState<Partial<Record<MarketProviderId, TestState>>>({});

  useEffect(() => {
    if (open) {
      setKeys(readMarketApiKeys());
    }
  }, [open]);

  const runTest = async (provider: MarketProviderId, apiKey?: string) => {
    setTests((prev) => ({ ...prev, [provider]: { loading: true } }));
    const res = await testMarketProvider(provider, apiKey);
    setTests((prev) => ({
      ...prev,
      [provider]: {
        loading: false,
        ok: res.ok,
        latencyMs: res.latencyMs,
        detail: res.detail,
      },
    }));
  };

  const handleSave = () => {
    saveMarketApiKeys(keys);
    showToast(
      tx(
        'API connections saved locally on this device.',
        'Ligações API guardadas localmente neste dispositivo.'
      )
    );
    onKeysSaved();
    onClose();
  };

  const renderTestStatus = (provider: MarketProviderId) => {
    const t = tests[provider];
    if (!t) return null;
    if (t.loading) {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] text-[#86868B]">
          <Loader2 className="w-3 h-3 animate-spin" />
          <span>{tx('Testing...', 'A testar...')}</span>
        </span>
      );
    }
    return (
      <span
        className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
          t.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500'
        }`}
      >
        {t.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
        <span>{t.detail}</span>
        {t.ok && t.latencyMs !== undefined && (
          <span className="opacity-70 tabular-nums">({t.latencyMs}ms)</span>
        )}
      </span>
    );
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={tx('Market & Trading API Connections', 'Ligações API de Mercado & Trading')}
      subtitle={tx(
        'Real-time public feeds work out of the box. Add optional free keys for live Stocks & ETFs.',
        'Os feeds públicos funcionam logo de imediato. Adiciona chaves grátis opcionais para Ações & ETFs ao vivo.'
      )}
      maxWidthClass="sm:max-w-2xl"
    >
      <div className="space-y-5">
        {/* Aviso de Privacidade */}
        <div className="surface-panel rounded-2xl p-3.5 flex items-start gap-3">
          <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
          <p className="text-[12px] text-[#6E6E73] leading-relaxed">
            {tx(
              'Your API keys are stored strictly in this browser’s local storage and are never uploaded to Firebase or any third-party server.',
              'As tuas chaves API ficam guardadas exclusivamente no armazenamento local deste browser e nunca são enviadas para o Firebase.'
            )}
          </p>
        </div>

        {/* 1. Feeds Públicos Ativos (0€ / Sem API Key) */}
        <section className="space-y-2.5">
          <h3 className="text-[12px] font-bold uppercase tracking-wider text-[#86868B]">
            {tx('Built-in Live Feeds (Zero Config)', 'Feeds Públicos Ativos (Sem Chave)')}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {(
              [
                {
                  id: 'binance' as MarketProviderId,
                  name: 'Binance Public REST',
                  desc: tx('Real-time Crypto EUR/USDT 24h', 'Cripto em tempo real EUR/USDT 24h'),
                },
                {
                  id: 'coingecko' as MarketProviderId,
                  name: 'CoinGecko Public API',
                  desc: tx('Automatic Crypto EUR fallback', 'Fallback automático de Cripto EUR'),
                },
                {
                  id: 'frankfurter' as MarketProviderId,
                  name: 'ECB / Frankfurter FX',
                  desc: tx('Official USD → EUR exchange rate', 'Taxa oficial BCE USD → EUR'),
                },
                {
                  id: 'feargreed' as MarketProviderId,
                  name: 'Alternative.me Sentiment',
                  desc: tx('Live Fear & Greed Index (0–100)', 'Índice Fear & Greed ao vivo (0–100)'),
                },
              ]
            ).map((feed) => (
              <div
                key={feed.id}
                className="surface-tile rounded-2xl p-3 flex flex-col justify-between gap-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      <p className="text-[13px] font-bold text-[#1D1D1F]">{feed.name}</p>
                    </div>
                    <p className="text-[11.5px] text-[#6E6E73] mt-0.5">{feed.desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => runTest(feed.id)}
                    className="h-7 px-2.5 rounded-lg surface-elevated text-[11px] font-semibold text-[#1D1D1F] hover:text-[#0071E3] cursor-pointer shrink-0"
                  >
                    {tx('Test', 'Testar')}
                  </button>
                </div>
                {tests[feed.id] && <div className="pt-1">{renderTestStatus(feed.id)}</div>}
              </div>
            ))}
          </div>
        </section>

        {/* 2. APIs Opcionais de Ações & ETFs */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[12px] font-bold uppercase tracking-wider text-[#86868B] flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5" />
              <span>{tx('Stocks & ETFs Live APIs (Free Tier)', 'APIs de Ações & ETFs (Plano Grátis)')}</span>
            </h3>
          </div>

          {/* Finnhub */}
          <div className="surface-panel rounded-2xl p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[13.5px] font-bold text-[#1D1D1F]">Finnhub.io</p>
                <p className="text-[11.5px] text-[#6E6E73]">
                  {tx(
                    'Real-time US Stocks & ETFs (AAPL, NVDA, MSFT, SPY) · 60 req/min free',
                    'Ações & ETFs EUA em tempo real (AAPL, NVDA, MSFT, SPY) · 60 req/min grátis'
                  )}
                </p>
              </div>
              <a
                href="https://finnhub.io/register"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11.5px] font-semibold text-[#0071E3] hover:underline inline-flex items-center gap-1 shrink-0"
              >
                <span>{tx('Get free key', 'Obter chave')}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="password"
                value={keys.finnhubKey}
                onChange={(e) => setKeys((k) => ({ ...k, finnhubKey: e.target.value }))}
                placeholder="finnhub_api_key..."
                autoComplete="off"
                className="flex-1 h-9 px-3 rounded-xl surface-input text-[12.5px] font-mono"
              />
              <button
                type="button"
                onClick={() => runTest('finnhub', keys.finnhubKey)}
                className="h-9 px-3 rounded-xl surface-elevated text-[12px] font-semibold text-[#1D1D1F] hover:text-[#0071E3] cursor-pointer shrink-0"
              >
                {tx('Test', 'Testar')}
              </button>
            </div>
            {tests.finnhub && <div>{renderTestStatus('finnhub')}</div>}
          </div>

          {/* Twelve Data */}
          <div className="surface-panel rounded-2xl p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[13.5px] font-bold text-[#1D1D1F]">Twelve Data</p>
                <p className="text-[11.5px] text-[#6E6E73]">
                  {tx(
                    'European ETFs (VWCE, SXR8, IWDA on XETRA/Euronext) + US Stocks · 800 req/day free',
                    'ETFs Europeus (VWCE, SXR8, IWDA na XETRA/Euronext) + Ações EUA · 800 req/dia grátis'
                  )}
                </p>
              </div>
              <a
                href="https://twelvedata.com/pricing"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11.5px] font-semibold text-[#0071E3] hover:underline inline-flex items-center gap-1 shrink-0"
              >
                <span>{tx('Get free key', 'Obter chave')}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="password"
                value={keys.twelveDataKey}
                onChange={(e) => setKeys((k) => ({ ...k, twelveDataKey: e.target.value }))}
                placeholder="twelvedata_api_key..."
                autoComplete="off"
                className="flex-1 h-9 px-3 rounded-xl surface-input text-[12.5px] font-mono"
              />
              <button
                type="button"
                onClick={() => runTest('twelvedata', keys.twelveDataKey)}
                className="h-9 px-3 rounded-xl surface-elevated text-[12px] font-semibold text-[#1D1D1F] hover:text-[#0071E3] cursor-pointer shrink-0"
              >
                {tx('Test', 'Testar')}
              </button>
            </div>
            {tests.twelvedata && <div>{renderTestStatus('twelvedata')}</div>}
          </div>

          {/* Alpha Vantage */}
          <div className="surface-panel rounded-2xl p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[13.5px] font-bold text-[#1D1D1F]">Alpha Vantage</p>
                <p className="text-[11.5px] text-[#6E6E73]">
                  {tx(
                    'Global stocks fallback & daily fundamentals · 25 req/day free',
                    'Fallback global de ações e fecho diário · 25 req/dia grátis'
                  )}
                </p>
              </div>
              <a
                href="https://www.alphavantage.co/support/#api-key"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11.5px] font-semibold text-[#0071E3] hover:underline inline-flex items-center gap-1 shrink-0"
              >
                <span>{tx('Get free key', 'Obter chave')}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="password"
                value={keys.alphaVantageKey}
                onChange={(e) => setKeys((k) => ({ ...k, alphaVantageKey: e.target.value }))}
                placeholder="alphavantage_api_key..."
                autoComplete="off"
                className="flex-1 h-9 px-3 rounded-xl surface-input text-[12.5px] font-mono"
              />
              <button
                type="button"
                onClick={() => runTest('alphavantage', keys.alphaVantageKey)}
                className="h-9 px-3 rounded-xl surface-elevated text-[12px] font-semibold text-[#1D1D1F] hover:text-[#0071E3] cursor-pointer shrink-0"
              >
                {tx('Test', 'Testar')}
              </button>
            </div>
            {tests.alphavantage && <div>{renderTestStatus('alphavantage')}</div>}
          </div>
        </section>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-black/[0.06] dark:border-white/[0.08]">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-4 rounded-xl surface-tile text-[13px] font-semibold text-[#6E6E73] cursor-pointer"
          >
            {tx('Close', 'Fechar')}
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="h-10 px-5 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 shadow-sm shadow-[#0071E3]/25 cursor-pointer"
          >
            <PlugZap className="w-4 h-4" />
            <span>{tx('Save & Sync Quotes', 'Guardar & Sincronizar')}</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
