import { parseCurrencyInput } from './format';

export type SiriAction =
  | {
      kind: 'expense';
      name: string;
      amount: number | null;
      card: string;
      auto: boolean;
      note: string;
    }
  | {
      kind: 'cash';
      delta: number;
      note: string;
    }
  | {
      kind: 'task';
      title: string;
      bucket: 'today' | 'week' | 'later';
      tag: string;
    }
  | {
      kind: 'summary';
      speak: boolean;
    };

export const SIRI_TRIGGER_EVENT = 'radar:siri-trigger';

export function dispatchSiriTestAction(action: SiriAction): void {
  window.dispatchEvent(new CustomEvent<SiriAction>(SIRI_TRIGGER_EVENT, { detail: action }));
}

/**
 * Lê parâmetros de URL vindos da Siri / Apple Shortcuts:
 * - ?siri=expense&name=Uber&amount=8.50&card=Revolut&auto=1
 * - ?quick=Uber&amount=8.50  (atalho curto)
 * - ?siri=cash&delta=20
 * - ?siri=task&title=Estudar+Algoritmos&bucket=today
 * - ?siri=summary&speak=1
 */
export function parseSiriActionFromSearch(search: string): SiriAction | null {
  const params = new URLSearchParams(search);
  const mode = (params.get('siri') || '').trim().toLowerCase();
  const quickAlias = (params.get('quick') || '').trim();

  if (mode === 'expense' || quickAlias) {
    const name = (params.get('name') || quickAlias || '').trim().slice(0, 80);
    const rawAmount = params.get('amount') || params.get('valor') || '';
    const amount = rawAmount ? parseCurrencyInput(rawAmount) : null;
    const validAmount =
      amount !== null && Number.isFinite(amount) && amount > 0 && amount <= 1_000_000
        ? amount
        : null;
    const card = (params.get('card') || params.get('cartao') || '').trim().slice(0, 60);
    const auto = params.get('auto') === '1' || params.get('auto') === 'true';
    const note = (params.get('note') || params.get('nota') || '').trim().slice(0, 200);
    if (!name && !validAmount) return null;
    return {
      kind: 'expense',
      name: name || 'Gasto rápido',
      amount: validAmount,
      card,
      auto,
      note,
    };
  }

  if (mode === 'cash') {
    const rawDelta = params.get('delta') || params.get('amount') || '';
    const normalized = rawDelta.replace(',', '.').trim();
    const num = Number(normalized);
    if (!Number.isFinite(num) || num === 0 || Math.abs(num) > 1_000_000) return null;
    return {
      kind: 'cash',
      delta: Math.round(num * 100) / 100,
      note: (params.get('note') || '').trim().slice(0, 200),
    };
  }

  if (mode === 'task') {
    const title = (params.get('title') || params.get('texto') || '').trim().slice(0, 140);
    if (!title) return null;
    const rawBucket = (params.get('bucket') || 'today').trim().toLowerCase();
    const bucket: 'today' | 'week' | 'later' =
      rawBucket === 'week' ? 'week' : rawBucket === 'later' ? 'later' : 'today';
    return {
      kind: 'task',
      title,
      bucket,
      tag: (params.get('tag') || 'Pessoal').trim().slice(0, 40),
    };
  }

  if (mode === 'summary') {
    return {
      kind: 'summary',
      speak: params.get('speak') === '1',
    };
  }

  return null;
}

export function getAppBaseUrl(): string {
  if (typeof window === 'undefined') return 'https://radar-pessoal.app';
  const base = window.location.origin + window.location.pathname;
  return base.endsWith('/') ? base : `${base}/`;
}

export function speakPortuguese(text: string): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'pt-PT';
    utter.rate = 1.02;
    const voices = window.speechSynthesis.getVoices();
    const ptVoice =
      voices.find((v) => v.lang.toLowerCase() === 'pt-pt') ||
      voices.find((v) => v.lang.toLowerCase().startsWith('pt'));
    if (ptVoice) utter.voice = ptVoice;
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}
