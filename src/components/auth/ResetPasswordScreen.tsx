import React, { useEffect, useState } from 'react';
import { confirmPasswordReset, verifyPasswordResetCode } from 'firebase/auth';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { auth } from '../../lib/firebase';
import { AppLogo } from '../ui/AppLogo';

interface ResetPasswordScreenProps {
  oobCode: string;
  onDone: () => void;
}

function getPasswordStrength(pw: string): { score: number; label: string; color: string } {
  if (!pw) return { score: 0, label: '', color: 'transparent' };
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;

  if (score <= 1) return { score: 1, label: 'Fraca', color: '#EF4444' };
  if (score === 2) return { score: 2, label: 'Média', color: '#F59E0B' };
  if (score === 3) return { score: 3, label: 'Boa', color: '#0A84FF' };
  return { score: 4, label: 'Muito forte', color: '#10B981' };
}

export function ResetPasswordScreen({ oobCode, onDone }: ResetPasswordScreenProps) {
  const [status, setStatus] = useState<'verifying' | 'ready' | 'success' | 'invalid'>('verifying');
  const [accountEmail, setAccountEmail] = useState<string>('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!auth || !oobCode) {
        setStatus('invalid');
        return;
      }
      try {
        const email = await verifyPasswordResetCode(auth, oobCode);
        if (!cancelled) {
          setAccountEmail(email);
          setStatus('ready');
        }
      } catch {
        if (!cancelled) {
          setStatus('invalid');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [oobCode]);

  const strength = getPasswordStrength(newPassword);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!auth) return;

    if (newPassword.length < 8) {
      setError('A palavra-passe deve ter pelo menos 8 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('As duas palavras-passe não coincidem.');
      return;
    }

    setSubmitting(true);
    try {
      await confirmPasswordReset(auth, oobCode, newPassword);
      setStatus('success');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/expired-action-code' || code === 'auth/invalid-action-code') {
        setStatus('invalid');
      } else if (code === 'auth/weak-password') {
        setError('Escolhe uma palavra-passe mais forte.');
      } else {
        setError('Não foi possível atualizar a palavra-passe. Pede um novo link.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-dvh flex flex-col items-center justify-center px-4 py-10 relative overflow-hidden"
      style={{
        background:
          'radial-gradient(75% 55% at 18% 10%, rgba(10, 132, 255, 0.24) 0%, transparent 60%), radial-gradient(65% 50% at 85% 18%, rgba(99, 102, 241, 0.2) 0%, transparent 58%), radial-gradient(60% 45% at 50% 95%, rgba(16, 185, 129, 0.14) 0%, transparent 60%), #090A0F',
      }}
    >
      <div className="w-full max-w-[420px] animate-slide-up relative z-10">
        {/* Marca Radar Pessoal */}
        <div className="flex flex-col items-center text-center mb-7">
          <div className="p-2.5 rounded-[28px] bg-white/[0.06] ring-1 ring-white/12 backdrop-blur-xl mb-4 shadow-2xl">
            <AppLogo size="lg" animated />
          </div>
          <h1 className="font-display text-[26px] font-bold tracking-[-0.03em] text-white">
            Radar Pessoal
          </h1>
          <p className="text-[13.5px] text-white/60 mt-1">
            Recuperação segura de palavra-passe
          </p>
        </div>

        {/* Cartão Glassmorphic */}
        <div className="rounded-[28px] p-6 sm:p-7 bg-white/[0.07] border border-white/[0.12] backdrop-blur-2xl shadow-2xl">
          {status === 'verifying' && (
            <div className="py-10 flex flex-col items-center justify-center gap-3 text-white/75">
              <Loader2 className="w-7 h-7 animate-spin text-[#0A84FF]" />
              <p className="text-[14px] font-medium">A validar o link seguro...</p>
            </div>
          )}

          {status === 'invalid' && (
            <div className="py-4 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-red-500/15 border border-red-400/25 flex items-center justify-center text-red-300">
                <ShieldAlert className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h2 className="font-display text-[19px] font-bold text-white">
                  Link expirado ou já usado
                </h2>
                <p className="text-[13px] text-white/65 leading-relaxed">
                  Por segurança, os links de recuperação só funcionam uma vez e expiram rapidamente. Pede um novo link no ecrã de entrada.
                </p>
              </div>
              <button
                type="button"
                onClick={onDone}
                className="w-full py-3.5 rounded-2xl bg-[#0A84FF] hover:bg-[#1E90FF] text-white font-semibold text-[14.5px] inline-flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-[#0071E3]/30"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Voltar ao início de sessão</span>
              </button>
            </div>
          )}

          {status === 'success' && (
            <div className="py-4 text-center space-y-4 animate-slide-up">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-500/20 border border-emerald-400/35 flex items-center justify-center text-emerald-300 animate-pop-check">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h2 className="font-display text-[20px] font-bold text-white">
                  Palavra-passe atualizada!
                </h2>
                <p className="text-[13.5px] text-white/65">
                  A conta <strong className="text-white">{accountEmail}</strong> já está pronta. Podes entrar agora no PC e no iPhone.
                </p>
              </div>
              <button
                type="button"
                onClick={onDone}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-white font-semibold text-[15px] cursor-pointer shadow-lg shadow-emerald-600/30"
              >
                Entrar no Radar Pessoal
              </button>
            </div>
          )}

          {status === 'ready' && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="px-3.5 py-2.5 rounded-2xl bg-white/[0.06] border border-white/[0.08] flex items-center gap-2.5">
                <KeyRound className="w-4 h-4 text-[#0A84FF] shrink-0" />
                <div className="min-w-0">
                  <p className="text-[11px] text-white/55 uppercase tracking-wider font-semibold">
                    Conta verificada
                  </p>
                  <p className="text-[13.5px] font-semibold text-white truncate">{accountEmail}</p>
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-white/70 mb-1.5 ml-1">
                  Nova palavra-passe
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-white/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPw ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoFocus
                    autoComplete="new-password"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Mínimo 8 caracteres"
                    className="w-full pl-10 pr-11 py-3 rounded-2xl bg-white/[0.08] border border-white/[0.1] focus:border-[#0A84FF] focus:bg-white/[0.12] focus:outline-none text-[15px] text-white placeholder:text-white/35"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-white/50 hover:text-white cursor-pointer"
                    aria-label="Mostrar ou ocultar palavra-passe"
                  >
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {/* Medidor de força */}
                {newPassword.length > 0 && (
                  <div className="mt-2 px-1 space-y-1">
                    <div className="grid grid-cols-4 gap-1">
                      {[1, 2, 3, 4].map((lvl) => (
                        <div
                          key={lvl}
                          className="h-1 rounded-full transition-colors"
                          style={{
                            backgroundColor:
                              strength.score >= lvl ? strength.color : 'rgba(255,255,255,0.12)',
                          }}
                        />
                      ))}
                    </div>
                    <p className="text-[11px] font-semibold" style={{ color: strength.color }}>
                      Força: {strength.label}
                    </p>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[12px] font-medium text-white/70 mb-1.5 ml-1">
                  Confirmar nova palavra-passe
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-white/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPw ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repete a nova palavra-passe"
                    className="w-full pl-10 pr-4 py-3 rounded-2xl bg-white/[0.08] border border-white/[0.1] focus:border-[#0A84FF] focus:bg-white/[0.12] focus:outline-none text-[15px] text-white placeholder:text-white/35"
                  />
                </div>
              </div>

              {error && (
                <p className="text-[13px] text-red-200 bg-red-500/20 border border-red-400/30 rounded-xl px-3.5 py-2.5">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full mt-1 py-3.5 rounded-2xl bg-gradient-to-r from-[#0A84FF] to-[#0066E0] hover:from-[#1E90FF] hover:to-[#0071E3] disabled:opacity-45 text-white font-semibold text-[15px] cursor-pointer shadow-lg shadow-[#0071E3]/30"
              >
                {submitting ? 'A atualizar...' : 'Guardar Nova Palavra-passe'}
              </button>
            </form>
          )}

          <div className="mt-5 pt-4 border-t border-white/[0.08] flex items-center justify-center gap-2 text-[12px] text-white/55">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Radar Pessoal · Proteção Firebase Auth</span>
          </div>
        </div>
      </div>
    </div>
  );
}
