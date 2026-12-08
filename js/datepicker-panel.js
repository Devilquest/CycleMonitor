import { closeOpenPopupList } from './dropdown.js';
import { getWeekStart } from './preferences.js';
import { formatLocalDateTimeValue, padTwo, trapFocusKeydown } from './utils.js';
import { DP_MIN_YEAR, DP_MONTH_NAMES, dpClampToNow } from './datepicker-utils.js';
import {
  PANEL_TEMPLATE,
  buildDayCells,
  buildMonthCells,
  buildWeekdayHeaders,
  buildYearCells,
} from './datepicker-views.js';

/**
 * Shared floating calendar and time dialog mounted once on document.body.
 */
class DateTimePickerPanel {
  constructor() {
    this.el = document.createElement('div');
    this.el.className = 'cyber-dp-panel hidden';
    this.el.tabIndex = -1;
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-label', 'Choose date and time');
    this.el.innerHTML = PANEL_TEMPLATE;

    this.titleEl = this.el.querySelector('.cyber-dp-action-title');
    this.headerBtn = this.el.querySelector('.cyber-dp-header-btn');
    this.weekdaysEl = this.el.querySelector('.cyber-dp-weekdays');
    this.daysEl = this.el.querySelector('.cyber-dp-days');
    this.gridEl = this.el.querySelector('.cyber-dp-grid');
    this.hourInput = this.el.querySelector('[data-dp-time="hour"]');
    this.minuteInput = this.el.querySelector('[data-dp-time="minute"]');
    this.prevYearBtn = this.el.querySelector('[data-dp-nav="prev-year"]');
    this.prevBtn = this.el.querySelector('[data-dp-nav="prev"]');
    this.nextBtn = this.el.querySelector('[data-dp-nav="next"]');
    this.nextYearBtn = this.el.querySelector('[data-dp-nav="next-year"]');
    this.clearBtn = this.el.querySelector('[data-dp-action="clear"]');
    this.cancelBtn = this.el.querySelector('[data-dp-action="cancel"]');
    this.okBtn = this.el.querySelector('[data-dp-action="ok"]');

    this.session = null;
    this.viewMode = 'days';
    this.viewYear = 0;
    this.viewMonth = 0;
    this.yearRangeEnd = 0;
    this.draft = null;
    this.mounted = false;
    this.renderedWeekStart = null;
    this.repositionRaf = null;
    this.onViewportChange = (e) => {
      if (!this.isOpen) return;
      if (e && e.target instanceof Node && this.el.contains(e.target)) return;
      if (this.repositionRaf !== null) return;
      this.repositionRaf = requestAnimationFrame(() => {
        this.repositionRaf = null;
        if (this.isOpen) this.position();
      });
    };

    this.bindEvents();
  }

  /**
   * Whether the floating picker dialog is currently open.
   * @returns {boolean} True when open with an active session.
   */
  get isOpen() {
    return this.session !== null && !this.el.classList.contains('hidden');
  }

  ensureMounted() {
    if (this.mounted) return;
    document.body.appendChild(this.el);
    this.mounted = true;
  }

  bindEvents() {
    this.el.addEventListener('click', (e) => {
      if (e.target.closest('[data-dp-header-toggle]')) {
        this.cycleViewMode();
        return;
      }

      const navBtn = e.target.closest('[data-dp-nav]');
      if (navBtn && !navBtn.disabled) {
        this.handleNav(navBtn.dataset.dpNav);
        return;
      }

      const monthBtn = e.target.closest('[data-dp-month]');
      if (monthBtn && !monthBtn.disabled) {
        this.selectMonth(Number(monthBtn.dataset.dpMonth));
        return;
      }

      const yearBtn = e.target.closest('[data-dp-year]');
      if (yearBtn && !yearBtn.disabled) {
        this.selectYear(Number(yearBtn.dataset.dpYear));
        return;
      }

      const dayBtn = e.target.closest('.cyber-dp-day');
      if (dayBtn && !dayBtn.disabled) {
        this.selectDay(
          Number(dayBtn.dataset.year),
          Number(dayBtn.dataset.month),
          Number(dayBtn.dataset.day)
        );
        return;
      }

      const spinBtn = e.target.closest('[data-dp-spin]');
      if (spinBtn) {
        this.handleSpin(spinBtn.dataset.dpSpin);
        return;
      }

      const actionBtn = e.target.closest('[data-dp-action]');
      if (actionBtn && !actionBtn.disabled) {
        this.handleAction(actionBtn.dataset.dpAction);
      }
    });

    const handleTimeCommit = () => this.applyTypedTime();

    [this.hourInput, this.minuteInput].forEach(input => {
      input.addEventListener('focus', () => input.select());
      input.addEventListener('blur', handleTimeCommit);
      input.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          this.handleSpin(input === this.hourInput ? 'hour-up' : 'minute-up');
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          this.handleSpin(input === this.hourInput ? 'hour-down' : 'minute-down');
        } else if (e.key === 'Enter') {
          e.preventDefault();
          handleTimeCommit();
          this.handleAction('ok');
        }
      });
    });

    document.addEventListener('pointerdown', (e) => {
      if (!this.isOpen) return;
      if (this.el.contains(e.target)) return;
      if (this.session.ignoreTarget && this.session.ignoreTarget.contains(e.target)) return;
      this.close(false);
    });

    document.addEventListener('keydown', (e) => {
      if (!this.isOpen) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        this.close(true);
        return;
      }

      if (e.key === 'Tab') {
        trapFocusKeydown(e, this.el);
        e.stopImmediatePropagation();
      }
    }, true);
  }

  /**
   * Opens the floating calendar panel for a field or row-action session.
   * @param {Object} session - Session configuration (mode, anchorEl, initialDate, callbacks).
   */
  open(session) {
    this.ensureMounted();
    closeOpenPopupList();

    if (this.session && this.session.onClose) {
      this.session.onClose();
    }

    this.session = session;
    this.draft = session.initialDate ? new Date(session.initialDate.getTime()) : null;

    const reference = this.draft || new Date();
    this.viewMode = 'days';
    this.viewYear = reference.getFullYear();
    this.viewMonth = reference.getMonth();
    this.yearRangeEnd = this.getYearRangeEnd(this.viewYear, new Date().getFullYear());

    const isActionMode = session.mode === 'action';
    this.el.classList.toggle('cyber-dp-action-mode', isActionMode);

    if (session.title) {
      this.titleEl.textContent = session.title;
      this.titleEl.classList.remove('hidden');
    } else {
      this.titleEl.classList.add('hidden');
    }

    this.clearBtn.classList.toggle('hidden', !session.allowEmpty);
    this.cancelBtn.classList.toggle('hidden', !isActionMode);
    this.okBtn.textContent = isActionMode ? 'CONFIRM' : 'DONE';

    this.render();
    this.el.classList.remove('hidden');
    this.position();
    this.el.focus({ preventScroll: true });
    window.addEventListener('resize', this.onViewportChange);
    window.addEventListener('scroll', this.onViewportChange, { capture: true, passive: true });
  }

  /**
   * Closes the active picker session, detaches viewport listeners, and optionally restores focus.
   * @param {boolean} restoreFocus - Whether to return focus to the anchor trigger.
   */
  close(restoreFocus) {
    if (!this.session) return;
    const prev = this.session;
    this.session = null;
    this.el.classList.add('hidden');
    window.removeEventListener('resize', this.onViewportChange);
    window.removeEventListener('scroll', this.onViewportChange, { capture: true });
    if (this.repositionRaf !== null) {
      cancelAnimationFrame(this.repositionRaf);
      this.repositionRaf = null;
    }
    if (prev.onClose) prev.onClose();
    if (restoreFocus && prev.focusReturnEl) {
      prev.focusReturnEl.focus();
    }
  }

  /**
   * Positions the floating panel near its anchor while clamping within viewport bounds.
   */
  position() {
    if (!this.session || !this.session.anchorEl) return;
    const anchorRect = this.session.anchorEl.getBoundingClientRect();
    const panelRect = this.el.getBoundingClientRect();
    const gap = 6;
    const margin = 8;

    let left = this.session.align === 'right'
      ? anchorRect.right - panelRect.width
      : anchorRect.left;

    if (left + panelRect.width > window.innerWidth - margin) {
      left = window.innerWidth - panelRect.width - margin;
    }
    if (left < margin) left = margin;

    let top = anchorRect.bottom + gap;
    if (top + panelRect.height > window.innerHeight - margin) {
      const above = anchorRect.top - panelRect.height - gap;
      top = above >= margin
        ? above
        : Math.max(margin, window.innerHeight - panelRect.height - margin);
    }

    this.el.style.left = `${Math.round(left)}px`;
    this.el.style.top = `${Math.round(top)}px`;
  }

  /**
   * Aligns the 12-year picker page so maxYear sits at the end of the newest page.
   * @param {number} year - Reference year to include.
   * @param {number} maxYear - Current calendar year.
   * @returns {number} Ending year of the 12-year range containing year.
   */
  getYearRangeEnd(year, maxYear) {
    const pagesBack = Math.max(0, Math.floor((maxYear - year) / 12));
    return Math.max(DP_MIN_YEAR + 11, maxYear - pagesBack * 12);
  }

  /**
   * Cycles between day, month, and 12-year selector views.
   */
  cycleViewMode() {
    const maxYear = new Date().getFullYear();
    if (this.viewMode === 'days') {
      this.viewMode = 'months';
    } else if (this.viewMode === 'months') {
      this.yearRangeEnd = this.getYearRangeEnd(this.viewYear, maxYear);
      this.viewMode = 'years';
    } else {
      this.viewMode = 'days';
    }
    this.render();
    if (this.isOpen) this.position();
  }

  selectMonth(month) {
    this.viewMonth = month;
    this.viewMode = 'days';
    this.render();
    if (this.isOpen) this.position();
  }

  selectYear(year) {
    const now = new Date();
    this.viewYear = year;
    if (this.viewYear === now.getFullYear() && this.viewMonth > now.getMonth()) {
      this.viewMonth = now.getMonth();
    }
    this.viewMode = 'months';
    this.render();
    if (this.isOpen) this.position();
  }

  /**
   * Navigates backward or forward by month, year, or 12-year page depending on viewMode.
   * @param {'prev-year'|'prev'|'next'|'next-year'} action - Navigation direction.
   */
  handleNav(action) {
    const now = new Date();
    const maxYear = now.getFullYear();
    const maxMonth = now.getMonth();

    if (this.viewMode === 'years') {
      if (action === 'prev') {
        this.yearRangeEnd = Math.max(DP_MIN_YEAR + 11, this.yearRangeEnd - 12);
      } else if (action === 'next') {
        this.yearRangeEnd = Math.min(maxYear, this.yearRangeEnd + 12);
      }
      this.render();
      if (this.isOpen) this.position();
      return;
    }

    if (this.viewMode === 'months') {
      if (action === 'prev') {
        this.viewYear = Math.max(DP_MIN_YEAR, this.viewYear - 1);
      } else if (action === 'next') {
        this.viewYear = Math.min(maxYear, this.viewYear + 1);
      }
      if (this.viewYear === maxYear && this.viewMonth > maxMonth) {
        this.viewMonth = maxMonth;
      }
      this.render();
      if (this.isOpen) this.position();
      return;
    }

    switch (action) {
      case 'prev-year':
        this.viewYear = Math.max(DP_MIN_YEAR, this.viewYear - 1);
        break;
      case 'prev':
        if (this.viewYear === DP_MIN_YEAR && this.viewMonth === 0) break;
        this.viewMonth -= 1;
        if (this.viewMonth < 0) {
          this.viewMonth = 11;
          this.viewYear -= 1;
        }
        break;
      case 'next':
        this.viewMonth += 1;
        if (this.viewMonth > 11) {
          this.viewMonth = 0;
          this.viewYear += 1;
        }
        break;
      case 'next-year':
        this.viewYear += 1;
        break;
    }

    if (this.viewYear < DP_MIN_YEAR) {
      this.viewYear = DP_MIN_YEAR;
      this.viewMonth = 0;
    }
    if (this.viewYear > maxYear || (this.viewYear === maxYear && this.viewMonth > maxMonth)) {
      this.viewYear = maxYear;
      this.viewMonth = maxMonth;
    }

    this.render();
    if (this.isOpen) this.position();
  }

  /**
   * Selects a calendar day while preserving the chosen time (or current local time if empty).
   * @param {number} year - Selected calendar year.
   * @param {number} month - Selected month index (0-11).
   * @param {number} day - Selected day of month.
   */
  selectDay(year, month, day) {
    const now = new Date();
    const hours = this.draft ? this.draft.getHours() : now.getHours();
    const minutes = this.draft ? this.draft.getMinutes() : now.getMinutes();

    const next = dpClampToNow(new Date(year, month, day, hours, minutes, 0, 0));
    this.draft = next;
    this.viewYear = next.getFullYear();
    this.viewMonth = next.getMonth();

    this.emitLiveChange();
    this.render();
  }

  /**
   * Increments or decrements the hour or minute spin control, clamping the result to now.
   * @param {'hour-up'|'hour-down'|'minute-up'|'minute-down'} which - Spin direction.
   */
  handleSpin(which) {
    const base = this.draft ? new Date(this.draft.getTime()) : dpClampToNow(new Date());
    let h = base.getHours();
    let m = base.getMinutes();

    switch (which) {
      case 'hour-up':
        h = (h + 1) % 24;
        break;
      case 'hour-down':
        h = (h + 23) % 24;
        break;
      case 'minute-up':
        m = (m + 1) % 60;
        break;
      case 'minute-down':
        m = (m + 59) % 60;
        break;
    }

    base.setHours(h, m, 0, 0);
    this.draft = dpClampToNow(base);
    this.viewYear = this.draft.getFullYear();
    this.viewMonth = this.draft.getMonth();

    this.emitLiveChange();
    this.render();
  }

  /**
   * Parses manually typed hour and minute inputs and commits the clamped timestamp.
   */
  applyTypedTime() {
    const rawH = Number(this.hourInput.value.trim());
    const rawM = Number(this.minuteInput.value.trim());

    const base = this.draft ? new Date(this.draft.getTime()) : dpClampToNow(new Date());
    const h = Number.isInteger(rawH) && rawH >= 0 && rawH <= 23 ? rawH : base.getHours();
    const m = Number.isInteger(rawM) && rawM >= 0 && rawM <= 59 ? rawM : base.getMinutes();

    base.setHours(h, m, 0, 0);
    this.draft = dpClampToNow(base);
    this.emitLiveChange();
    this.syncTimeInputs();
    this.syncClearButton();
  }

  /**
   * Executes footer button actions (now, clear, cancel, ok).
   * @param {'now'|'clear'|'cancel'|'ok'} action - Triggered footer action.
   */
  handleAction(action) {
    if (!this.session) return;

    if (action === 'now') {
      const now = dpClampToNow(new Date());
      this.draft = now;
      this.viewMode = 'days';
      this.viewYear = now.getFullYear();
      this.viewMonth = now.getMonth();
      this.emitLiveChange();
      this.render();
      if (this.isOpen) this.position();
      return;
    }

    if (action === 'clear') {
      if (!this.session.allowEmpty || !this.draft) return;
      this.draft = null;
      this.emitLiveChange();
      this.close(true);
      return;
    }

    if (action === 'cancel') {
      this.close(true);
      return;
    }

    if (action === 'ok') {
      if (this.session.mode === 'action') {
        const chosen = dpClampToNow(this.draft || new Date());
        const onConfirm = this.session.onConfirm;
        this.close(false);
        if (onConfirm) onConfirm(formatLocalDateTimeValue(chosen));
      } else {
        this.close(true);
      }
    }
  }

  emitLiveChange() {
    if (this.session && this.session.mode === 'field' && this.session.onUpdate) {
      this.session.onUpdate(this.draft ? new Date(this.draft.getTime()) : null);
    }
  }

  syncTimeInputs() {
    const ref = this.draft || new Date();
    this.hourInput.value = padTwo(ref.getHours());
    this.minuteInput.value = padTwo(ref.getMinutes());
  }

  syncClearButton() {
    this.clearBtn.disabled = !this.draft;
  }

  /**
   * Renders the active calendar view (days, months, or years) and syncs header and footer controls.
   */
  render() {
    const now = new Date();
    const maxYear = now.getFullYear();
    const maxMonth = now.getMonth();

    const showYearJump = this.viewMode === 'days';
    this.prevYearBtn.classList.toggle('hidden', !showYearJump);
    this.nextYearBtn.classList.toggle('hidden', !showYearJump);

    this.weekdaysEl.classList.toggle('hidden', this.viewMode !== 'days');
    this.daysEl.classList.toggle('hidden', this.viewMode !== 'days');
    this.gridEl.classList.toggle('hidden', this.viewMode === 'days');

    if (this.viewMode === 'days') {
      const weekStart = getWeekStart();
      this.headerBtn.innerHTML = `${DP_MONTH_NAMES[this.viewMonth]} ${this.viewYear} <span class="cyber-dp-caret">&#9662;</span>`;
      this.headerBtn.title = 'Choose month';
      this.prevBtn.title = 'Previous month';
      this.nextBtn.title = 'Next month';
      this.prevYearBtn.disabled = this.viewYear <= DP_MIN_YEAR;
      this.prevBtn.disabled = this.viewYear <= DP_MIN_YEAR && this.viewMonth === 0;
      this.nextBtn.disabled = this.viewYear === maxYear && this.viewMonth === maxMonth;
      this.nextYearBtn.disabled = this.viewYear >= maxYear;
      if (this.renderedWeekStart !== weekStart) {
        this.weekdaysEl.replaceChildren(...buildWeekdayHeaders(weekStart));
        this.renderedWeekStart = weekStart;
      }
      this.daysEl.replaceChildren(...buildDayCells({
        viewYear: this.viewYear,
        viewMonth: this.viewMonth,
        draft: this.draft,
        now,
        weekStart,
      }));
    } else if (this.viewMode === 'months') {
      this.headerBtn.innerHTML = `${this.viewYear} <span class="cyber-dp-caret">&#9662;</span>`;
      this.headerBtn.title = 'Choose year';
      this.prevBtn.title = 'Previous year';
      this.nextBtn.title = 'Next year';
      this.prevBtn.disabled = this.viewYear <= DP_MIN_YEAR;
      this.nextBtn.disabled = this.viewYear >= maxYear;
      this.gridEl.replaceChildren(...buildMonthCells({
        viewYear: this.viewYear,
        draft: this.draft,
        maxYear,
        maxMonth,
      }));
    } else {
      const rangeStart = this.yearRangeEnd - 11;
      this.headerBtn.innerHTML = `${rangeStart} - ${this.yearRangeEnd} <span class="cyber-dp-caret">&#9652;</span>`;
      this.headerBtn.title = 'Back to calendar';
      this.prevBtn.title = 'Previous 12 years';
      this.nextBtn.title = 'Next 12 years';
      this.prevBtn.disabled = rangeStart <= DP_MIN_YEAR;
      this.nextBtn.disabled = this.yearRangeEnd >= maxYear;
      this.gridEl.replaceChildren(...buildYearCells({
        rangeStart,
        yearRangeEnd: this.yearRangeEnd,
        viewYear: this.viewYear,
        draft: this.draft,
        maxYear,
      }));
    }

    this.syncTimeInputs();
    this.syncClearButton();
  }
}

export const sharedDatePickerPanel = new DateTimePickerPanel();
