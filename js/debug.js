import { APP_CONFIG } from './config.js';
import { MS_PER_DAY, addInterval } from './schedule.js';
import { addTask, findTaskById, saveTasks } from './store.js';
import { generateId, validateTask } from './validation.js';

function shiftLastDone(id, days, onChanged) {
  const task = findTaskById(id);
  if (!task) return;

  const shifted = new Date(task.lastDoneAt).getTime() + days * MS_PER_DAY;
  task.lastDoneAt = new Date(Math.min(shifted, Date.now())).toISOString();
  saveTasks();
  onChanged();
}

/**
 * Moves a task's lastDoneAt timestamp forward by one day (clamped to now).
 * @param {string} id - Task ID.
 * @param {function(): void} onChanged - View refresh callback.
 */
export function addDay(id, onChanged) {
  shiftLastDone(id, 1, onChanged);
}

/**
 * Moves a task's lastDoneAt timestamp backward by one day.
 * @param {string} id - Task ID.
 * @param {function(): void} onChanged - View refresh callback.
 */
export function subtractDay(id, onChanged) {
  shiftLastDone(id, -1, onChanged);
}

/**
 * Creates a randomized task for testing status colors and sorting.
 * @param {function(): void} onChanged - View refresh callback.
 */
function addRandomTask(onChanged) {
  const pick = (list) => list[Math.floor(Math.random() * list.length)];

  const interval = pick([
    { value: 8, unit: 'hours' },
    { value: 1, unit: 'weeks' },
    { value: 30, unit: 'days' },
    { value: 3, unit: 'months' },
    { value: 6, unit: 'months' },
    { value: 1, unit: 'years' },
  ]);

  const now = Date.now();
  const periodMs = addInterval(now, interval).getTime() - now;
  const lastDoneAt = new Date(now - Math.random() * 1.15 * periodMs).toISOString();

  addTask(validateTask({
    id: generateId(),
    name: `Random task ${Math.floor(Math.random() * 9000) + 1000}`,
    category: pick(['Work', 'Health', 'Home', 'Car', '']),
    detail: '',
    interval,
    lastDoneAt,
    thresholds: null,
  }));

  onChanged();
}

/**
 * Reveals and wires the debug random-task button when APP_CONFIG.DEBUG_MODE is enabled.
 * @param {function(): void} onChanged - View refresh callback.
 */
export function initDebugTools(onChanged) {
  const debugRandomBtn = document.getElementById('debug-random-btn');
  if (APP_CONFIG.DEBUG_MODE && debugRandomBtn) {
    debugRandomBtn.classList.remove('hidden');
    debugRandomBtn.addEventListener('click', () => addRandomTask(onChanged));
  }
}
