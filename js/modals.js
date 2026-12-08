import { CategoryCombobox } from './combobox.js';
import { DateTimePicker } from './datepicker.js';
import { Dropdown } from './dropdown.js';
import {
  UNIT_OPTIONS,
  clearFieldErrors,
  hideErrorBanner,
  markFieldError,
  readTaskFields,
  showErrorBanner,
  syncTaskFieldErrors,
  validateThresholdInputs,
} from './forms.js';
import { getGlobalThresholds } from './preferences.js';
import {
  ensureCategory,
  findTaskById,
  findTaskIndexById,
  removeTaskById,
  updateTaskAt,
} from './store.js';
import { formatLocalDateTimeValue } from './utils.js';
import { validateTask } from './validation.js';

const deleteModal = document.getElementById('custom-alert-modal');
const deleteModalText = document.getElementById('custom-alert-text');

const editModal = document.getElementById('edit-task-modal');
const editForm = document.getElementById('edit-task-form');
const editError = document.getElementById('edit-error');
const editCustomThresholds = document.getElementById('edit-custom-thresholds');
const editThresholdsFields = document.getElementById('edit-thresholds-fields');
const editWarningInput = document.getElementById('edit-warning');
const editCriticalInput = document.getElementById('edit-critical');

let editFields = null;
let taskIdToDelete = null;
let taskIdBeingEdited = null;

// Stored at minute precision when opening the modal so saving preserves exact
// original seconds unless the user actually modified the date field.
let editInitialLastDone = '';

//=============================================
// DELETE CONFIRMATION MODAL
//=============================================

/**
 * Opens the confirmation modal before deleting a task.
 * @param {string} id - Task ID to delete.
 */
export function openDeleteModal(id) {
  const task = findTaskById(id);
  if (!task) return;

  taskIdToDelete = id;
  deleteModalText.textContent = `ARE YOU SURE YOU WANT TO DELETE THE TASK "${task.name}"?`;
  deleteModal.classList.remove('hidden');
  document.getElementById('custom-alert-cancel').focus();
}

/**
 * Closes the delete confirmation modal and clears the pending task ID.
 */
export function closeDeleteModal() {
  taskIdToDelete = null;
  deleteModal.classList.add('hidden');
}

//=============================================
// EDIT TASK MODAL
//=============================================

function showEditError(msg, field = null) {
  showErrorBanner(editError, msg);
  markFieldError(field);
}

function syncEditFormErrors() {
  syncTaskFieldErrors(editFields, true);

  if (!editCustomThresholds.checked) {
    clearFieldErrors(editThresholdsFields);
  } else {
    const warnWrapper = editWarningInput.closest('.settings-number-wrapper');
    const critWrapper = editCriticalInput.closest('.settings-number-wrapper');
    const hasThresholdError = warnWrapper.classList.contains('input-error')
      || critWrapper.classList.contains('input-error');

    if (hasThresholdError) {
      const result = validateThresholdInputs(
        editWarningInput,
        editCriticalInput,
        'THRESHOLDS MUST BE VALID NUMBERS'
      );
      warnWrapper.classList.toggle('input-error', result.invalidWrappers.includes(warnWrapper));
      critWrapper.classList.toggle('input-error', result.invalidWrappers.includes(critWrapper));
      if (result.error) {
        showErrorBanner(editError, result.error);
      }
    }
  }

  if (editError.classList.contains('is-visible') && !editForm.querySelector('.input-error')) {
    hideErrorBanner(editError);
  }
}

/**
 * Opens the edit modal populated with the selected task's current fields.
 * @param {string} id - Task ID to edit.
 */
export function openEditModal(id) {
  const task = findTaskById(id);
  if (!task) return;

  taskIdBeingEdited = id;
  editInitialLastDone = formatLocalDateTimeValue(task.lastDoneAt);

  editFields.name.value = task.name;
  editFields.category.value = task.category;
  editFields.detail.value = task.detail;
  editFields.intervalValue.value = task.interval.value;
  editFields.intervalUnit.value = task.interval.unit;
  editFields.lastDone.value = editInitialLastDone;

  const thresholds = task.thresholds || getGlobalThresholds();
  editCustomThresholds.checked = Boolean(task.thresholds);
  editWarningInput.value = thresholds.warningPct;
  editCriticalInput.value = thresholds.criticalPct;
  editThresholdsFields.classList.toggle('hidden', !editCustomThresholds.checked);

  clearFieldErrors(editForm);
  hideErrorBanner(editError, true);
  editModal.classList.remove('hidden');
  editFields.name.focus();
}

/**
 * Closes the edit task modal and any open nested datepicker panel.
 */
export function closeEditModal() {
  DateTimePicker.closeOpen();
  taskIdBeingEdited = null;
  editModal.classList.add('hidden');
}

/**
 * Clears the edit-modal category input if it matches a deleted category label.
 * @param {string} label - Deleted category name.
 */
export function clearEditCategoryIfMatches(label) {
  if (editFields && editFields.category.value.trim().toLowerCase() === label.toLowerCase()) {
    editFields.category.value = '';
  }
}

/**
 * Wires event listeners and controls for both the delete and edit task modals.
 * @param {Object} options
 * @param {Object} options.categoryCallbacks - Callbacks for CategoryCombobox.
 * @param {function(): void} options.onTasksChanged - Invoked after a task is updated or deleted.
 */
export function initTaskModals({ categoryCallbacks, onTasksChanged }) {
  editFields = {
    name: document.getElementById('edit-name'),
    category: document.getElementById('edit-category'),
    detail: document.getElementById('edit-detail'),
    intervalValue: document.getElementById('edit-interval-value'),
    intervalUnit: new Dropdown(document.getElementById('edit-interval-unit'), {
      options: UNIT_OPTIONS,
      value: 'days',
      ariaLabel: 'Repeat interval unit',
    }),
    lastDone: new DateTimePicker(document.getElementById('edit-last-done-box'), {
      id: 'edit-last-done',
      allowEmpty: false,
      placeholder: 'Select date...',
      ariaLabel: 'Last done date and time',
      onChange: () => syncEditFormErrors(),
    }),
  };

  new CategoryCombobox(document.getElementById('edit-category-box'), categoryCallbacks);

  document.getElementById('custom-alert-cancel').addEventListener('click', closeDeleteModal);
  document.getElementById('custom-alert-confirm').addEventListener('click', () => {
    if (taskIdToDelete !== null) {
      removeTaskById(taskIdToDelete);
      onTasksChanged();
    }
    closeDeleteModal();
  });

  editForm.addEventListener('input', syncEditFormErrors);
  editForm.addEventListener('change', syncEditFormErrors);

  editCustomThresholds.addEventListener('change', () => {
    editThresholdsFields.classList.toggle('hidden', !editCustomThresholds.checked);
    syncEditFormErrors();
  });

  document.getElementById('edit-cancel-btn').addEventListener('click', closeEditModal);

  editModal.addEventListener('click', (e) => {
    if (e.target === editModal) closeEditModal();
  });

  editForm.addEventListener('submit', (e) => {
    e.preventDefault();
    clearFieldErrors(editForm);

    const index = findTaskIndexById(taskIdBeingEdited);
    if (index === -1) {
      closeEditModal();
      return;
    }

    const { error, field, values } = readTaskFields(editFields);
    if (error) {
      showEditError(error, field);
      return;
    }

    if (!values.lastDoneAt) {
      showEditError('LAST DONE DATE IS REQUIRED', editFields.lastDone.trigger);
      return;
    }

    let thresholds = null;
    if (editCustomThresholds.checked) {
      const thresholdCheck = validateThresholdInputs(
        editWarningInput,
        editCriticalInput,
        'THRESHOLDS MUST BE VALID NUMBERS'
      );
      if (thresholdCheck.error) {
        showEditError(thresholdCheck.error, thresholdCheck.invalidWrappers);
        return;
      }
      thresholds = thresholdCheck.values;
    }

    const original = findTaskById(taskIdBeingEdited);
    const dateChanged = editFields.lastDone.value !== editInitialLastDone;

    updateTaskAt(index, validateTask({
      ...values,
      id: original.id,
      category: ensureCategory(values.category),
      lastDoneAt: dateChanged ? values.lastDoneAt : original.lastDoneAt,
      thresholds,
    }));

    closeEditModal();
    onTasksChanged();
  });
}
