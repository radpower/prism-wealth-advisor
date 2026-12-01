import { useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { useHub } from '../../context/PersonalHubContext';
import {
  getAutoBackupPrefs,
  hasSnapshotForMonth,
  saveMonthlySnapshot,
} from '../../lib/autoBackup';
import {
  buildBackupPayload,
  countBackupItems,
  triggerJsonStringDownload,
} from '../../lib/backupJson';
import { formatMonthLabel, getCurrentMonthKey } from '../../lib/format';

/**
 * Executa silenciosamente 1 backup automático completo por mês (guardado em IndexedDB
 * neste dispositivo, com histórico até 12 meses) assim que os dados sincronizam.
 */
export function AutoBackupManager() {
  const {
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
    bankAccountsLoaded,
    quickTemplatesLoaded,
    showToast,
  } = useApp();

  const {
    calendarEvents,
    tasks,
    healthEntries,
    habits,
    notes,
    documents,
    shoppingItems,
  } = useHub();

  const attemptedKeyRef = useRef<string | null>(null);

  const latestRef = useRef({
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

  latestRef.current = {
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
  };

  useEffect(() => {
    if (!household?.id || !bankAccountsLoaded || !quickTemplatesLoaded) return;
    const prefs = getAutoBackupPrefs();
    if (!prefs.enabled) return;

    const currentMonth = getCurrentMonthKey();
    const attemptKey = `${household.id}::${currentMonth}`;
    if (attemptedKeyRef.current === attemptKey) return;

    // Aguarda 4s após sincronização inicial para capturar todas as coleções completas
    const timer = window.setTimeout(async () => {
      try {
        const alreadySaved = await hasSnapshotForMonth(household.id, currentMonth);
        if (alreadySaved) {
          attemptedKeyRef.current = attemptKey;
          return;
        }

        const snap = latestRef.current;
        if (!snap.household) return;

        const payload = buildBackupPayload({
          household: snap.household,
          selectedMonth: snap.selectedMonth,
          categories: snap.categories,
          bills: snap.bills,
          payments: snap.payments,
          quickTemplates: snap.quickTemplates,
          quickExpenses: snap.quickExpenses,
          savingsGoals: snap.savingsGoals,
          incomes: snap.incomes,
          splits: snap.splits,
          bankAccounts: snap.bankAccounts,
          calendarEvents: snap.calendarEvents,
          tasks: snap.tasks,
          healthEntries: snap.healthEntries,
          habits: snap.habits,
          notes: snap.notes,
          documents: snap.documents,
          shoppingItems: snap.shoppingItems,
        });

        if (countBackupItems(payload) === 0) return;

        const saved = await saveMonthlySnapshot(snap.household.id, currentMonth, payload);
        attemptedKeyRef.current = attemptKey;

        const monthLabel = formatMonthLabel(currentMonth);
        const filename = `radar-pessoal-backup_${currentMonth}.json`;

        if (prefs.autoDownloadFile) {
          triggerJsonStringDownload(saved.json, filename);
          showToast(`Backup mensal automático de ${monthLabel} descarregado!`, 'info');
        } else {
          showToast(`Backup automático de ${monthLabel} guardado no dispositivo.`, 'info', {
            label: 'Descarregar .json',
            onClick: () => triggerJsonStringDownload(saved.json, filename),
          });
        }
      } catch (err) {
        console.error('Erro no backup automático mensal:', err);
      }
    }, 4000);

    return () => window.clearTimeout(timer);
  }, [household?.id, bankAccountsLoaded, quickTemplatesLoaded, showToast]);

  return null;
}
