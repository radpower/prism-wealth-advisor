import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  parseBankCsv,
  readCsvFileText,
  type ParsedBankRow,
} from '../../lib/bankCsvImport';
import { formatEuro } from '../../lib/format';
import { BrandAvatar } from '../ui/BrandAvatar';
import { Modal } from '../ui/Modal';
import { CardSelector } from '../wallet/CardSelector';

interface BankCsvImportModalProps {
  open: boolean;
  onClose: () => void;
}

export function BankCsvImportModal({ open, onClose }: BankCsvImportModalProps) {
  const { household, categories, quickExpenses, repo, showToast } = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [fileName, setFileName] = useState<string | null>(null);
  const [detectedFormat, setDetectedFormat] = useState<string | null>(null);
  const [rows, setRows] = useState<ParsedBankRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [applyBalanceDelta, setApplyBalanceDelta] = useState(false);
  const [importing, setImporting] = useState(false);
  const [dragging, setDragging] = useState(false);

  const selectedRows = useMemo(() => rows.filter((r) => r.selected), [rows]);
  const selectedOutflow = useMemo(
    () =>
      selectedRows
        .filter((r) => r.kind === 'expense')
        .reduce((s, r) => s + Math.abs(r.amount), 0),
    [selectedRows]
  );
  const selectedInflow = useMemo(
    () =>
      selectedRows
        .filter((r) => r.kind === 'income')
        .reduce((s, r) => s + Math.abs(r.amount), 0),
    [selectedRows]
  );

  if (!open || !household) return null;

  const resetState = () => {
    setFileName(null);
    setDetectedFormat(null);
    setRows([]);
    setError(null);
    setImporting(false);
  };

  const handleClose = () => {
    if (importing) return;
    resetState();
    onClose();
  };

  const processFile = async (file: File) => {
    setError(null);
    try {
      const text = await readCsvFileText(file);
      const parsed = parseBankCsv(text, categories, quickExpenses);
      if (parsed.rows.length === 0) {
        setError('Nenhum movimento válido encontrado neste ficheiro CSV.');
        return;
      }
      setFileName(file.name);
      setDetectedFormat(parsed.detectedFormat);
      setRows(parsed.rows);
    } catch (err) {
      console.error(err);
      setError(
        err instanceof Error ? err.message : 'Não foi possível ler o ficheiro CSV.'
      );
    }
  };

  const toggleRow = (id: string) => {
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, selected: !r.selected } : r))
    );
  };

  const updateRowCategory = (id: string, categoryId: string) => {
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, suggestedCategoryId: categoryId } : r))
    );
  };

  const selectAllExpenses = () => {
    setRows((prev) =>
      prev.map((r) => ({ ...r, selected: r.kind === 'expense' && !r.isDuplicate }))
    );
  };

  const selectNone = () => {
    setRows((prev) => prev.map((r) => ({ ...r, selected: false })));
  };

  const handleImport = async () => {
    if (selectedRows.length === 0 || importing) return;
    setImporting(true);
    try {
      let importedExpenses = 0;
      let importedIncomes = 0;

      for (const row of selectedRows) {
        if (row.kind === 'expense') {
          await repo.addQuickExpense(household.id, {
            templateId: null,
            name: row.cleanName,
            icon: row.icon,
            color: row.color,
            categoryId: row.suggestedCategoryId,
            amount: Math.abs(row.amount),
            monthKey: row.monthKey,
            spentAt: row.date,
            notes:
              row.rawDescription !== row.cleanName
                ? `CSV · ${row.rawDescription.slice(0, 120)}`
                : 'Importado via CSV',
            accountId: applyBalanceDelta ? accountId : null,
          });
          importedExpenses++;
        } else {
          await repo.saveIncome(
            household.id,
            {
              name: row.cleanName,
              amount: Math.abs(row.amount),
              isRecurring: false,
              monthKey: row.monthKey,
              endMonth: null,
              icon: 'CreditCard',
              color: '#10B981',
              notes: `CSV · ${row.rawDescription.slice(0, 120)}`,
              accountId,
            },
            undefined,
            { applyToAccount: applyBalanceDelta && Boolean(accountId) }
          );
          importedIncomes++;
        }
      }

      const parts: string[] = [];
      if (importedExpenses > 0) parts.push(`${importedExpenses} despesas`);
      if (importedIncomes > 0) parts.push(`${importedIncomes} entradas`);
      showToast(`Importação concluída: ${parts.join(' e ')} adicionadas!`);
      resetState();
      onClose();
    } catch (err) {
      console.error(err);
      showToast('Ocorreu um erro durante a importação dos movimentos.', 'error');
    } finally {
      setImporting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Importar Extrato Bancário (CSV)"
      subtitle="Revolut, Novo Banco, Caixa Geral, Santander, Millennium ou ActivoBank"
      maxWidthClass="sm:max-w-2xl"
    >
      <div className="space-y-4">
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.txt,text/csv"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void processFile(f);
          }}
        />

        {rows.length === 0 ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const f = e.dataTransfer.files?.[0];
              if (f) void processFile(f);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`rounded-2xl border-2 border-dashed p-8 text-center space-y-3 transition-all cursor-pointer ${
              dragging
                ? 'border-[#0071E3] bg-[#0071E3]/10'
                : 'border-black/15 dark:border-white/15 surface-tile hover:border-[#0071E3]/60'
            }`}
          >
            <div className="w-12 h-12 rounded-2xl mx-auto bg-[#0071E3]/12 text-[#0071E3] flex items-center justify-center">
              <FileSpreadsheet className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <p className="text-[15px] font-semibold text-[#1D1D1F]">
                Arrasta o ficheiro .csv do teu banco ou toca para escolher
              </p>
              <p className="text-[12.5px] text-[#6E6E73] max-w-md mx-auto">
                Deteta automaticamente marcas (Uber, Continente, Netflix, Galp...), categorias e
                evita importar movimentos duplicados.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0071E3] text-white text-[13px] font-semibold shadow-xs">
              <Upload className="w-4 h-4" />
              <span>Escolher ficheiro CSV</span>
            </span>
          </div>
        ) : (
          <>
            {/* Resumo do ficheiro detetado */}
            <div className="rounded-2xl surface-tile p-3.5 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                <div className="min-w-0">
                  <p className="text-[13.5px] font-semibold text-[#1D1D1F] truncate">
                    {fileName}{' '}
                    <span className="text-[11.5px] font-medium text-[#0071E3]">
                      · {detectedFormat}
                    </span>
                  </p>
                  <p className="text-[12px] text-[#6E6E73] tabular-nums">
                    {rows.length} movimentos lidos · {selectedRows.length} selecionados
                    {selectedOutflow > 0 && (
                      <>
                        {' · '}
                        <span className="money-sensitive inline-block">
                          -{formatEuro(selectedOutflow)}
                        </span>
                      </>
                    )}
                    {selectedInflow > 0 && (
                      <>
                        {' · '}
                        <span className="money-sensitive inline-block">
                          +{formatEuro(selectedInflow)}
                        </span>
                      </>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={selectAllExpenses}
                  className="h-7 px-2.5 rounded-lg surface-elevated text-[11.5px] font-medium text-[#1D1D1F] cursor-pointer"
                >
                  Só despesas novas
                </button>
                <button
                  type="button"
                  onClick={selectNone}
                  className="h-7 px-2.5 rounded-lg surface-elevated text-[11.5px] font-medium text-[#6E6E73] cursor-pointer"
                >
                  Limpar
                </button>
                <button
                  type="button"
                  onClick={resetState}
                  className="h-7 px-2.5 rounded-lg surface-elevated text-[11.5px] font-medium text-[#0071E3] cursor-pointer"
                >
                  Outro ficheiro
                </button>
              </div>
            </div>

            {/* Lista de movimentos para confirmar */}
            <div className="max-h-72 overflow-y-auto space-y-1.5 pr-0.5">
              {rows.map((row) => (
                <div
                  key={row.id}
                  className={`flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-2xl border transition-all ${
                    row.selected
                      ? 'surface-elevated border-[#0071E3]/35'
                      : 'surface-tile opacity-60'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => toggleRow(row.id)}
                      aria-label={`Selecionar ${row.cleanName}`}
                      className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                        row.selected
                          ? 'bg-[#0071E3] border-[#0071E3] text-white'
                          : 'border-black/20 dark:border-white/25'
                      }`}
                    >
                      {row.selected && <Check className="w-3.5 h-3.5" strokeWidth={2.8} />}
                    </button>

                    <BrandAvatar
                      billName={row.cleanName}
                      categoryIcon={row.icon}
                      categoryColor={row.color}
                      size="sm"
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="text-[13px] font-semibold text-[#1D1D1F] truncate">
                          {row.cleanName}
                        </p>
                        {row.isDuplicate && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full tint-amber shrink-0">
                            Já existe
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#86868B] truncate tabular-nums">
                        {row.dateKey.split('-').reverse().join('/')}
                        {row.rawDescription !== row.cleanName && ` · ${row.rawDescription}`}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {row.kind === 'expense' && categories.length > 0 && (
                      <select
                        value={row.suggestedCategoryId}
                        onChange={(e) => updateRowCategory(row.id, e.target.value)}
                        aria-label="Categoria"
                        className="hidden sm:block h-7 px-2 rounded-lg surface-input text-[11.5px] max-w-[125px]"
                      >
                        <option value="">Sem categoria</option>
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    )}

                    <span
                      className={`text-[13.5px] font-semibold tabular-nums money-sensitive ${
                        row.kind === 'income' ? 'text-emerald-500' : 'text-[#1D1D1F]'
                      }`}
                    >
                      {row.kind === 'income'
                        ? `+${formatEuro(Math.abs(row.amount))}`
                        : `-${formatEuro(Math.abs(row.amount))}`}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Associação opcional a cartão */}
            <div className="space-y-2 pt-1">
              <CardSelector
                value={accountId}
                onChange={setAccountId}
                label="Associar movimentos a um cartão (opcional)"
                noneLabel="Não associar a cartão"
              />
              {accountId && (
                <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl surface-tile cursor-pointer">
                  <span className="text-[12px] text-[#6E6E73]">
                    Ajustar também o saldo atual do cartão selecionado (desliga se o saldo já está atualizado)
                  </span>
                  <input
                    type="checkbox"
                    checked={applyBalanceDelta}
                    onChange={(e) => setApplyBalanceDelta(e.target.checked)}
                    className="w-4 h-4 accent-[#0071E3] cursor-pointer shrink-0"
                  />
                </label>
              )}
            </div>
          </>
        )}

        {error && (
          <div className="rounded-xl tint-red px-3.5 py-2.5 flex items-start gap-2 text-[12.5px]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Rodapé */}
        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={importing}
            onClick={handleClose}
            className="h-10 px-4 rounded-xl surface-tile text-[13.5px] font-medium text-[#1D1D1F] cursor-pointer"
          >
            Cancelar
          </button>
          {rows.length > 0 && (
            <button
              type="button"
              disabled={importing || selectedRows.length === 0}
              onClick={handleImport}
              className="h-10 px-5 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] disabled:opacity-45 text-white text-[13.5px] font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              {importing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>A importar...</span>
                </>
              ) : (
                <span>
                  Importar {selectedRows.length}{' '}
                  {selectedRows.length === 1 ? 'movimento' : 'movimentos'}
                </span>
              )}
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
