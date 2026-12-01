import { MONTH_NAMES_PT } from '../../lib/format';

interface MonthPickerProps {
  value: string; // "" ou "YYYY-MM"
  onChange: (nextValue: string) => void;
  optional?: boolean;
  emptyLabel?: string;
  /** Quando true e o utilizador escolhe um mês já passado no ano atual, sugere o ano seguinte (ideal para metas futuras) */
  preferFuture?: boolean;
}

const VALID_MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function MonthPicker({
  value,
  onChange,
  optional = false,
  emptyLabel = 'Sem mês definido',
  preferFuture = false,
}: MonthPickerProps) {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  const match = VALID_MONTH_RE.exec(value);
  const selectedYear = match ? Number(match[1]) : null;
  const selectedMonth = match ? Number(match[2]) : null;

  const years: number[] = [];
  for (let y = currentYear - 1; y <= currentYear + 8; y++) {
    years.push(y);
  }
  if (selectedYear && !years.includes(selectedYear)) {
    years.push(selectedYear);
    years.sort((a, b) => a - b);
  }

  const handleMonthChange = (rawMonth: string) => {
    if (!rawMonth) {
      onChange('');
      return;
    }
    const m = Number(rawMonth);
    let y = selectedYear;
    if (!y) {
      y = preferFuture && m < currentMonth ? currentYear + 1 : currentYear;
    }
    onChange(`${y}-${String(m).padStart(2, '0')}`);
  };

  const handleYearChange = (rawYear: string) => {
    const y = Number(rawYear);
    const m = selectedMonth ?? currentMonth;
    onChange(`${y}-${String(m).padStart(2, '0')}`);
  };

  return (
    <div className="grid grid-cols-12 gap-2">
      <select
        value={selectedMonth ? String(selectedMonth) : ''}
        onChange={(e) => handleMonthChange(e.target.value)}
        aria-label="Mês"
        className={`${
          selectedMonth ? 'col-span-7' : 'col-span-12'
        } px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] border border-transparent focus:border-[#0071E3] focus:bg-white focus:outline-none text-[14.5px] text-[#1D1D1F] cursor-pointer`}
      >
        {optional && <option value="">{emptyLabel}</option>}
        {MONTH_NAMES_PT.map((label, idx) => (
          <option key={label} value={String(idx + 1)}>
            {label}
          </option>
        ))}
      </select>

      {selectedMonth !== null && (
        <select
          value={String(selectedYear ?? currentYear)}
          onChange={(e) => handleYearChange(e.target.value)}
          aria-label="Ano"
          className="col-span-5 px-3 py-2.5 rounded-2xl bg-[#F5F5F7] border border-transparent focus:border-[#0071E3] focus:bg-white focus:outline-none text-[14.5px] font-medium tabular-nums text-[#1D1D1F] cursor-pointer"
        >
          {years.map((y) => (
            <option key={y} value={String(y)}>
              {y}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
