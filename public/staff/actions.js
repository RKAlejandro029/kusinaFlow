// Shared data-task buttons: confirmations, exact payloads, and table-dialog refresh.
import { currency, esc } from '../app.js';
import { area } from './ui.js';

export function createStaffActions(state, { dialog, heading, showModal, send, showServiceTable }) {
  async function runTask(button) {
    const d = button.dataset;
    if (d.status === 'rejected' || d.archive || d.task === 'payment' || d.task === 'refund') {
      const cashOrder = d.task === 'payment' ? state.data.orders.find(row => row.id === d.id) : null;
      const cashShare = cashOrder?.splits.find(row => row.id === d.share);
      const due = cashShare?.amount ?? cashOrder?.total;
      const cashPanel = cashOrder
        ? '<div class="cash-summary"><p>Table ' + esc(cashOrder.tableName) + ' · Order #'
        + cashOrder.number + '</p>'
        + '<ul class="ticket-lines">' + cashOrder.items.map(line =>
          '<li>' + line.quantity + ' × ' + esc(line.name) + '</li>').join('') + '</ul>'
        + '<p>Amount to collect: <strong>' + currency(due) + '</strong></p></div>'
        : '';
      const cashInputs = cashOrder
        ? '<p>Record this payment only after receiving the cash.</p><input type="hidden" name="split" value="'
        + esc(d.share)
        + '">'
        + '<label>Cash tendered (₱)<input name="tendered" type="number" inputmode="decimal" min="'
        + (due / 100).toFixed(2)
        + '" step="0.01" required value="'
        + (due / 100).toFixed(2)
        + '"></label>'
        + '<p>Change due: <output id="cash-change" aria-live="polite">' + currency(0) + '</output></p>'
        : '';
      showModal(
        cashOrder ? 'Cash collection' : button.textContent,
        cashPanel + '<form data-form="' + d.task + '" data-id="' + esc(d.id) + '">'
        + (d.status === 'rejected'
          ? '<input name="status" type="hidden" value="rejected">' + area('reason', 'Rejection reason')
          : '')
        + (d.archive
          ? '<input name="archive" type="hidden" value="true"><p>Remove this record from the active menu?</p>'
          : '')
        + cashInputs
        + (d.task === 'refund'
          ? '<p>Record a cash refund after returning the money. Demo digital refunds are simulated.</p>'
          + area('reason', 'Refund reason')
          : '')
        + '<button class="button">' + (cashOrder ? 'Record cash received' : 'Confirm')
        + '</button><p class="feedback" role="status"></p></form>'
      );
      if (cashOrder) {
        const tendered = dialog.querySelector('[name="tendered"]');
        tendered.addEventListener('input', () => {
          dialog.querySelector('#cash-change').textContent = tendered.checkValidity()
            ? currency(Math.round(Number(tendered.value) * 100) - due)
            : '—';
        });
      }
    } else {
      const serviceTable = dialog.dataset.serviceTable;
      button.disabled = true;
      try {
        const refreshed = await send(
          d.task,
          {
            id: d.id,
            status: d.status,
            toggle: !!d.toggle,
            readyAt: d.readyAt,
            servingVersion: d.servingVersion,
            line: d.line,
            prepAt: d.prepAt
          }
        );
        if (dialog.open && serviceTable) showServiceTable(serviceTable);
        else if (!refreshed) heading.focus({ preventScroll: true });
      }
      finally {
        button.disabled = false;
      }
    }
  }

  return { runTask };
}
