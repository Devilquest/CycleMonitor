import { APP_CONFIG } from './config.js';
import { DateTimePicker } from './datepicker.js';
import {
  formatDuration,
  formatInterval,
  getTaskSchedule,
  getTaskState,
} from './schedule.js';
import { getGlobalThresholds } from './preferences.js';
import {
  FILTER_ALL,
  getCategoryFilter,
  getCategoryKey,
  getTasks,
  setTaskDone,
} from './store.js';
import {
  escapeHtml,
  formatClockTime,
  formatLocalDateTimeValue,
  formatShortTerminalDate,
  formatTerminalDate,
  getRelativeTimeString,
} from './utils.js';

const EMPTY_WARNING_ICON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';

// Cached DOM nodes and last-painted values per visible task row so tick() only mutates changed fields.
const rowRefs = new Map();

const prevSummary = {
  clock: '',
  total: -1,
  safe: -1,
  warning: -1,
  critical: -1,
  overdue: -1,
  criticalAlert: null,
  globalText: '',
  globalClass: '',
};

const tasksListContainer = document.getElementById('tasks-list');
const statTotal = document.getElementById('stat-total');
const statSafe = document.getElementById('stat-safe');
const statWarning = document.getElementById('stat-warning');
const statCritical = document.getElementById('stat-critical');
const statOverdue = document.getElementById('stat-overdue');
const globalStatusText = document.getElementById('global-status-text');
const currentSystemTime = document.getElementById('current-system-time');

//=============================================
// DONE POPOVER & ROW ACTIONS
//=============================================

/**
 * Closes all open per-row done dropdown popovers.
 */
export function closeAllDonePopovers() {
  document.querySelectorAll('.done-dropdown').forEach(el => el.classList.add('hidden'));
}

function toggleDoneDropdown(group) {
  const dropdown = group.querySelector('.done-dropdown');
  const isOpen = !dropdown.classList.contains('hidden');

  closeAllDonePopovers();
  DateTimePicker.closeOpen();

  if (!isOpen) {
    dropdown.classList.remove('hidden', 'open-upwards');

    const rect = dropdown.getBoundingClientRect();
    if (rect.bottom > window.innerHeight - 150) {
      dropdown.classList.add('open-upwards');
    }
  }
}

function highlightDoneRow(id) {
  const refs = rowRefs.get(id);
  if (!refs) return;

  refs.row.classList.add('glow-done-effect');
  setTimeout(() => {
    refs.row.classList.remove('glow-done-effect');
  }, 800);
}

/**
 * Wires delegated click actions on the task list and outside-click dismissal for done popovers.
 * @param {Object} handlers
 * @param {function(): void} handlers.onTasksChanged - Refreshes the list after a task completion.
 * @param {function(string): void} handlers.onEdit - Opens the edit modal for a task ID.
 * @param {function(string): void} handlers.onDelete - Opens the delete modal for a task ID.
 * @param {function(string): void} handlers.onAddDay - Debug action to shift lastDone +1 day.
 * @param {function(string): void} handlers.onSubtractDay - Debug action to shift lastDone -1 day.
 */
export function initTaskList({ onTasksChanged, onEdit, onDelete, onAddDay, onSubtractDay }) {
  function markTaskDone(id, doneAt) {
    if (!setTaskDone(id, doneAt)) return;
    onTasksChanged();
    highlightDoneRow(id);
  }

  function showDatePicker(group, id) {
    closeAllDonePopovers();
    DateTimePicker.openActionPopover(group, {
      initialValue: formatLocalDateTimeValue(Date.now()),
      title: '// SET DONE DATE',
      onConfirm: (value) => {
        const parsed = new Date(value);
        if (!isNaN(parsed.getTime()) && parsed.getTime() <= Date.now()) {
          markTaskDone(id, parsed.toISOString());
        }
      },
    });
  }

  tasksListContainer.addEventListener('click', (e) => {
    const actionEl = e.target.closest('[data-action]');
    if (!actionEl || !tasksListContainer.contains(actionEl)) return;

    const row = actionEl.closest('.task-row');
    if (!row) return;

    const id = row.dataset.id;
    const group = actionEl.closest('.btn-done-group');

    switch (actionEl.dataset.action) {
      case 'done':
        closeAllDonePopovers();
        DateTimePicker.closeOpen();
        markTaskDone(id);
        break;
      case 'toggle-dropdown':
        toggleDoneDropdown(group);
        break;
      case 'show-date-picker':
        showDatePicker(group, id);
        break;
      case 'edit':
        onEdit(id);
        break;
      case 'delete':
        onDelete(id);
        break;
      case 'add-day':
        onAddDay(id);
        break;
      case 'subtract-day':
        onSubtractDay(id);
        break;
    }
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.btn-done-group')) {
      closeAllDonePopovers();
    }
  });
}

//=============================================
// RENDERING & LIVE TICKER
//=============================================

function renderEmptyState(title, subtext) {
  return `
    <div class="empty-state">
      <div class="empty-glow-icon">${EMPTY_WARNING_ICON_SVG}</div>
      <p class="empty-text">${title}</p>
      <p class="empty-subtext">${subtext}</p>
    </div>
  `;
}

function renderTaskSubline(task) {
  if (!task.category && !task.detail) return '';

  const parts = [];
  if (task.category) parts.push(`<span class="task-category">${escapeHtml(task.category)}</span>`);
  if (task.detail) parts.push(escapeHtml(task.detail));

  const title = [task.category, task.detail].filter(Boolean).join(' // ');
  const separator = '<span class="task-sub-separator">//</span>';

  return `<span class="task-sub" title="${escapeHtml(title)}">${parts.join(` ${separator} `)}</span>`;
}

function renderTaskRow(task) {
  const dueLabel = `(${formatShortTerminalDate(getTaskSchedule(task).dueMs)})`;

  return `
    <div class="task-row" data-id="${escapeHtml(task.id)}">
      <div class="task-identity">
        <div class="status-light" data-field="status"></div>
        <div class="task-meta">
          <span class="task-name" title="${escapeHtml(task.name)}">${escapeHtml(task.name)}</span>
          ${renderTaskSubline(task)}
        </div>
      </div>
      <div class="task-interval">${escapeHtml(formatInterval(task.interval))}</div>
      <div class="task-last-done">
        <span class="date-text">${formatTerminalDate(task.lastDoneAt)}</span>
        <span class="relative-text" data-field="last-done-relative"></span>
      </div>
      <div class="task-progress-container">
        <div class="countdown-timer-bar">
          <div class="countdown-values">
            <span class="time-val" data-field="time-val">--d --h --m --s</span>
            <span class="due-date-val">${dueLabel}</span>
          </div>
          <span class="pct-val" data-field="pct-val">100%</span>
        </div>
        <div class="progress-bar-bg">
          <div class="progress-bar-fill" data-field="progress-fill"></div>
        </div>
      </div>
      <div class="task-actions">
        ${APP_CONFIG.DEBUG_MODE ? `
          <button class="debug-small-btn" data-action="add-day">+</button>
          <button class="debug-small-btn" data-action="subtract-day">-</button>
        ` : ''}
        <div class="btn-done-group">
          <button class="btn-done" data-action="done">DONE</button>
          <button class="btn-done-chevron" data-action="toggle-dropdown" aria-label="More done options">▾</button>
          <div class="done-dropdown hidden">
            <button class="done-dropdown-item" data-action="done">
              <span class="done-dropdown-icon"><svg aria-hidden="true"><use href="#icon-bolt"></use></svg></span> DONE NOW
            </button>
            <button class="done-dropdown-item" data-action="show-date-picker">
              <span class="done-dropdown-icon"><svg aria-hidden="true"><use href="#icon-calendar"></use></svg></span> DONE AT DATE
            </button>
          </div>
        </div>
        <button class="btn-edit" data-action="edit">EDIT</button>
        <button class="btn-delete" data-action="delete">DELETE</button>
      </div>
    </div>
  `;
}

/**
 * Renders the task list rows matching the active category filter and refreshes rowRefs.
 */
export function renderTasksList() {
  const tasks = getTasks();
  const categoryFilter = getCategoryFilter();
  rowRefs.clear();

  if (tasks.length === 0) {
    tasksListContainer.innerHTML = renderEmptyState(
      'NO TASKS CURRENTLY LOADED',
      'USE THE INPUT PANEL ABOVE TO REGISTER YOUR FIRST RECURRING TASK'
    );
    return;
  }

  const visibleTasks = categoryFilter === FILTER_ALL
    ? tasks
    : tasks.filter(task => getCategoryKey(task) === categoryFilter);

  if (visibleTasks.length === 0) {
    tasksListContainer.innerHTML = renderEmptyState(
      'NO TASKS IN THIS CATEGORY',
      'CHANGE THE CATEGORY FILTER TO SEE THE REST OF YOUR TASKS'
    );
    return;
  }

  tasksListContainer.innerHTML = visibleTasks.map(renderTaskRow).join('');

  tasksListContainer.querySelectorAll('.task-row').forEach(row => {
    rowRefs.set(row.dataset.id, {
      row,
      statusLight: row.querySelector('[data-field="status"]'),
      lastDoneRelative: row.querySelector('[data-field="last-done-relative"]'),
      timeVal: row.querySelector('[data-field="time-val"]'),
      pctVal: row.querySelector('[data-field="pct-val"]'),
      progressFill: row.querySelector('[data-field="progress-fill"]'),
      prev: {
        status: '',
        relative: '',
        time: '',
        pct: '',
        progress: '',
      },
    });
  });
}

function updateSummary(total, counts) {
  if (prevSummary.total !== total) {
    statTotal.textContent = total;
    prevSummary.total = total;
  }
  if (prevSummary.safe !== counts.safe) {
    statSafe.textContent = counts.safe;
    prevSummary.safe = counts.safe;
  }
  if (prevSummary.warning !== counts.warning) {
    statWarning.textContent = counts.warning;
    prevSummary.warning = counts.warning;
  }
  if (prevSummary.critical !== counts.critical) {
    statCritical.textContent = counts.critical;
    prevSummary.critical = counts.critical;
  }
  if (prevSummary.overdue !== counts.overdue) {
    statOverdue.textContent = counts.overdue;
    prevSummary.overdue = counts.overdue;
  }

  const criticalAlert = counts.critical > 0 || counts.overdue > 0;
  if (prevSummary.criticalAlert !== criticalAlert) {
    document.body.classList.toggle('critical-alert-active', criticalAlert);
    prevSummary.criticalAlert = criticalAlert;
  }

  let globalText = 'OPERATIONAL';
  let globalClass = 'status-safe';
  if (counts.overdue > 0) {
    globalText = 'TASKS OVERDUE';
    globalClass = 'status-critical';
  } else if (counts.critical > 0) {
    globalText = 'CRITICAL ALERT';
    globalClass = 'status-critical';
  } else if (counts.warning > 0) {
    globalText = 'WARNING';
    globalClass = 'status-warning';
  }

  if (prevSummary.globalText !== globalText) {
    globalStatusText.textContent = globalText;
    prevSummary.globalText = globalText;
  }
  if (prevSummary.globalClass !== globalClass) {
    globalStatusText.className = globalClass;
    prevSummary.globalClass = globalClass;
  }
}

/**
 * Recalculates countdowns, status indicators, progress bars, and header summary counters,
 * mutating only DOM nodes whose displayed value changed since the previous tick.
 */
export function tick() {
  const now = Date.now();
  const clock = formatClockTime(now);
  if (prevSummary.clock !== clock) {
    currentSystemTime.textContent = clock;
    prevSummary.clock = clock;
  }

  const tasks = getTasks();
  const counts = { safe: 0, warning: 0, critical: 0, overdue: 0 };
  const globalThresholds = getGlobalThresholds();

  for (const task of tasks) {
    const state = getTaskState(task, now, globalThresholds);
    counts[state.status]++;

    const refs = rowRefs.get(task.id);
    if (!refs) continue;

    const { prev } = refs;
    const isOverdue = state.status === 'overdue';

    if (prev.status !== state.status) {
      refs.statusLight.className = `status-light ${state.status}`;
      refs.timeVal.className = `time-val ${state.status}`;
      refs.progressFill.className = `progress-bar-fill ${state.status}`;
      prev.status = state.status;
    }

    const relative = getRelativeTimeString(task.lastDoneAt);
    if (prev.relative !== relative) {
      refs.lastDoneRelative.textContent = relative;
      prev.relative = relative;
    }

    const timeText = isOverdue
      ? `OVERDUE +${formatDuration(-state.remainingMs)}`
      : formatDuration(state.remainingMs);
    if (prev.time !== timeText) {
      refs.timeVal.textContent = timeText;
      prev.time = timeText;
    }

    const pctText = `${Math.round(state.pct)}%`;
    if (prev.pct !== pctText) {
      refs.pctVal.textContent = pctText;
      prev.pct = pctText;
    }

    const progressRatio = isOverdue ? '1' : (state.pct / 100).toFixed(4);
    if (prev.progress !== progressRatio) {
      refs.progressFill.style.setProperty('--progress', progressRatio);
      prev.progress = progressRatio;
    }
  }

  updateSummary(tasks.length, counts);
}
