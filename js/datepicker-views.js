import {
  DP_MIN_YEAR,
  DP_MONTH_NAMES,
  DP_WEEKDAYS_MONDAY,
  DP_WEEKDAYS_SUNDAY,
  dpCompareDays,
} from './datepicker-utils.js';

export const PANEL_TEMPLATE = `
  <div class="cyber-dp-action-title hidden"></div>
  <div class="cyber-dp-header">
    <div class="cyber-dp-nav-group">
      <button type="button" class="cyber-dp-nav-btn" data-dp-nav="prev-year" title="Previous year" aria-label="Previous year">&laquo;</button>
      <button type="button" class="cyber-dp-nav-btn" data-dp-nav="prev" title="Previous" aria-label="Previous">&lsaquo;</button>
    </div>
    <button type="button" class="cyber-dp-header-btn" data-dp-header-toggle></button>
    <div class="cyber-dp-nav-group">
      <button type="button" class="cyber-dp-nav-btn" data-dp-nav="next" title="Next" aria-label="Next">&rsaquo;</button>
      <button type="button" class="cyber-dp-nav-btn" data-dp-nav="next-year" title="Next year" aria-label="Next year">&raquo;</button>
    </div>
  </div>
  <div class="cyber-dp-weekdays"></div>
  <div class="cyber-dp-days"></div>
  <div class="cyber-dp-grid hidden"></div>
  <div class="cyber-dp-time-row">
    <span class="cyber-dp-time-label">TIME</span>
    <div class="cyber-dp-time-controls">
      <div class="cyber-dp-time-box">
        <input type="text" inputmode="numeric" maxlength="2" class="cyber-dp-time-input" data-dp-time="hour" aria-label="Hour">
        <div class="cyber-dp-spin">
          <button type="button" class="cyber-dp-spin-btn" tabindex="-1" data-dp-spin="hour-up" aria-label="Increase hour">&#9650;</button>
          <button type="button" class="cyber-dp-spin-btn" tabindex="-1" data-dp-spin="hour-down" aria-label="Decrease hour">&#9660;</button>
        </div>
      </div>
      <span class="cyber-dp-time-sep">:</span>
      <div class="cyber-dp-time-box">
        <input type="text" inputmode="numeric" maxlength="2" class="cyber-dp-time-input" data-dp-time="minute" aria-label="Minute">
        <div class="cyber-dp-spin">
          <button type="button" class="cyber-dp-spin-btn" tabindex="-1" data-dp-spin="minute-up" aria-label="Increase minute">&#9650;</button>
          <button type="button" class="cyber-dp-spin-btn" tabindex="-1" data-dp-spin="minute-down" aria-label="Decrease minute">&#9660;</button>
        </div>
      </div>
    </div>
  </div>
  <div class="cyber-dp-footer">
    <div class="cyber-dp-footer-left">
      <button type="button" class="cyber-dp-link-btn" data-dp-action="now">[NOW]</button>
      <button type="button" class="cyber-dp-link-btn" data-dp-action="clear">[CLEAR]</button>
    </div>
    <div class="cyber-dp-footer-right">
      <button type="button" class="cyber-dp-btn cyber-dp-btn-cancel" data-dp-action="cancel">CANCEL</button>
      <button type="button" class="cyber-dp-btn cyber-dp-btn-ok" data-dp-action="ok">OK</button>
    </div>
  </div>
`;

function createCalendarCell(className, label, { isToday, isSelected, isDisabled, isOutside = false }, dataset) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = className;
  btn.textContent = label;
  Object.assign(btn.dataset, dataset);

  if (isOutside) btn.classList.add('outside');
  if (isToday) btn.classList.add('today');
  if (isSelected) btn.classList.add('selected');
  if (isDisabled) {
    btn.classList.add('disabled');
    btn.disabled = true;
  }

  return btn;
}

/**
 * Builds the 7 weekday header label elements for the active week start.
 * @param {'monday'|'sunday'} weekStart - First day of the week.
 * @returns {HTMLSpanElement[]} Weekday header elements.
 */
export function buildWeekdayHeaders(weekStart) {
  const weekdays = weekStart === 'sunday' ? DP_WEEKDAYS_SUNDAY : DP_WEEKDAYS_MONDAY;
  return weekdays.map(label => {
    const span = document.createElement('span');
    span.className = 'cyber-dp-weekday';
    span.textContent = label;
    return span;
  });
}

/**
 * Builds calendar day cell buttons for the requested month and year.
 * @param {Object} params
 * @param {number} params.viewYear - Displayed calendar year.
 * @param {number} params.viewMonth - Displayed month index (0-11).
 * @param {Date|null} params.draft - Currently selected draft date.
 * @param {Date} params.now - Current timestamp.
 * @param {'monday'|'sunday'} params.weekStart - First day of the week.
 * @returns {HTMLButtonElement[]} Day cell buttons.
 */
export function buildDayCells({ viewYear, viewMonth, draft, now, weekStart }) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const firstOfMonth = new Date(viewYear, viewMonth, 1);
  const jsDay = firstOfMonth.getDay();
  const startOffset = weekStart === 'sunday' ? jsDay : (jsDay + 6) % 7;
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  const cells = [];
  for (let i = 0; i < totalCells; i++) {
    const cellDate = new Date(viewYear, viewMonth, 1 - startOffset + i);
    cells.push(createCalendarCell(
      'cyber-dp-day',
      String(cellDate.getDate()),
      {
        isOutside: cellDate.getMonth() !== viewMonth,
        isToday: dpCompareDays(cellDate, today) === 0,
        isSelected: draft !== null && dpCompareDays(cellDate, draft) === 0,
        isDisabled: cellDate.getFullYear() < DP_MIN_YEAR || dpCompareDays(cellDate, today) > 0,
      },
      {
        year: String(cellDate.getFullYear()),
        month: String(cellDate.getMonth()),
        day: String(cellDate.getDate()),
      }
    ));
  }

  return cells;
}

/**
 * Builds the 12 month selector buttons for a given year.
 * @param {Object} params
 * @param {number} params.viewYear - Displayed year.
 * @param {Date|null} params.draft - Currently selected draft date.
 * @param {number} params.maxYear - Current calendar year.
 * @param {number} params.maxMonth - Current calendar month (0-11).
 * @returns {HTMLButtonElement[]} Month buttons.
 */
export function buildMonthCells({ viewYear, draft, maxYear, maxMonth }) {
  return DP_MONTH_NAMES.map((label, month) => createCalendarCell(
    'cyber-dp-grid-item',
    label,
    {
      isToday: viewYear === maxYear && month === maxMonth,
      isSelected: draft !== null && draft.getFullYear() === viewYear && draft.getMonth() === month,
      isDisabled: viewYear > maxYear || (viewYear === maxYear && month > maxMonth),
    },
    { dpMonth: String(month) }
  ));
}

/**
 * Builds the 12-year selector buttons for a year range page.
 * @param {Object} params
 * @param {number} params.rangeStart - First year on the page.
 * @param {number} params.yearRangeEnd - Last year on the page.
 * @param {number} params.viewYear - Currently viewed year.
 * @param {Date|null} params.draft - Currently selected draft date.
 * @param {number} params.maxYear - Current calendar year.
 * @returns {HTMLButtonElement[]} Year buttons.
 */
export function buildYearCells({ rangeStart, yearRangeEnd, viewYear, draft, maxYear }) {
  const cells = [];
  for (let year = rangeStart; year <= yearRangeEnd; year++) {
    cells.push(createCalendarCell(
      'cyber-dp-grid-item',
      String(year),
      {
        isToday: year === maxYear,
        isSelected: draft !== null ? draft.getFullYear() === year : viewYear === year,
        isDisabled: year < DP_MIN_YEAR || year > maxYear,
      },
      { dpYear: String(year) }
    ));
  }

  return cells;
}
