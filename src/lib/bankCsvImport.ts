import { detectBrandFromName } from './brandLogos';
import type { Category, QuickExpense } from '../types';

export interface ParsedBankRow {
  id: string;
  date: Date;
  dateKey: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
  rawDescription: string;
  cleanName: string;
  amount: number; // positivo = entrada, negativo = despesa
  kind: 'expense' | 'income';
  suggestedCategoryId: string;
  icon: string;
  color: string;
  isDuplicate: boolean;
  selected: boolean;
}

export interface CsvParseResult {
  detectedFormat: string;
  rows: ParsedBankRow[];
  skippedCount: number;
}

function normalizeStr(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/** Parse RFC-4180 CSV line supporting quoted delimiters */
function splitCsvLine(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function detectDelimiter(sampleLines: string[]): string {
  const counts: Record<string, number> = { ';': 0, ',': 0, '\t': 0 };
  for (const line of sampleLines.slice(0, 12)) {
    counts[';'] += (line.match(/;/g) || []).length;
    counts[','] += (line.match(/,/g) || []).length;
    counts['\t'] += (line.match(/\t/g) || []).length;
  }
  if (counts[';'] >= counts[','] && counts[';'] >= counts['\t'] && counts[';'] > 0) return ';';
  if (counts['\t'] > counts[','] && counts['\t'] > 0) return '\t';
  return ',';
}

function parseFlexibleNumber(raw: string): number | null {
  if (!raw) return null;
  let cleaned = raw.replace(/[€$£\s\u00A0]/g, '').trim();
  if (!cleaned || cleaned === '-' || cleaned === '--') return null;

  // Negativo entre parêntesis: (12,50)
  let neg = false;
  if (cleaned.startsWith('(') && cleaned.endsWith(')')) {
    neg = true;
    cleaned = cleaned.slice(1, -1);
  }
  if (cleaned.startsWith('-')) {
    neg = true;
    cleaned = cleaned.slice(1);
  } else if (cleaned.startsWith('+')) {
    cleaned = cleaned.slice(1);
  }

  // Detetar formato PT (1.234,56) vs EN (1,234.56)
  const lastComma = cleaned.lastIndexOf(',');
  const lastDot = cleaned.lastIndexOf('.');
  if (lastComma > lastDot) {
    cleaned = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (lastDot > lastComma) {
    cleaned = cleaned.replace(/,/g, '');
  } else if (lastComma !== -1) {
    cleaned = cleaned.replace(',', '.');
  }

  const num = Number(cleaned);
  if (!Number.isFinite(num)) return null;
  return neg ? -Math.abs(num) : num;
}

function buildValidatedDate(y: number, m: number, d: number, hh = 12, mm = 0): Date | null {
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(y, m - 1, d, hh, mm);
  if (
    Number.isNaN(dt.getTime()) ||
    dt.getFullYear() !== y ||
    dt.getMonth() !== m - 1 ||
    dt.getDate() !== d
  ) {
    return null;
  }
  return dt;
}

function parseFlexibleDate(raw: string): Date | null {
  const s = raw.trim();
  if (!s) return null;

  // ISO: YYYY-MM-DD ou YYYY-MM-DD HH:MM:SS (Revolut)
  const iso = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/);
  if (iso) {
    const [, y, m, d, hh, mm] = iso;
    return buildValidatedDate(
      Number(y),
      Number(m),
      Number(d),
      hh ? Math.min(23, Number(hh)) : 12,
      mm ? Math.min(59, Number(mm)) : 0
    );
  }

  // PT: DD-MM-YYYY ou DD/MM/YYYY (CGD, Novo Banco, Santander, Millennium)
  const pt = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (pt) {
    const [, d, m, yRaw] = pt;
    const y = yRaw.length === 2 ? 2000 + Number(yRaw) : Number(yRaw);
    return buildValidatedDate(y, Number(m), Number(d), 12, 0);
  }

  const parsed = new Date(s);
  if (Number.isNaN(parsed.getTime())) return null;
  const py = parsed.getFullYear();
  if (py < 2000 || py > 2100) return null;
  return parsed;
}

function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function cleanMerchantName(raw: string): string {
  const brand = detectBrandFromName(raw);
  if (brand) return brand.label;

  let cleaned = raw
    .replace(/^(compra|pag\.?\s*servicos|pagamento|transf\.?|trf\.?|mb\s*way|debito\s*direto|dd|pos|card)\s*[-:]*\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length > 48) cleaned = `${cleaned.slice(0, 45).trim()}...`;
  return cleaned || raw.trim().slice(0, 48) || 'Movimento';
}

function guessCategoryAndStyle(
  desc: string,
  categories: Category[]
): { categoryId: string; icon: string; color: string } {
  const n = normalizeStr(desc);
  const brand = detectBrandFromName(desc);

  const findCat = (keywords: string[]) =>
    categories.find((c) => {
      const cn = normalizeStr(c.name);
      return keywords.some((kw) => cn.includes(kw));
    });

  let matchedCat: Category | undefined;
  let fallbackIcon = 'Sparkles';
  let fallbackColor = brand?.color || '#0071E3';

  if (/uber|bolt|galp|bp\b|prio|repsol|cepsa|via verde|estacion|combust|gasolin|cp\b|metro|carris/.test(n)) {
    matchedCat = findCat(['carro', 'transport', 'automov']);
    fallbackIcon = /galp|bp\b|prio|repsol|cepsa|combust|gasolin/.test(n) ? 'Fuel' : 'Car';
    fallbackColor = brand?.color || '#10B981';
  } else if (/netflix|spotify|disney|hbo|max|prime|youtube|gemini|chatgpt|claude|apple|icloud|playstation|steam/.test(n)) {
    matchedCat = findCat(['subscric']);
    fallbackIcon = 'Tv';
    fallbackColor = brand?.color || '#EC4899';
  } else if (/farmac|wells|clinica|hospital|medic|dentist|saude|analises|cuf|lusiadas/.test(n)) {
    matchedCat = findCat(['saude', 'farmac']);
    fallbackIcon = 'Pill';
    fallbackColor = brand?.color || '#06B6D4';
  } else if (/meo|nos\b|vodafone|digi|woo|uzo|nowo|starlink/.test(n)) {
    matchedCat = findCat(['telecom', 'internet']);
    fallbackIcon = 'Wifi';
    fallbackColor = brand?.color || '#3B82F6';
  } else if (/edp|endesa|iberdrola|goldenergy|plenitude|epal|agua|eletric|gas/.test(n)) {
    matchedCat = findCat(['casa', 'energ']);
    fallbackIcon = 'Zap';
    fallbackColor = brand?.color || '#F59E0B';
  } else if (/continente|pingo doce|lidl|mercadona|auchan|aldi|minipreco|supermerc/.test(n)) {
    matchedCat = findCat(['super', 'aliment']);
    fallbackIcon = 'ShoppingCart';
    fallbackColor = brand?.color || '#3B82F6';
  } else if (/mcdonald|burger king|kfc|starbucks|uber eats|glovo|restaur|cafe|padaria|pastelaria|pizza/.test(n)) {
    matchedCat = findCat(['restaur', 'aliment', 'lazer']);
    fallbackIcon = /cafe|starbucks|padaria/.test(n) ? 'Coffee' : 'Utensils';
    fallbackColor = brand?.color || '#EC4899';
  } else if (/fidelidade|ageas|allianz|tranquilidade|zurich|mapfre|medis|multicare|seguro/.test(n)) {
    matchedCat = findCat(['seguro']);
    fallbackIcon = 'Shield';
    fallbackColor = brand?.color || '#8B5CF6';
  } else if (/financas|autoridade tributaria|iuc|imi|irs|imposto/.test(n)) {
    matchedCat = findCat(['impost']);
    fallbackIcon = 'Landmark';
    fallbackColor = brand?.color || '#EF4444';
  }

  return {
    categoryId: matchedCat?.id ?? '',
    icon: matchedCat?.icon ?? fallbackIcon,
    color: brand?.color ?? matchedCat?.color ?? fallbackColor,
  };
}

const MAX_CSV_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_CSV_ROWS = 1000;
const MAX_CSV_AMOUNT = 1_000_000;

/** Lê o ficheiro CSV tentando UTF-8 e caindo para Windows-1252 se houver caracteres corrompidos */
export async function readCsvFileText(file: File): Promise<string> {
  if (file.size > MAX_CSV_FILE_BYTES) {
    throw new Error('Ficheiro CSV demasiado grande (limite de 10 MB). Exporta um período mais curto.');
  }
  const buf = await file.arrayBuffer();
  const utf8 = new TextDecoder('utf-8').decode(buf);
  if (utf8.includes('\uFFFD')) {
    try {
      return new TextDecoder('windows-1252').decode(buf);
    } catch {
      return utf8;
    }
  }
  return utf8.replace(/^\uFEFF/, '');
}

/**
 * Faz parse inteligente de extratos bancários CSV (Revolut, Novo Banco, CGD, Santander, Millennium, ActivoBank, genérico).
 */
export function parseBankCsv(
  rawText: string,
  categories: Category[],
  existingQuickExpenses: QuickExpense[]
): CsvParseResult {
  const allLines = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (allLines.length < 2) {
    throw new Error('O ficheiro CSV parece estar vazio ou não tem linhas de movimentos.');
  }

  const delimiter = detectDelimiter(allLines);

  // Encontrar linha de cabeçalho (bancos PT como CGD/Novo Banco têm 3-8 linhas de resumo antes da tabela!)
  let headerIdx = -1;
  let headers: string[] = [];

  for (let i = 0; i < Math.min(allLines.length, 25); i++) {
    const cols = splitCsvLine(allLines[i], delimiter).map(normalizeStr);
    const hasDate = cols.some((c) => /data|date|started|completed/.test(c));
    const hasAmount = cols.some((c) => /montante|valor|amount|debito|credito|debit|credit/.test(c));
    if (hasDate && hasAmount) {
      headerIdx = i;
      headers = cols;
      break;
    }
  }

  if (headerIdx === -1) {
    throw new Error(
      'Não foi possível identificar as colunas de Data e Valor neste CSV. Exporta o extrato padrão do teu banco (Revolut, Novo Banco, CGD, Santander, etc.).'
    );
  }

  const isRevolut =
    headers.includes('started date') ||
    (headers.includes('product') && headers.includes('amount') && headers.includes('state'));

  const dateCol = headers.findIndex((h) =>
    /completed date|data mov|data valor|started date|^data$|^date$/.test(h)
  );
  const fallbackDateCol = dateCol !== -1 ? dateCol : headers.findIndex((h) => /data|date/.test(h));

  const descCol = headers.findIndex((h) =>
    /descricao|descritivo|description|movimento|merchant|detalhe|nome/.test(h)
  );
  const amountCol = headers.findIndex((h) => /^montante$|^valor$|^amount$|importancia/.test(h));
  const debitCol = headers.findIndex((h) => /debito|debit|saida/.test(h));
  const creditCol = headers.findIndex((h) => /credito|credit|entrada/.test(h));
  const stateCol = headers.findIndex((h) => /^state$|^estado$|^status$/.test(h));
  const feeCol = headers.findIndex((h) => /^fee$|^comissao$/.test(h));

  const detectedFormat = isRevolut
    ? 'Revolut CSV'
    : debitCol !== -1 && creditCol !== -1
    ? 'Extrato Bancário PT (Débito/Crédito)'
    : 'Extrato CSV Bancário';

  // Índice rápido para detetar duplicados já importados
  const existingKeys = new Set(
    existingQuickExpenses.map((e) => {
      const d = new Date(e.spentAt);
      const dk = Number.isNaN(d.getTime()) ? '' : toDateKey(d);
      return `${dk}::${Math.round(Math.abs(e.amount) * 100)}`;
    })
  );

  const rows: ParsedBankRow[] = [];
  let skippedCount = 0;

  for (let i = headerIdx + 1; i < allLines.length; i++) {
    const cols = splitCsvLine(allLines[i], delimiter);
    if (cols.length < 2) {
      skippedCount++;
      continue;
    }

    if (stateCol !== -1) {
      const st = normalizeStr(cols[stateCol] ?? '');
      if (st && /reverted|failed|declined|cancel/.test(st)) {
        skippedCount++;
        continue;
      }
    }

    const rawDate = cols[fallbackDateCol] ?? '';
    const date = parseFlexibleDate(rawDate);
    if (!date) {
      skippedCount++;
      continue;
    }

    let amount: number | null = null;
    if (amountCol !== -1 && cols[amountCol]) {
      amount = parseFlexibleNumber(cols[amountCol]);
    } else if (debitCol !== -1 || creditCol !== -1) {
      const deb = debitCol !== -1 ? parseFlexibleNumber(cols[debitCol] ?? '') : null;
      const cred = creditCol !== -1 ? parseFlexibleNumber(cols[creditCol] ?? '') : null;
      if (deb !== null && deb !== 0) amount = -Math.abs(deb);
      else if (cred !== null && cred !== 0) amount = Math.abs(cred);
    }

    if (amount === null || amount === 0 || !Number.isFinite(amount) || Math.abs(amount) > MAX_CSV_AMOUNT) {
      skippedCount++;
      continue;
    }

    if (rows.length >= MAX_CSV_ROWS) {
      skippedCount++;
      continue;
    }

    // Revolut às vezes tem taxa separada na coluna Fee
    if (isRevolut && feeCol !== -1) {
      const fee = parseFlexibleNumber(cols[feeCol] ?? '');
      if (fee && fee > 0 && amount < 0) {
        amount = Math.round((amount - fee) * 100) / 100;
      }
    }

    const rawDesc = (descCol !== -1 ? cols[descCol] : cols.find((_, idx) => idx !== fallbackDateCol && idx !== amountCol)) ?? 'Movimento';
    const cleanName = cleanMerchantName(rawDesc);
    const dateKey = toDateKey(date);
    const monthKey = dateKey.slice(0, 7);
    const kind: 'expense' | 'income' = amount < 0 ? 'expense' : 'income';
    const dupKey = `${dateKey}::${Math.round(Math.abs(amount) * 100)}`;
    const isDuplicate = kind === 'expense' && existingKeys.has(dupKey);
    const guessed = guessCategoryAndStyle(rawDesc, categories);

    rows.push({
      id: `csv-${i}-${dateKey}`,
      date,
      dateKey,
      monthKey,
      rawDescription: rawDesc.trim(),
      cleanName,
      amount,
      kind,
      suggestedCategoryId: guessed.categoryId,
      icon: guessed.icon,
      color: guessed.color,
      isDuplicate,
      selected: kind === 'expense' && !isDuplicate,
    });
  }

  return {
    detectedFormat,
    rows: rows.sort((a, b) => b.date.getTime() - a.date.getTime()),
    skippedCount,
  };
}
