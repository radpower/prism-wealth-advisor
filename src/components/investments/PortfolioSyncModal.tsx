import { useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  KeyRound,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Upload,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  downloadPortfolioCsvTemplate,
  parseBrokerPortfolioCsv,
  type ParsedBrokerPosition,
} from '../../lib/brokerCsvImport';
import { formatEuro } from '../../lib/format';
import { convertToEur, fetchCryptoQuotes } from '../../lib/marketData';
import {
  CLOUDFLARE_WORKER_SNIPPET,
  fetchOnChainWalletBalance,
  fetchTrading212Portfolio,
  readTrading212Config,
  saveTrading212Config,
  type CryptoChain,
  type OnChainWalletResult,
} from '../../lib/walletSync';
import { Modal } from '../ui/Modal';

interface PortfolioSyncModalProps {
  open: boolean;
  onClose: () => void;
  usdToEur: number;
  onSynced: () => void;
}

type SyncTab = 'csv' | 'crypto' | 't212';

export function PortfolioSyncModal({
  open,
  onClose,
  usdToEur,
  onSynced,
}: PortfolioSyncModalProps) {
  const { household, investments, repo, showToast, tx } = useApp();
  const [tab, setTab] = useState<SyncTab>('csv');

  // --- TAB 1: CSV ---
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [csvBroker, setCsvBroker] = useState<string>('');
  const [csvPositions, setCsvPositions] = useState<ParsedBrokerPosition[]>([]);
  const [csvSkipped, setCsvSkipped] = useState(0);
  const [importing, setImporting] = useState(false);

  // --- TAB 2: ON-CHAIN CRYPTO ---
  const [chain, setChain] = useState<CryptoChain>('BTC');
  const [walletAddr, setWalletAddr] = useState('');
  const [checkingWallet, setCheckingWallet] = useState(false);
  const [walletResult, setWalletResult] = useState<
    (OnChainWalletResult & { priceEur?: number }) | null
  >(null);

  // --- TAB 3: TRADING 212 API ---
  const [t212Cfg, setT212Cfg] = useState(readTrading212Config);
  const [t212Loading, setT212Loading] = useState(false);
  const [t212Positions, setT212Positions] = useState<ParsedBrokerPosition[]>([]);
  const [copiedWorker, setCopiedWorker] = useState(false);

  const handleFileSelected = async (file: File | null) => {
    if (!file) return;
    try {
      const text = await file.text();
      const res = parseBrokerPortfolioCsv(text, investments);
      setCsvBroker(res.detectedBroker);
      setCsvPositions(res.positions);
      setCsvSkipped(res.skippedRows);
      if (res.positions.length === 0) {
        showToast(
          tx(
            'No open positions found in this CSV. Check the template format.',
            'Nenhuma posição encontrada neste CSV. Verifica o formato ou usa o modelo.'
          ),
          'info'
        );
      }
    } catch {
      showToast(tx('Could not read CSV file.', 'Não foi possível ler o ficheiro CSV.'), 'error');
    }
  };

  const commitPositions = async (list: ParsedBrokerPosition[], sourceLabel: string) => {
    if (!household) return;
    const selected = list.filter((p) => p.selected);
    if (selected.length === 0) {
      showToast(tx('Select at least one position.', 'Seleciona pelo menos uma posição.'), 'info');
      return;
    }

    setImporting(true);
    try {
      let created = 0;
      let updated = 0;
      for (const pos of selected) {
        await repo.saveInvestment(
          household.id,
          {
            symbol: pos.symbol,
            tradingViewSymbol: pos.tradingViewSymbol,
            name: pos.name,
            assetType: pos.assetType,
            quantity: pos.quantity,
            avgBuyPrice: pos.avgBuyPrice,
            currentPrice: pos.currentPrice,
            currency: pos.currency,
            broker: pos.broker,
            color: pos.color,
            notes: `Importado via ${sourceLabel}`,
          },
          pos.existingId
        );
        if (pos.existingId) updated++;
        else created++;
      }

      showToast(
        tx(
          `Synced ${selected.length} positions (${created} new, ${updated} updated)!`,
          `${selected.length} posições sincronizadas (${created} novas, ${updated} atualizadas)!`
        )
      );
      setCsvPositions([]);
      setT212Positions([]);
      onSynced();
      onClose();
    } catch (err) {
      console.error(err);
      showToast(tx('Error importing positions.', 'Erro ao importar posições.'), 'error');
    } finally {
      setImporting(false);
    }
  };

  const handleCheckOnChain = async () => {
    if (!walletAddr.trim()) {
      showToast(tx('Paste a public wallet address first.', 'Cola primeiro o endereço público da carteira.'), 'info');
      return;
    }
    setCheckingWallet(true);
    setWalletResult(null);
    try {
      const [bal, quotes] = await Promise.all([
        fetchOnChainWalletBalance(chain, walletAddr),
        fetchCryptoQuotes([chain], usdToEur),
      ]);
      const q = quotes.get(chain);
      setWalletResult({ ...bal, priceEur: q?.price });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : tx('Failed to read wallet.', 'Erro ao ler carteira.'),
        'error'
      );
    } finally {
      setCheckingWallet(false);
    }
  };

  const handleImportOnChain = async () => {
    if (!household || !walletResult) return;
    setImporting(true);
    try {
      const existing = investments.find(
        (h) => h.symbol.toUpperCase() === walletResult.chain && h.assetType === 'crypto'
      );
      const price = walletResult.priceEur ?? existing?.currentPrice ?? 0;
      const metaMap: Record<CryptoChain, { name: string; tv: string; color: string }> = {
        BTC: { name: 'Bitcoin', tv: 'BINANCE:BTCEUR', color: '#F59E0B' },
        ETH: { name: 'Ethereum', tv: 'BINANCE:ETHEUR', color: '#6366F1' },
        SOL: { name: 'Solana', tv: 'BINANCE:SOLEUR', color: '#8B5CF6' },
      };
      const meta = metaMap[walletResult.chain];

      await repo.saveInvestment(
        household.id,
        {
          symbol: walletResult.chain,
          tradingViewSymbol: existing?.tradingViewSymbol || meta.tv,
          name: existing?.name || meta.name,
          assetType: 'crypto',
          quantity: walletResult.balance,
          avgBuyPrice: existing?.avgBuyPrice || price,
          currentPrice: price,
          currency: 'EUR',
          broker: `Wallet ${walletResult.chain}`,
          color: existing?.color || meta.color,
          notes: `On-chain: ${walletResult.address.slice(0, 8)}...${walletResult.address.slice(-6)}`,
        },
        existing?.id
      );

      showToast(
        tx(
          `${walletResult.chain} on-chain balance synced (${walletResult.balance} ${walletResult.chain})!`,
          `Saldo on-chain de ${walletResult.chain} sincronizado (${walletResult.balance} ${walletResult.chain})!`
        )
      );
      onSynced();
      onClose();
    } catch {
      showToast(tx('Could not save wallet balance.', 'Não foi possível guardar o saldo.'), 'error');
    } finally {
      setImporting(false);
    }
  };

  const handleSyncT212 = async () => {
    saveTrading212Config(t212Cfg);
    setT212Loading(true);
    setT212Positions([]);
    try {
      const list = await fetchTrading212Portfolio(t212Cfg, investments);
      setT212Positions(list);
      if (list.length === 0) {
        showToast(tx('No open positions returned by Trading 212.', 'A Trading 212 não devolveu posições abertas.'), 'info');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      showToast(
        msg.includes('Failed to fetch') || msg.includes('NetworkError')
          ? tx(
              'CORS blocked direct browser call. Configure your free Cloudflare Worker proxy URL below.',
              'O browser bloqueou o pedido direto (CORS). Cola o URL do teu proxy grátis Cloudflare Worker abaixo.'
            )
          : msg || tx('Trading 212 sync failed.', 'Falha ao sincronizar Trading 212.'),
        'error'
      );
    } finally {
      setT212Loading(false);
    }
  };

  const handleCopyWorker = async () => {
    try {
      await navigator.clipboard.writeText(CLOUDFLARE_WORKER_SNIPPET);
      setCopiedWorker(true);
      window.setTimeout(() => setCopiedWorker(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={tx('Connect & Sync Portfolio', 'Ligar & Sincronizar Portfólio')}
      subtitle={tx(
        'Import from XTB, DEGIRO, Trading 212, Revolut, On-Chain Crypto Wallets or Read-Only APIs.',
        'Importa da XTB, DEGIRO, Trading 212, Revolut, Carteiras Cripto On-Chain ou API Read-Only.'
      )}
      maxWidthClass="sm:max-w-2xl"
    >
      <div className="space-y-4">
        {/* Tabs */}
        <div className="grid grid-cols-3 gap-1.5 surface-pill-bar p-1 rounded-2xl">
          {(
            [
              { id: 'csv' as SyncTab, label: tx('Broker CSV', 'CSV Corretora'), Icon: FileSpreadsheet },
              { id: 'crypto' as SyncTab, label: tx('Crypto Wallet', 'Wallet Cripto'), Icon: Wallet },
              { id: 't212' as SyncTab, label: 'Trading 212 API', Icon: KeyRound },
            ]
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`h-9 rounded-xl text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                tab === id
                  ? 'surface-pill-active text-[#1D1D1F]'
                  : 'text-[#6E6E73] hover:text-[#1D1D1F]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </div>

        {/* ================================================================
            TAB 1: IMPORTAÇÃO CSV DE CORRETORA
           ================================================================ */}
        {tab === 'csv' && (
          <div className="space-y-4">
            <div className="surface-panel rounded-2xl p-3.5 flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-[12.5px] font-semibold text-[#1D1D1F]">
                  {tx(
                    'Supported: Trading 212, XTB, DEGIRO, Revolut, Trade Republic & IBKR',
                    'Suportado: Trading 212, XTB, DEGIRO, Revolut, Trade Republic & IBKR'
                  )}
                </p>
                <p className="text-[11.5px] text-[#6E6E73]">
                  {tx(
                    '100% processed locally in your browser. Automatically merges with existing tickers.',
                    '100% processado no teu browser. Atualiza automaticamente posições já existentes sem duplicar.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={downloadPortfolioCsvTemplate}
                className="h-8 px-3 rounded-xl surface-elevated text-[11.5px] font-semibold text-[#0071E3] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{tx('Template', 'Modelo')}</span>
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => void handleFileSelected(e.target.files?.[0] ?? null)}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                void handleFileSelected(e.dataTransfer.files?.[0] ?? null);
              }}
              className="w-full py-7 px-4 rounded-2xl border-2 border-dashed border-black/15 dark:border-white/15 hover:border-[#0071E3] surface-tile flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Upload className="w-6 h-6 text-[#0071E3]" />
              <p className="text-[13.5px] font-semibold text-[#1D1D1F]">
                {tx('Click or drop broker .CSV statement here', 'Clica ou arrasta o extrato .CSV da corretora')}
              </p>
              <p className="text-[11.5px] text-[#86868B]">
                XTB · DEGIRO · Trading 212 · Revolut · Prism CSV
              </p>
            </button>

            {csvPositions.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-semibold text-[#1D1D1F]">
                    {tx('Detected format:', 'Formato detetado:')}{' '}
                    <span className="text-[#0071E3]">{csvBroker}</span> · {csvPositions.length}{' '}
                    {tx('positions', 'posições')}
                  </span>
                  {csvSkipped > 0 && (
                    <span className="text-[#86868B]">
                      {csvSkipped} {tx('non-trade rows skipped', 'linhas ignoradas')}
                    </span>
                  )}
                </div>

                <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
                  {csvPositions.map((pos, idx) => (
                    <label
                      key={pos.id}
                      className="surface-tile rounded-xl p-2.5 flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={pos.selected}
                          onChange={(e) =>
                            setCsvPositions((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, selected: e.target.checked } : x
                              )
                            )
                          }
                          className="accent-[#0071E3] w-4 h-4 rounded"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[13px] font-bold text-[#1D1D1F]">
                              {pos.symbol}
                            </span>
                            <span className="text-[10.5px] px-1.5 py-0.2 rounded-md surface-elevated text-[#6E6E73]">
                              {pos.broker}
                            </span>
                            {pos.existingId && (
                              <span className="text-[10px] px-1.5 py-0.2 rounded-md tint-amber font-semibold">
                                {tx('Update', 'Atualizar')}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#86868B] truncate">
                            {pos.quantity} × {pos.currency === 'USD' ? '$' : '€'}
                            {pos.avgBuyPrice}
                          </p>
                        </div>
                      </div>
                      <span className="text-[12.5px] font-bold text-[#1D1D1F] tabular-nums shrink-0">
                        {formatEuro(
                          convertToEur(pos.quantity * pos.currentPrice, pos.currency, usdToEur)
                        )}
                      </span>
                    </label>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={importing}
                  onClick={() => void commitPositions(csvPositions, csvBroker || 'CSV')}
                  className="w-full h-10 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {importing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>
                    {tx(
                      `Import ${csvPositions.filter((p) => p.selected).length} Positions`,
                      `Importar ${csvPositions.filter((p) => p.selected).length} Posições`
                    )}
                  </span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* ================================================================
            TAB 2: CARTEIRAS CRIPTO ON-CHAIN (BTC / ETH / SOL)
           ================================================================ */}
        {tab === 'crypto' && (
          <div className="space-y-4">
            <div className="surface-panel rounded-2xl p-3.5 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              <p className="text-[12px] text-[#6E6E73] leading-relaxed">
                {tx(
                  '100% Read-Only using public blockchain explorers (Blockstream, Ethereum RPC, Solana RPC). Never enter seed phrases or private keys.',
                  '100% só de leitura via redes públicas (Blockstream, Ethereum RPC, Solana RPC). Nunca introduzas chaves privadas nem seed phrases.'
                )}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'BTC' as CryptoChain, name: 'Bitcoin', color: '#F59E0B' },
                  { id: 'ETH' as CryptoChain, name: 'Ethereum', color: '#6366F1' },
                  { id: 'SOL' as CryptoChain, name: 'Solana', color: '#8B5CF6' },
                ]
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setChain(c.id);
                    setWalletResult(null);
                  }}
                  className={`p-2.5 rounded-xl text-[12.5px] font-bold flex items-center justify-center gap-2 cursor-pointer transition-all ${
                    chain === c.id
                      ? 'bg-[#0071E3] text-white shadow-xs'
                      : 'surface-tile text-[#1D1D1F]'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: chain === c.id ? '#FFFFFF' : c.color }}
                  />
                  <span>{c.name}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={walletAddr}
                onChange={(e) => setWalletAddr(e.target.value)}
                placeholder={
                  chain === 'BTC'
                    ? 'bc1q... / 1... / 3...'
                    : chain === 'ETH'
                    ? '0x...'
                    : 'Endereço público Solana...'
                }
                className="flex-1 h-10 px-3 rounded-xl surface-input text-[12.5px] font-mono"
              />
              <button
                type="button"
                disabled={checkingWallet}
                onClick={() => void handleCheckOnChain()}
                className="h-10 px-4 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shrink-0"
              >
                {checkingWallet ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>{tx('Read Balance', 'Ler Saldo')}</span>
              </button>
            </div>

            {walletResult && (
              <div className="surface-tile rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#86868B]">
                      {walletResult.provider}
                    </p>
                    <p className="font-display text-[22px] font-bold text-[#1D1D1F] tabular-nums">
                      {walletResult.balance} {walletResult.chain}
                    </p>
                  </div>
                  {walletResult.priceEur !== undefined && (
                    <div className="text-right">
                      <p className="text-[11px] text-[#86868B]">{tx('Live Value', 'Valor Atual')}</p>
                      <p className="font-display text-[18px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {formatEuro(walletResult.balance * walletResult.priceEur)}
                      </p>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  disabled={importing}
                  onClick={() => void handleImportOnChain()}
                  className="w-full h-10 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  {importing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>{tx('Sync to Portfolio', 'Sincronizar para a Carteira')}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* ================================================================
            TAB 3: TRADING 212 API DIRETA (READ-ONLY)
           ================================================================ */}
        {tab === 't212' && (
          <div className="space-y-4">
            <div className="surface-panel rounded-2xl p-3.5 space-y-1.5 text-[12px] text-[#6E6E73]">
              <p className="font-semibold text-[#1D1D1F]">
                {tx(
                  'Trading 212 Read-Only Portfolio Sync',
                  'Sincronização Direta Read-Only — Trading 212'
                )}
              </p>
              <p className="leading-relaxed">
                {tx(
                  'In Trading 212 go to Settings → API (Beta) and create a key with ONLY "Portfolio" read permission. Because browsers enforce CORS, deploy the free 15-line Cloudflare Worker below (0€/mo) and paste its URL.',
                  'Na Trading 212 vai a Definições → API (Beta) e cria uma chave só com permissão de leitura "Portfolio". Como o browser aplica CORS, cria o Cloudflare Worker gratuito abaixo (0 €/mês) e cola aqui o URL.'
                )}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-semibold text-[#6E6E73] mb-1">
                  Trading 212 API Key (Read-Only)
                </label>
                <input
                  type="password"
                  value={t212Cfg.apiKey}
                  onChange={(e) => setT212Cfg((c) => ({ ...c, apiKey: e.target.value }))}
                  placeholder="t212_readonly_key..."
                  className="w-full h-9 px-3 rounded-xl surface-input text-[12.5px] font-mono"
                />
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-[#6E6E73] mb-1">
                  {tx('Cloudflare Worker Proxy URL', 'URL do Proxy Cloudflare Worker')}
                </label>
                <input
                  type="url"
                  value={t212Cfg.proxyUrl}
                  onChange={(e) => setT212Cfg((c) => ({ ...c, proxyUrl: e.target.value }))}
                  placeholder="https://prism-t212.teu-user.workers.dev"
                  className="w-full h-9 px-3 rounded-xl surface-input text-[12.5px] font-mono"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={t212Loading}
              onClick={() => void handleSyncT212()}
              className="w-full h-10 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {t212Loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
              <span>{tx('Fetch Trading 212 Portfolio', 'Carregar Posições da Trading 212')}</span>
            </button>

            {t212Positions.length > 0 && (
              <div className="space-y-2.5">
                <div className="max-h-48 overflow-y-auto space-y-1.5">
                  {t212Positions.map((pos) => (
                    <div
                      key={pos.id}
                      className="surface-tile rounded-xl p-2.5 flex items-center justify-between text-[12.5px]"
                    >
                      <span className="font-bold text-[#1D1D1F]">
                        {pos.symbol} · {pos.quantity} un.
                      </span>
                      <span className="font-semibold text-[#1D1D1F] tabular-nums">
                        {formatEuro(
                          convertToEur(pos.quantity * pos.currentPrice, pos.currency, usdToEur)
                        )}
                      </span>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={importing}
                  onClick={() => void commitPositions(t212Positions, 'Trading 212 API')}
                  className="w-full h-10 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-semibold cursor-pointer"
                >
                  {tx(
                    `Sync ${t212Positions.length} Positions to Prism`,
                    `Sincronizar ${t212Positions.length} Posições para o Prism`
                  )}
                </button>
              </div>
            )}

            {/* Snippet copiável do Cloudflare Worker */}
            <details className="surface-panel rounded-2xl p-3">
              <summary className="text-[12px] font-semibold text-[#1D1D1F] cursor-pointer flex items-center justify-between">
                <span>
                  {tx(
                    'Free 0€/mo Cloudflare Worker CORS Proxy Code (click to view)',
                    'Código do Proxy Cloudflare Worker Grátis 0 €/mês (clica para ver)'
                  )}
                </span>
              </summary>
              <div className="mt-2.5 space-y-2">
                <pre className="text-[10.5px] font-mono p-3 rounded-xl bg-black/80 text-emerald-300 overflow-x-auto leading-relaxed">
                  {CLOUDFLARE_WORKER_SNIPPET}
                </pre>
                <button
                  type="button"
                  onClick={() => void handleCopyWorker()}
                  className="h-8 px-3 rounded-lg surface-elevated text-[11.5px] font-semibold text-[#1D1D1F] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedWorker ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedWorker ? tx('Copied!', 'Copiado!') : tx('Copy Worker Code', 'Copiar Código')}</span>
                </button>
              </div>
            </details>
          </div>
        )}
      </div>
    </Modal>
  );
}
