import { formatEuro, formatMonthLabel } from './format';
import type { BankAccount, Category, IncomeEntry, MonthlyBillItem, QuickExpense } from '../types';

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function openMonthlyPdfReport(params: {
  monthKey: string;
  userName: string;
  spaceName: string;
  bankAccounts: BankAccount[];
  incomes: IncomeEntry[];
  items: MonthlyBillItem[];
  quickExpenses: QuickExpense[];
  categories: Category[];
}): boolean {
  const { monthKey, userName, spaceName, bankAccounts, incomes, items, quickExpenses, categories } =
    params;

  const monthLabel = formatMonthLabel(monthKey);
  const totalIncome = incomes.reduce((s, i) => s + i.amount, 0);
  const totalBills = items.reduce((s, i) => s + i.effectiveAmount, 0);
  const totalQuick = quickExpenses.reduce((s, e) => s + e.amount, 0);
  const totalOutflow = totalBills + totalQuick;
  const netBalance = totalIncome - totalOutflow;
  const totalCards = bankAccounts.reduce((s, a) => s + a.balance, 0);
  const paidBills = items.filter((i) => i.isPaid).length;

  // Distribuição por categoria
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const catTotals = new Map<string, { name: string; amount: number; budget: number | null }>();
  for (const item of items) {
    const key = item.category?.id ?? 'other';
    const cur = catTotals.get(key) ?? {
      name: item.category?.name ?? 'Outras contas',
      amount: 0,
      budget: item.category?.monthlyBudget ?? null,
    };
    cur.amount += item.effectiveAmount;
    catTotals.set(key, cur);
  }
  for (const exp of quickExpenses) {
    const linked = exp.categoryId ? catMap.get(exp.categoryId) : undefined;
    const key = linked ? linked.id : `q:${exp.name.toLowerCase()}`;
    const cur = catTotals.get(key) ?? {
      name: linked ? linked.name : exp.name,
      amount: 0,
      budget: linked?.monthlyBudget ?? null,
    };
    cur.amount += exp.amount;
    catTotals.set(key, cur);
  }
  const sortedCats = Array.from(catTotals.values()).sort((a, b) => b.amount - a.amount);

  const generatedAt = new Intl.DateTimeFormat('pt-PT', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());

  const html = `<!doctype html>
<html lang="pt-PT">
<head>
  <meta charset="UTF-8" />
  <title>Relatório Mensal · ${escapeHtml(monthLabel)} · Radar Pessoal</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
      color: #1D1D1F;
      background: #FFFFFF;
      margin: 0;
      padding: 20px;
      line-height: 1.45;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .container { max-width: 780px; margin: 0 auto; }
    .top {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      border-bottom: 2px solid #1D1D1F;
      padding-bottom: 14px;
      margin-bottom: 20px;
    }
    .brand { font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #0071E3; }
    h1 { font-size: 24px; margin: 4px 0 0; letter-spacing: -0.02em; }
    .meta { text-align: right; font-size: 11.5px; color: #6E6E73; }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 20px; }
    .kpi {
      background: #F5F5F7;
      border-radius: 12px;
      padding: 12px 14px;
      border: 1px solid #E5E5EA;
    }
    .kpi-label { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #6E6E73; }
    .kpi-val { font-size: 18px; font-weight: 700; margin-top: 4px; font-variant-numeric: tabular-nums; }
    .green { color: #047857; }
    .red { color: #B91C1C; }
    .blue { color: #0071E3; }
    h2 {
      font-size: 14px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #6E6E73;
      margin: 22px 0 8px;
      border-bottom: 1px solid #E5E5EA;
      padding-bottom: 5px;
    }
    table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
    th, td { text-align: left; padding: 7px 8px; border-bottom: 1px solid #EFEFF4; }
    th { font-size: 10.5px; text-transform: uppercase; color: #86868B; font-weight: 700; }
    .num { text-align: right; font-variant-numeric: tabular-nums; font-weight: 600; }
    .badge {
      display: inline-block;
      font-size: 10px;
      font-weight: 700;
      padding: 2px 7px;
      border-radius: 999px;
    }
    .b-paid { background: #D1FAE5; color: #065F46; }
    .b-pending { background: #FEF3C7; color: #92400E; }
    .b-dd { background: #DBEAFE; color: #1E40AF; margin-left: 4px; }
    .bar-wrap { height: 6px; width: 110px; background: #E5E5EA; border-radius: 999px; overflow: hidden; display: inline-block; vertical-align: middle; margin-right: 8px; }
    .bar-fill { height: 100%; background: #0071E3; border-radius: 999px; }
    .footer { margin-top: 28px; padding-top: 10px; border-top: 1px solid #E5E5EA; font-size: 10.5px; color: #86868B; display: flex; justify-content: space-between; }
    .print-bar {
      margin-bottom: 16px;
      padding: 10px 14px;
      background: #EFF6FF;
      border: 1px solid #BFDBFE;
      border-radius: 12px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 12.5px;
    }
    .print-btn {
      background: #0071E3;
      color: #fff;
      border: none;
      padding: 7px 14px;
      border-radius: 8px;
      font-weight: 600;
      cursor: pointer;
    }
    @media print {
      body { padding: 0; }
      .print-bar { display: none; }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="print-bar">
      <span>Pronto para guardar como <strong>PDF</strong> (Escolhe "Guardar como PDF" na janela de impressão).</span>
      <button class="print-btn" onclick="window.print()">Guardar / Imprimir PDF</button>
    </div>

    <div class="top">
      <div>
        <div class="brand">Radar Pessoal · Relatório Financeiro</div>
        <h1>${escapeHtml(monthLabel)}</h1>
      </div>
      <div class="meta">
        <div><strong>${escapeHtml(userName)}</strong> · ${escapeHtml(spaceName)}</div>
        <div>Emitido em ${escapeHtml(generatedAt)}</div>
      </div>
    </div>

    <div class="kpis">
      <div class="kpi">
        <div class="kpi-label">Entradas</div>
        <div class="kpi-val green">+${escapeHtml(formatEuro(totalIncome))}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Contas (${paidBills}/${items.length})</div>
        <div class="kpi-val">${escapeHtml(formatEuro(totalBills))}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Gastos Rápidos</div>
        <div class="kpi-val">${escapeHtml(formatEuro(totalQuick))}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Saldo do Mês</div>
        <div class="kpi-val ${netBalance >= 0 ? 'blue' : 'red'}">${netBalance >= 0 ? '+' : ''}${escapeHtml(formatEuro(netBalance))}</div>
      </div>
    </div>

    ${
      bankAccounts.length > 0
        ? `<h2>Cartões &amp; Carteira (Total: ${escapeHtml(formatEuro(totalCards))})</h2>
        <table>
          <thead><tr><th>Conta / Cartão</th><th class="num">Saldo Atual</th></tr></thead>
          <tbody>
            ${bankAccounts
              .map(
                (a) =>
                  `<tr><td>${escapeHtml(a.name)}${a.last4 ? ` · •••• ${escapeHtml(a.last4)}` : ''}</td><td class="num">${escapeHtml(formatEuro(a.balance))}</td></tr>`
              )
              .join('')}
          </tbody>
        </table>`
        : ''
    }

    ${
      sortedCats.length > 0
        ? `<h2>Distribuição por Categoria</h2>
        <table>
          <thead><tr><th>Categoria</th><th>Peso</th><th class="num">Orçamento</th><th class="num">Gasto</th></tr></thead>
          <tbody>
            ${sortedCats
              .map((c) => {
                const pct =
                  totalOutflow > 0
                    ? Math.min(100, Math.max(0, Math.round((c.amount / totalOutflow) * 100)))
                    : 0;
                return `<tr>
                  <td>${escapeHtml(c.name)}</td>
                  <td><span class="bar-wrap"><span class="bar-fill" style="width:${pct}%"></span></span>${pct}%</td>
                  <td class="num">${c.budget ? escapeHtml(formatEuro(c.budget)) : '—'}</td>
                  <td class="num">${escapeHtml(formatEuro(c.amount))}</td>
                </tr>`;
              })
              .join('')}
          </tbody>
        </table>`
        : ''
    }

    <h2>Contas Fixas &amp; Subscrições (${items.length})</h2>
    ${
      items.length === 0
        ? '<p style="font-size:12.5px;color:#6E6E73;">Sem contas registadas neste mês.</p>'
        : `<table>
            <thead><tr><th>Conta</th><th>Categoria</th><th>Dia</th><th>Estado</th><th class="num">Valor</th></tr></thead>
            <tbody>
              ${items
                .map(
                  (i) => `<tr>
                    <td><strong>${escapeHtml(i.bill.name)}</strong>${i.bill.isDirectDebit ? '<span class="badge b-dd">Débito direto</span>' : ''}</td>
                    <td>${escapeHtml(i.category?.name ?? '—')}</td>
                    <td>Dia ${i.dueDayClamped}</td>
                    <td><span class="badge ${i.isPaid ? 'b-paid' : 'b-pending'}">${i.isPaid ? (i.bill.isDirectDebit ? 'Debitado' : 'Pago') : 'Pendente'}</span></td>
                    <td class="num">${escapeHtml(formatEuro(i.effectiveAmount))}</td>
                  </tr>`
                )
                .join('')}
            </tbody>
          </table>`
    }

    ${
      quickExpenses.length > 0
        ? `<h2>Gastos Rápidos (${quickExpenses.length})</h2>
        <table>
          <thead><tr><th>Descrição</th><th>Data</th><th>Nota</th><th class="num">Valor</th></tr></thead>
          <tbody>
            ${quickExpenses
              .map(
                (q) => `<tr>
                  <td><strong>${escapeHtml(q.name)}</strong></td>
                  <td>${escapeHtml(q.spentAt.slice(0, 10).split('-').reverse().join('/'))}</td>
                  <td>${escapeHtml(q.notes || '—')}</td>
                  <td class="num">${escapeHtml(formatEuro(q.amount))}</td>
                </tr>`
              )
              .join('')}
          </tbody>
        </table>`
        : ''
    }

    <div class="footer">
      <span>Radar Pessoal · Gerado localmente no teu dispositivo</span>
      <span>Total de Saídas: ${escapeHtml(formatEuro(totalOutflow))}</span>
    </div>
  </div>
  <script>
    window.addEventListener('load', () => {
      setTimeout(() => { window.print(); }, 250);
    });
  </script>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=900,height=1000');
  if (!win) return false;
  try {
    win.opener = null;
  } catch {
    // ignora
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  return true;
}
