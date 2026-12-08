/**
 * Pads a non-negative integer to two digits.
 * @param {number} num - Number to pad.
 * @returns {string} Two-digit string.
 */
export function padTwo(num) {
  return String(num).padStart(2, '0');
}

/**
 * Escapes a value for safe interpolation into HTML markup and attributes.
 * @param {*} value - Raw value to escape.
 * @returns {string} HTML-safe string.
 */
export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case '&': return '&amp;';
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '"': return '&quot;';
      case "'": return '&#39;';
      default: return ch;
    }
  });
}

/**
 * Formats a date into local terminal timestamp format (YYYY-MM-DD HH:MM:SS).
 * @param {Date|string|number} dateInput - Date value to format.
 * @returns {string} Formatted timestamp, or 'N/A' if invalid.
 */
export function formatTerminalDate(dateInput) {
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return 'N/A';

  const year = d.getFullYear();
  const month = padTwo(d.getMonth() + 1);
  const day = padTwo(d.getDate());
  const hours = padTwo(d.getHours());
  const minutes = padTwo(d.getMinutes());
  const seconds = padTwo(d.getSeconds());

  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

/**
 * Formats a date into local clock time (HH:MM:SS).
 * @param {Date|string|number} dateInput - Date value to format.
 * @returns {string} Formatted clock time, or '00:00:00' if invalid.
 */
export function formatClockTime(dateInput) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (isNaN(d.getTime())) return '00:00:00';

  return `${padTwo(d.getHours())}:${padTwo(d.getMinutes())}:${padTwo(d.getSeconds())}`;
}

/**
 * Formats a date into short local terminal format without seconds (YYYY-MM-DD HH:MM).
 * @param {Date|string|number} dateInput - Date value to format.
 * @returns {string} Formatted timestamp, or 'N/A' if invalid.
 */
export function formatShortTerminalDate(dateInput) {
  const formatted = formatTerminalDate(dateInput);
  return formatted === 'N/A' ? formatted : formatted.slice(0, 16);
}

/**
 * Formats a date into local "YYYY-MM-DDTHH:MM" format for date-time controls.
 * @param {Date|string|number} dateInput - Date value to convert.
 * @returns {string} Local datetime string, or '' if invalid.
 */
export function formatLocalDateTimeValue(dateInput) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (isNaN(d.getTime())) return '';

  return `${d.getFullYear()}-${padTwo(d.getMonth() + 1)}-${padTwo(d.getDate())}T${padTwo(d.getHours())}:${padTwo(d.getMinutes())}`;
}

/**
 * Returns a short relative elapsed time label from a past date to now.
 * @param {Date|string|number} dateInput - Starting timestamp.
 * @returns {string} Relative label (e.g., "Just now", "3m ago", "2d ago").
 */
export function getRelativeTimeString(dateInput) {
  const past = new Date(dateInput);
  const diffMs = Date.now() - past.getTime();

  if (diffMs < 60000) return 'Just now';

  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `${mins}m ago`;

  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

/**
 * Restricts a numeric input to unsigned integer digits (0-9), blocking
 * letters, signs, decimal separators, dead keys, and non-digit pastes or drops.
 * @param {HTMLInputElement} input - Numeric input element to guard.
 */
export function enforceDigitsOnly(input) {
  input.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Dead' || (e.key.length === 1 && !/^\d$/.test(e.key))) {
      e.preventDefault();
    }
  });

  input.addEventListener('beforeinput', (e) => {
    if (e.data && /\D/.test(e.data)) {
      e.preventDefault();
    }
  });

  input.addEventListener('paste', (e) => {
    const pasted = (e.clipboardData || window.clipboardData)?.getData('text') || '';
    if (!/\D/.test(pasted)) return;

    e.preventDefault();
    const digits = pasted.replace(/\D/g, '');
    if (!digits) return;

    if (!document.execCommand || !document.execCommand('insertText', false, digits)) {
      input.value = digits;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });

  input.addEventListener('drop', (e) => {
    const dropped = e.dataTransfer?.getData('text') || '';
    if (/\D/.test(dropped)) {
      e.preventDefault();
    }
  });

  input.addEventListener('input', () => {
    const cleaned = input.value.replace(/\D/g, '');
    if (input.value !== cleaned) {
      input.value = cleaned;
    }
  });
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

/**
 * Returns all currently visible, keyboard-focusable elements inside a container.
 * @param {HTMLElement} container - Root element to search.
 * @returns {HTMLElement[]} Visible focusable elements in DOM order.
 */
export function getFocusableElements(container) {
  return [...container.querySelectorAll(FOCUSABLE_SELECTOR)].filter((el) => {
    if (el.tabIndex < 0) return false;
    if (el.closest('.hidden, [hidden]')) return false;
    return el.getClientRects().length > 0;
  });
}

/**
 * Cycles Tab and Shift+Tab focus within a container so keyboard focus cannot escape it.
 * @param {KeyboardEvent} e - Keydown event.
 * @param {HTMLElement} container - Container to trap focus within.
 * @returns {boolean} True when the Tab key was intercepted and wrapped.
 */
export function trapFocusKeydown(e, container) {
  if (e.key !== 'Tab') return false;

  const focusables = getFocusableElements(container);
  if (focusables.length === 0) {
    e.preventDefault();
    return true;
  }

  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  const active = document.activeElement;

  if (e.shiftKey) {
    if (!container.contains(active) || active === first) {
      e.preventDefault();
      last.focus();
      return true;
    }
  } else if (!container.contains(active) || active === last) {
    e.preventDefault();
    first.focus();
    return true;
  }

  return false;
}
