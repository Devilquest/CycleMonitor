import { STORAGE_KEYS } from './config.js';
import { resetSettingsToDefaults, resetWeekStartToDefault } from './preferences.js';
import { getTaskSchedule } from './schedule.js';
import {
  TASK_LIMITS,
  sanitizeText,
  validateCategoriesArray,
  validateTasksArray,
} from './validation.js';

export const FILTER_ALL = '__all__';
export const FILTER_UNCATEGORIZED = '__none__';

let tasks = [];
let categories = [];
let currentSortBy = 'due';
let currentSortOrder = 'asc';
let currentCategoryFilter = localStorage.getItem(STORAGE_KEYS.CATEGORY_FILTER) || FILTER_ALL;

function saveCategories() {
  localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(categories));
}

function addCategoriesUsedByTasks() {
  const existingKeys = new Set(categories.map(c => c.toLowerCase()));
  let changed = false;

  for (const task of tasks) {
    const label = sanitizeText(task.category, TASK_LIMITS.CATEGORY);
    if (!label) continue;
    const key = label.toLowerCase();
    if (!existingKeys.has(key)) {
      existingKeys.add(key);
      categories.push(label);
      changed = true;
    }
  }

  if (changed) saveCategories();
}

function countTasksInCategory(label) {
  const key = label.toLowerCase();
  let count = 0;
  for (const task of tasks) {
    if (getCategoryKey(task) === key) count++;
  }
  return count;
}

//=============================================
// TASKS & SORT/FILTER STATE
//=============================================

/**
 * Returns the live list of tasks.
 * @returns {Array<Object>} Current tasks array.
 */
export function getTasks() {
  return tasks;
}

/**
 * Finds a task by ID.
 * @param {string} id - Task ID.
 * @returns {Object|undefined} Matching task or undefined.
 */
export function findTaskById(id) {
  return tasks.find(t => t.id === id);
}

/**
 * Finds a task's array index by ID.
 * @param {string} id - Task ID.
 * @returns {number} Index of the task, or -1 if not found.
 */
export function findTaskIndexById(id) {
  return tasks.findIndex(t => t.id === id);
}

/**
 * Loads and validates all tasks from localStorage.
 */
export function loadTasks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.TASKS);
    tasks = validateTasksArray(raw ? JSON.parse(raw) : []);
  } catch (e) {
    tasks = [];
  }
}

/**
 * Persists the current tasks array to localStorage.
 */
export function saveTasks() {
  localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(tasks));
}

/**
 * Appends a validated task to the store and persists it.
 * @param {Object} task - Validated task object.
 */
export function addTask(task) {
  tasks.push(task);
  saveTasks();
}

/**
 * Replaces an existing task at the given index and persists it.
 * @param {number} index - Target index in the tasks array.
 * @param {Object} updatedTask - Validated replacement task object.
 */
export function updateTaskAt(index, updatedTask) {
  tasks[index] = updatedTask;
  saveTasks();
}

/**
 * Deletes a task by ID and persists the updated list.
 * @param {string} id - Task ID to remove.
 */
export function removeTaskById(id) {
  tasks = tasks.filter(t => t.id !== id);
  saveTasks();
}

/**
 * Updates a task's lastDoneAt timestamp and persists the list.
 * @param {string} id - Task ID.
 * @param {string} [doneAt] - Optional ISO timestamp (defaults to now).
 * @returns {boolean} True if the task was found and updated.
 */
export function setTaskDone(id, doneAt) {
  const task = findTaskById(id);
  if (!task) return false;

  task.lastDoneAt = doneAt || new Date().toISOString();
  saveTasks();
  return true;
}

/**
 * Replaces the full task list (used by backup import) and syncs categories.
 * @param {Array<Object>} newTasks - Validated tasks array.
 */
export function replaceAllTasks(newTasks) {
  tasks = newTasks;
  saveTasks();
  addCategoriesUsedByTasks();
}

/**
 * Returns the normalized category grouping key for a task.
 * @param {Object} task - Task object.
 * @returns {string} Lowercase category name, or FILTER_UNCATEGORIZED.
 */
export function getCategoryKey(task) {
  return task.category ? task.category.toLowerCase() : FILTER_UNCATEGORIZED;
}

/**
 * Returns the current sort field ('due', 'name', or 'category').
 * @returns {string} Active sort field.
 */
export function getSortBy() {
  return currentSortBy;
}

/**
 * Updates the active sort field.
 * @param {string} value - New sort field.
 */
export function setSortBy(value) {
  currentSortBy = value;
}

/**
 * Toggles the sort direction between 'asc' and 'desc'.
 * @returns {'asc'|'desc'} New sort direction.
 */
export function toggleSortOrder() {
  currentSortOrder = currentSortOrder === 'asc' ? 'desc' : 'asc';
  return currentSortOrder;
}

/**
 * Returns the active category filter key.
 * @returns {string} Category key, FILTER_ALL, or FILTER_UNCATEGORIZED.
 */
export function getCategoryFilter() {
  return currentCategoryFilter;
}

/**
 * Updates and persists the active category filter.
 * @param {string} value - Category key, FILTER_ALL, or FILTER_UNCATEGORIZED.
 */
export function setCategoryFilter(value) {
  currentCategoryFilter = value;
  localStorage.setItem(STORAGE_KEYS.CATEGORY_FILTER, value);
}

/**
 * Sorts the in-memory tasks array using the active sort field and direction.
 */
export function sortTasks() {
  const direction = currentSortOrder === 'asc' ? 1 : -1;
  const textOptions = { numeric: true, sensitivity: 'base' };

  tasks.sort((a, b) => {
    let result = 0;

    if (currentSortBy === 'name') {
      result = a.name.localeCompare(b.name, undefined, textOptions);
    } else if (currentSortBy === 'category') {
      result = a.category.localeCompare(b.category, undefined, textOptions);
    }

    if (result === 0) {
      result = getTaskSchedule(a).dueMs - getTaskSchedule(b).dueMs;
    }

    return result * direction;
  });
}

//=============================================
// CATEGORIES & FULL RESET
//=============================================

/**
 * Returns the live list of stored category names.
 * @returns {Array<string>} Stored categories.
 */
export function getCategories() {
  return categories;
}

/**
 * Loads and validates stored categories from localStorage, then adds any
 * categories referenced by loaded tasks.
 */
export function loadCategories() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CATEGORIES);
    categories = validateCategoriesArray(raw ? JSON.parse(raw) : []);
  } catch (e) {
    categories = [];
  }
  addCategoriesUsedByTasks();
}

/**
 * Replaces all categories (used by backup import) while keeping categories used by tasks.
 * @param {Array<string>} newCategories - Validated category names.
 */
export function replaceAllCategories(newCategories) {
  categories = newCategories;
  saveCategories();
  addCategoriesUsedByTasks();
}

/**
 * Ensures a category exists, returning its existing canonical spelling if present.
 * @param {string} text - Raw category label.
 * @returns {string} Canonical category label, or '' if empty.
 */
export function ensureCategory(text) {
  const label = sanitizeText(text, TASK_LIMITS.CATEGORY);
  if (!label) return '';

  const existing = categories.find(c => c.toLowerCase() === label.toLowerCase());
  if (existing) return existing;

  categories.push(label);
  saveCategories();
  return label;
}

/**
 * Returns all categories sorted alphabetically along with their task counts.
 * @returns {Array<{label: string, count: number}>} Sorted category usage entries.
 */
export function getCategoriesWithUsage() {
  const counts = new Map();
  for (const task of tasks) {
    const key = getCategoryKey(task);
    counts.set(key, (counts.get(key) || 0) + 1);
  }

  return [...categories]
    .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }))
    .map(label => ({ label, count: counts.get(label.toLowerCase()) || 0 }));
}

/**
 * Deletes an unused category from the store.
 * @param {string} label - Category name to remove.
 * @returns {boolean} True if deleted, false if still referenced by a task.
 */
export function deleteCategory(label) {
  if (countTasksInCategory(label) > 0) return false;

  const key = label.toLowerCase();
  categories = categories.filter(c => c.toLowerCase() !== key);
  saveCategories();
  return true;
}

/**
 * Clears all stored application data except the selected theme and resets in-memory state.
 */
export function clearAllStoredData() {
  localStorage.removeItem(STORAGE_KEYS.TASKS);
  localStorage.removeItem(STORAGE_KEYS.CATEGORIES);
  localStorage.removeItem(STORAGE_KEYS.CATEGORY_FILTER);
  resetSettingsToDefaults();
  resetWeekStartToDefault();

  tasks = [];
  categories = [];
  currentCategoryFilter = FILTER_ALL;
  currentSortBy = 'due';
  currentSortOrder = 'asc';
}
