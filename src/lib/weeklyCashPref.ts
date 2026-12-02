export interface WeeklyCashPref {
  enabled: boolean;
  amount: number;
}

const KEY_PREFIX = 'prism_weekly_cash_pref_v1_';
export const WEEKLY_CASH_PREF_EVENT = 'prism-weekly-cash-pref-changed';

export function getWeeklyCashPref(householdId: string, isDemoMode = false): WeeklyCashPref {
  try {
    const raw = localStorage.getItem(`${KEY_PREFIX}${householdId}`);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<WeeklyCashPref>;
      const amt = Number(parsed.amount);
      return {
        enabled: Boolean(parsed.enabled),
        amount: Number.isFinite(amt) && amt > 0 && amt <= 10000 ? Math.round(amt * 100) / 100 : 20,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { enabled: isDemoMode, amount: 20 };
}

export function setWeeklyCashPref(householdId: string, pref: WeeklyCashPref): WeeklyCashPref {
  const clean: WeeklyCashPref = {
    enabled: Boolean(pref.enabled),
    amount:
      Number.isFinite(pref.amount) && pref.amount > 0 && pref.amount <= 10000
        ? Math.round(pref.amount * 100) / 100
        : 20,
  };
  try {
    localStorage.setItem(`${KEY_PREFIX}${householdId}`, JSON.stringify(clean));
    window.dispatchEvent(new CustomEvent(WEEKLY_CASH_PREF_EVENT, { detail: householdId }));
  } catch {
    // ignore storage errors
  }
  return clean;
}
