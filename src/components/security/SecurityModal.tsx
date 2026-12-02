import React, { useEffect, useRef, useState } from 'react';
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  updatePassword,
} from 'firebase/auth';
import {
  CalendarCheck2,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  Globe,
  History,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  Shield,
  ShieldCheck,
  Sparkles,
  Trash2,
  Type,
  Upload,
  User,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useHub } from '../../context/PersonalHubContext';
import { getLargeTextEnabled, setLargeTextEnabled } from '../../lib/accessibility';
import { getWeeklyCashPref, setWeeklyCashPref, type WeeklyCashPref } from '../../lib/weeklyCashPref';
import {
  deleteMonthlySnapshot,
  formatSnapshotSize,
  getAutoBackupPrefs,
  listMonthlySnapshots,
  saveMonthlySnapshot,
  setAutoBackupPrefs,
  type AutoBackupPrefs,
  type MonthlyBackupSnapshot,
} from '../../lib/autoBackup';
import {
  buildBackupPayload,
  downloadJsonBackup,
  restoreJsonBackup,
  triggerJsonStringDownload,
} from '../../lib/backupJson';
import {
  clearAllVaultPassphrases,
  getSavedVaultPassphrase,
  isVaultRememberedOnDevice,
  saveVaultPassphrase,
} from '../../lib/crypto';
import { auth } from '../../lib/firebase';
import { formatDateTime, formatMonthLabel, getCurrentMonthKey } from '../../lib/format';
import { hasPinConfigured, removePinForUser, setPinForUser } from '../../lib/pinLock';
import { Modal } from '../ui/Modal';

interface SecurityModalProps {
  open: boolean;
  onClose: () => void;
  onLockNow: () => void;
  onPinStateChanged: () => void;
}

export function SecurityModal({
  open,
  onClose,
  onLockNow,
  onPinStateChanged,
}: SecurityModalProps) {
  const {
    user,
    household,
    selectedMonth,
    categories,
    bills,
    payments,
    quickTemplates,
    quickExpenses,
    savingsGoals,
    incomes,
    splits,
    bankAccounts,
    repo,
    showToast,
    lang,
    setLang,
    tx,
    isDemoMode,
    updateUserDisplayName,
    setOnboardingPreviewOpen,
  } = useApp();
  const { calendarEvents, tasks, healthEntries, habits, notes, documents, shoppingItems } = useHub();
  const importInputRef = useRef<HTMLInputElement>(null);
  const [importingBackup, setImportingBackup] = useState(false);

  // Nome de perfil & Lembrete semanal em dinheiro
  const [profileNameDraft, setProfileNameDraft] = useState('');
  const [savingProfileName, setSavingProfileName] = useState(false);
  const [weeklyPref, setWeeklyPref] = useState<WeeklyCashPref>({ enabled: false, amount: 20 });
  const [weeklyAmountDraft, setWeeklyAmountDraft] = useState('20');

  // Estado PIN
  const [pinEnabled, setPinEnabled] = useState(false);
  const [editingPin, setEditingPin] = useState(false);
  const [pin1, setPin1] = useState('');
  const [pin2, setPin2] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  // Estado Cofre E2EE
  const [vaultReady, setVaultReady] = useState(false);
  const [vaultRemembered, setVaultRemembered] = useState(false);
  const [editingVault, setEditingVault] = useState(false);
  const [passphrase, setPassphrase] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [rememberVault, setRememberVault] = useState(true);

  const [copiedUid, setCopiedUid] = useState<string | null>(null);
  const [largeText, setLargeText] = useState(getLargeTextEnabled);

  // Backups Automáticos Mensais
  const [autoBackupPrefs, setAutoBackupPrefsState] = useState<AutoBackupPrefs>(getAutoBackupPrefs);
  const [monthlySnapshots, setMonthlySnapshots] = useState<MonthlyBackupSnapshot[]>([]);
  const [creatingSnapshot, setCreatingSnapshot] = useState(false);

  // Alterar Palavra-passe da Conta (Firebase Auth)
  const [editingPassword, setEditingPassword] = useState(false);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwBusy, setPwBusy] = useState(false);

  useEffect(() => {
    if (!open || !user || !household) return;
    setPinEnabled(hasPinConfigured(user.uid));
    setEditingPin(false);
    setPin1('');
    setPin2('');
    setPinError(null);

    setVaultReady(Boolean(getSavedVaultPassphrase(household.id)));
    setVaultRemembered(isVaultRememberedOnDevice(household.id));
    setEditingVault(false);
    setPassphrase('');
    setLargeText(getLargeTextEnabled());
    setProfileNameDraft(user.displayName);
    const wp = getWeeklyCashPref(household.id, isDemoMode);
    setWeeklyPref(wp);
    setWeeklyAmountDraft(String(wp.amount));
    setAutoBackupPrefsState(getAutoBackupPrefs());
    void listMonthlySnapshots(household.id).then(setMonthlySnapshots);
    setEditingPassword(false);
    setCurrentPw('');
    setNewPw('');
    setConfirmPw('');
    setPwError(null);
  }, [open, user, household]);

  if (!user || !household) return null;

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);
    if (!/^\d{4}$/.test(pin1)) {
      setPinError('O PIN deve ter exatamente 4 dígitos numéricos.');
      return;
    }
    if (pin1 !== pin2) {
      setPinError('Os dois PINs não coincidem.');
      return;
    }
    await setPinForUser(user.uid, pin1);
    setPinEnabled(true);
    setEditingPin(false);
    setPin1('');
    setPin2('');
    onPinStateChanged();
    showToast('PIN de 4 dígitos ativado neste dispositivo!');
  };

  const handleRemovePin = () => {
    if (!window.confirm('Desativar o PIN de bloqueio neste dispositivo?')) return;
    removePinForUser(user.uid);
    setPinEnabled(false);
    onPinStateChanged();
    showToast('PIN desativado neste dispositivo.', 'info');
  };

  const handleSaveVault = (e: React.FormEvent) => {
    e.preventDefault();
    if (passphrase.trim().length < 4) return;
    saveVaultPassphrase(household.id, passphrase.trim(), rememberVault);
    setVaultReady(true);
    setVaultRemembered(rememberVault);
    setEditingVault(false);
    setPassphrase('');
    showToast('Chave secreta do cofre E2EE configurada!');
  };

  const handleForgetVault = () => {
    clearAllVaultPassphrases();
    setVaultReady(false);
    setVaultRemembered(false);
    showToast('Chave secreta removida deste dispositivo.', 'info');
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    if (!auth?.currentUser || !auth.currentUser.email) {
      setPwError('Sessão Firebase indisponível.');
      return;
    }
    if (newPw.length < 8) {
      setPwError('A nova palavra-passe deve ter pelo menos 8 caracteres.');
      return;
    }
    if (newPw !== confirmPw) {
      setPwError('As novas palavras-passe não coincidem.');
      return;
    }

    setPwBusy(true);
    try {
      const cred = EmailAuthProvider.credential(auth.currentUser.email, currentPw);
      await reauthenticateWithCredential(auth.currentUser, cred);
      await updatePassword(auth.currentUser, newPw);
      setEditingPassword(false);
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
      showToast('Palavra-passe alterada com sucesso!');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        setPwError('Palavra-passe atual incorreta. Usa "Enviar email de reposição" se não te lembrares.');
      } else if (code === 'auth/weak-password') {
        setPwError('Escolhe uma palavra-passe mais forte.');
      } else {
        setPwError('Não foi possível alterar a palavra-passe. Tenta por email de reposição.');
      }
    } finally {
      setPwBusy(false);
    }
  };

  const handleSendResetEmail = async () => {
    if (!auth || !user.email) return;
    setPwBusy(true);
    try {
      await sendPasswordResetEmail(auth, user.email);
      showToast(`Email de reposição enviado para ${user.email}!`);
    } catch {
      showToast('Não foi possível enviar o email de reposição.', 'error');
    } finally {
      setPwBusy(false);
    }
  };

  const copyUid = async (uid: string) => {
    try {
      await navigator.clipboard.writeText(uid);
      setCopiedUid(uid);
      showToast('UID copiado!');
      window.setTimeout(() => setCopiedUid(null), 2000);
    } catch {
      showToast('Não foi possível copiar o UID.', 'error');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={tx('Settings, Security & Vault', 'Definições, Segurança & Cofre')}
      subtitle={tx(
        'Language, local PIN protection, E2EE encryption and automatic backups',
        'Idioma, proteção local por PIN, encriptação E2EE e backups automáticos'
      )}
    >
      <div className="space-y-5">
        {/* 0. Idioma / Language */}
        <section className="rounded-2xl bg-[#F5F5F7] p-4 space-y-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-white text-[#0071E3] flex items-center justify-center shrink-0 border border-black/5">
                <Globe className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-[14.5px] font-semibold text-[#1D1D1F]">
                  {tx('App Language', 'Idioma da Aplicação')}
                </h3>
                <p className="text-[12.5px] text-[#6E6E73] mt-0.5">
                  {tx(
                    'Switch between English and Portuguese (PT-PT). Euro (€) stays active.',
                    'Alterna entre Inglês e Português (PT-PT). O Euro (€) mantém-se ativo.'
                  )}
                </p>
              </div>
            </div>

            <div className="inline-flex items-center p-1 rounded-xl bg-white border border-black/8 gap-1">
              <button
                type="button"
                onClick={() => {
                  setLang('en');
                  showToast('Language set to English.', 'info');
                }}
                className={`h-8 px-3 rounded-lg text-[12.5px] font-semibold transition-all cursor-pointer ${
                  lang === 'en'
                    ? 'bg-[#0071E3] text-white shadow-xs'
                    : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => {
                  setLang('pt');
                  showToast('Idioma alterado para Português (PT-PT).', 'info');
                }}
                className={`h-8 px-3 rounded-lg text-[12.5px] font-semibold transition-all cursor-pointer ${
                  lang === 'pt'
                    ? 'bg-[#0071E3] text-white shadow-xs'
                    : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                }`}
              >
                Português
              </button>
            </div>
          </div>
        </section>

        {/* 0B. Perfil & Preferências do Espaço */}
        <section className="rounded-2xl bg-[#F5F5F7] p-4 space-y-3.5">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-white text-[#0071E3] flex items-center justify-center shrink-0 border border-black/5">
              <User className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-[14.5px] font-semibold text-[#1D1D1F]">
                {tx('Profile Name', 'Nome de Perfil')}
              </h3>
              <p className="text-[12.5px] text-[#6E6E73] mt-0.5">
                {tx(
                  'Shown in the dashboard greeting and header.',
                  'Mostrado na saudação do painel e no cabeçalho.'
                )}
              </p>
            </div>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const clean = profileNameDraft.trim();
              if (!clean) return;
              setSavingProfileName(true);
              try {
                await updateUserDisplayName(clean);
                showToast(
                  tx(`Profile name updated to "${clean}"!`, `Nome atualizado para "${clean}"!`)
                );
              } catch {
                showToast(
                  tx('Could not update profile name.', 'Não foi possível atualizar o nome.'),
                  'error'
                );
              } finally {
                setSavingProfileName(false);
              }
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              required
              maxLength={60}
              value={profileNameDraft}
              onChange={(e) => setProfileNameDraft(e.target.value)}
              placeholder={tx('Your name (e.g. Tiago)', 'O teu nome (ex: Tiago)')}
              className="flex-1 h-10 px-3.5 rounded-xl bg-white border border-black/10 focus:border-[#0071E3] focus:outline-none text-[14px] text-[#1D1D1F]"
            />
            <button
              type="submit"
              disabled={savingProfileName || !profileNameDraft.trim()}
              className="h-10 px-4 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] disabled:opacity-50 text-white text-[13px] font-semibold cursor-pointer shrink-0"
            >
              {savingProfileName ? tx('Saving...', 'A guardar...') : tx('Save', 'Guardar')}
            </button>
          </form>

          {/* Lembrete semanal em dinheiro (opt-in configurável) */}
          <div className="pt-2.5 border-t border-black/[0.06] space-y-2.5">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <div className="flex items-start gap-2.5 min-w-0">
                <Wallet className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-[#1D1D1F]">
                    {tx('Weekly Cash Top-up Reminder', 'Lembrete Semanal em Dinheiro')}
                  </p>
                  <p className="text-[11.5px] text-[#6E6E73]">
                    {tx(
                      'Optional weekly banner to add cash to your physical wallet in 1 tap.',
                      'Banner semanal opcional para somar dinheiro físico à carteira em 1 toque.'
                    )}
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={weeklyPref.enabled}
                onChange={(e) => {
                  const next = setWeeklyCashPref(household.id, {
                    enabled: e.target.checked,
                    amount: weeklyPref.amount,
                  });
                  setWeeklyPref(next);
                  showToast(
                    next.enabled
                      ? tx('Weekly cash reminder enabled.', 'Lembrete semanal ativado.')
                      : tx('Weekly cash reminder disabled.', 'Lembrete semanal desativado.'),
                    'info'
                  );
                }}
                className="w-4.5 h-4.5 accent-[#0071E3] rounded cursor-pointer shrink-0"
              />
            </label>

            {weeklyPref.enabled && (
              <div className="flex items-center gap-2 pl-6">
                <span className="text-[12px] text-[#6E6E73]">
                  {tx('Weekly amount (€):', 'Valor semanal (€):')}
                </span>
                <input
                  type="number"
                  min={1}
                  max={10000}
                  step="0.5"
                  value={weeklyAmountDraft}
                  onChange={(e) => setWeeklyAmountDraft(e.target.value)}
                  onBlur={() => {
                    const num = Number(weeklyAmountDraft);
                    const next = setWeeklyCashPref(household.id, {
                      enabled: weeklyPref.enabled,
                      amount: Number.isFinite(num) && num > 0 ? num : 20,
                    });
                    setWeeklyPref(next);
                    setWeeklyAmountDraft(String(next.amount));
                  }}
                  className="w-24 h-8 px-2.5 rounded-lg bg-white border border-black/10 text-[13px] font-semibold tabular-nums text-[#1D1D1F]"
                />
              </div>
            )}

            <div className="pt-1">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  setOnboardingPreviewOpen(true);
                }}
                className="h-8 px-3 rounded-xl surface-elevated text-[12px] font-semibold text-[#0071E3] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {tx('Run Setup Wizard (Onboarding)', 'Abrir Assistente Inicial (Onboarding)')}
                </span>
              </button>
            </div>
          </div>
        </section>

        {/* 1. PIN de 4 dígitos */}
        <section className="rounded-2xl bg-[#F5F5F7] p-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-white text-[#0071E3] flex items-center justify-center shrink-0 border border-black/5">
                <Lock className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-[14.5px] font-semibold text-[#1D1D1F]">
                  {tx('4-Digit PIN Lock', 'Bloqueio por PIN (4 dígitos)')}
                </h3>
                <p className="text-[12.5px] text-[#6E6E73] mt-0.5">
                  {pinEnabled
                    ? tx(
                        'Active on this device. Locks on open or after 3 min in background.',
                        'Ativo neste dispositivo. Bloqueia ao abrir ou após 3 min em segundo plano.'
                      )
                    : tx(
                        'Requires a 4-digit PIN when opening Prism on this device.',
                        'Pede um PIN de 4 dígitos ao abrir o Prism neste dispositivo.'
                      )}
                </p>
              </div>
            </div>
            {pinEnabled && (
              <span className="shrink-0 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                {tx('Active', 'Ativo')}
              </span>
            )}
          </div>

          {editingPin ? (
            <form onSubmit={handleSavePin} className="space-y-2.5 pt-1">
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  pattern="\d{4}"
                  required
                  autoFocus
                  value={pin1}
                  onChange={(e) => setPin1(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="Novo PIN (4 díg.)"
                  className="px-3.5 py-2.5 rounded-xl bg-white border border-black/10 focus:border-[#0071E3] focus:outline-none text-center text-[16px] tracking-[0.35em] font-semibold tabular-nums"
                />
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  pattern="\d{4}"
                  required
                  value={pin2}
                  onChange={(e) => setPin2(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="Confirmar PIN"
                  className="px-3.5 py-2.5 rounded-xl bg-white border border-black/10 focus:border-[#0071E3] focus:outline-none text-center text-[16px] tracking-[0.35em] font-semibold tabular-nums"
                />
              </div>
              {pinError && <p className="text-[12.5px] text-red-600">{pinError}</p>}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditingPin(false)}
                  className="flex-1 py-2 rounded-xl bg-white text-[#1D1D1F] text-[13px] font-medium border border-black/10 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-xl bg-[#0071E3] text-white text-[13px] font-medium cursor-pointer"
                >
                  Guardar PIN
                </button>
              </div>
            </form>
          ) : (
            <div className="flex flex-wrap gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => setEditingPin(true)}
                className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#FAFAFC] border border-black/8 text-[13px] font-medium text-[#1D1D1F] cursor-pointer"
              >
                {pinEnabled ? 'Alterar PIN' : 'Ativar PIN de 4 dígitos'}
              </button>
              {pinEnabled && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onLockNow();
                    }}
                    className="px-3.5 py-2 rounded-xl bg-[#0071E3]/10 text-[#0071E3] text-[13px] font-medium cursor-pointer"
                  >
                    Bloquear agora
                  </button>
                  <button
                    type="button"
                    onClick={handleRemovePin}
                    className="px-3 py-2 rounded-xl text-red-600 hover:bg-red-50 text-[13px] font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Desativar</span>
                  </button>
                </>
              )}
            </div>
          )}
        </section>

        {/* 1B. Palavra-passe da Conta (Firebase Auth) */}
        <section className="rounded-2xl bg-[#F5F5F7] p-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-white text-[#0071E3] flex items-center justify-center shrink-0 border border-black/5">
                <KeyRound className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-[14.5px] font-semibold text-[#1D1D1F]">
                  {tx('Account Password', 'Palavra-passe da Conta')}
                </h3>
                <p className="text-[12.5px] text-[#6E6E73] mt-0.5">
                  {tx(
                    'Update your password directly or send a secure reset link to your email.',
                    'Altera a tua palavra-passe diretamente ou envia um link seguro para o teu email.'
                  )}
                </p>
              </div>
            </div>
          </div>

          {editingPassword ? (
            <form onSubmit={handleChangePassword} className="space-y-2.5 pt-1">
              <input
                type="password"
                required
                autoComplete="current-password"
                value={currentPw}
                onChange={(e) => setCurrentPw(e.target.value)}
                placeholder="Palavra-passe atual"
                className="w-full px-3.5 py-2.5 rounded-xl surface-input text-[14px]"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={newPw}
                  onChange={(e) => setNewPw(e.target.value)}
                  placeholder="Nova palavra-passe (mín. 8)"
                  className="px-3.5 py-2.5 rounded-xl surface-input text-[14px]"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPw}
                  onChange={(e) => setConfirmPw(e.target.value)}
                  placeholder="Confirmar nova"
                  className="px-3.5 py-2.5 rounded-xl surface-input text-[14px]"
                />
              </div>
              {pwError && <p className="text-[12px] text-red-500 font-medium">{pwError}</p>}
              <div className="flex items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setEditingPassword(false);
                    setPwError(null);
                  }}
                  className="h-9 px-3.5 rounded-xl surface-tile text-[13px] font-medium text-[#1D1D1F] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={pwBusy}
                  className="h-9 px-4 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[13px] font-semibold cursor-pointer disabled:opacity-60"
                >
                  {pwBusy ? 'A guardar...' : 'Guardar Palavra-passe'}
                </button>
              </div>
            </form>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setEditingPassword(true)}
                className="h-9 px-3.5 rounded-xl surface-elevated text-[13px] font-medium text-[#1D1D1F] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5 text-[#0071E3]" />
                <span>Alterar palavra-passe</span>
              </button>
              <button
                type="button"
                disabled={pwBusy}
                onClick={handleSendResetEmail}
                className="h-9 px-3.5 rounded-xl surface-elevated text-[13px] font-medium text-[#6E6E73] hover:text-[#1D1D1F] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Mail className="w-3.5 h-3.5 text-emerald-500" />
                <span>Enviar email de reposição</span>
              </button>
            </div>
          )}
        </section>

        {/* 2. Cofre E2EE (Encriptação AES-GCM 256-bit nos Comprovativos) */}
        <section className="rounded-2xl bg-[#F5F5F7] p-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-white text-emerald-600 flex items-center justify-center shrink-0 border border-black/5">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-[14.5px] font-semibold text-[#1D1D1F]">
                  {tx('Encrypted Receipt Vault (E2EE · AES-256)', 'Cofre Encriptado (E2EE · AES-256)')}
                </h3>
                <p className="text-[12.5px] text-[#6E6E73] mt-0.5">
                  {tx(
                    'All receipts are encrypted on your device with your secret passphrase before reaching Firestore.',
                    'Todos os comprovativos são encriptados no teu dispositivo com a tua chave secreta antes de irem para o Firestore.'
                  )}
                </p>
              </div>
            </div>
            <span
              className={`shrink-0 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                vaultReady ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'
              }`}
            >
              {vaultReady ? tx('Unlocked', 'Desbloqueado') : tx('Not set', 'Por definir')}
            </span>
          </div>

          {editingVault ? (
            <form onSubmit={handleSaveVault} className="space-y-2.5 pt-1">
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#86868B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={4}
                  autoFocus
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                  placeholder="Chave secreta partilhada (mín. 4 chars)"
                  className="w-full pl-9 pr-10 py-2.5 rounded-xl bg-white border border-black/10 focus:border-[#0071E3] focus:outline-none text-[14px]"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#86868B] cursor-pointer"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              <label className="flex items-center gap-2 text-[12.5px] text-[#6E6E73] cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberVault}
                  onChange={(e) => setRememberVault(e.target.checked)}
                  className="accent-[#0071E3]"
                />
                <span>Lembrar neste dispositivo até terminar sessão</span>
              </label>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditingVault(false)}
                  className="flex-1 py-2 rounded-xl bg-white text-[#1D1D1F] text-[13px] font-medium border border-black/10 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-xl bg-[#0071E3] text-white text-[13px] font-medium cursor-pointer"
                >
                  Guardar chave
                </button>
              </div>
            </form>
          ) : (
            <div className="flex flex-wrap gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => setEditingVault(true)}
                className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#FAFAFC] border border-black/8 text-[13px] font-medium text-[#1D1D1F] cursor-pointer"
              >
                {vaultReady ? 'Trocar chave em memória' : 'Definir chave secreta'}
              </button>
              {vaultReady && (
                <button
                  type="button"
                  onClick={handleForgetVault}
                  className="px-3 py-2 rounded-xl text-red-600 hover:bg-red-50 text-[13px] font-medium cursor-pointer"
                >
                  Esquecer {vaultRemembered ? 'deste dispositivo' : 'da sessão'}
                </button>
              )}
            </div>
          )}
        </section>

        {/* 3. Conforto Visual: Texto Grande (por dispositivo) */}
        <section className="rounded-2xl bg-[#F5F5F7] p-4">
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-white text-[#0071E3] flex items-center justify-center shrink-0 border border-black/5">
                <Type className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-[14.5px] font-semibold text-[#1D1D1F]">
                  {tx('Large Text Mode', 'Modo Texto Grande')}
                </h3>
                <p className="text-[12.5px] text-[#6E6E73] mt-0.5">
                  {tx(
                    'Increases text and button sizing on this device for easier reading.',
                    'Aumenta a letra e os botões apenas neste dispositivo para leitura mais confortável.'
                  )}
                </p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={largeText}
              onChange={(e) => {
                const next = e.target.checked;
                setLargeText(next);
                setLargeTextEnabled(next);
                showToast(
                  next
                    ? tx('Large Text Mode enabled.', 'Modo Texto Grande ativado.')
                    : tx('Default text size restored.', 'Tamanho normal reposto.'),
                  'info'
                );
              }}
              className="w-5 h-5 accent-[#0071E3] rounded cursor-pointer shrink-0"
            />
          </label>
        </section>

        {/* 4. Cópia de Segurança Local & Backups Automáticos Mensais */}
        <section className="rounded-2xl bg-[#F5F5F7] p-4 space-y-3.5">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-white text-[#0071E3] flex items-center justify-center shrink-0 border border-black/5">
                <CalendarCheck2 className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-[14.5px] font-semibold text-[#1D1D1F]">
                  {tx('Automatic Monthly Backups & JSON', 'Backups Automáticos Mensais & JSON')}
                </h3>
                <p className="text-[12.5px] text-[#6E6E73] mt-0.5">
                  {tx(
                    'Automatically saves 1 full snapshot per month on this device (up to 12 months).',
                    'Guarda automaticamente 1 cópia completa por mês neste dispositivo (até 12 meses).'
                  )}
                </p>
              </div>
            </div>
            <span
              className={`shrink-0 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                autoBackupPrefs.enabled
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-black/[0.08] text-[#6E6E73]'
              }`}
            >
              {autoBackupPrefs.enabled ? tx('Automatic', 'Automático') : 'Manual'}
            </span>
          </div>

          {/* Toggles do Backup Automático Mensal */}
          <div className="space-y-2">
            <label className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-white border border-black/5 cursor-pointer">
              <div className="min-w-0">
                <p className="text-[13px] font-medium text-[#1D1D1F]">
                  Guardar backup automático todos os meses
                </p>
                <p className="text-[11.5px] text-[#6E6E73]">
                  Cria 1 snapshot local completo no 1.º acesso de cada mês.
                </p>
              </div>
              <input
                type="checkbox"
                checked={autoBackupPrefs.enabled}
                onChange={(e) => {
                  const next = setAutoBackupPrefs({ enabled: e.target.checked });
                  setAutoBackupPrefsState(next);
                  showToast(
                    next.enabled
                      ? 'Backup automático mensal ativado!'
                      : 'Backup automático mensal pausado.',
                    'info'
                  );
                }}
                className="w-4.5 h-4.5 accent-[#0071E3] rounded cursor-pointer shrink-0"
              />
            </label>

            {autoBackupPrefs.enabled && (
              <label className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-white border border-black/5 cursor-pointer">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-[#1D1D1F]">
                    Descarregar ficheiro .json automaticamente
                  </p>
                  <p className="text-[11.5px] text-[#6E6E73]">
                    Transfere logo o ficheiro para o PC/telemóvel no início de cada mês.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={autoBackupPrefs.autoDownloadFile}
                  onChange={(e) => {
                    const next = setAutoBackupPrefs({ autoDownloadFile: e.target.checked });
                    setAutoBackupPrefsState(next);
                    showToast(
                      next.autoDownloadFile
                        ? 'Download automático mensal de .json ativado!'
                        : 'Backup mensal guardado só no dispositivo.',
                      'info'
                    );
                  }}
                  className="w-4.5 h-4.5 accent-[#0071E3] rounded cursor-pointer shrink-0"
                />
              </label>
            )}
          </div>

          {/* Ações rápidas: Snapshot agora / Exportar / Restaurar */}
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                setImportingBackup(true);
                try {
                  const text = await file.text();
                  const count = await restoreJsonBackup(text, household.id, user.uid, repo);
                  showToast(`Backup restaurado com sucesso (${count} registos importados)!`);
                } catch (err) {
                  console.error(err);
                  showToast(
                    err instanceof Error ? err.message : 'Erro ao importar ficheiro JSON.',
                    'error'
                  );
                } finally {
                  setImportingBackup(false);
                }
              }}
            />
            <button
              type="button"
              disabled={creatingSnapshot}
              onClick={async () => {
                setCreatingSnapshot(true);
                try {
                  const mk = getCurrentMonthKey();
                  const payload = buildBackupPayload({
                    household,
                    selectedMonth,
                    categories,
                    bills,
                    payments,
                    quickTemplates,
                    quickExpenses,
                    savingsGoals,
                    incomes,
                    splits,
                    bankAccounts,
                    calendarEvents,
                    tasks,
                    healthEntries,
                    habits,
                    notes,
                    documents,
                    shoppingItems,
                  });
                  await saveMonthlySnapshot(household.id, mk, payload);
                  const updated = await listMonthlySnapshots(household.id);
                  setMonthlySnapshots(updated);
                  showToast(`Snapshot de ${formatMonthLabel(mk)} atualizado!`);
                } catch {
                  showToast('Não foi possível guardar o snapshot local.', 'error');
                } finally {
                  setCreatingSnapshot(false);
                }
              }}
              className="h-9 px-3 rounded-xl surface-elevated text-[12.5px] font-medium text-[#1D1D1F] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#0071E3] ${creatingSnapshot ? 'animate-spin' : ''}`} />
              <span>Guardar mês atual</span>
            </button>
            <button
              type="button"
              onClick={() => {
                downloadJsonBackup({
                  household,
                  selectedMonth,
                  categories,
                  bills,
                  payments,
                  quickTemplates,
                  quickExpenses,
                  savingsGoals,
                  incomes,
                  splits,
                  bankAccounts,
                  calendarEvents,
                  tasks,
                  healthEntries,
                  habits,
                  notes,
                  documents,
                  shoppingItems,
                });
                showToast('Cópia de segurança completa (.json) descarregada!');
              }}
              className="h-9 px-3 rounded-xl surface-elevated text-[12.5px] font-medium text-[#1D1D1F] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#0071E3]" />
              <span>Exportar JSON</span>
            </button>
            <button
              type="button"
              disabled={importingBackup}
              onClick={() => importInputRef.current?.click()}
              className="h-9 px-3 rounded-xl surface-elevated text-[12.5px] font-medium text-[#1D1D1F] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5 text-emerald-500" />
              <span>{importingBackup ? 'A importar...' : 'Importar JSON'}</span>
            </button>
          </div>

          {/* Histórico de Backups Automáticos Mensais */}
          {monthlySnapshots.length > 0 && (
            <div className="pt-2 border-t border-black/[0.06] space-y-1.5">
              <p className="text-[11.5px] font-semibold uppercase tracking-wider text-[#86868B] inline-flex items-center gap-1.5">
                <History className="w-3.5 h-3.5" />
                <span>Histórico mensal guardado ({monthlySnapshots.length})</span>
              </p>
              <div className="space-y-1.5 max-h-44 overflow-y-auto no-scrollbar">
                {monthlySnapshots.map((snap) => (
                  <div
                    key={snap.key}
                    className="flex items-center justify-between gap-2 bg-white rounded-xl px-3 py-2 border border-black/5"
                  >
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-semibold text-[#1D1D1F] truncate">
                        {formatMonthLabel(snap.monthKey)}
                      </p>
                      <p className="text-[11px] text-[#6E6E73] tabular-nums">
                        {snap.itemCount} registos · {formatSnapshotSize(snap.sizeBytes)} ·{' '}
                        {formatDateTime(snap.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          triggerJsonStringDownload(
                            snap.json,
                            `prism-backup_${snap.monthKey}.json`
                          );
                          showToast(`Backup de ${formatMonthLabel(snap.monthKey)} descarregado!`);
                        }}
                        title="Descarregar ficheiro JSON"
                        className="h-7 px-2 rounded-lg bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#1D1D1F] text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3 h-3 text-[#0071E3]" />
                        <span>.json</span>
                      </button>
                      <button
                        type="button"
                        disabled={importingBackup}
                        onClick={async () => {
                          if (
                            !window.confirm(
                              `Restaurar os registos guardados no backup de ${formatMonthLabel(
                                snap.monthKey
                              )}?`
                            )
                          ) {
                            return;
                          }
                          setImportingBackup(true);
                          try {
                            const count = await restoreJsonBackup(
                              snap.json,
                              household.id,
                              user.uid,
                              repo
                            );
                            showToast(`Backup de ${formatMonthLabel(snap.monthKey)} restaurado (${count} registos)!`);
                          } catch {
                            showToast('Não foi possível restaurar este backup.', 'error');
                          } finally {
                            setImportingBackup(false);
                          }
                        }}
                        title="Restaurar este backup"
                        className="h-7 px-2 rounded-lg bg-[#F5F5F7] hover:bg-[#E8E8ED] text-emerald-700 text-[11.5px] font-medium cursor-pointer disabled:opacity-50"
                      >
                        Restaurar
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteMonthlySnapshot(snap.key);
                          setMonthlySnapshots((prev) => prev.filter((s) => s.key !== snap.key));
                          showToast('Snapshot removido.', 'info');
                        }}
                        aria-label="Eliminar snapshot"
                        className="h-7 w-7 rounded-lg hover:bg-red-50 text-[#86868B] hover:text-red-600 inline-flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* 5. UID Pessoal (para trancar Firestore Rules exclusivamente à tua conta) */}
        <section className="rounded-2xl bg-[#F5F5F7] p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[#1D1D1F]">
            <Shield className="w-4 h-4 text-[#0071E3]" />
            <span>Identificador da Tua Conta (UID)</span>
          </div>
          <p className="text-[12px] text-[#6E6E73] leading-relaxed">
            Registo público desativado na app. Este é o teu UID exclusivo para trancar a base de
            dados Firebase apenas à tua conta.
          </p>
          <div className="flex items-center justify-between gap-2 bg-white rounded-xl px-3 py-2 border border-black/5">
            <div className="min-w-0">
              <p className="text-[12.5px] font-medium text-[#1D1D1F] truncate">
                {user.displayName} ({user.email})
              </p>
              <p className="text-[11px] font-mono text-[#6E6E73] truncate">{user.uid}</p>
            </div>
            <button
              type="button"
              onClick={() => copyUid(user.uid)}
              className="shrink-0 h-8 px-2.5 rounded-lg bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#1D1D1F] text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer"
            >
              {copiedUid === user.uid ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Copiado</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar</span>
                </>
              )}
            </button>
          </div>
        </section>
      </div>
    </Modal>
  );
}
