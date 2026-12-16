// Staff dialog shell and unsaved price/tax previews. Server rules still validate every save.
import { ui } from '../i18n.js';
import { esc, currency } from '../shared/formatting.js';

export function createDialogs(dialog) {
  dialog.addEventListener('cancel', event => { if (dialog.dataset.saving === 'true') event.preventDefault(); });
  // Shared dialog shell used by feature editors and confirmations. Remove any
  // previous table-details marker so polling does not replace an unrelated editor.
  // Use a labeled heading and move focus into it when opening.
  function showModal(title, body) {
    delete dialog.dataset.serviceTable;
    dialog.innerHTML = '<div class="modal-head"><h2 id="staff-dialog-title" tabindex="-1">' + ui(title) + '</h2><button type="button" class="button light close" aria-label="Close dialog" data-copy-aria-label="Close dialog" data-close>×</button></div>' + body;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector("h2").focus();
  }
  // Wrap feature-specific fields in the common form contract: data-form tells
  // events.js which API task to send, and data-id identifies an existing record.
  // Price/tax previews are explanatory only; no server write happens until Save.
  function form(type, title, input, id = '') {
    showModal(title, '<form data-form="' + type + '" data-id="' + esc(id) + '">' + input
      + (type === 'settings' || type === 'menu-item' ? '<aside class="configuration-preview"><strong>Applies after saving</strong><p>New quotes use these values. Placed orders keep their recorded totals.</p>'
        + '<p id="configuration-preview"></p></aside>' : '')
      + '<button class="button">' + ui({ 'table-ready': 'Clear table', 'flag-kitchen': 'Send issue', 'resolve-kitchen': 'Confirm resolution',
        'menu-item': 'Save dish', 'reassign-serving': 'Save assignment', 'table-order': 'Place Pay later order',
        settings: 'Save restaurant', employee: 'Save staff role', promotion: 'Save promotion',
        table: 'Save table', branch: 'Save branch', category: 'Save category', menu: 'Save menu' }[type] || 'Save changes') + '</button><p class="feedback" role="status" aria-live="polite"></p></form>');
    const editor = dialog.querySelector('form');
    const preview = editor.querySelector('#configuration-preview');
    if (!preview) return;
    const update = () => {
      if (type === 'menu-item') {
        const price = editor.elements.price;
        preview.textContent = price.value && price.validity.valid ? 'New dish price: ' + currency(Math.round(Number(price.value) * 100)) : '';
      } else {
        const tax = editor.elements.taxBps;
        const service = editor.elements.serviceBps;
        const subtotal = 24500;
        preview.textContent = tax.validity.valid && service.validity.valid
          ? 'Example: ' + currency(subtotal) + ' subtotal → ' + currency(subtotal
            + Math.round(subtotal * Math.round(Number(tax.value) * 100) / 10000)
            + Math.round(subtotal * Math.round(Number(service.value) * 100) / 10000)) + ' total.'
          : '';
      }
    };
    editor.addEventListener('input', update);
    update();
  }

  return { showModal, form };
}
