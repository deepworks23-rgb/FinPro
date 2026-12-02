import type { MobileWalletProvider, TransactionType } from '../types/finance';

export interface ParsedMobileMoneySms {
  id: string;
  provider: MobileWalletProvider;
  type: TransactionType;
  amount: number;
  fee: number;
  category: string;
  description: string;
  reference: string;
  walletBalanceAfter: number | null;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  rawSms: string;
}

function parseMzAmount(raw: string): number {
  const cleaned = raw.trim().replace(/\s+/g, '');
  if (!cleaned) return 0;
  // Handle 1.500,00 or 1,500.00 or 1500.00 or 1500,00
  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');
  let normalized = cleaned;
  if (hasComma && hasDot) {
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      normalized = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (hasComma) {
    const parts = cleaned.split(',');
    normalized = parts[parts.length - 1].length <= 2 ? cleaned.replace(',', '.') : cleaned.replace(/,/g, '');
  }
  const num = Number.parseFloat(normalized);
  return Number.isFinite(num) ? Math.round(num * 100) / 100 : 0;
}

function formatDateYMD(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatTimeHM(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function detectProvider(text: string): MobileWalletProvider {
  const lower = text.toLowerCase();
  if (lower.includes('e-mola') || lower.includes('emola') || lower.includes('movitel')) {
    return 'e-Mola';
  }
  if (lower.includes('mkesh') || lower.includes('m-kesh')) {
    return 'mKesh';
  }
  return 'M-Pesa';
}

function extractReference(text: string): string {
  const refMatch =
    /(?:ref(?:er[eê]ncia)?|id(?:\s+da\s+transa[cç][aã]o)?|c[oó]d(?:igo)?)\s*[:#-]?\s*([A-Z0-9][A-Z0-9.-]{4,28})/i.exec(
      text
    ) ??
    /\b(PP\d{6}\.\d{4}\.[A-Z0-9]+)\b/i.exec(text) ??
    /^([A-Z]{2}\d{2}[A-Z0-9]{4,14})\b/i.exec(text.trim());
  return refMatch ? refMatch[1].replace(/[.,]+$/, '').toUpperCase() : '';
}

function extractBalanceAfter(text: string): number | null {
  const balMatch =
    /(?:novo\s+saldo(?:\s+m-?pesa|\s+e-?mola)?|saldo\s+dispon[ií]vel|saldo\s+actual|saldo\s+atual|teu\s+saldo(?:\s+actual|\s+atual)?|saldo)\s*(?:m-?pesa|e-?mola)?\s*(?:[ée:]|e)?\s*([\d.,]+)\s*(?:MT|MZN)?/i.exec(
      text
    );
  if (!balMatch) return null;
  const val = parseMzAmount(balMatch[1]);
  return val >= 0 ? val : null;
}

function extractFee(text: string): number {
  const feeMatch = /(?:taxa|custo|tarifa)\s*(?:de|:)?\s*([\d.,]+)\s*(?:MT|MZN)?/i.exec(text);
  return feeMatch ? parseMzAmount(feeMatch[1]) : 0;
}

function extractDateTime(text: string, fallbackNow: Date): { date: string; time: string } {
  const dateMatch = /(\d{2})\/(\d{2})\/(\d{2,4})/.exec(text);
  let date = formatDateYMD(fallbackNow);
  if (dateMatch) {
    const day = dateMatch[1];
    const month = dateMatch[2];
    const year = dateMatch[3].length === 2 ? `20${dateMatch[3]}` : dateMatch[3];
    date = `${year}-${month}-${day}`;
  }
  const timeMatch = /(?:[àa]s?\s*)(\d{2}:\d{2})/.exec(text);
  const time = timeMatch ? timeMatch[1] : formatTimeHM(fallbackNow);
  return { date, time };
}

function classifySms(
  text: string,
  provider: MobileWalletProvider
): { type: TransactionType; category: string; defaultDesc: string } {
  const lower = text.toLowerCase();

  if (
    lower.includes('recebeste') ||
    lower.includes('recebeu') ||
    lower.includes('recebido') ||
    lower.includes('depositaste') ||
    lower.includes('depositou') ||
    lower.includes('entrada')
  ) {
    return {
      type: 'income',
      category: 'Transferência Recebida',
      defaultDesc: `Recebimento via ${provider}`,
    };
  }

  if (
    lower.includes('dados') ||
    lower.includes('megas') ||
    lower.includes('internet') ||
    lower.includes('sms') ||
    lower.includes('credito') ||
    lower.includes('crédito') ||
    lower.includes('recarga') ||
    lower.includes('pacote') ||
    lower.includes('jackpot')
  ) {
    return {
      type: 'expense',
      category: 'Telecomunicações',
      defaultDesc: `Compra de Dados/Crédito (${provider})`,
    };
  }

  if (
    lower.includes('credelec') ||
    lower.includes('edm') ||
    lower.includes('fipag') ||
    lower.includes('agua') ||
    lower.includes('água') ||
    lower.includes('energia') ||
    lower.includes('tv') ||
    lower.includes('dstv') ||
    lower.includes('zap') ||
    lower.includes('startimes')
  ) {
    return {
      type: 'expense',
      category: 'Contas & Energia',
      defaultDesc: `Pagamento de Serviço (${provider})`,
    };
  }

  if (lower.includes('levantaste') || lower.includes('levantou') || lower.includes('saque')) {
    return {
      type: 'expense',
      category: 'Levantamento',
      defaultDesc: `Levantamento ${provider}`,
    };
  }

  if (
    lower.includes('transferiste') ||
    lower.includes('transferiu') ||
    lower.includes('enviaste') ||
    lower.includes('enviou')
  ) {
    return {
      type: 'expense',
      category: 'Transferências',
      defaultDesc: `Transferência ${provider}`,
    };
  }

  if (lower.includes('pagaste') || lower.includes('pagou') || lower.includes('compra')) {
    return {
      type: 'expense',
      category: 'Compras & Serviços',
      defaultDesc: `Pagamento via ${provider}`,
    };
  }

  return {
    type: 'expense',
    category: 'Outros',
    defaultDesc: `Movimento ${provider}`,
  };
}

function extractMainAmount(text: string): number {
  // Match amount near transaction verb first, avoiding balance/fee numbers
  const verbAmount =
    /(?:recebeste|recebeu|transferiste|transferiu|enviaste|enviou|compraste|comprou|pagaste|pagou|levantaste|levantou|depositaste|depositou|valor(?:\s+de)?)\s*(?:um\s+pacote\s+de\s+|dados\s+de\s+|credito\s+de\s+|cr[eé]dito\s+de\s+)?([\d.,]+)\s*(?:MT|MZN)/i.exec(
      text
    );
  if (verbAmount) return parseMzAmount(verbAmount[1]);

  const anyMt = /([\d.,]+)\s*(?:MT|MZN)/i.exec(text);
  return anyMt ? parseMzAmount(anyMt[1]) : 0;
}

function extractCounterparty(text: string, defaultDesc: string): string {
  const match = /\b(?:de|para)\s+([0-9+\s]{6,15}(?:\s*[-–(]\s*[^.\n]+)?|[A-ZÀ-Ú][A-Za-zÀ-ú0-9\s.&-]{2,35})(?=\s+(?:aos|em|no\s+dia|taxa|o\s+teu|novo\s+saldo|saldo|ref|id|\.)|$)/i.exec(
    text
  );
  if (match && match[1]) {
    const clean = match[1].replace(/\s+/g, ' ').trim();
    if (clean.length >= 3 && !/^\d+([.,]\d+)?\s*mt$/i.test(clean)) {
      return `${defaultDesc}: ${clean}`;
    }
  }
  return defaultDesc;
}

/**
 * Parses one or multiple M-Pesa / e-Mola SMS confirmations into structured transactions.
 */
export function parseMobileMoneySmsBatch(
  rawInput: string,
  now: Date
): ParsedMobileMoneySms[] {
  const chunks = rawInput
    .split(/\n{2,}|(?=Confirmado\b)|(?=e-Mola\s*:)|(?=[A-Z]{2}\d{2}[A-Z0-9]{4,}\s+Confirmado)/i)
    .map((c) => c.trim())
    .filter((c) => c.length >= 12);

  const results: ParsedMobileMoneySms[] = [];

  for (let idx = 0; idx < chunks.length; idx++) {
    const sms = chunks[idx];
    const amount = extractMainAmount(sms);
    if (amount <= 0) continue;

    const provider = detectProvider(sms);
    const { type, category, defaultDesc } = classifySms(sms, provider);
    const reference = extractReference(sms);
    const walletBalanceAfter = extractBalanceAfter(sms);
    const fee = extractFee(sms);
    const { date, time } = extractDateTime(sms, now);
    const description = extractCounterparty(sms, defaultDesc);

    results.push({
      id: `sms_${idx}_${reference || amount}`,
      provider,
      type,
      amount,
      fee,
      category,
      description,
      reference,
      walletBalanceAfter,
      date,
      time,
      rawSms: sms,
    });
  }

  return results;
}
