import { APP_CONFIG, STORAGE_KEYS } from './config.js';
import { validateSettings } from './validation.js';

const ORIGINAL_DEFAULTS = Object.freeze({
  warningPct: APP_CONFIG.WARNING_THRESHOLD_PCT,
  criticalPct: APP_CONFIG.CRITICAL_THRESHOLD_PCT,
});

const DEFAULT_WEEK_START = APP_CONFIG.WEEK_START;

function applySettingsToConfig(settings) {
  APP_CONFIG.WARNING_THRESHOLD_PCT = settings.warningPct;
  APP_CONFIG.CRITICAL_THRESHOLD_PCT = settings.criticalPct;
}

/**
 * Returns a fresh copy of the original default alert thresholds.
 * @returns {{warningPct: number, criticalPct: number}} Default threshold values.
 */
export function getDefaultSettings() {
  return { ...ORIGINAL_DEFAULTS };
}

/**
 * Returns the active global alert thresholds used as fallback for tasks without overrides.
 * @returns {{warningPct: number, criticalPct: number}} Active global thresholds.
 */
export function getGlobalThresholds() {
  return {
    warningPct: APP_CONFIG.WARNING_THRESHOLD_PCT,
    criticalPct: APP_CONFIG.CRITICAL_THRESHOLD_PCT,
  };
}

/**
 * Loads global alert threshold settings from localStorage and applies them to APP_CONFIG.
 * @returns {{warningPct: number, criticalPct: number}} Validated threshold settings.
 */
export function loadSettings() {
  const defaults = getDefaultSettings();
  let settings = { ...defaults };

  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (raw) {
      settings = validateSettings(JSON.parse(raw), defaults);
    }
  } catch (e) {
    settings = { ...defaults };
  }

  applySettingsToConfig(settings);
  return settings;
}

/**
 * Persists global alert threshold settings to localStorage and updates APP_CONFIG.
 * @param {{warningPct: number, criticalPct: number}} settings - Threshold settings to save.
 */
export function saveThresholdSettings(settings) {
  localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  applySettingsToConfig(settings);
}

/**
 * Removes stored threshold overrides and restores APP_CONFIG defaults.
 * @returns {{warningPct: number, criticalPct: number}} Restored default thresholds.
 */
export function resetSettingsToDefaults() {
  localStorage.removeItem(STORAGE_KEYS.SETTINGS);
  const defaults = getDefaultSettings();
  applySettingsToConfig(defaults);
  return defaults;
}

/**
 * Loads the preferred calendar week start from localStorage and updates APP_CONFIG.
 * @returns {'monday'|'sunday'} Active first day of the week.
 */
export function loadWeekStart() {
  const stored = localStorage.getItem(STORAGE_KEYS.WEEK_START);
  const weekStart = (stored === 'monday' || stored === 'sunday') ? stored : DEFAULT_WEEK_START;
  APP_CONFIG.WEEK_START = weekStart;
  return weekStart;
}

/**
 * Returns the active calendar week start ('monday' or 'sunday').
 * @returns {'monday'|'sunday'} Active first day of the week.
 */
export function getWeekStart() {
  return APP_CONFIG.WEEK_START === 'sunday' ? 'sunday' : 'monday';
}

/**
 * Persists the preferred calendar week start and updates APP_CONFIG.
 * @param {'monday'|'sunday'} weekStart - Chosen first day of the week.
 */
export function saveWeekStart(weekStart) {
  const value = weekStart === 'sunday' ? 'sunday' : 'monday';
  localStorage.setItem(STORAGE_KEYS.WEEK_START, value);
  APP_CONFIG.WEEK_START = value;
}

/**
 * Resets the preferred calendar week start to its default value.
 * @returns {'monday'|'sunday'} Restored default week start.
 */
export function resetWeekStartToDefault() {
  localStorage.removeItem(STORAGE_KEYS.WEEK_START);
  APP_CONFIG.WEEK_START = DEFAULT_WEEK_START;
  return DEFAULT_WEEK_START;
}
