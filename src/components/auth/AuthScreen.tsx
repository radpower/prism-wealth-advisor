import React, { useState } from 'react';
import { sendPasswordResetEmail } from 'firebase/auth';
import { ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck, Sparkles } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { auth } from '../../lib/firebase';
import { AppLogo } from '../ui/AppLogo';

function mapFirebaseAuthError(code: string): string {
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email ou palavra-passe incorretos. Verifica se não há espaços ou usa "Esqueci-me da palavra-passe".';
    case 'auth/invalid-email':
      return 'O endereço de email não é válido.';
    case 'auth/too-many-requests':
      return 'Demasiadas tentativas. Aguarda alguns minutos ou usa "Esqueci-me da palavra-passe".';
    case 'auth/network-request-failed':
      return 'Sem ligação ao servidor de autenticação. Verifica a internet e tenta novamente.';
    case 'auth/user-disabled':
      return 'Esta conta foi desativada.';
    default:
      return code
        ? `Não foi possível iniciar sessão (${code}).`
        : 'Não foi possível iniciar sessão. Verifica os dados e a ligação.';
  }
}

export function AuthScreen() {
  const { isFirebaseConfigured, loginWithFirebase, enterDemoMode } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [resetSentMsg, setResetSentMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleResetPassword = async () => {
    setError(null);
    setResetSentMsg(null);
    const cleaned = email.trim();
    if (!cleaned || !cleaned.includes('@')) {
      setError('Escreve primeiro o teu email em cima para enviar o link de reposição.');
      return;
    }
    if (!auth) return;
    setSendingReset(true);
    try {
      await sendPasswordResetEmail(auth, cleaned);
      setResetSentMsg(`Link de reposição enviado para ${cleaned}! Verifica o email (e o Spam).`);
    } catch {
      setError('Não foi possível enviar o email de reposição. Confirma se o email está correto.');
    } finally {
      setSendingReset(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!isFirebaseConfigured) {
      setError('Configuração do Firebase em falta neste ambiente.');
      return;
    }

    setSubmitting(true);
    try {
      await loginWithFirebase(email, password);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: string }).code)
          : '';
      setError(mapFirebaseAuthError(code));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-dvh flex flex-col items-center justify-center px-4 py-10 relative overflow-hidden"
      style={{
        background:
          'radial-gradient(75% 55% at 18% 10%, rgba(10, 132, 255, 0.22) 0%, transparent 60%), radial-gradient(65% 50% at 85% 18%, rgba(99, 102, 241, 0.18) 0%, transparent 58%), radial-gradient(60% 45% at 50% 95%, rgba(16, 185, 129, 0.14) 0%, transparent 60%), #090A0F',
      }}
    >
      <div className="w-full max-w-[400px] animate-slide-up relative z-10">
        {/* Marca */}
        <div className="flex flex-col items-center text-center mb-7">
          <div className="p-2.5 rounded-[28px] bg-white/[0.06] ring-1 ring-white/12 backdrop-blur-xl mb-4 shadow-2xl">
            <AppLogo size="lg" animated />
          </div>
          <h1 className="font-display text-[28px] font-bold tracking-[-0.03em] text-white">
            Radar Pessoal
          </h1>
          <p className="text-[14px] text-white/60 mt-1">
            Acesso privado · Finanças, Agenda & Rotina
          </p>
        </div>

        {/* Cartão de Login Glassmorphic */}
        <div className="rounded-[28px] p-6 sm:p-7 bg-white/[0.07] border border-white/[0.12] backdrop-blur-2xl shadow-2xl">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[12px] font-medium text-white/70 mb-1.5 ml-1">
                Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-white/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  inputMode="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nome@exemplo.pt"
                  className="w-full pl-10 pr-4 py-3 rounded-2xl bg-white/[0.08] border border-white/[0.1] focus:border-[#0A84FF] focus:bg-white/[0.12] focus:outline-none text-[15px] text-white placeholder:text-white/35 transition-all"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5 px-1">
                <label className="block text-[12px] font-medium text-white/70">
                  Palavra-passe
                </label>
                <button
                  type="button"
                  disabled={sendingReset}
                  onClick={handleResetPassword}
                  className="text-[11.5px] font-medium text-sky-300/90 hover:text-sky-200 cursor-pointer disabled:opacity-50"
                >
                  {sendingReset ? 'A enviar...' : 'Esqueci-me da palavra-passe'}
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-white/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="current-password"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-11 py-3 rounded-2xl bg-white/[0.08] border border-white/[0.1] focus:border-[#0A84FF] focus:bg-white/[0.12] focus:outline-none text-[15px] text-white placeholder:text-white/35 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-white/50 hover:text-white cursor-pointer"
                  aria-label={showPassword ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {resetSentMsg && (
              <p className="text-[13px] text-emerald-200 bg-emerald-500/20 border border-emerald-400/30 rounded-xl px-3.5 py-2.5">
                {resetSentMsg}
              </p>
            )}

            {error && (
              <p className="text-[13px] text-red-200 bg-red-500/20 border border-red-400/30 rounded-xl px-3.5 py-2.5">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || !isFirebaseConfigured}
              className="w-full mt-2 py-3.5 rounded-2xl bg-gradient-to-r from-[#0A84FF] to-[#0066E0] hover:from-[#1E90FF] hover:to-[#0071E3] disabled:opacity-45 disabled:cursor-not-allowed text-white font-semibold text-[15px] flex items-center justify-center gap-2 shadow-lg shadow-[#0071E3]/30 transition-all active:scale-[0.99] cursor-pointer"
            >
              {submitting ? (
                <span>A autenticar...</span>
              ) : (
                <>
                  <span>Iniciar sessão</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            <button
              type="button"
              onClick={enterDemoMode}
              className="w-full py-3 rounded-2xl bg-white/[0.08] hover:bg-white/[0.13] border border-white/[0.12] text-white/90 font-medium text-[14px] flex items-center justify-center gap-2 transition-all active:scale-[0.99] cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-sky-300" />
              <span>Experimentar Modo Demo (sem conta)</span>
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-white/[0.08] flex items-center justify-center gap-2 text-[12px] text-white/55">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Acesso exclusivo · Cofre encriptado AES-256</span>
          </div>
        </div>
      </div>
    </div>
  );
}
