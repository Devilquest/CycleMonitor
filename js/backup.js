import {
  getDefaultSettings,
  getGlobalThresholds,
  getWeekStart,
  saveThresholdSettings,
  saveWeekStart,
} from './preferences.js';
import {
  getCategories,
  getTasks,
  replaceAllCategories,
  replaceAllTasks,
} from './store.js';
import { applyTheme, loadTheme, saveTheme } from './theme.js';
import {
  validateCategoriesArray,
  validateSettings,
  validateTasksArray,
} from './validation.js';

const BACKUP_APP_ID = 'cycle-monitor';

/**
 * Serializes the full application state and triggers a dated JSON backup download.
 */
export function exportBackupFile() {
  const backup = {
    app: BACKUP_APP_ID,
    settings: getGlobalThresholds(),
    weekStart: getWeekStart(),
    theme: loadTheme(),
    categories: getCategories(),
    tasks: getTasks(),
  };

  const dateStr = new Date().toISOString().split('T')[0];
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const downloadAnchorNode = document.createElement('a');
  downloadAnchorNode.setAttribute('href', url);
  downloadAnchorNode.setAttribute('download', `cycle_monitor_backup_${dateStr}.json`);
  document.body.appendChild(downloadAnchorNode);
  downloadAnchorNode.click();
  downloadAnchorNode.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Parses, validates, and applies an imported JSON backup string.
 * @param {string} rawText - Raw JSON contents from the imported file.
 * @param {Object} callbacks
 * @param {function(string): void} callbacks.onWeekStartChange - Syncs the week-start toggle UI.
 * @returns {string|null} Error message when invalid, or null on success.
 */
export function importBackupText(rawText, { onWeekStartChange }) {
  let imported;
  try {
    imported = JSON.parse(rawText);
  } catch (err) {
    return 'FAILED TO PARSE FILE';
  }

  const isObject = typeof imported === 'object' && imported !== null && !Array.isArray(imported);
  const isMatchingApp = isObject && imported.app === BACKUP_APP_ID;
  const hasKnownData = isMatchingApp && (imported.settings || imported.weekStart || imported.theme || imported.tasks || imported.categories);
  const hasBadList = isMatchingApp && ['tasks', 'categories'].some(key => imported[key] !== undefined && !Array.isArray(imported[key]));
  if (!hasKnownData || hasBadList) {
    return 'INVALID FILE FORMAT';
  }

  if (imported.settings) {
    saveThresholdSettings(validateSettings(imported.settings, getDefaultSettings()));
  }

  if (imported.weekStart === 'monday' || imported.weekStart === 'sunday') {
    saveWeekStart(imported.weekStart);
    if (onWeekStartChange) onWeekStartChange(imported.weekStart);
  }

  if (imported.theme === 'dark' || imported.theme === 'light') {
    saveTheme(imported.theme);
    applyTheme(imported.theme, false);
  }

  if (imported.tasks) {
    replaceAllTasks(validateTasksArray(imported.tasks));
  }

  if (imported.categories) {
    replaceAllCategories(validateCategoriesArray(imported.categories));
  }

  return null;
}
