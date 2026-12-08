import { exportBackupFile, importBackupText } from './backup.js';
import {
  hideErrorBanner,
  showErrorBanner,
  validateThresholdInputs,
} from './forms.js';
import {
  getGlobalThresholds,
  getWeekStart,
  resetSettingsToDefaults,
  saveThresholdSettings,
  saveWeekStart,
} from './preferences.js';

let settingsModalEl = null;
let clearDataModalEl = null;
let closeSettingsFn = null;
let closeClearFn = null;

/**
 * Handles Escape key dismissal for the clear-data and settings modals in priority order.
 * @returns {boolean} True if a settings modal was open and closed.
 */
export function handleSettingsEscape() {
  if (clearDataModalEl && !clearDataModalEl.classList.contains('hidden')) {
    closeClearFn();
    return true;
  }
  if (settingsModalEl && !settingsModalEl.classList.contains('hidden')) {
    closeSettingsFn();
    return true;
  }
  return false;
}

/**
 * Initializes the settings modal, threshold controls, week-start toggle,
 * JSON backup import/export, and the clear-all-data confirmation dialog.
 * @param {Object} options
 * @param {function(): void} options.onThresholdsChanged - Recalculates task statuses without rebuilding the list DOM.
 * @param {function(): void} options.onImport - Refreshes the full board after importing a backup.
 * @param {function(): void} options.onClearAll - Clears all stored data and resets UI state.
 */
export function initSettingsModal({ onThresholdsChanged, onImport, onClearAll }) {
  const settingsBtn = document.getElementById('settings-btn');
  const modal = document.getElementById('settings-modal');
  const closeBtn = document.getElementById('settings-close-btn');
  const resetBtn = document.getElementById('settings-reset-btn');
  const errorEl = document.getElementById('settings-error');
  const warningInput = document.getElementById('settings-warning');
  const criticalInput = document.getElementById('settings-critical');
  const warningWrapper = warningInput.closest('.settings-number-wrapper');
  const criticalWrapper = criticalInput.closest('.settings-number-wrapper');
  const weekStartButtons = document.querySelectorAll('[data-week-start]');

  const clearBtn = document.getElementById('settings-clear-btn');
  const clearModal = document.getElementById('clear-data-modal');
  const clearForm = document.getElementById('clear-data-form');
  const clearInput = document.getElementById('clear-data-input');
  const clearCancelBtn = document.getElementById('clear-data-cancel');
  const clearConfirmBtn = document.getElementById('clear-data-confirm');

  const exportBtn = document.getElementById('settings-export-btn');
  const importBtn = document.getElementById('settings-import-btn');
  const importFile = document.getElementById('settings-import-file');

  settingsModalEl = modal;
  clearDataModalEl = clearModal;

  function syncWeekStartUI(weekStart) {
    weekStartButtons.forEach(btn => {
      const isActive = btn.dataset.weekStart === weekStart;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
    });
  }

  function fillInputs(settings) {
    warningInput.value = settings.warningPct;
    criticalInput.value = settings.criticalPct;
  }

  function clearFieldHighlights() {
    warningWrapper.classList.remove('input-error');
    criticalWrapper.classList.remove('input-error');
  }

  function clearSettingsError(instant = false) {
    clearFieldHighlights();
    hideErrorBanner(errorEl, instant);
  }

  function showSettingsError(msg, wrappers = []) {
    clearFieldHighlights();
    wrappers.forEach(el => {
      if (el) el.classList.add('input-error');
    });
    showErrorBanner(errorEl, msg);
  }

  function openModal() {
    clearSettingsError(true);
    fillInputs(getGlobalThresholds());
    syncWeekStartUI(getWeekStart());
    modal.classList.remove('hidden');
    warningInput.focus();
  }

  function closeModal() {
    modal.classList.add('hidden');
  }

  function openClearModal() {
    clearInput.value = '';
    clearConfirmBtn.disabled = true;
    clearModal.classList.remove('hidden');
    clearInput.focus();
  }

  function closeClearModal() {
    clearModal.classList.add('hidden');
    clearInput.value = '';
    clearConfirmBtn.disabled = true;
    if (!modal.classList.contains('hidden')) {
      clearBtn.focus();
    }
  }

  closeSettingsFn = closeModal;
  closeClearFn = closeClearModal;

  function applyThresholdValidation(onlyIfErrored) {
    const hasFieldError = warningWrapper.classList.contains('input-error')
      || criticalWrapper.classList.contains('input-error');
    if (onlyIfErrored && !hasFieldError) return;

    const result = validateThresholdInputs(
      warningInput,
      criticalInput,
      'ALL FIELDS MUST BE VALID NUMBERS'
    );
    if (result.error) {
      showSettingsError(result.error, result.invalidWrappers);
      return;
    }

    clearSettingsError();
    saveThresholdSettings(result.values);
    onThresholdsChanged();
  }

  settingsBtn.addEventListener('click', openModal);
  closeBtn.addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  weekStartButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const chosen = btn.dataset.weekStart;
      saveWeekStart(chosen);
      syncWeekStartUI(chosen);
    });
  });

  warningInput.addEventListener('change', () => applyThresholdValidation(false));
  criticalInput.addEventListener('change', () => applyThresholdValidation(false));
  warningInput.addEventListener('input', () => applyThresholdValidation(true));
  criticalInput.addEventListener('input', () => applyThresholdValidation(true));

  resetBtn.addEventListener('click', () => {
    fillInputs(resetSettingsToDefaults());
    clearSettingsError();
    onThresholdsChanged();
  });

  exportBtn.addEventListener('click', exportBackupFile);
  importBtn.addEventListener('click', () => importFile.click());

  importFile.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      importFile.value = '';
      const error = importBackupText(event.target.result, { onWeekStartChange: syncWeekStartUI });
      if (error) {
        showSettingsError(error);
        return;
      }

      clearSettingsError();
      onImport();
      closeModal();
    };
    reader.readAsText(file);
  });

  clearBtn.addEventListener('click', openClearModal);
  clearCancelBtn.addEventListener('click', closeClearModal);
  clearModal.addEventListener('click', (e) => {
    if (e.target === clearModal) closeClearModal();
  });

  clearInput.addEventListener('input', () => {
    clearConfirmBtn.disabled = clearInput.value !== 'DELETE';
  });

  clearForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (clearInput.value !== 'DELETE') return;

    onClearAll();
    fillInputs(getGlobalThresholds());
    syncWeekStartUI(getWeekStart());
    clearSettingsError();
    closeClearModal();
    closeModal();
  });
}
