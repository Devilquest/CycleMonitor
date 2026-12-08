export const APP_CONFIG = {
  // Enable or disable debug buttons
  DEBUG_MODE: false,

  // Warning threshold: a task turns to warning when this percentage
  // (or less) of its repeat interval is left
  WARNING_THRESHOLD_PCT: 25,

  // Critical threshold: a task turns to critical when this percentage
  // (or less) of its repeat interval is left
  CRITICAL_THRESHOLD_PCT: 10,

  // Default theme ('dark' or 'light')
  DEFAULT_THEME: 'dark',

  // First day of the week in the calendar picker ('monday' or 'sunday')
  WEEK_START: 'monday',
};

// Prefixed because every site hosted on the same github.io domain shares one localStorage.
export const STORAGE_KEYS = Object.freeze({
  TASKS: 'cycle_monitor:tasks',
  CATEGORIES: 'cycle_monitor:categories',
  CATEGORY_FILTER: 'cycle_monitor:category_filter',
  SETTINGS: 'cycle_monitor:settings',
  WEEK_START: 'cycle_monitor:week_start',
  THEME: 'cycle_monitor:theme',
});
