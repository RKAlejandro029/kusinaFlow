// Shared modal markup, heading focus, and live configuration previews.
import { ui } from '../i18n.js';
import { currency, esc } from '../app.js';

export function createDialogs(dialog) {
  function showModal(title, body) {
    delete dialog.dataset.serviceTable;
    dialog.innerHTML = '<div class="modal-head"><h2 id="staff-dialog-title" tabindex="-1">'
      + ui(title)
      + '</h2><button class="button light close" aria-label="Close dialog" data-copy-aria-label="Close dialog" data-close>×</button></div>'
      + body;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector("h2").focus();
  }

  function form(type, title, input, id = '') {
    showModal(
      title,
      '<form data-form="' + type + '" data-id="' + esc(id) + '">' + input
      + (type === 'settings' || type === 'menu-item'
        ? '<aside class="configuration-preview"><strong>Applies after saving</strong><p>New quotes use these values. Placed orders keep their recorded totals.</p>'
        + '<p id="configuration-preview"></p></aside>'
        : '')
      + '<button class="button">' + ({
        'table-ready': 'Confirm table ready',
        'flag-kitchen': 'Send issue',
        'resolve-kitchen': 'Confirm resolution',
        'menu-item': 'Save dish',
        'reassign-serving': 'Save assignment'
      }[type] || 'Save ' + type) + '</button><p class="feedback" role="status"></p></form>'
    );
    const editor = dialog.querySelector('form');
    const preview = editor.querySelector('#configuration-preview');
    if (!preview) return;

    const update = () => {
      if (type === 'menu-item') {
        const price = editor.elements.price;
        preview.textContent = price.value && price.validity.valid
          ? 'New dish price: ' + currency(Math.round(Number(price.value) * 100))
          : '';
      } else {
        const tax = editor.elements.taxBps;
        const service = editor.elements.serviceBps;
        const subtotal = 24500;
        preview.textContent = tax.validity.valid && service.validity.valid
          ? 'Example: ' + currency(subtotal) + ' subtotal → ' + currency(
            subtotal
            + Math.round(subtotal * Math.round(Number(tax.value) * 100) / 10000)
            + Math.round(subtotal * Math.round(Number(service.value) * 100) / 10000)
          ) + ' total.'
          : '';
      }
    };

    editor.addEventListener('input', update);
    update();
  }

  return { showModal, form };
}
