import { sharedDatePickerPanel } from './datepicker-panel.js';
import {
  dpClampToNow,
  dpParseValue,
} from './datepicker-utils.js';
import {
  formatLocalDateTimeValue,
  formatShortTerminalDate,
} from './utils.js';

/**
 * Custom date-time field control and popover launcher replacing native
 * datetime-local inputs across forms and row actions.
 */
export class DateTimePicker {
  /**
   * @param {HTMLElement} root - Container element.
   * @param {Object} [config]
   * @param {string} [config.id] - Optional button ID targeted by a <label for="...">.
   * @param {boolean} [config.allowEmpty=false] - Whether clearing to empty is allowed.
   * @param {string} [config.placeholder='Now (default)'] - Text shown when empty.
   * @param {string} [config.ariaLabel] - Accessible label for the trigger button.
   * @param {function(string): void} [config.onChange] - Invoked with the updated value on user change.
   */
  constructor(root, config = {}) {
    this.root = root;
    this.allowEmpty = Boolean(config.allowEmpty);
    this.placeholder = config.placeholder || 'Now (default)';
    this.onChange = config.onChange || null;
    this.selectedDate = null;

    this.trigger = document.createElement('button');
    this.trigger.type = 'button';
    if (config.id) this.trigger.id = config.id;
    this.trigger.className = 'cyber-datepicker-btn';
    this.trigger.setAttribute('aria-haspopup', 'dialog');
    this.trigger.setAttribute('aria-expanded', 'false');
    if (config.ariaLabel) {
      this.trigger.setAttribute('aria-label', config.ariaLabel);
    }

    this.textEl = document.createElement('span');
    this.textEl.className = 'cyber-datepicker-text';

    this.iconEl = document.createElement('span');
    this.iconEl.className = 'cyber-datepicker-icon';
    this.iconEl.innerHTML = '<svg width="12" height="12" fill="currentColor" aria-hidden="true"><use href="#icon-calendar"></use></svg>';

    this.trigger.append(this.textEl, this.iconEl);
    root.appendChild(this.trigger);

    this.trigger.addEventListener('click', () => {
      if (this.isOpen) {
        sharedDatePickerPanel.close(false);
      } else {
        this.open();
      }
    });

    this.trigger.addEventListener('keydown', (e) => {
      if ((e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') && !this.isOpen) {
        e.preventDefault();
        this.open();
      }
    });

    this.renderTrigger();
  }

  /**
   * Whether this field currently owns the open floating picker panel.
   * @returns {boolean} True when open for this instance.
   */
  get isOpen() {
    return sharedDatePickerPanel.isOpen && sharedDatePickerPanel.session.owner === this;
  }

  /**
   * Local "YYYY-MM-DDTHH:MM" value, or '' when empty.
   * @returns {string} Current formatted value.
   */
  get value() {
    return this.selectedDate ? formatLocalDateTimeValue(this.selectedDate) : '';
  }

  /**
   * Sets the selected date programmatically without firing onChange.
   * @param {string} raw - Local datetime string, ISO string, or ''.
   */
  set value(raw) {
    this.selectedDate = dpParseValue(raw);
    this.renderTrigger();
  }

  /**
   * Moves keyboard focus to the datepicker trigger button.
   */
  focus() {
    this.trigger.focus();
  }

  /**
   * Clears validation error styling from the trigger button.
   */
  clearError() {
    this.trigger.classList.remove('input-error');
  }

  /**
   * Updates the trigger label and placeholder styling from selectedDate.
   */
  renderTrigger() {
    if (this.selectedDate) {
      this.textEl.textContent = formatShortTerminalDate(this.selectedDate);
      this.textEl.classList.remove('is-placeholder');
    } else {
      this.textEl.textContent = this.placeholder;
      this.textEl.classList.add('is-placeholder');
    }
  }

  /**
   * Opens the shared floating picker panel anchored to this field.
   */
  open() {
    this.root.classList.add('open');
    this.trigger.setAttribute('aria-expanded', 'true');

    sharedDatePickerPanel.open({
      mode: 'field',
      owner: this,
      anchorEl: this.trigger,
      ignoreTarget: this.root,
      focusReturnEl: this.trigger,
      allowEmpty: this.allowEmpty,
      initialDate: this.selectedDate,
      onUpdate: (date) => {
        this.selectedDate = date;
        this.clearError();
        this.renderTrigger();
        if (this.onChange) this.onChange(this.value);
      },
      onClose: () => {
        this.root.classList.remove('open');
        this.trigger.setAttribute('aria-expanded', 'false');
      },
    });
  }

  /**
   * Opens the floating picker in action mode anchored to an arbitrary element.
   * @param {HTMLElement} anchorEl - Anchor element for positioning.
   * @param {Object} options
   * @param {string} [options.initialValue] - Initial local datetime string (defaults to now).
   * @param {string} [options.title] - Optional panel header title.
   * @param {function(string): void} options.onConfirm - Invoked with local "YYYY-MM-DDTHH:MM" on confirm.
   */
  static openActionPopover(anchorEl, options) {
    const initialDate = dpParseValue(options.initialValue) || dpClampToNow(new Date());
    sharedDatePickerPanel.open({
      mode: 'action',
      owner: anchorEl,
      anchorEl,
      align: 'right',
      ignoreTarget: null,
      focusReturnEl: anchorEl.querySelector('button') || anchorEl,
      allowEmpty: false,
      title: options.title || '',
      initialDate,
      onConfirm: options.onConfirm,
      onClose: null,
    });
  }

  /**
   * Closes whichever DateTimePicker panel is currently open, if any.
   */
  static closeOpen() {
    sharedDatePickerPanel.close(false);
  }
}
