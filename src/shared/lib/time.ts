export const now = () => Math.floor(Date.now() / 1000);

/** Seconds each server's clock is ahead of this phone's, from the Date header of its latest answer. */
const offsets = new Map<string, number>();

export function noteServerClock(server: string, date: unknown) {
  const ms = typeof date === 'string' ? Date.parse(date) : NaN;
  if (!Number.isNaN(ms)) offsets.set(server, Math.round((ms - Date.now()) / 1000));
}

/**
 * Now on a server's clock, or undefined before it answered. A server decides claims and refunds by its own time (SPEC
 * 2.7), so every expiry decision uses the clock of the server holding that lock, never this phone's, which may be off.
 */
export function serverNow(server: string): number | undefined {
  const offset = offsets.get(server);
  return offset === undefined ? undefined : now() + offset;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const two = (n: number) => String(n).padStart(2, '0');

export const clock = (t: number) => {
  const d = new Date(t * 1000);
  return `${two(d.getHours())}:${two(d.getMinutes())}`;
};
export const day = (t: number) => {
  const d = new Date(t * 1000);
  return `${DAYS[d.getDay()]} ${two(d.getDate())} ${MONTHS[d.getMonth()]}`;
};
export const shortDay = (t: number) => {
  const d = new Date(t * 1000);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};
export const dateTime = (t: number) => {
  const d = new Date(t * 1000);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${clock(t)}`;
};
/** yyyy-mm-dd, local time. */
export const isoDay = (t: number) => {
  const d = new Date(t * 1000);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
};

/** "2 min ago" under a day, then "Wed 09 Dec". */
export function ago(t: number, at = now()): string {
  const s = Math.max(0, at - t);
  if (s < 10) return 'just now';
  if (s < 60) return `${s} s ago`;
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return day(t);
}

export function ageShort(t: number, at = now()): string {
  const s = Math.max(0, at - t);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

/** "5 h 40 m", "12 min", "6 days". */
export function duration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  if (s < 60) return `${s} s`;
  if (s < 3600) return `${Math.floor(s / 60)} min`;
  if (s < 172800) {
    const m = Math.floor((s % 3600) / 60);
    return `${Math.floor(s / 3600)} h${m ? ` ${m} m` : ''}`;
  }
  return `${Math.floor(s / 86400)} days`;
}

/** Server times are unix seconds or a UTC "yyyy-mm-dd hh:mm:ss". */
export function serverTime(v: string | null | undefined): number | undefined {
  if (!v) return undefined;
  if (/^\d+$/.test(v)) return Number(v);
  const ms = Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(v) ? v : `${v.replace(' ', 'T')}Z`);
  return Number.isNaN(ms) ? undefined : Math.floor(ms / 1000);
}

export function dayGroup(t: number | undefined, at = now()): string {
  if (!t) return 'Earlier';
  if (isoDay(t) === isoDay(at)) return 'Today';
  if (isoDay(t) === isoDay(at - 86400)) return 'Yesterday';
  if (at - t < 7 * 86400) return 'This week';
  if (at - t < 30 * 86400) return 'This month';
  return 'Earlier';
}
