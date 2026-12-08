export const DP_MIN_YEAR = 1900;

export const DP_MONTH_NAMES = Object.freeze([
  'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
  'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC',
]);

export const DP_WEEKDAYS_MONDAY = Object.freeze(['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU']);
export const DP_WEEKDAYS_SUNDAY = Object.freeze(['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']);

/**
 * Parses a local "YYYY-MM-DDTHH:MM" or ISO string into a Date with zeroed seconds.
 * Rejects rollover calendar dates (e.g. Feb 30) and years before DP_MIN_YEAR.
 * @param {string} str - Raw datetime string.
 * @returns {Date|null} Parsed Date, or null when invalid.
 */
export function dpParseValue(str) {
  if (!str || typeof str !== 'string') return null;

  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    const hour = Number(match[4]);
    const minute = Number(match[5]);
    if (year < DP_MIN_YEAR) return null;

    const parsed = new Date(year, month, day, hour, minute, 0, 0);
    if (
      parsed.getFullYear() === year
      && parsed.getMonth() === month
      && parsed.getDate() === day
      && parsed.getHours() === hour
      && parsed.getMinutes() === minute
    ) {
      return parsed;
    }
    return null;
  }

  const fallback = new Date(str);
  if (isNaN(fallback.getTime()) || fallback.getFullYear() < DP_MIN_YEAR) return null;
  fallback.setSeconds(0, 0);
  return fallback;
}

/**
 * Compares two Date instances by calendar day only, ignoring time of day.
 * @param {Date} a - First date.
 * @param {Date} b - Second date.
 * @returns {number} Negative if a < b, 0 if equal day, positive if a > b.
 */
export function dpCompareDays(a, b) {
  if (a.getFullYear() !== b.getFullYear()) return a.getFullYear() - b.getFullYear();
  if (a.getMonth() !== b.getMonth()) return a.getMonth() - b.getMonth();
  return a.getDate() - b.getDate();
}

/**
 * Clamps a candidate Date into [DP_MIN_YEAR-01-01 00:00, current local minute].
 * @param {Date} date - Candidate date.
 * @returns {Date} Clamped Date with seconds and milliseconds zeroed.
 */
export function dpClampToNow(date) {
  const min = new Date(DP_MIN_YEAR, 0, 1, 0, 0, 0, 0);
  const now = new Date();
  now.setSeconds(0, 0);

  const copy = new Date(date.getTime());
  copy.setSeconds(0, 0);

  if (copy.getTime() < min.getTime()) return min;
  return copy.getTime() > now.getTime() ? now : copy;
}
