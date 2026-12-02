import React, { useState } from 'react';
import { sendPasswordResetEmail } from 'firebase/auth';
import { ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck, Sparkles, User, UserPlus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { auth } from '../../lib/firebase';
import type { AppLang } from '../../lib/i18n';
import { AppLogo } from '../ui/AppLogo';

function mapFirebaseAuthError(code: string, lang: AppLang): string {
  const pt = lang === 'pt';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return pt
        ? 'Email ou palavra-passe incorretos. Verifica se não há espaços ou usa "Esqueci-me da palavra-passe".'
        : 'Incorrect email or password. Check for spaces or use "Forgot password".';
    case 'auth/invalid-email':
      return pt ? 'O endereço de email não é válido.' : 'Invalid email address.';
    case 'auth/too-many-requests':
      return pt
        ? 'Demasiadas tentativas. Aguarda alguns minutos ou usa "Esqueci-me da palavra-passe".'
        : 'Too many attempts. Please wait a few minutes or reset your password.';
    case 'auth/network-request-failed':
      return pt
        ? 'Sem ligação ao servidor de autenticação. Verifica a internet e tenta novamente.'
        : 'Could not reach the authentication server. Check your connection and try again.';
    case 'auth/user-disabled':
      return pt ? 'Esta conta foi desativada.' : 'This account has been disabled.';
    case 'auth/email-already-in-use':
      return pt ? 'Este email já tem uma conta criada.' : 'An account with this email already exists.';
    case 'auth/weak-password':
      return pt ? 'A palavra-passe deve ter pelo menos 6 caracteres.' : 'Password must be at least 6 characters.';
    default:
      return code
        ? pt
          ? `Não foi possível iniciar sessão (${code}).`
          : `Could not sign in (${code}).`
        : pt
        ? 'Não foi possível iniciar sessão. Verifica os dados e a ligação.'
        : 'Could not sign in. Check your credentials and connection.';
  }
}

export function AuthScreen() {
  const {
    isFirebaseConfigured,
    allowPublicSignup,
    loginWithFirebase,
    signupWithFirebase,
    enterDemoMode,
    lang,
    setLang,
    tx,
  } = useApp();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [fullName, setFullName] = useState('');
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
      setError(
        tx(
          'Enter your email above first so we can send the reset link.',
          'Escreve primeiro o teu email em cima para enviar o link de reposição.'
        )
      );
      return;
    }
    if (!auth) return;
    setSendingReset(true);
    try {
      await sendPasswordResetEmail(auth, cleaned);
      setResetSentMsg(
        tx(
          `Password reset link sent to ${cleaned}! Check your inbox (and spam).`,
          `Link de reposição enviado para ${cleaned}! Verifica o email (e o Spam).`
        )
      );
    } catch {
      setError(
        tx(
          'Could not send the reset email. Double-check your email address.',
          'Não foi possível enviar o email de reposição. Confirma se o email está correto.'
        )
      );
    } finally {
      setSendingReset(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!isFirebaseConfigured) {
      setError(
        tx(
          'Firebase configuration is missing in this environment.',
          'Configuração do Firebase em falta neste ambiente.'
        )
      );
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'signup' && allowPublicSignup) {
        await signupWithFirebase(fullName, email, password);
      } else {
        await loginWithFirebase(email, password);
      }
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: string }).code)
          : '';
      setError(mapFirebaseAuthError(code, lang));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-dvh flex flex-col items-center justify-center px-4 py-10 relative overflow-hidden"
      style={{
        background:
          'radial-gradient(75% 55% at 18% 12%, rgba(56, 189, 248, 0.22) 0%, transparent 58%), radial-gradient(65% 50% at 86% 18%, rgba(129, 140, 248, 0.22) 0%, transparent 56%), radial-gradient(55% 42% at 78% 82%, rgba(244, 114, 182, 0.14) 0%, transparent 58%), radial-gradient(60% 45% at 25% 92%, rgba(52, 211, 153, 0.15) 0%, transparent 60%), #090A10',
      }}
    >
      {/* Seletor rápido de idioma EN / PT */}
      <div className="absolute top-4 right-4 z-20 inline-flex items-center p-1 rounded-full bg-white/[0.07] border border-white/[0.12] backdrop-blur-xl">
        <button
          type="button"
          onClick={() => setLang('en')}
          className={`px-2.5 py-1 rounded-full text-[11.5px] font-semibold transition-all cursor-pointer ${
            lang === 'en' ? 'bg-white text-[#0A0A0D]' : 'text-white/65 hover:text-white'
          }`}
        >
          EN
        </button>
        <button
          type="button"
          onClick={() => setLang('pt')}
          className={`px-2.5 py-1 rounded-full text-[11.5px] font-semibold transition-all cursor-pointer ${
            lang === 'pt' ? 'bg-white text-[#0A0A0D]' : 'text-white/65 hover:text-white'
          }`}
        >
          PT
        </button>
      </div>

      <div className="w-full max-w-[400px] animate-slide-up relative z-10">
        {/* Marca Prism */}
        <div className="flex flex-col items-center text-center mb-7">
          <div className="p-2.5 rounded-[28px] bg-white/[0.06] ring-1 ring-white/12 backdrop-blur-xl mb-4 shadow-2xl">
            <AppLogo size="lg" animated />
          </div>
          <h1 className="font-display text-[30px] font-bold tracking-[-0.035em] text-white">
            Prism
          </h1>
          <p className="text-[14px] text-white/60 mt-1">
            {tx(
              'Private Hub · Finance, Agenda & Routine',
              'Acesso privado · Finanças, Agenda & Rotina'
            )}
          </p>
        </div>

        {/* Cartão de Login Glassmorphic */}
        <div className="rounded-[28px] p-6 sm:p-7 bg-white/[0.07] border border-white/[0.12] backdrop-blur-2xl shadow-2xl">
          {allowPublicSignup && (
            <div className="mb-4 space-y-2.5">
              <div className="grid grid-cols-2 p-1 rounded-2xl bg-white/[0.06] border border-white/[0.1]">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className={`py-2 rounded-xl text-[13px] font-semibold transition-all cursor-pointer ${
                    mode === 'login' ? 'bg-white text-[#0A0A0D]' : 'text-white/65 hover:text-white'
                  }`}
                >
                  {tx('Sign in', 'Iniciar sessão')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setError(null);
                  }}
                  className={`py-2 rounded-xl text-[13px] font-semibold transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    mode === 'signup' ? 'bg-white text-[#0A0A0D]' : 'text-white/65 hover:text-white'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{tx('Create account', 'Criar conta')}</span>
                </button>
              </div>
              {mode === 'signup' && (
                <p className="text-[11.5px] text-amber-200/90 bg-amber-500/15 border border-amber-400/25 rounded-xl px-3 py-2">
                  {tx(
                    'Initial setup mode (VITE_ALLOW_SIGNUP=1). Remove this flag after creating your account.',
                    'Modo de criação inicial (VITE_ALLOW_SIGNUP=1). Remove esta flag após criar a tua conta.'
                  )}
                </p>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && allowPublicSignup && (
              <div>
                <label className="block text-[12px] font-medium text-white/70 mb-1.5 ml-1">
                  {tx('Your Name', 'O teu Nome')}
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-white/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={tx('e.g. Tiago Silva', 'Ex: Tiago Silva')}
                    className="w-full pl-10 pr-4 py-3 rounded-2xl bg-white/[0.08] border border-white/[0.1] focus:border-[#0A84FF] focus:bg-white/[0.12] focus:outline-none text-[15px] text-white placeholder:text-white/35 transition-all"
                  />
                </div>
              </div>
            )}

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
                  {tx('Password', 'Palavra-passe')}
                </label>
                <button
                  type="button"
                  disabled={sendingReset}
                  onClick={handleResetPassword}
                  className="text-[11.5px] font-medium text-sky-300/90 hover:text-sky-200 cursor-pointer disabled:opacity-50"
                >
                  {sendingReset
                    ? tx('Sending...', 'A enviar...')
                    : tx('Forgot password', 'Esqueci-me da palavra-passe')}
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
                  aria-label={
                    showPassword
                      ? tx('Hide password', 'Ocultar palavra-passe')
                      : tx('Show password', 'Mostrar palavra-passe')
                  }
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
              className="w-full mt-2 py-3.5 rounded-2xl bg-gradient-to-r from-[#0A84FF] to-[#0066E0] hover:from-[#1E90FF] hover:to-[#0071E3] disabled:opacity-45 disabled:cursor-not-allowed text-white font-semibold text-[15px] flex items-center justify-center gap-2 btn-shimmer transition-all active:scale-[0.99] cursor-pointer"
            >
              {submitting ? (
                <span>
                  {mode === 'signup' && allowPublicSignup
                    ? tx('Creating account...', 'A criar conta...')
                    : tx('Signing in...', 'A autenticar...')}
                </span>
              ) : (
                <>
                  <span>
                    {mode === 'signup' && allowPublicSignup
                      ? tx('Create account', 'Criar conta')
                      : tx('Sign in', 'Iniciar sessão')}
                  </span>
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
              <span>{tx('Try Live Demo (no account)', 'Experimentar Modo Demo (sem conta)')}</span>
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-white/[0.08] flex items-center justify-center gap-2 text-[12px] text-white/55">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              {tx(
                'Private access · AES-256 encrypted vault',
                'Acesso exclusivo · Cofre encriptado AES-256'
              )}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
