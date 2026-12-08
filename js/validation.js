import { INTERVAL_UNITS } from './schedule.js';

export const TASK_LIMITS = Object.freeze({
  ID: 64,
  NAME: 100,
  CATEGORY: 40,
  DETAIL: 100,
  INTERVAL_MAX: 999,
});

export const THRESHOLD_PCT_MIN = 1;
export const THRESHOLD_PCT_MAX = 99;

/**
 * Generates a unique internal ID for a task.
 * @returns {string} Generated unique identifier.
 */
export function generateId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

/**
 * Trims and truncates a raw text or number field to a maximum length.
 * @param {*} value - Raw input value.
 * @param {number} maxLength - Maximum allowed character length.
 * @returns {string} Sanitized string, or '' for unsupported types.
 */
export function sanitizeText(value, maxLength) {
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  return String(value).trim().slice(0, maxLength);
}

/**
 * Validates a warning/critical percentage threshold pair.
 * @param {number} warningPct - Warning threshold percentage.
 * @param {number} criticalPct - Critical threshold percentage.
 * @returns {string|null} Validation error message, or null when valid.
 */
export function getThresholdsError(warningPct, criticalPct) {
  if (!Number.isInteger(warningPct) || !Number.isInteger(criticalPct)) {
    return 'THRESHOLDS MUST BE WHOLE NUMBERS';
  }
  if (criticalPct < THRESHOLD_PCT_MIN || warningPct > THRESHOLD_PCT_MAX) {
    return `THRESHOLDS MUST BE BETWEEN ${THRESHOLD_PCT_MIN}% AND ${THRESHOLD_PCT_MAX}%`;
  }
  if (criticalPct >= warningPct) {
    return 'CRITICAL THRESHOLD MUST BE LESS THAN WARNING THRESHOLD';
  }
  return null;
}

/**
 * Parses and validates a raw thresholds object.
 * @param {*} raw - Raw thresholds payload.
 * @returns {{warningPct: number, criticalPct: number}|null} Sanitized thresholds or null.
 */
function parseThresholds(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const warningPct = Number(raw.warningPct);
  const criticalPct = Number(raw.criticalPct);

  if (getThresholdsError(warningPct, criticalPct)) return null;
  return { warningPct, criticalPct };
}

/**
 * Parses and validates a raw repeat interval object.
 * @param {*} raw - Raw interval payload.
 * @returns {{value: number, unit: string}|null} Sanitized interval or null.
 */
function parseInterval(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const value = Number(raw.value);
  if (!Number.isInteger(value) || value < 1 || value > TASK_LIMITS.INTERVAL_MAX) return null;
  if (!INTERVAL_UNITS.includes(raw.unit)) return null;

  return { value, unit: raw.unit };
}

/**
 * Validates and sanitizes a single task record, clamping dates to [1900-01-01, now].
 * @param {Object} task - Raw task object.
 * @returns {Object|null} Sanitized task object, or null if invalid.
 */
export function validateTask(task) {
  if (!task || typeof task !== 'object') return null;

  const name = sanitizeText(task.name, TASK_LIMITS.NAME);
  if (!name) return null;

  const interval = parseInterval(task.interval);
  if (!interval) return null;

  if (typeof task.lastDoneAt !== 'string') return null;
  const lastDone = new Date(task.lastDoneAt);
  if (isNaN(lastDone.getTime())) return null;

  const minDateMs = Date.UTC(1900, 0, 1);
  const lastDoneMs = Math.max(minDateMs, Math.min(lastDone.getTime(), Date.now()));

  return {
    id: sanitizeText(task.id, TASK_LIMITS.ID) || generateId(),
    name,
    category: sanitizeText(task.category, TASK_LIMITS.CATEGORY),
    detail: sanitizeText(task.detail, TASK_LIMITS.DETAIL),
    interval,
    lastDoneAt: new Date(lastDoneMs).toISOString(),
    thresholds: parseThresholds(task.thresholds),
  };
}

/**
 * Validates an array of raw tasks, dropping invalid entries and duplicate IDs.
 * @param {Array} rawArray - Raw tasks list.
 * @returns {Array<Object>} Sanitized unique task objects.
 */
export function validateTasksArray(rawArray) {
  if (!Array.isArray(rawArray)) return [];

  const validTasks = [];
  const seenIds = new Set();

  for (const rawTask of rawArray) {
    const valid = validateTask(rawTask);
    if (valid && !seenIds.has(valid.id)) {
      validTasks.push(valid);
      seenIds.add(valid.id);
    }
  }

  return validTasks;
}

/**
 * Validates a list of category names, removing empty values and case-insensitive duplicates.
 * @param {Array} rawArray - Raw category names.
 * @returns {Array<string>} Sanitized category names.
 */
export function validateCategoriesArray(rawArray) {
  if (!Array.isArray(rawArray)) return [];

  const validCategories = [];
  const seenKeys = new Set();

  for (const rawCategory of rawArray) {
    const category = sanitizeText(rawCategory, TASK_LIMITS.CATEGORY);
    const key = category.toLowerCase();
    if (category && !seenKeys.has(key)) {
      validCategories.push(category);
      seenKeys.add(key);
    }
  }

  return validCategories;
}

/**
 * Validates global alert threshold settings, falling back to defaults when invalid.
 * @param {Object} rawSettings - Raw settings object.
 * @param {{warningPct: number, criticalPct: number}} defaultSettings - Fallback defaults.
 * @returns {{warningPct: number, criticalPct: number}} Sanitized settings object.
 */
export function validateSettings(rawSettings, defaultSettings) {
  return parseThresholds(rawSettings) || { ...defaultSettings };
}
