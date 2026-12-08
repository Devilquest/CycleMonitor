import { DateTimePicker } from './datepicker.js';
import { addDay, initDebugTools, subtractDay } from './debug.js';
import { Dropdown } from './dropdown.js';
import {
  clearAddCategoryIfMatches,
  initAddForm,
  initNumericControls,
  resetAddForm,
} from './forms.js';
import {
  clearEditCategoryIfMatches,
  closeDeleteModal,
  closeEditModal,
  initTaskModals,
  openDeleteModal,
  openEditModal,
} from './modals.js';
import { loadSettings, loadWeekStart } from './preferences.js';
import { handleSettingsEscape, initSettingsModal } from './settings.js';
import {
  FILTER_ALL,
  FILTER_UNCATEGORIZED,
  clearAllStoredData,
  deleteCategory,
  ensureCategory,
  getCategories,
  getCategoriesWithUsage,
  getCategoryFilter,
  getSortBy,
  getTasks,
  loadCategories,
  loadTasks,
  setCategoryFilter,
  setSortBy,
  sortTasks,
  toggleSortOrder,
} from './store.js';
import {
  closeAllDonePopovers,
  initTaskList,
  renderTasksList,
  tick,
} from './task-list.js';
import { applyTheme, initThemeSwitch, loadTheme } from './theme.js';
import { trapFocusKeydown } from './utils.js';

const SORT_OPTIONS = [
  { value: 'due', label: 'DUE DATE' },
  { value: 'name', label: 'NAME' },
  { value: 'category', label: 'CATEGORY' },
];

loadSettings();
loadWeekStart();
applyTheme(loadTheme());

const sortOrderBtn = document.getElementById('sort-order-btn');

const sortDropdown = new Dropdown(document.getElementById('sort-by'), {
  options: SORT_OPTIONS,
  value: getSortBy(),
  onChange: (value) => {
    setSortBy(value);
    refreshView();
  },
});

const filterDropdown = new Dropdown(document.getElementById('filter-category'), {
  options: [{ value: FILTER_ALL, label: 'ALL' }],
  value: FILTER_ALL,
  onChange: (value) => {
    setCategoryFilter(value);
    refreshView();
  },
});

function updateCategoryFilter() {
  const filterOptions = [
    { value: FILTER_ALL, label: 'ALL' },
    ...getCategoriesWithUsage().map(c => ({ value: c.label.toLowerCase(), label: c.label.toUpperCase() })),
  ];

  const hasUncategorized = getTasks().some(task => !task.category);
  if (hasUncategorized && getCategories().length > 0) {
    filterOptions.push({ value: FILTER_UNCATEGORIZED, label: 'NO CATEGORY' });
  }

  if (!filterOptions.some(option => option.value === getCategoryFilter())) {
    setCategoryFilter(FILTER_ALL);
  }

  filterDropdown.setOptions(filterOptions);
  filterDropdown.value = getCategoryFilter();
}

function refreshView() {
  sortTasks();
  updateCategoryFilter();
  renderTasksList();
  tick();
}

function handleClearAllData() {
  clearAllStoredData();
  sortDropdown.value = 'due';
  sortOrderBtn.textContent = '▲ ASC';
  resetAddForm(true);
  DateTimePicker.closeOpen();
  closeAllDonePopovers();
  closeDeleteModal();
  closeEditModal();
  refreshView();
}

const categoryCallbacks = {
  getCategories: getCategoriesWithUsage,
  onCreate: (label) => {
    const created = ensureCategory(label);
    updateCategoryFilter();
    return created;
  },
  onDelete: (label) => {
    if (!deleteCategory(label)) return;
    clearAddCategoryIfMatches(label);
    clearEditCategoryIfMatches(label);
    if (getCategoryFilter() === label.toLowerCase()) {
      refreshView();
    } else {
      updateCategoryFilter();
    }
  },
};

sortOrderBtn.addEventListener('click', () => {
  const order = toggleSortOrder();
  sortOrderBtn.textContent = order === 'asc' ? '▲ ASC' : '▼ DESC';
  refreshView();
});

const addTaskForm = document.getElementById('add-task-form');
const modalFocusOrder = [
  document.getElementById('clear-data-modal'),
  document.getElementById('settings-modal'),
  document.getElementById('custom-alert-modal'),
  document.getElementById('edit-task-modal'),
];

document.addEventListener('keydown', (e) => {
  if (e.key === 'Tab') {
    const openModal = modalFocusOrder.find(modal => modal && !modal.classList.contains('hidden'));
    if (openModal) {
      trapFocusKeydown(e, openModal);
      return;
    }
    if (addTaskForm && addTaskForm.contains(document.activeElement)) {
      trapFocusKeydown(e, addTaskForm);
    }
    return;
  }

  if (e.key !== 'Escape') return;
  if (handleSettingsEscape()) return;
  closeAllDonePopovers();
  closeDeleteModal();
  closeEditModal();
});

initThemeSwitch();
initNumericControls();
initAddForm({ categoryCallbacks, onTaskAdded: refreshView });
initTaskModals({ categoryCallbacks, onTasksChanged: refreshView });
initTaskList({
  onTasksChanged: refreshView,
  onEdit: openEditModal,
  onDelete: openDeleteModal,
  onAddDay: (id) => addDay(id, refreshView),
  onSubtractDay: (id) => subtractDay(id, refreshView),
});
initSettingsModal({
  onThresholdsChanged: tick,
  onImport: refreshView,
  onClearAll: handleClearAllData,
});
initDebugTools(refreshView);

let tickTimerId = null;

function startTicker() {
  if (tickTimerId !== null) return;
  tickTimerId = setInterval(tick, 1000);
}

function stopTicker() {
  if (tickTimerId === null) return;
  clearInterval(tickTimerId);
  tickTimerId = null;
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    stopTicker();
  } else {
    tick();
    startTicker();
  }
});

loadTasks();
loadCategories();
refreshView();
if (!document.hidden) startTicker();
