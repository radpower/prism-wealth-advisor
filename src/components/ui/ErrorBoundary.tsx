import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw, RotateCcw } from 'lucide-react';
import { clearOutdatedAppCaches, isChunkLoadError } from '../../lib/lazyWithRetry';

interface ErrorBoundaryProps {
  children: ReactNode;
  resetKey?: string;
  scopeLabel?: string;
  fullScreen?: boolean;
}

interface ErrorBoundaryState {
  error: Error | null;
  reloading: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    error: null,
    reloading: false,
  };

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[Radar ErrorBoundary]', this.props.scopeLabel ?? 'app', error, info);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null, reloading: false });
    }
  }

  private handleReset = () => {
    this.setState({ error: null, reloading: false });
  };

  private handleHardReload = async () => {
    this.setState({ reloading: true });
    await clearOutdatedAppCaches();
    window.location.reload();
  };

  render() {
    const { error, reloading } = this.state;
    if (!error) return this.props.children;

    const chunkError = isChunkLoadError(error);
    const label = this.props.scopeLabel;

    const card = (
      <div className="apple-card rounded-[26px] p-6 sm:p-7 max-w-md w-full mx-auto text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center bg-amber-500/15 text-amber-500">
          <AlertTriangle className="w-6 h-6" />
        </div>

        <div className="space-y-1.5">
          <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[#1D1D1F]">
            {chunkError
              ? 'Nova versão do Radar pronta'
              : label
              ? `Ups — erro em ${label}`
              : 'Ups — esta vista precisa de atualizar'}
          </h2>
          <p className="text-[13px] text-[#6E6E73] leading-relaxed">
            {chunkError
              ? 'A app foi atualizada recentemente e o telemóvel ainda tinha ficheiros antigos em cache. Toca em Atualizar para carregar a versão mais recente.'
              : 'Algo correu mal ao abrir esta secção. Podes tentar novamente ou atualizar a app.'}
          </p>
        </div>

        {!chunkError && error.message && (
          <p className="text-[11px] font-mono text-[#86868B] surface-tile rounded-xl px-3 py-2 break-words text-left">
            {error.message}
          </p>
        )}

        <div className="flex items-center justify-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={this.handleHardReload}
            disabled={reloading}
            className="px-4 py-2.5 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[13.5px] font-medium inline-flex items-center gap-2 transition-all active:scale-95 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${reloading ? 'animate-spin' : ''}`} />
            <span>{reloading ? 'A atualizar...' : 'Atualizar agora'}</span>
          </button>

          {!chunkError && (
            <button
              type="button"
              onClick={this.handleReset}
              className="px-4 py-2.5 rounded-xl surface-tile text-[#1D1D1F] text-[13.5px] font-medium inline-flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Tentar novamente</span>
            </button>
          )}
        </div>
      </div>
    );

    if (this.props.fullScreen) {
      return (
        <div className="min-h-dvh flex items-center justify-center p-4">
          {card}
        </div>
      );
    }

    return <div className="py-4">{card}</div>;
  }
}
