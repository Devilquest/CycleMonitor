let openPopupList = null;

// Tracks pointer coordinates while a list is open so PopupList can distinguish real mouse
// movement from synthetic pointer reports fired when rows change under a still cursor.
let lastMouseX = null;
let lastMouseY = null;

function trackDocumentMouseMove(e) {
  lastMouseX = e.clientX;
  lastMouseY = e.clientY;
}

document.addEventListener('pointerdown', (e) => {
  lastMouseX = e.clientX;
  lastMouseY = e.clientY;
  if (openPopupList && !openPopupList.root.contains(e.target)) {
    openPopupList.close();
  }
});

/**
 * Closes whichever PopupList instance is currently open, if any.
 */
export function closeOpenPopupList() {
  if (openPopupList) openPopupList.close();
}

//=============================================
// POPUP LIST BASE CLASS
//=============================================

/**
 * Floating listbox base with keyboard and pointer navigation. Extended by
 * Dropdown and CategoryCombobox, which provide rows via getItems() and
 * selection behavior via choose().
 */
export class PopupList {
  /**
   * @param {HTMLElement} root - Container the floating list attaches to.
   */
  constructor(root) {
    this.root = root;
    this.items = [];
    this.highlightedIndex = -1;
    this.trigger = null;

    this.panel = document.createElement('div');
    this.panel.className = 'cyber-dropdown-panel hidden';
    this.panel.setAttribute('role', 'listbox');
    root.appendChild(this.panel);

    // Keeps keyboard focus on the trigger while clicking inside the floating list.
    this.panel.addEventListener('mousedown', (e) => e.preventDefault());

    this.panel.addEventListener('mousemove', (e) => {
      if (lastMouseX === null) {
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
        return;
      }
      const moved = e.clientX !== lastMouseX || e.clientY !== lastMouseY;
      if (!moved) return;

      const row = e.target.closest('.cyber-dropdown-item');
      if (row) this.setHighlight(Number(row.dataset.index), false);
    });

    this.panel.addEventListener('click', (e) => {
      const row = e.target.closest('.cyber-dropdown-item');
      if (row) this.handleRowClick(this.items[Number(row.dataset.index)], e);
    });
  }

  /**
   * Whether the popup panel is currently visible.
   * @returns {boolean} True when open.
   */
  get isOpen() {
    return !this.panel.classList.contains('hidden');
  }

  /**
   * Opens the popup list, renders its items, and flips it upwards if space below is insufficient.
   */
  open() {
    if (openPopupList && openPopupList !== this) openPopupList.close();
    if (!openPopupList) {
      document.addEventListener('mousemove', trackDocumentMouseMove);
    }
    openPopupList = this;

    this.panel.classList.remove('hidden', 'open-upwards');
    this.root.classList.add('open');
    if (this.trigger) this.trigger.setAttribute('aria-expanded', 'true');

    this.renderItems();

    const panelRect = this.panel.getBoundingClientRect();
    const spaceAbove = this.root.getBoundingClientRect().top;
    if (panelRect.bottom > window.innerHeight - 8 && panelRect.height < spaceAbove) {
      this.panel.classList.add('open-upwards');
    }
  }

  /**
   * Closes the popup list and updates ARIA expanded state.
   */
  close() {
    if (openPopupList === this) {
      openPopupList = null;
      document.removeEventListener('mousemove', trackDocumentMouseMove);
    }

    this.panel.classList.add('hidden');
    this.root.classList.remove('open');
    if (this.trigger) this.trigger.setAttribute('aria-expanded', 'false');
  }

  /**
   * Rebuilds the panel rows from getItems() and applies the initial highlight.
   */
  renderItems() {
    this.items = this.getItems();

    if (this.items.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'cyber-dropdown-empty';
      empty.textContent = this.getEmptyText();
      this.panel.replaceChildren(empty);
    } else {
      this.panel.replaceChildren(...this.items.map((item, index) => this.buildRow(item, index)));
    }

    this.highlightedIndex = -1;
    this.setHighlight(this.getInitialHighlight(), true);
  }

  /**
   * Builds a single listbox option element.
   * @param {{value: string, label: string}} item - Row data.
   * @param {number} index - Zero-based row index.
   * @returns {HTMLElement} Option element.
   */
  buildRow(item, index) {
    const row = document.createElement('div');
    row.className = 'cyber-dropdown-item';
    row.setAttribute('role', 'option');
    row.dataset.index = index;

    const label = document.createElement('span');
    label.className = 'cyber-dropdown-label';
    label.textContent = item.label;
    row.appendChild(label);

    return row;
  }

  /**
   * Highlights the row at the given index for keyboard or pointer navigation.
   * @param {number} index - Target row index, or -1 to clear.
   * @param {boolean} scrollIntoView - Whether to scroll the row into view.
   */
  setHighlight(index, scrollIntoView) {
    const rows = this.panel.querySelectorAll('.cyber-dropdown-item');
    rows.forEach((row, rowIndex) => row.classList.toggle('highlighted', rowIndex === index));

    this.highlightedIndex = index >= 0 && index < rows.length ? index : -1;

    if (scrollIntoView && this.highlightedIndex !== -1) {
      rows[this.highlightedIndex].scrollIntoView({ block: 'nearest' });
    }
  }

  /**
   * Moves the active highlight by step (+1 or -1), wrapping around list boundaries.
   * @param {number} step - Direction step.
   */
  moveHighlight(step) {
    const count = this.items.length;
    if (count === 0) return;

    const next = this.highlightedIndex === -1
      ? (step > 0 ? 0 : count - 1)
      : (this.highlightedIndex + step + count) % count;

    this.setHighlight(next, true);
  }

  /**
   * Handles keyboard navigation (ArrowUp, ArrowDown, Enter, Escape, Tab) on the trigger.
   * @param {KeyboardEvent} e - Trigger keydown event.
   */
  handleKeydown(e) {
    if (!this.isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        this.open();
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        this.moveHighlight(1);
        break;
      case 'ArrowUp':
        e.preventDefault();
        this.moveHighlight(-1);
        break;
      case 'Enter':
        if (this.highlightedIndex !== -1) {
          e.preventDefault();
          this.choose(this.items[this.highlightedIndex]);
        } else {
          this.close();
        }
        break;
      case 'Escape':
        // Prevents Escape from also dismissing an enclosing modal.
        e.preventDefault();
        e.stopPropagation();
        this.close();
        break;
      case 'Tab':
        this.close();
        break;
    }
  }

  /**
   * Returns the items to render inside the floating listbox.
   * @returns {Array<Object>} List items.
   */
  getItems() { return []; }

  /**
   * Returns the placeholder message shown when getItems() is empty.
   * @returns {string} Empty-state label.
   */
  getEmptyText() { return 'NO OPTIONS'; }

  /**
   * Returns the row index to highlight when the list opens or re-renders.
   * @returns {number} Zero-based index, or -1 for no highlight.
   */
  getInitialHighlight() { return -1; }

  /**
   * Dispatches a click on a rendered row.
   * @param {Object} item - Clicked item.
   */
  handleRowClick(item) { this.choose(item); }

  /**
   * Handles selection of a list item.
   */
  choose() {}
}

//=============================================
// DROPDOWN COMPONENT
//=============================================

/**
 * Custom styled replacement for a native <select> control.
 */
export class Dropdown extends PopupList {
  /**
   * @param {HTMLElement} root - Container element with an ID (trigger gets "<id>-btn").
   * @param {Object} config
   * @param {Array<{value: string, label: string}>} config.options - Selectable choices.
   * @param {string} config.value - Initial selected value.
   * @param {string} [config.ariaLabel] - Accessible label when no <label> targets the button.
   * @param {function(string): void} [config.onChange] - Invoked when the user picks a new value.
   */
  constructor(root, { options, value, ariaLabel, onChange }) {
    super(root);
    this.options = options;
    this.onChange = onChange;
    this.currentValue = '';

    this.button = document.createElement('button');
    this.button.type = 'button';
    this.button.id = `${root.id}-btn`;
    this.button.className = 'cyber-dropdown-btn';
    this.button.setAttribute('aria-haspopup', 'listbox');
    this.button.setAttribute('aria-expanded', 'false');
    if (ariaLabel) this.button.setAttribute('aria-label', ariaLabel);

    this.valueEl = document.createElement('span');
    this.valueEl.className = 'cyber-dropdown-value';

    const caret = document.createElement('span');
    caret.className = 'cyber-dropdown-caret';
    caret.setAttribute('aria-hidden', 'true');
    caret.textContent = '▾';

    this.button.append(this.valueEl, caret);
    root.prepend(this.button);
    this.trigger = this.button;

    this.button.addEventListener('click', () => {
      if (this.isOpen) {
        this.close();
      } else {
        this.open();
      }
    });
    this.button.addEventListener('keydown', (e) => this.handleKeydown(e));

    this.value = value;
  }

  /**
   * Currently selected option value.
   * @returns {string} Active value.
   */
  get value() {
    return this.currentValue;
  }

  /**
   * Sets the active value programmatically without firing onChange.
   * @param {string} newValue - Target option value.
   */
  set value(newValue) {
    const option = this.options.find(o => o.value === newValue) || this.options[0];
    this.currentValue = option ? option.value : '';
    this.valueEl.textContent = option ? option.label : '';
    if (this.isOpen) this.renderItems();
  }

  /**
   * Replaces available options while keeping the current value if still present.
   * @param {Array<{value: string, label: string}>} options - Updated options list.
   */
  setOptions(options) {
    this.options = options;
    this.value = this.currentValue;
  }

  /**
   * Returns the fixed dropdown options list.
   * @returns {Array<{value: string, label: string}>} Dropdown options.
   */
  getItems() {
    return this.options;
  }

  /**
   * Returns the index of the currently selected option.
   * @returns {number} Selected option index, or -1.
   */
  getInitialHighlight() {
    return this.options.findIndex(o => o.value === this.currentValue);
  }

  /**
   * Builds a dropdown option row with selected state and ARIA metadata.
   * @param {{value: string, label: string}} item - Option data.
   * @param {number} index - Row index.
   * @returns {HTMLElement} Option element.
   */
  buildRow(item, index) {
    const row = super.buildRow(item, index);
    const isSelected = item.value === this.currentValue;
    row.classList.toggle('selected', isSelected);
    row.setAttribute('aria-selected', String(isSelected));
    return row;
  }

  /**
   * Selects an option, closes the list, and fires onChange if the value changed.
   * @param {{value: string, label: string}} item - Chosen option.
   */
  choose(item) {
    const changed = item.value !== this.currentValue;
    this.close();
    this.value = item.value;
    if (changed && this.onChange) this.onChange(item.value);
  }
}
