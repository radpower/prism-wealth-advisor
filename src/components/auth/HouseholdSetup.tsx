import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CreditCard,
  Globe,
  LogOut,
  Sparkles,
  User,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getCurrentMonthKey, parseCurrencyInput } from '../../lib/format';
import { setWeeklyCashPref } from '../../lib/weeklyCashPref';
import type { BankKey } from '../../types';
import { AppLogo } from '../ui/AppLogo';
import { BankBrandMark } from '../wallet/BankCardVisual';

interface BankPreset {
  bankKey: BankKey;
  defaultName: string;
  subtitle: string;
  colorFrom: string;
  colorTo: string;
}

const PT_BANK_PRESETS: BankPreset[] = [
  { bankKey: 'novobanco', defaultName: 'Novo Banco', subtitle: 'Débito · Multibanco', colorFrom: '#008A5E', colorTo: '#003525' },
  { bankKey: 'cgd', defaultName: 'Caixa Geral', subtitle: 'CGD · Multibanco', colorFrom: '#0066BD', colorTo: '#00234D' },
  { bankKey: 'revolut', defaultName: 'Revolut', subtitle: 'Digital · Visa/MC', colorFrom: '#191C28', colorTo: '#312E81' },
  { bankKey: 'millennium', defaultName: 'Millennium bcp', subtitle: 'Débito · Multibanco', colorFrom: '#C81059', colorTo: '#580728' },
  { bankKey: 'santander', defaultName: 'Santander', subtitle: 'Débito · Multibanco', colorFrom: '#EC0000', colorTo: '#6B0000' },
  { bankKey: 'activobank', defaultName: 'ActivoBank', subtitle: 'Digital · Multibanco', colorFrom: '#0066FF', colorTo: '#002666' },
  { bankKey: 'moey', defaultName: 'moey!', subtitle: 'Digital · MB WAY', colorFrom: '#00A88F', colorTo: '#004D42' },
  { bankKey: 'cash', defaultName: 'Carteira', subtitle: 'Dinheiro físico · €', colorFrom: '#6D4C2D', colorTo: '#2A1B0E' },
];

function suggestCleanName(rawName: string, email: string): string {
  const cleaned = rawName.trim();
  const emailPrefix = email.split('@')[0]?.trim().toLowerCase() ?? '';
  if (!cleaned || cleaned.toLowerCase() === 'utilizador' || cleaned.toLowerCase() === 'user') {
    return '';
  }
  if (cleaned.toLowerCase() === emailPrefix) {
    // Tenta extrair o primeiro nome limpo de ex: "tiago.silva99" -> "Tiago"
    const firstToken = cleaned.split(/[._-]/)[0]?.replace(/\d+$/g, '') ?? '';
    if (firstToken.length >= 2) {
      return firstToken.charAt(0).toUpperCase() + firstToken.slice(1);
    }
    return '';
  }
  return cleaned;
}

export function HouseholdSetup() {
  const {
    user,
    household,
    bankAccounts,
    repo,
    logout,
    showToast,
    lang,
    setLang,
    tx,
    isDemoMode,
    onboardingPreviewOpen,
    setOnboardingPreviewOpen,
    updateUserDisplayName,
  } = useApp();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [displayName, setDisplayName] = useState(() =>
    user ? suggestCleanName(user.displayName, user.email) : ''
  );
  const [spaceName, setSpaceName] = useState(household?.name || 'Prism');

  const [selectedBanks, setSelectedBanks] = useState<BankKey[]>(['novobanco', 'revolut', 'cash']);
  const [bankBalances, setBankBalances] = useState<Record<string, string>>({});

  const [monthlyIncomeName, setMonthlyIncomeName] = useState('');
  const [monthlyIncomeAmount, setMonthlyIncomeAmount] = useState('');
  const [enableWeeklyCash, setEnableWeeklyCash] = useState(false);
  const [weeklyCashAmount, setWeeklyCashAmount] = useState('20');
  const [busy, setBusy] = useState(false);

  const selectedPresets = useMemo(
    () => PT_BANK_PRESETS.filter((p) => selectedBanks.includes(p.bankKey)),
    [selectedBanks]
  );

  if (!user) return null;

  const isPreviewOnExistingSpace = Boolean(household && onboardingPreviewOpen);

  const toggleBank = (key: BankKey) => {
    setSelectedBanks((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleFinish = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanDisplayName = displayName.trim() || tx('User', 'Utilizador');
    const cleanSpaceName = spaceName.trim() || 'Prism';
    setBusy(true);

    try {
      let targetHouseholdId = household?.id ?? '';

      if (household) {
        // Modo preview/re-configuração sobre espaço já existente
        await updateUserDisplayName(cleanDisplayName);
        if (cleanSpaceName !== household.name) {
          await repo.updateHousehold(household.id, { name: cleanSpaceName });
        }
        // Cria apenas os bancos selecionados que ainda não existem
        const existingKeys = new Set(bankAccounts.map((b) => b.bankKey));
        let sortOrder = bankAccounts.length;
        for (const preset of selectedPresets) {
          if (existingKeys.has(preset.bankKey)) continue;
          const bal = parseCurrencyInput(bankBalances[preset.bankKey] ?? '') ?? 0;
          await repo.saveBankAccount(household.id, {
            name: preset.defaultName,
            bankKey: preset.bankKey,
            balance: Math.max(0, bal),
            last4: '',
            colorFrom: preset.colorFrom,
            colorTo: preset.colorTo,
            sortOrder: sortOrder++,
          });
        }
      } else {
        // Primeiro arranque real de uma nova instalação
        targetHouseholdId = await repo.createHousehold(cleanSpaceName, {
          ...user,
          displayName: cleanDisplayName,
        });
        await updateUserDisplayName(cleanDisplayName).catch(() => {});

        let sortOrder = 0;
        for (const preset of selectedPresets) {
          const bal = parseCurrencyInput(bankBalances[preset.bankKey] ?? '') ?? 0;
          await repo.saveBankAccount(targetHouseholdId, {
            name: preset.defaultName,
            bankKey: preset.bankKey,
            balance: Math.max(0, bal),
            last4: '',
            colorFrom: preset.colorFrom,
            colorTo: preset.colorTo,
            sortOrder: sortOrder++,
          });
        }
      }

      // Rendimento mensal opcional
      const parsedIncome = parseCurrencyInput(monthlyIncomeAmount);
      if (targetHouseholdId && parsedIncome && parsedIncome > 0) {
        await repo.saveIncome(targetHouseholdId, {
          name: monthlyIncomeName.trim() || tx('Monthly Income', 'Rendimento Mensal'),
          amount: parsedIncome,
          icon: 'Wallet',
          color: '#10B981',
          isRecurring: true,
          monthKey: getCurrentMonthKey(),
          endMonth: null,
          notes: '',
        });
      }

      // Preferência do lembrete semanal em dinheiro
      if (targetHouseholdId) {
        const weeklyNum = Number(weeklyCashAmount);
        setWeeklyCashPref(targetHouseholdId, {
          enabled: enableWeeklyCash,
          amount: Number.isFinite(weeklyNum) && weeklyNum > 0 ? weeklyNum : 20,
        });
      }

      if (onboardingPreviewOpen) {
        setOnboardingPreviewOpen(false);
        if (window.location.search.includes('onboarding=1')) {
          const url = new URL(window.location.href);
          url.searchParams.delete('onboarding');
          window.history.replaceState({}, '', url.pathname + url.search);
        }
      }

      showToast(
        tx(
          `Welcome to Prism, ${cleanDisplayName}!`,
          `Bem-vindo ao Prism, ${cleanDisplayName}!`
        )
      );
    } catch (err) {
      console.error(err);
      showToast(
        tx(
          'Could not finish setup. Please check your Firestore Rules.',
          'Não foi possível concluir a configuração. Verifica as Firestore Rules.'
        ),
        'error'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="min-h-dvh flex flex-col items-center justify-center px-4 py-10 relative overflow-hidden"
      style={{
        background:
          'radial-gradient(75% 55% at 18% 12%, rgba(56, 189, 248, 0.16) 0%, transparent 58%), radial-gradient(65% 50% at 86% 18%, rgba(129, 140, 248, 0.16) 0%, transparent 56%), radial-gradient(55% 42% at 78% 82%, rgba(244, 114, 182, 0.10) 0%, transparent 58%), radial-gradient(60% 45% at 25% 92%, rgba(52, 211, 153, 0.12) 0%, transparent 60%)',
      }}
    >
      <div className="w-full max-w-lg space-y-5 animate-slide-up relative z-10">
        {/* Cabeçalho Prism + Indicador de Passos */}
        <div className="text-center space-y-3">
          <div className="flex items-center justify-center">
            <AppLogo size="md" animated />
          </div>
          <div>
            <p className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-[#0071E3]">
              {tx(`Step ${step} of 3`, `Passo ${step} de 3`)}
              {isPreviewOnExistingSpace && ` · ${tx('Setup Preview', 'Pré-visualização')}`}
            </p>
            <h1 className="font-display text-[26px] font-bold tracking-[-0.03em] text-[#1D1D1F] mt-1">
              {step === 1
                ? tx('Welcome to Prism', 'Bem-vindo ao Prism')
                : step === 2
                ? tx('Choose your cards & wallet', 'Escolhe os teus cartões & carteira')
                : tx('Income & Preferences', 'Rendimento & Preferências')}
            </h1>
            <p className="text-[13.5px] text-[#6E6E73] mt-1">
              {step === 1
                ? tx(
                    'Set your language and how Prism should greet you.',
                    'Escolhe o teu idioma e como o Prism te deve tratar.'
                  )
                : step === 2
                ? tx(
                    'Pick the Portuguese banks you use (optional — you can edit later).',
                    'Seleciona os bancos em Portugal que usas (opcional — podes editar depois).'
                  )
                : tx(
                    'Optional monthly income so your Free Balance works from day 1.',
                    'Rendimento mensal opcional para o teu Saldo Livre funcionar desde o dia 1.'
                  )}
            </p>
          </div>

          {/* Barra de progresso 3 passos */}
          <div className="flex items-center justify-center gap-2 pt-1">
            {[1, 2, 3].map((s) => (
              <span
                key={s}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  s === step
                    ? 'w-10 bg-[#0071E3]'
                    : s < step
                    ? 'w-6 bg-emerald-500'
                    : 'w-6 bg-black/10 dark:bg-white/15'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Cartão do Wizard */}
        <form onSubmit={handleFinish} className="apple-card rounded-[28px] p-6 sm:p-7 space-y-5">
          {step === 1 && (
            <div className="space-y-4">
              {/* Idioma */}
              <div className="rounded-2xl surface-tile p-3.5 flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2.5">
                  <Globe className="w-4 h-4 text-[#0071E3]" />
                  <div>
                    <p className="text-[13.5px] font-semibold text-[#1D1D1F]">
                      {tx('Language', 'Idioma')}
                    </p>
                    <p className="text-[11.5px] text-[#6E6E73]">
                      {tx('Euro (€) stays active in both', 'Euro (€) ativo em ambos')}
                    </p>
                  </div>
                </div>
                <div className="inline-flex items-center p-1 rounded-xl surface-pill-bar gap-1">
                  <button
                    type="button"
                    onClick={() => setLang('en')}
                    className={`h-8 px-3 rounded-lg text-[12.5px] font-semibold transition-all cursor-pointer ${
                      lang === 'en' ? 'bg-[#0071E3] text-white' : 'text-[#6E6E73]'
                    }`}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    onClick={() => setLang('pt')}
                    className={`h-8 px-3 rounded-lg text-[12.5px] font-semibold transition-all cursor-pointer ${
                      lang === 'pt' ? 'bg-[#0071E3] text-white' : 'text-[#6E6E73]'
                    }`}
                  >
                    Português
                  </button>
                </div>
              </div>

              {/* Nome do utilizador */}
              <div>
                <label className="block text-[12.5px] font-medium text-[#6E6E73] mb-1.5 ml-1">
                  {tx('What should Prism call you?', 'Como queres que o Prism te trate?')}
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#86868B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    autoFocus
                    maxLength={60}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder={tx('e.g. Tiago, Sofia, João...', 'Ex: Tiago, Sofia, João...')}
                    className="w-full pl-10 pr-4 py-3 rounded-2xl surface-input text-[15px]"
                  />
                </div>
              </div>

              {/* Nome do espaço */}
              <div>
                <label className="block text-[12.5px] font-medium text-[#6E6E73] mb-1.5 ml-1">
                  {tx('Workspace name', 'Nome do espaço pessoal')}
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={spaceName}
                  onChange={(e) => setSpaceName(e.target.value)}
                  placeholder="Prism"
                  className="w-full px-4 py-3 rounded-2xl surface-input text-[15px]"
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2.5">
                {PT_BANK_PRESETS.map((preset) => {
                  const active = selectedBanks.includes(preset.bankKey);
                  return (
                    <button
                      key={preset.bankKey}
                      type="button"
                      onClick={() => toggleBank(preset.bankKey)}
                      className={`p-3 rounded-2xl border text-left transition-all flex items-center gap-2.5 cursor-pointer ${
                        active
                          ? 'tint-blue ring-1 ring-[#0071E3]/40'
                          : 'surface-tile opacity-80 hover:opacity-100'
                      }`}
                    >
                      <BankBrandMark bankKey={preset.bankKey} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-semibold text-[#1D1D1F] truncate">
                          {preset.defaultName}
                        </p>
                        <p className="text-[10.5px] text-[#6E6E73] truncate">{preset.subtitle}</p>
                      </div>
                      {active && <Check className="w-4 h-4 text-[#0071E3] shrink-0" />}
                    </button>
                  );
                })}
              </div>

              {selectedPresets.length > 0 && (
                <div className="rounded-2xl surface-tile p-3.5 space-y-2.5">
                  <p className="text-[11.5px] font-semibold uppercase tracking-wider text-[#86868B] flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>
                      {tx('Initial balances (optional)', 'Saldos iniciais (opcional)')}
                    </span>
                  </p>
                  <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                    {selectedPresets.map((preset) => (
                      <div key={preset.bankKey} className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-medium text-[#1D1D1F] truncate">
                          {preset.defaultName}
                        </span>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={bankBalances[preset.bankKey] ?? ''}
                          onChange={(e) =>
                            setBankBalances((prev) => ({
                              ...prev,
                              [preset.bankKey]: e.target.value,
                            }))
                          }
                          placeholder="0,00 €"
                          className="w-28 h-8 px-2.5 rounded-xl surface-input text-[13px] text-right tabular-nums"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="rounded-2xl surface-tile p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-emerald-500" />
                  <p className="text-[13.5px] font-semibold text-[#1D1D1F]">
                    {tx('Monthly Income (optional)', 'Rendimento Mensal (opcional)')}
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    maxLength={60}
                    value={monthlyIncomeName}
                    onChange={(e) => setMonthlyIncomeName(e.target.value)}
                    placeholder={tx('e.g. Salary, Scholarship', 'Ex: Salário, Bolsa')}
                    className="h-10 px-3.5 rounded-xl surface-input text-[13.5px]"
                  />
                  <input
                    type="text"
                    inputMode="decimal"
                    value={monthlyIncomeAmount}
                    onChange={(e) => setMonthlyIncomeAmount(e.target.value)}
                    placeholder={tx('Amount in € (e.g. 1250)', 'Valor em € (ex: 1250)')}
                    className="h-10 px-3.5 rounded-xl surface-input text-[13.5px] tabular-nums"
                  />
                </div>
              </div>

              <div className="rounded-2xl surface-tile p-4 space-y-2.5">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <p className="text-[13.5px] font-semibold text-[#1D1D1F]">
                      {tx('Weekly Cash Top-up Reminder', 'Lembrete Semanal em Dinheiro')}
                    </p>
                    <p className="text-[11.5px] text-[#6E6E73]">
                      {tx(
                        'Optional weekly prompt to add physical cash to your wallet in 1 tap.',
                        'Aviso semanal opcional para adicionar dinheiro físico à carteira em 1 toque.'
                      )}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={enableWeeklyCash}
                    onChange={(e) => setEnableWeeklyCash(e.target.checked)}
                    className="w-4.5 h-4.5 accent-[#0071E3] rounded cursor-pointer shrink-0"
                  />
                </label>

                {enableWeeklyCash && (
                  <div className="flex items-center gap-2 pt-1">
                    <span className="text-[12px] text-[#6E6E73]">
                      {tx('Weekly amount (€):', 'Valor semanal (€):')}
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={10000}
                      step="0.5"
                      value={weeklyCashAmount}
                      onChange={(e) => setWeeklyCashAmount(e.target.value)}
                      className="w-24 h-8 px-2.5 rounded-lg surface-input text-[13px] font-semibold tabular-nums"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Botões de Navegação do Wizard */}
          <div className="flex items-center justify-between gap-2.5 pt-2">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                className="h-11 px-4 rounded-2xl surface-tile text-[14px] font-medium text-[#1D1D1F] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{tx('Back', 'Voltar')}</span>
              </button>
            ) : isPreviewOnExistingSpace ? (
              <button
                type="button"
                onClick={() => setOnboardingPreviewOpen(false)}
                className="h-11 px-4 rounded-2xl surface-tile text-[14px] font-medium text-[#6E6E73] hover:text-[#1D1D1F] cursor-pointer"
              >
                {tx('Close preview', 'Fechar preview')}
              </button>
            ) : (
              <div />
            )}

            {step < 3 ? (
              <button
                type="button"
                disabled={step === 1 && !displayName.trim()}
                onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
                className="h-11 px-6 rounded-2xl bg-[#0071E3] hover:bg-[#0077ED] disabled:opacity-45 text-white font-semibold text-[14.5px] inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <span>{tx('Continue', 'Continuar')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={busy}
                className="h-11 px-6 rounded-2xl bg-gradient-to-r from-[#0A84FF] to-[#0066E0] hover:from-[#1E90FF] hover:to-[#0071E3] disabled:opacity-50 text-white font-semibold text-[14.5px] inline-flex items-center gap-2 shadow-lg shadow-[#0071E3]/25 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  {busy
                    ? tx('Setting up Prism...', 'A preparar o Prism...')
                    : tx('Launch Prism', 'Entrar no Prism')}
                </span>
              </button>
            )}
          </div>
        </form>

        {!isPreviewOnExistingSpace && !isDemoMode && (
          <button
            type="button"
            onClick={logout}
            className="w-full py-2 text-[13px] text-[#6E6E73] hover:text-[#1D1D1F] flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>
              {tx('Sign out', 'Terminar sessão')} ({user.email})
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
