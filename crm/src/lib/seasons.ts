// Festive seasons: ready-made presets for CRM → Festive seasons, and the colours/decorations
// used for the preview. Keep PALETTES and DECOR in step with the website's src/components/Season.astro
// and src/scripts/season.ts.
import type { Season } from './types';

export type Effect = Season['effect'];
export const EFFECTS: { id: Effect; label: string }[] = [
  { id: 'snow', label: 'Falling snow' }, { id: 'confetti', label: 'Confetti' }, { id: 'hearts', label: 'Hearts' },
  { id: 'stars', label: 'Stars' }, { id: 'petals', label: 'Flower petals' }, { id: 'leaves', label: 'Leaves' },
  { id: 'none', label: 'No animation' },
];

export const PALETTES: { id: string; label: string; bg: string; accent: string }[] = [
  { id: 'christmas', label: 'Christmas green, red & gold', bg: 'linear-gradient(100deg, #c8161f 0 13%, #ffffff 13% 14.2%, transparent 14.3%), radial-gradient(140% 260% at 55% 40%, #14a674, #0b7a55 45%, #075a3f)', accent: '#f2c14e' },
  { id: 'new-year', label: 'Midnight blue & gold', bg: 'linear-gradient(90deg, #0b1d3a, #1f3b73)', accent: '#ffd166' },
  { id: 'valentine', label: 'Valentine pink', bg: 'linear-gradient(90deg, #a10f45, #e0446f)', accent: '#ffd6e2' },
  { id: 'ghana', label: 'Ghana red, gold & green', bg: 'linear-gradient(180deg, #ce1126 0 6px, #006b3f 6px)', accent: '#fcd116' },
  { id: 'easter', label: 'Easter purple', bg: 'linear-gradient(90deg, #5b3f8c, #8e7cc3)', accent: '#ffd6a5' },
  { id: 'eid', label: 'Eid green & gold', bg: 'linear-gradient(90deg, #0b3d2e, #14614a)', accent: '#e9c46a' },
  { id: 'harvest', label: 'Harvest green', bg: 'linear-gradient(90deg, #2d6a1f, #4f9a2b)', accent: '#f2d16b' },
  { id: 'midnight', label: 'Black & yellow', bg: 'linear-gradient(90deg, #0c0c0c, #2b2b2b)', accent: '#ffcc00' },
  { id: 'brand', label: 'JayTech9 blue', bg: 'linear-gradient(90deg, #00507c, #0068a1)', accent: '#9be870' },
];

// The small picture on the logo and ribbon, drawn in a 24×24 box.
export const DECOR: Record<string, string> = {
  christmas: '<path d="M3.5 17C4 9.5 8.5 3.5 15 3c2.3-.2 4 1.2 4.6 3.2L17.6 8.4C19.2 10.7 20 13.6 20.2 17z" fill="#d62828"/><circle cx="19.6" cy="5.4" r="2.4" fill="#fff"/><rect x="2" y="15.4" width="19.5" height="5.2" rx="2.6" fill="#fff"/>',
  'new-year': '<path d="M12 1l2.4 7.6L22 11l-7.6 2.4L12 21l-2.4-7.6L2 11l7.6-2.4z" fill="#ffd166"/><circle cx="20" cy="3" r="1.6" fill="#fff"/><circle cx="4" cy="20" r="1.3" fill="#fff"/>',
  valentine: '<path d="M12 21s-8-5-9.8-10C1 7.3 3.4 4 7 4c2.1 0 3.8 1.2 5 3 1.2-1.8 2.9-3 5-3 3.6 0 6 3.3 4.8 7-1.8 5-9.8 10-9.8 10z" fill="#ff4d7d"/>',
  independence: '<path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.2l-6.1 3.4 1.4-6.8L2.2 9.1l6.9-.8z" fill="#111"/>',
  easter: '<g fill="#ffb4d0"><circle cx="12" cy="6" r="4"/><circle cx="18" cy="12" r="4"/><circle cx="12" cy="18" r="4"/><circle cx="6" cy="12" r="4"/></g><circle cx="12" cy="12" r="3.2" fill="#ffd166"/>',
  eid: '<path d="M15 3a9 9 0 1 0 6 15.5A7.5 7.5 0 1 1 15 3z" fill="#e9c46a"/><path d="M19 6l.8 1.8 1.9.2-1.4 1.3.4 1.9-1.7-1-1.7 1 .4-1.9-1.4-1.3 1.9-.2z" fill="#fff"/>',
  'farmers-day': '<path d="M20 3C9 3 4 9 4 15c0 2 .6 4 1.6 5.4C7 14 11 10 16 8c-4 3-7 7-8.6 12.8.8.1 1.6.2 2.6.2 7 0 10-7 10-18z" fill="#57b33b"/>',
  'black-friday': '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z" fill="#ffcc00"/><circle cx="7.5" cy="7.5" r="1.8" fill="#111"/>',
  custom: '<path d="M12 1l2.4 7.6L22 11l-7.6 2.4L12 21l-2.4-7.6L2 11l7.6-2.4z" fill="#9be870"/>',
};

// ---------- Dates ----------
const iso = (d: Date) => d.toISOString().slice(0, 10);
const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d));
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 864e5);
/** Easter Sunday (Gregorian), for Good Friday to Easter Monday. */
function easter(y: number) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return utc(y, month, day);
}
/** nth weekday (0 = Sunday) of a month; n = -1 for the last one. */
function nthWeekday(y: number, m: number, weekday: number, n: number) {
  if (n > 0) { const first = utc(y, m, 1); return addDays(first, ((weekday - first.getUTCDay() + 7) % 7) + (n - 1) * 7); }
  const last = utc(y, m + 1, 0); return addDays(last, -((last.getUTCDay() - weekday + 7) % 7));
}

export interface Preset {
  id: string; label: string; when: string; greeting: string; message: string; effect: Effect; palette: string;
  /** dates for a given year; undefined = they change every year (e.g. Eid), set them by hand */
  dates?: (year: number) => [Date, Date];
}

export const PRESETS: Preset[] = [
  { id: 'christmas', label: 'Christmas', when: '1 – 26 Dec', greeting: 'Merry Christmas from JayTech9', message: 'Festive offers on designs, websites and videos', effect: 'snow', palette: 'christmas', dates: (y) => [utc(y, 12, 1), utc(y, 12, 26)] },
  { id: 'new-year', label: 'New Year', when: '27 Dec – 7 Jan', greeting: 'Happy New Year!', message: 'Start the year with a fresh brand and website', effect: 'confetti', palette: 'new-year', dates: (y) => [utc(y, 12, 27), utc(y + 1, 1, 7)] },
  { id: 'valentine', label: "Valentine's Day", when: '7 – 14 Feb', greeting: "Happy Valentine's Day", message: 'Show your customers some love', effect: 'hearts', palette: 'valentine', dates: (y) => [utc(y, 2, 7), utc(y, 2, 14)] },
  { id: 'independence', label: 'Independence Day (Ghana)', when: '1 – 7 Mar', greeting: 'Happy Independence Day, Ghana!', message: 'Proudly building for Ghanaian businesses', effect: 'stars', palette: 'ghana', dates: (y) => [utc(y, 3, 1), utc(y, 3, 7)] },
  { id: 'easter', label: 'Easter', when: 'Good Friday – Easter Monday', greeting: 'Happy Easter', message: 'Wishing you peace and new beginnings', effect: 'petals', palette: 'easter', dates: (y) => [addDays(easter(y), -5), addDays(easter(y), 1)] },
  { id: 'eid', label: 'Eid', when: 'Dates change each year', greeting: 'Eid Mubarak', message: 'Peace and blessings to you and your family', effect: 'stars', palette: 'eid' },
  { id: 'farmers-day', label: "Farmers' Day (Ghana)", when: 'Week of 1st Friday in Dec', greeting: "Happy Farmers' Day", message: 'Celebrating the farmers who feed Ghana', effect: 'leaves', palette: 'harvest', dates: (y) => { const f = nthWeekday(y, 12, 5, 1); return [addDays(f, -4), f]; } },
  { id: 'black-friday', label: 'Black Friday', when: 'Last Fri of Nov – Mon', greeting: 'Black Friday deals', message: 'Our biggest discounts of the year', effect: 'confetti', palette: 'midnight', dates: (y) => { const f = nthWeekday(y, 11, 5, -1); return [f, addDays(f, 3)]; } },
  { id: 'custom', label: 'Your own season', when: 'Any dates', greeting: 'Special offer', message: 'For a limited time', effect: 'confetti', palette: 'brand' },
];
export const presetOf = (id: string) => PRESETS.find((p) => p.id === id) ?? PRESETS[PRESETS.length - 1];

/** The next time a preset happens (this year's if it hasn't ended yet, else next year's). */
export function nextDates(p: Preset, today = new Date()): { starts_on: string | null; ends_on: string | null; year: number } {
  if (!p.dates) return { starts_on: null, ends_on: null, year: today.getUTCFullYear() };
  const y = today.getUTCFullYear();
  for (const year of [y - 1, y, y + 1]) {
    const [s, e] = p.dates(year);
    if (iso(e) >= iso(today)) return { starts_on: iso(s), ends_on: iso(e), year };
  }
  const [s, e] = p.dates(y + 1);
  return { starts_on: iso(s), ends_on: iso(e), year: y + 1 };
}

/** A season copied for its next year: same words, dates moved on a year (or recalculated). */
export function nextYearCopy(s: Season): Partial<Season> {
  const p = presetOf(s.preset);
  const shift = (d?: string | null) => (d ? `${Number(d.slice(0, 4)) + 1}${d.slice(4)}` : null);
  const fromYear = Number((s.starts_on ?? s.ends_on ?? new Date().toISOString()).slice(0, 4)) + 1;
  const dates = p.dates ? p.dates(fromYear).map(iso) : [shift(s.starts_on), shift(s.ends_on)];
  const { id: _id, created_at: _c, updated_at: _u, ...rest } = s;
  void _id; void _c; void _u;
  return { ...rest, name: s.name.replace(/\b(20\d\d)\b/, String(fromYear)), starts_on: dates[0], ends_on: dates[1], enabled: true };
}

export type SeasonStatus = 'live' | 'scheduled' | 'ended' | 'off';
export function statusOf(s: Pick<Season, 'enabled' | 'starts_on' | 'ends_on'>, today = new Date().toISOString().slice(0, 10)): SeasonStatus {
  if (s.ends_on && s.ends_on < today) return 'ended';
  if (!s.enabled) return 'off';
  if (s.starts_on && s.starts_on > today) return 'scheduled';
  return 'live';
}
