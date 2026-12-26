/**
 * Convert a rupee amount (e.g., "123.45" or 123.45) to integer paise.
 * Uses string splitting when possible to avoid floating-point drift.
 */
export function parseRupeesToPaise(value: string | number): number {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return 0;
    return Math.round(value * 100);
  }
  const trimmed = value.trim().replace(/[₹,\s]/g, '');
  if (!trimmed || !/^-?\d*(\.\d*)?$/.test(trimmed)) return 0;
  const negative = trimmed.startsWith('-');
  const unsigned = negative ? trimmed.slice(1) : trimmed;
  const [whole = '0', frac = ''] = unsigned.split('.');
  const wholeNum = parseInt(whole || '0', 10);
  const paddedFrac = (frac + '00').slice(0, 2);
  const fracNum = parseInt(paddedFrac, 10);
  const total = wholeNum * 100 + fracNum;
  return negative ? -total : total;
}

/**
 * Format integer paise into Indian Rupee display (₹).
 * Omits ".00" for whole-rupee amounts unless alwaysShowDecimals is true.
 */
export function formatPaise(
  paise: number,
  options?: { showSign?: boolean; alwaysShowDecimals?: boolean }
): string {
  const safe = Math.round(paise);
  const abs = Math.abs(safe);
  const hasDecimals = abs % 100 !== 0 || options?.alwaysShowDecimals;
  const rupees = abs / 100;

  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  }).format(rupees);

  const prefix = safe < 0 ? '-' : options?.showSign && safe > 0 ? '+' : '';
  return `${prefix}₹${formatted}`;
}

export function paiseToRupeeInput(paise: number): string {
  const safe = Math.round(paise);
  if (safe === 0) return '';
  if (safe % 100 === 0) return String(safe / 100);
  return (safe / 100).toFixed(2);
}
