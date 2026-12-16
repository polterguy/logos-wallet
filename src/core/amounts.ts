/** Display helpers: amounts are integers in the smallest unit (SPEC 1.3). */
export function formatAmount(units: string | bigint, precision: number): string {
  const v = BigInt(units);
  const neg = v < 0n;
  const s = (neg ? -v : v).toString().padStart(precision + 1, '0');
  const whole = s.slice(0, s.length - precision) || '0';
  const frac = precision ? s.slice(s.length - precision) : '';
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (neg ? '-' : '') + grouped + (frac ? `.${frac}` : '');
}

/** Parses "1,234.5" into smallest units; throws on more decimals than the currency has. */
export function parseAmount(input: string, precision: number): string {
  const t = input.replace(/[,\s]/g, '');
  const m = /^(\d+)(?:\.(\d*))?$/.exec(t);
  if (!m) throw new Error('Enter a number');
  const frac = m[2] ?? '';
  if (frac.length > precision) throw new Error(`At most ${precision} decimals`);
  const units = BigInt(m[1] + frac.padEnd(precision, '0'));
  return units.toString();
}
