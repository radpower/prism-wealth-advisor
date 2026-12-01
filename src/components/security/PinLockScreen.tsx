import { useCallback, useEffect, useState } from 'react';
import { Delete, LockOpen, LogOut, ShieldCheck } from 'lucide-react';
import { getPinLockoutRemainingMs, removePinForUser, verifyPinForUser } from '../../lib/pinLock';
import { AppLogo } from '../ui/AppLogo';

interface PinLockScreenProps {
  uid: string;
  userName: string;
  onUnlocked: () => void;
  onForgotLogout: () => void;
}

const KEYPAD: Array<{ key: string; sub?: string }> = [
  { key: '1', sub: '' },
  { key: '2', sub: 'ABC' },
  { key: '3', sub: 'DEF' },
  { key: '4', sub: 'GHI' },
  { key: '5', sub: 'JKL' },
  { key: '6', sub: 'MNO' },
  { key: '7', sub: 'PQRS' },
  { key: '8', sub: 'TUV' },
  { key: '9', sub: 'WXYZ' },
  { key: '' },
  { key: '0', sub: '+' },
  { key: 'back' },
];

function formatLiveClock(d: Date): { time: string; date: string } {
  const time = d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
  const date = d.toLocaleDateString('pt-PT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  return { time, date: date.charAt(0).toUpperCase() + date.slice(1) };
}

export function PinLockScreen({
  uid,
  userName,
  onUnlocked,
  onForgotLogout,
}: PinLockScreenProps) {
  const [digits, setDigits] = useState('');
  const [checking, setChecking] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shake, setShake] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [lockSeconds, setLockSeconds] = useState(() =>
    Math.ceil(getPinLockoutRemainingMs(uid) / 1000)
  );

  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    if (lockSeconds <= 0) return;
    const timer = window.setInterval(() => {
      const rem = Math.ceil(getPinLockoutRemainingMs(uid) / 1000);
      setLockSeconds(rem);
      if (rem <= 0) setError(null);
    }, 500);
    return () => window.clearInterval(timer);
  }, [lockSeconds, uid]);

  const triggerShake = () => {
    setShake(true);
    window.setTimeout(() => setShake(false), 450);
  };

  const handlePress = useCallback(
    async (key: string) => {
      if (checking || lockSeconds > 0) return;

      if (key === 'back') {
        setDigits((prev) => prev.slice(0, -1));
        setError(null);
        return;
      }

      if (digits.length >= 4) return;
      const next = digits + key;
      setDigits(next);
      setError(null);

      if (next.length === 4) {
        setChecking(true);
        try {
          const res = await verifyPinForUser(uid, next);
          if (res.ok) {
            setUnlocking(true);
            window.setTimeout(() => {
              onUnlocked();
            }, 410);
          } else {
            triggerShake();
            setDigits('');
            if (res.remainingLockMs > 0) {
              const secs = Math.ceil(res.remainingLockMs / 1000);
              setLockSeconds(secs);
              setError(`Demasiadas tentativas. Aguarda ${secs}s.`);
            } else {
              setError(
                `PIN incorreto · ${res.attemptsLeft} ${
                  res.attemptsLeft === 1 ? 'tentativa restante' : 'tentativas restantes'
                }`
              );
            }
          }
        } finally {
          setChecking(false);
        }
      }
    },
    [checking, digits, lockSeconds, onUnlocked, uid]
  );

  // Suporte a teclado físico no PC
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (checking || lockSeconds > 0) return;
      if (/^\d$/.test(e.key)) {
        void handlePress(e.key);
      } else if (e.key === 'Backspace') {
        void handlePress('back');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [checking, lockSeconds, handlePress]);

  const clock = formatLiveClock(now);
  const firstName = userName.trim().split(/\s+/)[0] || userName;

  return (
    <div
      className={`fixed inset-0 z-[80] flex flex-col items-center justify-between px-6 py-8 sm:py-10 overflow-y-auto ${
        unlocking ? 'animate-pin-unlock-exit pointer-events-none' : 'animate-fade-in'
      }`}
      style={{
        background:
          'radial-gradient(80% 60% at 20% 10%, rgba(10, 132, 255, 0.28) 0%, transparent 60%), radial-gradient(70% 55% at 85% 20%, rgba(99, 102, 241, 0.24) 0%, transparent 58%), radial-gradient(65% 50% at 50% 95%, rgba(16, 185, 129, 0.16) 0%, transparent 60%), #090A0F',
      }}
    >
      {/* Topo estilo iOS Lock Screen: Hora + Data */}
      <div className="text-center select-none pt-1">
        <p className="text-[13px] font-medium text-white/60 tracking-wide">{clock.date}</p>
        <p className="text-[44px] sm:text-[52px] font-light tracking-[-0.04em] text-white/95 tabular-nums leading-none mt-1">
          {clock.time}
        </p>
      </div>

      {/* Centro: Emblema + 4 Pontos + Teclado circular de vidro */}
      <div className="w-full max-w-[320px] flex flex-col items-center my-4">
        <div
          className={`relative p-2 rounded-[24px] backdrop-blur-xl mb-4 shadow-2xl transition-all duration-300 ${
            unlocking
              ? 'bg-emerald-500/20 ring-2 ring-emerald-400/70 scale-110'
              : 'bg-white/[0.06] ring-1 ring-white/10'
          }`}
        >
          {unlocking ? (
            <div className="w-14 h-14 rounded-2xl bg-emerald-500/25 flex items-center justify-center text-emerald-300 animate-pop-check">
              <LockOpen className="w-7 h-7" strokeWidth={2.2} />
            </div>
          ) : (
            <AppLogo size="md" animated />
          )}
        </div>

        <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-white">
          {unlocking ? `Bem-vindo, ${firstName}` : `Olá, ${firstName}`}
        </h1>
        <p className="text-[13px] text-white/60 mt-0.5">
          {unlocking ? 'Desbloqueado' : 'Introduz o teu PIN de 4 dígitos'}
        </p>

        {/* 4 Pontos luminosos com animação shake em caso de erro */}
        <div
          className={`flex items-center gap-4 my-6 ${shake ? 'animate-shake' : ''}`}
          aria-live="polite"
        >
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < digits.length;
            return (
              <div
                key={idx}
                className={`w-3.5 h-3.5 rounded-full transition-all duration-150 ${
                  unlocking
                    ? 'bg-emerald-400 scale-125 shadow-[0_0_16px_rgba(52,211,153,0.95)]'
                    : error
                    ? 'bg-red-400/80 ring-2 ring-red-400/40'
                    : filled
                    ? 'bg-white scale-115 shadow-[0_0_14px_rgba(255,255,255,0.85)]'
                    : 'bg-white/12 ring-1 ring-white/30'
                }`}
              />
            );
          })}
        </div>

        {/* Estado / Erro */}
        <div className="h-6 mb-4 text-center">
          {lockSeconds > 0 ? (
            <p className="text-[12.5px] font-medium text-red-300 tabular-nums">
              Bloqueado por {lockSeconds}s...
            </p>
          ) : error ? (
            <p className="text-[12.5px] font-medium text-red-300">{error}</p>
          ) : checking ? (
            <p className="text-[12.5px] text-sky-300">A desbloquear...</p>
          ) : null}
        </div>

        {/* Teclado numérico translúcido estilo iOS 18 */}
        <div className="grid grid-cols-3 gap-x-5 gap-y-3.5 w-full max-w-[264px]">
          {KEYPAD.map((item, idx) => {
            if (item.key === '') return <div key={idx} />;
            if (item.key === 'back') {
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={checking || digits.length === 0 || lockSeconds > 0}
                  onClick={() => handlePress('back')}
                  aria-label="Apagar dígito"
                  className="h-[68px] w-[68px] mx-auto rounded-full flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 active:scale-90 disabled:opacity-25 transition-all cursor-pointer"
                >
                  <Delete className="w-6 h-6" strokeWidth={1.8} />
                </button>
              );
            }
            return (
              <button
                key={idx}
                type="button"
                disabled={checking || lockSeconds > 0}
                onClick={() => handlePress(item.key)}
                className="h-[68px] w-[68px] mx-auto rounded-full bg-white/[0.11] hover:bg-white/[0.19] active:bg-white/[0.34] active:scale-92 border border-white/[0.14] backdrop-blur-xl flex flex-col items-center justify-center text-white transition-all cursor-pointer disabled:opacity-35 select-none shadow-lg shadow-black/25"
              >
                <span className="text-[26px] font-normal leading-none tabular-nums">
                  {item.key}
                </span>
                {item.sub ? (
                  <span className="text-[9px] font-semibold tracking-[0.16em] text-white/55 mt-1 leading-none">
                    {item.sub}
                  </span>
                ) : (
                  <span className="h-[9px] mt-1" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Rodapé: Segurança + Esqueci o PIN */}
      <div className="flex flex-col items-center gap-3 pb-1">
        <button
          type="button"
          onClick={() => {
            removePinForUser(uid);
            onForgotLogout();
          }}
          className="text-[12.5px] font-medium text-white/60 hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Esqueci o PIN (terminar sessão)</span>
        </button>

        <div className="inline-flex items-center gap-1.5 text-[11px] text-white/40">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400/80" />
          <span>Radar de Contas · Encriptação AES-256</span>
        </div>
      </div>
    </div>
  );
}
