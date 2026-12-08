import { PopupList } from './dropdown.js';

/**
 * Editable combobox for task categories with live filtering, inline category
 * creation, usage counts, and deletion of unused categories.
 */
export class CategoryCombobox extends PopupList {
  /**
   * @param {HTMLElement} root - Container wrapping the category text input.
   * @param {Object} callbacks
   * @param {function(): Array<{label: string, count: number}>} callbacks.getCategories - Returns current categories with usage counts.
   * @param {function(string): string} callbacks.onCreate - Creates a category and returns its canonical label.
   * @param {function(string): void} callbacks.onDelete - Deletes an unused category.
   */
  constructor(root, { getCategories, onCreate, onDelete }) {
    super(root);
    this.getCategories = getCategories;
    this.onCreate = onCreate;
    this.onDelete = onDelete;

    // Kept empty until typing begins so opening the field always displays all categories.
    this.filterText = '';

    this.input = root.querySelector('input');
    this.input.setAttribute('role', 'combobox');
    this.input.setAttribute('aria-autocomplete', 'list');
    this.input.setAttribute('aria-expanded', 'false');
    this.trigger = this.input;

    const caret = document.createElement('span');
    caret.className = 'cyber-dropdown-caret';
    caret.setAttribute('aria-hidden', 'true');
    caret.textContent = '▾';
    root.insertBefore(caret, this.panel);

    this.input.addEventListener('focus', () => this.open());
    this.input.addEventListener('click', () => {
      if (!this.isOpen) this.open();
    });
    this.input.addEventListener('input', () => {
      this.filterText = this.input.value.trim();
      if (this.isOpen) {
        this.renderItems();
      } else {
        this.open();
      }
    });
    this.input.addEventListener('keydown', (e) => this.handleKeydown(e));
    this.input.addEventListener('blur', () => {
      this.close();
      this.useExistingSpelling();
    });
  }

  /**
   * Closes the combobox panel and resets the active filter text.
   */
  close() {
    super.close();
    this.filterText = '';
  }

  /**
   * Replaces typed input with the canonical casing of a matching existing category.
   */
  useExistingSpelling() {
    const typed = this.input.value.trim();
    const match = this.getCategories().find(c => c.label.toLowerCase() === typed.toLowerCase());
    this.input.value = match ? match.label : typed;
  }

  /**
   * Builds filtered category options and appends a create action when no exact match exists.
   * @returns {Array<Object>} List items to render.
   */
  getItems() {
    const filter = this.filterText.toLowerCase();
    const categories = this.getCategories();

    const items = categories
      .filter(c => c.label.toLowerCase().includes(filter))
      .map(c => ({ kind: 'category', value: c.label, label: c.label, count: c.count }));

    const exactMatch = categories.some(c => c.label.toLowerCase() === filter);
    if (filter && !exactMatch) {
      items.push({ kind: 'create', value: this.filterText, label: `+ CREATE "${this.filterText}"` });
    }

    return items;
  }

  /**
   * Returns the prompt shown when no categories have been created yet.
   * @returns {string} Empty-state prompt.
   */
  getEmptyText() {
    return 'NO CATEGORIES YET. TYPE A NAME TO CREATE ONE.';
  }

  /**
   * Highlights the first filtered match while typing, or the active category when opened.
   * @returns {number} Highlighted row index, or -1.
   */
  getInitialHighlight() {
    if (this.filterText) return 0;

    const current = this.input.value.trim().toLowerCase();
    return this.items.findIndex(item => item.kind === 'category' && item.value.toLowerCase() === current);
  }

  /**
   * Builds a category option row including usage badge and delete button.
   * @param {Object} item - Category or create item.
   * @param {number} index - Row index.
   * @returns {HTMLElement} Option element.
   */
  buildRow(item, index) {
    const row = super.buildRow(item, index);

    if (item.kind === 'create') {
      row.classList.add('create');
      return row;
    }

    const isCurrent = item.value.toLowerCase() === this.input.value.trim().toLowerCase();
    row.classList.toggle('selected', isCurrent);
    row.setAttribute('aria-selected', String(isCurrent));

    const inUse = item.count > 0;
    const usageText = `IN USE BY ${item.count} ${item.count === 1 ? 'TASK' : 'TASKS'}`;

    if (inUse) {
      const count = document.createElement('span');
      count.className = 'cyber-dropdown-count';
      count.textContent = item.count;
      count.title = usageText;
      row.appendChild(count);
    }

    // Avoids the native disabled attribute because browsers swallow clicks on disabled
    // buttons and let them bubble up to select the underlying row.
    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.tabIndex = -1;
    deleteBtn.className = 'cyber-dropdown-delete';
    deleteBtn.textContent = '×';
    deleteBtn.classList.toggle('disabled', inUse);
    deleteBtn.setAttribute('aria-disabled', String(inUse));

    const deleteHint = inUse ? `${usageText}. CANNOT BE DELETED` : 'DELETE CATEGORY';
    deleteBtn.title = deleteHint;
    deleteBtn.setAttribute('aria-label', deleteHint);
    row.appendChild(deleteBtn);

    return row;
  }

  /**
   * Handles row clicks, intercepting clicks on the inline delete button.
   * @param {Object} item - Clicked item.
   * @param {MouseEvent} e - Click event.
   */
  handleRowClick(item, e) {
    const deleteBtn = e.target.closest('.cyber-dropdown-delete');

    if (!deleteBtn) {
      this.choose(item);
      return;
    }

    if (!deleteBtn.classList.contains('disabled')) {
      this.onDelete(item.value);
      this.renderItems();
    }
  }

  /**
   * Applies the selected or newly created category to the text input and closes the list.
   * @param {Object} item - Chosen item.
   */
  choose(item) {
    this.input.value = item.kind === 'create' ? this.onCreate(item.value) : item.value;
    this.close();
  }
}
