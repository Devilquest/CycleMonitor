import { CategoryCombobox } from './combobox.js';
import { DateTimePicker } from './datepicker.js';
import { Dropdown } from './dropdown.js';
import { INTERVAL_UNITS } from './schedule.js';
import { addTask, ensureCategory } from './store.js';
import { enforceDigitsOnly } from './utils.js';
import {
  TASK_LIMITS,
  THRESHOLD_PCT_MAX,
  THRESHOLD_PCT_MIN,
  generateId,
  getThresholdsError,
  validateTask,
} from './validation.js';

export const UNIT_OPTIONS = INTERVAL_UNITS.map(unit => ({ value: unit, label: unit.toUpperCase() }));

const errorBannerListeners = new WeakSet();

let addFormEl = null;
let addFormErrorEl = null;
let addPresetButtons = null;
let addFields = null;

//=============================================
// SHARED ERROR & FIELD VALIDATION HELPERS
//=============================================

/**
 * Displays an error message inside an animated error banner.
 * @param {HTMLElement} banner - Error banner container.
 * @param {string} msg - Error text without the "ALERT: " prefix.
 */
export function showErrorBanner(banner, msg) {
  const textEl = banner.querySelector('.error-msg-text');
  if (textEl) {
    textEl.textContent = `ALERT: ${msg}`;
  }
  banner.setAttribute('aria-hidden', 'false');
  banner.classList.add('is-visible');
}

/**
 * Hides an animated error banner and clears its text once collapsed.
 * @param {HTMLElement} banner - Error banner container.
 * @param {boolean} [instant=false] - Whether to clear immediately without waiting for transitionend.
 */
export function hideErrorBanner(banner, instant = false) {
  const textEl = banner.querySelector('.error-msg-text');

  if (instant) {
    banner.classList.remove('is-visible');
    banner.setAttribute('aria-hidden', 'true');
    if (textEl) textEl.textContent = '';
    return;
  }

  if (!banner.classList.contains('is-visible')) return;

  if (textEl && !errorBannerListeners.has(banner)) {
    errorBannerListeners.add(banner);
    banner.addEventListener('transitionend', (e) => {
      if (e.target !== banner || e.propertyName !== 'grid-template-rows') return;
      if (!banner.classList.contains('is-visible')) {
        textEl.textContent = '';
      }
    });
  }

  banner.classList.remove('is-visible');
  banner.setAttribute('aria-hidden', 'true');
}

/**
 * Highlights invalid inputs or wrappers and focuses the first focusable control.
 * @param {HTMLElement|HTMLElement[]|null} target - Element or list of elements to mark.
 */
export function markFieldError(target) {
  if (!target) return;
  const elements = Array.isArray(target) ? target : [target];
  elements.forEach(el => {
    if (el) el.classList.add('input-error');
  });

  const first = elements.find(Boolean);
  if (!first) return;
  const focusTarget = first.matches('input, button') ? first : first.querySelector('input, button');
  if (focusTarget) focusTarget.focus();
}

/**
 * Removes error highlights from all inputs inside a container.
 * @param {HTMLElement} container - Form or section element.
 */
export function clearFieldErrors(container) {
  container.querySelectorAll('.input-error').forEach(el => el.classList.remove('input-error'));
}

/**
 * Checks whether a repeat interval input holds a valid integer within allowed limits.
 * @param {HTMLInputElement} input - Interval number input.
 * @returns {boolean} True when valid.
 */
function isValidIntervalInput(input) {
  const raw = input.value.trim();
  const value = Number(raw);
  return raw !== '' && Number.isInteger(value) && value >= 1 && value <= TASK_LIMITS.INTERVAL_MAX;
}

/**
 * Checks whether a DateTimePicker holds a valid past or present date.
 * @param {DateTimePicker} picker - DateTimePicker instance.
 * @param {boolean} required - Whether an empty value is invalid.
 * @returns {boolean} True when valid.
 */
function isValidLastDone(picker, required) {
  if (!picker.value) return !required;
  const parsed = new Date(picker.value);
  return !isNaN(parsed.getTime()) && parsed.getTime() <= Date.now();
}

/**
 * Reads and validates the shared task fields used by both the add form and edit modal.
 * @param {Object} fields - Field references (name, category, detail, intervalValue, intervalUnit, lastDone).
 * @returns {{error: string, field: HTMLElement}|{values: Object}} Error details or sanitized field values.
 */
export function readTaskFields(fields) {
  const name = fields.name.value.trim();
  if (!name) {
    return { error: 'TASK NAME IS REQUIRED', field: fields.name };
  }

  const rawInterval = fields.intervalValue.value.trim();
  const intervalValue = Number(rawInterval);
  if (rawInterval === '' || !Number.isInteger(intervalValue) || intervalValue < 1 || intervalValue > TASK_LIMITS.INTERVAL_MAX) {
    return {
      error: `REPEAT INTERVAL MUST BE A WHOLE NUMBER BETWEEN 1 AND ${TASK_LIMITS.INTERVAL_MAX}`,
      field: fields.intervalValue,
    };
  }

  let lastDoneAt = null;
  if (fields.lastDone.value) {
    const parsedDate = new Date(fields.lastDone.value);
    if (isNaN(parsedDate.getTime())) {
      return { error: 'INVALID LAST DONE DATE', field: fields.lastDone.trigger };
    }
    if (parsedDate.getTime() > Date.now()) {
      return { error: 'LAST DONE DATE CANNOT BE IN THE FUTURE', field: fields.lastDone.trigger };
    }
    lastDoneAt = parsedDate.toISOString();
  }

  return {
    values: {
      name,
      category: fields.category.value.trim(),
      detail: fields.detail.value.trim(),
      interval: { value: intervalValue, unit: fields.intervalUnit.value },
      lastDoneAt,
    },
  };
}

/**
 * Clears error borders on task fields once their current values become valid.
 * @param {Object} fields - Task field references.
 * @param {boolean} requiredLastDone - Whether an empty date is invalid.
 */
export function syncTaskFieldErrors(fields, requiredLastDone) {
  if (fields.name.classList.contains('input-error') && fields.name.value.trim() !== '') {
    fields.name.classList.remove('input-error');
  }
  if (fields.intervalValue.classList.contains('input-error') && isValidIntervalInput(fields.intervalValue)) {
    fields.intervalValue.classList.remove('input-error');
  }
  if (fields.lastDone.trigger.classList.contains('input-error') && isValidLastDone(fields.lastDone, requiredLastDone)) {
    fields.lastDone.clearError();
  }
}

/**
 * Validates a pair of warning and critical threshold inputs.
 * @param {HTMLInputElement} warningInput - Warning percentage input.
 * @param {HTMLInputElement} criticalInput - Critical percentage input.
 * @param {string} emptyMsg - Error message when one or both inputs are empty.
 * @returns {{error: string|null, invalidWrappers: HTMLElement[], values: {warningPct: number, criticalPct: number}|null}}
 */
export function validateThresholdInputs(warningInput, criticalInput, emptyMsg) {
  const warningWrapper = warningInput.closest('.settings-number-wrapper');
  const criticalWrapper = criticalInput.closest('.settings-number-wrapper');
  const missing = [];

  if (warningInput.value === '') missing.push(warningWrapper);
  if (criticalInput.value === '') missing.push(criticalWrapper);

  if (missing.length > 0) {
    return { error: emptyMsg, invalidWrappers: missing, values: null };
  }

  const warningPct = Number(warningInput.value);
  const criticalPct = Number(criticalInput.value);
  const error = getThresholdsError(warningPct, criticalPct);

  if (error) {
    return { error, invalidWrappers: [warningWrapper, criticalWrapper], values: null };
  }

  return { error: null, invalidWrappers: [], values: { warningPct, criticalPct } };
}

/**
 * Restricts all numeric inputs on the page to digits and wires custom spin buttons.
 */
export function initNumericControls() {
  document.querySelectorAll('input[type="number"]').forEach(enforceDigitsOnly);

  document.querySelectorAll('.spin-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const wrapper = btn.closest('.settings-number-wrapper');
      const input = wrapper.querySelector('.settings-input');
      const min = parseInt(input.min, 10) || THRESHOLD_PCT_MIN;
      const max = parseInt(input.max, 10) || THRESHOLD_PCT_MAX;
      let val = parseInt(input.value, 10);
      if (isNaN(val)) val = min;

      if (btn.classList.contains('spin-up')) {
        if (val < max) input.value = val + 1;
      } else if (btn.classList.contains('spin-down')) {
        if (val > min) input.value = val - 1;
      }

      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
  });
}

//=============================================
// ADD TASK FORM
//=============================================

function syncPresetButtons() {
  addPresetButtons.forEach(btn => {
    const matches = btn.dataset.value === addFields.intervalValue.value.trim()
      && btn.dataset.unit === addFields.intervalUnit.value;
    btn.classList.toggle('active', matches);
  });
}

function syncAddFormErrors() {
  syncTaskFieldErrors(addFields, false);
  if (addFormErrorEl.classList.contains('is-visible') && !addFormEl.querySelector('.input-error')) {
    hideErrorBanner(addFormErrorEl);
  }
}

/**
 * Clears the add form after task creation or during a full data reset.
 * @param {boolean} [fullReset=false] - When true, also resets the repeat interval to defaults and skips focusing.
 */
export function resetAddForm(fullReset = false) {
  addFields.name.value = '';
  addFields.category.value = '';
  addFields.detail.value = '';
  addFields.lastDone.value = '';

  if (fullReset) {
    addFields.intervalValue.value = '6';
    addFields.intervalUnit.value = 'months';
    syncPresetButtons();
  }

  clearFieldErrors(addFormEl);
  hideErrorBanner(addFormErrorEl);
  if (!fullReset) addFields.name.focus();
}

/**
 * Clears the add-form category input if it currently matches a deleted category label.
 * @param {string} label - Deleted category name.
 */
export function clearAddCategoryIfMatches(label) {
  if (addFields && addFields.category.value.trim().toLowerCase() === label.toLowerCase()) {
    addFields.category.value = '';
  }
}

/**
 * Initializes the add-task form, quick presets, interval selector, datepicker, and category combobox.
 * @param {Object} options
 * @param {Object} options.categoryCallbacks - Callbacks for CategoryCombobox.
 * @param {function(): void} options.onTaskAdded - Invoked after a new task is saved.
 */
export function initAddForm({ categoryCallbacks, onTaskAdded }) {
  addFormEl = document.getElementById('add-task-form');
  addFormErrorEl = document.getElementById('form-error');
  addPresetButtons = document.querySelectorAll('.preset-btn');

  addFields = {
    name: document.getElementById('task-name'),
    category: document.getElementById('task-category'),
    detail: document.getElementById('task-detail'),
    intervalValue: document.getElementById('task-interval-value'),
    intervalUnit: new Dropdown(document.getElementById('task-interval-unit'), {
      options: UNIT_OPTIONS,
      value: 'months',
      ariaLabel: 'Repeat interval unit',
      onChange: () => syncPresetButtons(),
    }),
    lastDone: new DateTimePicker(document.getElementById('task-last-done-box'), {
      id: 'task-last-done',
      allowEmpty: true,
      placeholder: 'Now (default)',
      ariaLabel: 'Last done date and time',
      onChange: () => syncAddFormErrors(),
    }),
  };

  new CategoryCombobox(document.getElementById('task-category-box'), categoryCallbacks);

  addPresetButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      addFields.intervalValue.value = btn.dataset.value;
      addFields.intervalUnit.value = btn.dataset.unit;
      syncPresetButtons();
      syncAddFormErrors();
    });
  });

  addFields.intervalValue.addEventListener('input', syncPresetButtons);
  addFormEl.addEventListener('input', syncAddFormErrors);
  addFormEl.addEventListener('change', syncAddFormErrors);

  addFormEl.addEventListener('submit', (e) => {
    e.preventDefault();
    clearFieldErrors(addFormEl);

    const { error, field, values } = readTaskFields(addFields);
    if (error) {
      showErrorBanner(addFormErrorEl, error);
      markFieldError(field);
      return;
    }

    addTask(validateTask({
      ...values,
      id: generateId(),
      category: ensureCategory(values.category),
      lastDoneAt: values.lastDoneAt || new Date().toISOString(),
      thresholds: null,
    }));

    resetAddForm(false);
    onTaskAdded();
  });

  syncPresetButtons();
}
