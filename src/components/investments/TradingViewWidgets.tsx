import { memo, useEffect, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';

/**
 * Observa em tempo real a classe `.dark` no <html> para manter os widgets do
 * TradingView 100% sincronizados com o tema Claro / Escuro OLED do Prism.
 */
export function useResolvedDarkTheme(): boolean {
  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const html = document.documentElement;
    const update = () => setIsDark(html.classList.contains('dark'));
    update();
    const observer = new MutationObserver(update);
    observer.observe(html, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  return isDark;
}

function useTradingViewEmbed(
  containerRef: React.RefObject<HTMLDivElement | null>,
  scriptSrc: string,
  configJson: string
) {
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.innerHTML = '';
    const widgetDiv = document.createElement('div');
    widgetDiv.className = 'tradingview-widget-container__widget';
    widgetDiv.style.width = '100%';
    widgetDiv.style.height = '100%';
    container.appendChild(widgetDiv);

    const script = document.createElement('script');
    script.src = scriptSrc;
    script.type = 'text/javascript';
    script.async = true;
    script.innerHTML = configJson;
    container.appendChild(script);

    return () => {
      container.innerHTML = '';
    };
  }, [containerRef, scriptSrc, configJson]);
}

const TV_CONTAINER_STYLE: React.CSSProperties = {
  colorScheme: 'normal',
};

interface TickerTapeProps {
  symbols: Array<{ proName: string; title: string }>;
}

export const TradingViewTickerTape = memo(function TradingViewTickerTape({
  symbols,
}: TickerTapeProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const isDark = useResolvedDarkTheme();
  const { lang } = useApp();

  const configJson = JSON.stringify({
    symbols,
    showSymbolLogo: true,
    isTransparent: false,
    displayMode: 'regular',
    colorTheme: isDark ? 'dark' : 'light',
    locale: lang === 'pt' ? 'pt' : 'en',
  });

  useTradingViewEmbed(
    containerRef,
    'https://s3.tradingview.com/external-embedding/embed-widget-ticker-tape.js',
    configJson
  );

  return (
    <div
      ref={containerRef}
      style={TV_CONTAINER_STYLE}
      className="tradingview-widget-container w-full min-h-[46px] overflow-hidden"
    />
  );
});

interface AdvancedChartProps {
  symbol: string;
  interval?: string;
  height?: number;
}

export const TradingViewAdvancedChart = memo(function TradingViewAdvancedChart({
  symbol,
  interval = 'D',
  height = 540,
}: AdvancedChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const isDark = useResolvedDarkTheme();
  const { lang } = useApp();

  const configJson = JSON.stringify({
    autosize: true,
    symbol,
    interval,
    timezone: 'Europe/Lisbon',
    theme: isDark ? 'dark' : 'light',
    style: '1',
    locale: lang === 'pt' ? 'pt' : 'en',
    backgroundColor: isDark ? '#151519' : '#FFFFFF',
    gridColor: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)',
    allow_symbol_change: true,
    calendar: false,
    details: false,
    hide_side_toolbar: false,
    hide_top_toolbar: false,
    hide_legend: false,
    save_image: true,
    studies: ['STD;EMA'],
    support_host: 'https://www.tradingview.com',
  });

  useTradingViewEmbed(
    containerRef,
    'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js',
    configJson
  );

  return (
    <div
      ref={containerRef}
      className="tradingview-widget-container w-full rounded-2xl overflow-hidden"
      style={{ ...TV_CONTAINER_STYLE, height: `${height}px` }}
    />
  );
});

interface TechnicalAnalysisProps {
  symbol: string;
  interval?: '15m' | '1h' | '4h' | '1D' | '1W' | '1M';
  height?: number;
}

export const TradingViewTechnicalAnalysis = memo(function TradingViewTechnicalAnalysis({
  symbol,
  interval = '1D',
  height = 400,
}: TechnicalAnalysisProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const isDark = useResolvedDarkTheme();
  const { lang } = useApp();

  const configJson = JSON.stringify({
    interval,
    width: '100%',
    isTransparent: false,
    height,
    symbol,
    showIntervalTabs: true,
    displayMode: 'single',
    locale: lang === 'pt' ? 'pt' : 'en',
    colorTheme: isDark ? 'dark' : 'light',
  });

  useTradingViewEmbed(
    containerRef,
    'https://s3.tradingview.com/external-embedding/embed-widget-technical-analysis.js',
    configJson
  );

  return (
    <div
      ref={containerRef}
      className="tradingview-widget-container w-full overflow-hidden rounded-2xl"
      style={{ ...TV_CONTAINER_STYLE, minHeight: `${height}px` }}
    />
  );
});

interface SymbolInfoProps {
  symbol: string;
}

export const TradingViewSymbolInfo = memo(function TradingViewSymbolInfo({
  symbol,
}: SymbolInfoProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const isDark = useResolvedDarkTheme();
  const { lang } = useApp();

  const configJson = JSON.stringify({
    symbol,
    width: '100%',
    locale: lang === 'pt' ? 'pt' : 'en',
    colorTheme: isDark ? 'dark' : 'light',
    isTransparent: false,
  });

  useTradingViewEmbed(
    containerRef,
    'https://s3.tradingview.com/external-embedding/embed-widget-symbol-info.js',
    configJson
  );

  return (
    <div
      ref={containerRef}
      style={TV_CONTAINER_STYLE}
      className="tradingview-widget-container w-full min-h-[155px] overflow-hidden"
    />
  );
});

export const TradingViewMarketOverview = memo(function TradingViewMarketOverview() {
  const containerRef = useRef<HTMLDivElement>(null);
  const isDark = useResolvedDarkTheme();
  const { lang } = useApp();

  const configJson = JSON.stringify({
    colorTheme: isDark ? 'dark' : 'light',
    dateRange: '12M',
    showChart: true,
    locale: lang === 'pt' ? 'pt' : 'en',
    largeChartUrl: '',
    isTransparent: false,
    showSymbolLogo: true,
    showFloatingTooltip: true,
    width: '100%',
    height: 490,
    plotLineColorGrowing: 'rgba(16, 185, 129, 1)',
    plotLineColorFalling: 'rgba(239, 68, 68, 1)',
    gridLineColor: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)',
    scaleFontColor: isDark ? 'rgba(161, 161, 170, 1)' : 'rgba(110, 110, 115, 1)',
    belowLineFillColorGrowing: 'rgba(16, 185, 129, 0.12)',
    belowLineFillColorFalling: 'rgba(239, 68, 68, 0.12)',
    belowLineFillColorGrowingBottom: 'rgba(16, 185, 129, 0)',
    belowLineFillColorFallingBottom: 'rgba(239, 68, 68, 0)',
    symbolActiveColor: 'rgba(0, 113, 227, 0.15)',
    tabs: [
      {
        title: lang === 'pt' ? 'Índices & ETFs' : 'Indices & ETFs',
        symbols: [
          { s: 'FOREXCOM:SPXUSD', d: 'S&P 500' },
          { s: 'FOREXCOM:NSXUSD', d: 'NASDAQ 100' },
          { s: 'XETR:VWCE', d: 'VWCE All-World' },
          { s: 'XETR:SXR8', d: 'SXR8 S&P 500 EUR' },
          { s: 'XETR:DAX', d: 'DAX 40' },
          { s: 'AMEX:SPY', d: 'SPDR S&P 500 ETF' },
        ],
      },
      {
        title: lang === 'pt' ? 'Ações' : 'Stocks',
        symbols: [
          { s: 'NASDAQ:NVDA', d: 'NVIDIA' },
          { s: 'NASDAQ:AAPL', d: 'Apple' },
          { s: 'NASDAQ:MSFT', d: 'Microsoft' },
          { s: 'NASDAQ:AMZN', d: 'Amazon' },
          { s: 'NASDAQ:TSLA', d: 'Tesla' },
          { s: 'EURONEXT:EDP', d: 'EDP Portugal' },
        ],
      },
      {
        title: lang === 'pt' ? 'Cripto' : 'Crypto',
        symbols: [
          { s: 'BINANCE:BTCEUR', d: 'Bitcoin / EUR' },
          { s: 'BINANCE:ETHEUR', d: 'Ethereum / EUR' },
          { s: 'BINANCE:SOLEUR', d: 'Solana / EUR' },
          { s: 'BINANCE:XRPEUR', d: 'XRP / EUR' },
          { s: 'BINANCE:BNBEUR', d: 'BNB / EUR' },
        ],
      },
      {
        title: lang === 'pt' ? 'Forex & Ouro' : 'Forex & Gold',
        symbols: [
          { s: 'FX:EURUSD', d: 'EUR / USD' },
          { s: 'FX:EURGBP', d: 'EUR / GBP' },
          { s: 'TVC:GOLD', d: 'Gold (XAU)' },
          { s: 'TVC:SILVER', d: 'Silver (XAG)' },
          { s: 'TVC:UKOIL', d: 'Brent Oil' },
        ],
      },
    ],
  });

  useTradingViewEmbed(
    containerRef,
    'https://s3.tradingview.com/external-embedding/embed-widget-market-overview.js',
    configJson
  );

  return (
    <div
      ref={containerRef}
      className="tradingview-widget-container w-full overflow-hidden rounded-2xl"
      style={{ ...TV_CONTAINER_STYLE, minHeight: '490px' }}
    />
  );
});
