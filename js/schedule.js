import { padTwo } from './utils.js';

export const INTERVAL_UNITS = Object.freeze(['hours', 'days', 'weeks', 'months', 'years']);

const MS_PER_HOUR = 60 * 60 * 1000;
export const MS_PER_DAY = 24 * MS_PER_HOUR;

/**
 * Adds calendar months to a date, clamping the day to the target month's last
 * day when the target month is shorter (e.g., Aug 31 + 6 months = Feb 28/29).
 * @param {Date} date - Starting date.
 * @param {number} months - Number of months to add.
 * @returns {Date} Resulting date.
 */
function addMonthsClamped(date, months) {
  const result = new Date(date.getTime());
  const day = result.getDate();

  result.setDate(1);
  result.setMonth(result.getMonth() + months);

  const lastDayOfMonth = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(day, lastDayOfMonth));

  return result;
}

/**
 * Adds a repeat interval to a date. Hours, days, and weeks use exact durations;
 * months and years advance by calendar month with end-of-month clamping.
 * @param {Date|string|number} dateInput - Starting date.
 * @param {{value: number, unit: string}} interval - Repeat interval.
 * @returns {Date} Next due date.
 */
export function addInterval(dateInput, interval) {
  const date = new Date(dateInput);

  switch (interval.unit) {
    case 'hours':
      return new Date(date.getTime() + interval.value * MS_PER_HOUR);
    case 'weeks':
      return new Date(date.getTime() + interval.value * 7 * MS_PER_DAY);
    case 'months':
      return addMonthsClamped(date, interval.value);
    case 'years':
      return addMonthsClamped(date, interval.value * 12);
    case 'days':
    default:
      return new Date(date.getTime() + interval.value * MS_PER_DAY);
  }
}

const scheduleCache = new WeakMap();

/**
 * Returns cached schedule timestamps (lastDoneMs, dueMs, periodMs) for a task,
 * recalculating only when lastDoneAt or interval changes.
 * @param {Object} task - Task with lastDoneAt and interval.
 * @returns {{lastDoneMs: number, dueMs: number, periodMs: number}} Cached schedule bounds.
 */
export function getTaskSchedule(task) {
  const cached = scheduleCache.get(task);
  if (
    cached
    && cached.lastDoneAt === task.lastDoneAt
    && cached.value === task.interval.value
    && cached.unit === task.interval.unit
  ) {
    return cached;
  }

  const lastDoneMs = new Date(task.lastDoneAt).getTime();
  const dueMs = addInterval(lastDoneMs, task.interval).getTime();
  const entry = {
    lastDoneAt: task.lastDoneAt,
    value: task.interval.value,
    unit: task.interval.unit,
    lastDoneMs,
    dueMs,
    periodMs: dueMs - lastDoneMs,
  };
  scheduleCache.set(task, entry);
  return entry;
}

/**
 * Calculates a task's due timestamp, remaining time, remaining percentage, and status.
 * @param {Object} task - Task with lastDoneAt, interval, and optional thresholds.
 * @param {number} nowMs - Current timestamp in milliseconds.
 * @param {{warningPct: number, criticalPct: number}} defaultThresholds - Fallback global thresholds.
 * @returns {{dueMs: number, remainingMs: number, pct: number, status: string}} Computed task state.
 */
export function getTaskState(task, nowMs, defaultThresholds) {
  const { dueMs, periodMs } = getTaskSchedule(task);
  const remainingMs = dueMs - nowMs;
  const thresholds = task.thresholds || defaultThresholds;

  if (remainingMs <= 0) {
    return { dueMs, remainingMs, pct: 0, status: 'overdue' };
  }

  const pct = Math.min(100, (remainingMs / periodMs) * 100);

  let status = 'safe';
  if (pct <= thresholds.criticalPct) {
    status = 'critical';
  } else if (pct <= thresholds.warningPct) {
    status = 'warning';
  }

  return { dueMs, remainingMs, pct, status };
}

/**
 * Formats a repeat interval into an uppercase display label (e.g., "6 MONTHS", "1 YEAR").
 * @param {{value: number, unit: string}} interval - Repeat interval.
 * @returns {string} Uppercase interval label.
 */
export function formatInterval(interval) {
  const unit = interval.value === 1 ? interval.unit.slice(0, -1) : interval.unit;
  return `${interval.value} ${unit.toUpperCase()}`;
}

/**
 * Formats a non-negative duration into "DDd HHh MMm SSs".
 * @param {number} durationMs - Duration in milliseconds.
 * @returns {string} Formatted duration string.
 */
export function formatDuration(durationMs) {
  const totalSeconds = Math.floor(Math.max(0, durationMs) / 1000);

  const days = padTwo(Math.floor(totalSeconds / (24 * 3600)));
  const hours = padTwo(Math.floor((totalSeconds % (24 * 3600)) / 3600));
  const minutes = padTwo(Math.floor((totalSeconds % 3600) / 60));
  const seconds = padTwo(totalSeconds % 60);

  return `${days}d ${hours}h ${minutes}m ${seconds}s`;
}
