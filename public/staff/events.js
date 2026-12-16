// Register delegated controls once. Each callback reads current state at interaction time.
// This module routes clicks and submits; page modules own markup and the server owns permissions.
import { addOrderEditorLine, readOrderEditor, tableOrderMenu } from '../shared/order-editor.js';
export function bindStaffEvents(getContext) {
  const { content, dialog, root } = getContext();
  // Handle screen filters without saving restaurant data. Station changes select
  // Kitchen tickets; menu changes persist the selection in the URL; sales filters
  // rebuild Insights. Read dependencies inside the callback to avoid stale data.
  content.addEventListener('change', event => {
    const { content, salesSelection, renderSales, render } = getContext();
    let { kitchenStation, selectedMenu } = getContext();
    // A kitchen worker chose a preparation station. Remember that choice and
    // redraw the queue so they see the dishes relevant to their station.
    if (event.target.name === 'kitchen-station') {
      kitchenStation = event.target.value; getContext().kitchenStation = kitchenStation;
      render();
      content.querySelector('[name="kitchen-station"]')?.focus();
      return;
    }
    // An administrator chose which menu to manage. Remember it in the page
    // address too, so refreshing the browser opens the same menu again.
    if (event.target.name === 'admin-menu') {
      selectedMenu = event.target.value; getContext().selectedMenu = selectedMenu;
      const url = new URL(location.href);
      url.searchParams.set('menu', selectedMenu);
      history.replaceState(history.state, '', url);
      render();
      content.querySelector('[name="admin-menu"]').focus();
      return;
    }
    const key = { 'sales-branch': 'branch', 'sales-status': 'status', 'sales-payment-scope': 'paymentScope' }[event.target.id];
    if (!key) return;
    salesSelection[key] = event.target.value;
    renderSales(event.target.id);
  });
  // The sales search is a local filter, not an API form. Stop the browser reload
  // and pass the search text to the report renderer. Other submits are ignored here.
  content.addEventListener('submit', event => {
    const { root, salesSelection, renderSales } = getContext();
    if (event.target.id !== 'sales-search-form') return;
    event.preventDefault();
    salesSelection.search = event.target.querySelector('#sales-search').value;
    renderSales('sales-search');
  });
  // One delegated click listener serves buttons created by every feature renderer.
  // Read data-* attributes emitted by the markup: data-edit opens forms,
  // data-service-table opens table details, and data-task requests a server action.
  root.addEventListener('click', async event => {
    const { content, dialog, heading, salesSelection, renderSales, api, slug, editForm, showServiceTable, sampleSales, data, currency, esc, badge, time, showModal, guestUrl, qrURL, area, send, notify, toggleKitchenSound } = getContext();
    let { salesSample } = getContext();
    const button = event.target.closest('button');
    if (!button) return;
    const d = button.dataset;
    try {
      if (d.sound !== undefined) { await toggleKitchenSound(); return; }
      if (d.close !== undefined) {
        if (dialog.dataset.saving !== 'true') dialog.close();
        return;
      }
      if (d.logout !== undefined) { await api('logout', {}, 'POST'); location.assign('/login?restaurant=' + slug); }
      // An Edit button identifies both what is being edited and which record.
      // Ask forms.js to build the right fields, then show them in the shared dialog.
      if (button.hasAttribute('data-add-order-line')) {
        const form = button.closest('form');
        addOrderEditorLine(form, tableOrderMenu(data, form.dataset.id));
        return;
      }
      if (d.edit) editForm(d.edit, d.id);
      // A crew member selected a table. Open its orders and requests together
      // so they can act without searching several separate pages.
      if (d.serviceTable) showServiceTable(d.serviceTable);
      // Sample reporting is separate from real orders. Switching it resets filters
      // so a filter from one dataset does not silently hide results in the other.
      if (d.salesMode !== undefined) {
        const sample = !salesSelection.sample;
        const now = Date.now();
        if (sample) { salesSample = sampleSales(now); getContext().salesSample = salesSample; }
        Object.assign(salesSelection, { sample, now: sample ? now : undefined, days: 7, branch: '', search: '', status: '', paymentScope: 'business' });
        renderSales('sales-mode');
      }
      if (d.salesDays) {
        salesSelection.days = Number(d.salesDays);
        renderSales();
        content.querySelector('[data-sales-days="' + salesSelection.days + '"]').focus();
      }
      // Show a read-only transaction breakdown from the active report dataset.
      // No payment is recorded here; amounts and timestamps come from stored orders.
      if (d.saleOrder) {
        const source = salesSelection.sample ? salesSample : data;
        const order = source.orders.find(row => row.id === d.saleOrder);
        if (!order) return;
        const payment = order.payment;
        const location = source.branches.find(row => row.id === order.branch)?.name || order.branch;
        showModal((salesSelection.sample ? 'Sample transaction #' : 'Transaction #') + order.number, '<p>Table ' + esc(order.tableName) + ' · ' + esc(location) + '</p>'
          + '<p>Order total: <strong>' + currency(order.total) + '</strong></p>'
          + '<p>Payment: ' + (payment.method === 'cash' ? 'Cash' : 'QR Ph test') + ' ' + badge(payment.status) + '</p>'
          + '<p>Fulfillment: ' + badge(order.status) + '</p><ul class="ticket-lines">' + order.items.map(line =>
            '<li><strong>' + line.quantity + ' × ' + esc(line.name) + '</strong> · ' + currency(line.amount) + '</li>').join('') + '</ul>'
          + (order.splits.length ? '<h3>Bill shares</h3><ul class="ticket-lines">' + order.splits.map(share =>
            '<li>' + esc(share.name) + ' · ' + currency(share.amount) + ' · ' + (share.paid ? time(share.paidAt || payment.paidAt) : 'Pending') + '</li>').join('') + '</ul>'
            : payment.paidAt ? '<p>Collected: ' + time(payment.paidAt) + '</p>' : '')
          + (payment.refundedAt ? '<p>Refunded: ' + currency(order.total) + ' · ' + time(payment.refundedAt) + '</p><p>' + esc(payment.refundReason) + '</p>' : ''));
      }
      // Build the table-entry QR from the guest menu URL. This identifies a table;
      // it is separate from the amount-specific PayMongo payment QR.
      if (d.qr) {
        const row = data.tables.find(t => t.code === d.qr);
        const link = guestUrl(d.qr);
        showModal('Table ' + row.name + ' QR', '<div class="qr-print"><img width="230" height="230" src="' + qrURL(link) + '" alt="Scannable table QR code">'
          + '<p>' + esc(data.name) + ' · Table ' + esc(row.name) + '</p><a href="' + esc(link) + '">Open table menu</a></div><div class="actions">'
          + '<a class="button" href="' + qrURL(link) + '" download="kusinaflow-table-qr.svg">Download QR code</a><button class="button light" data-print>Print QR code</button></div>');
      }
      if (d.print !== undefined) window.print();
      if (d.reset !== undefined) {
        showModal('Reset demo restaurant?', '<p>Orders, sessions, and menu changes for the demo restaurant will be cleared.</p><form data-form="reset"><button class="button">Reset demo data</button><p role="status" class="feedback"></p></form>');
      }
      // Potentially consequential actions open a confirmation form first. Other
      // actions are sent directly through refresh.send(), which writes to /api/staff/<task>
      // and fetches the updated snapshot. The server may reject stale or forbidden actions.
      if (d.task) {
        if (d.status === 'rejected' || d.archive || d.task === 'payment' || d.task === 'refund') {
          const cashOrder = d.task === 'payment' ? data.orders.find(row => row.id === d.id) : null;
          // For a split bill, collect only the selected share; otherwise use the order
          // total. Cash tendered is for the change preview and is not a claim that payment
          // has happened. Staff must confirm cash received before submitting.
          const cashShare = cashOrder?.splits.find(row => row.id === d.share);
          // Work out how much cash staff should collect: this diner’s share for
          // a split bill, or the whole order when it has not been split.
          const due = cashShare?.amount ?? cashOrder?.total;
          const cashPanel = cashOrder ? '<div class="cash-summary"><p>Table ' + esc(cashOrder.tableName) + ' · Order #' + cashOrder.number + '</p>'
            + '<ul class="ticket-lines">' + cashOrder.items.map(line => '<li>' + line.quantity + ' × ' + esc(line.name) + '</li>').join('') + '</ul>'
            + '<p>Amount to collect: <strong>' + currency(due) + '</strong></p></div>' : '';
          const cashInputs = cashOrder ? '<p>Record this payment only after receiving the cash.</p><input type="hidden" name="split" value="' + esc(d.share) + '">'
            + '<label>Cash tendered (₱)<input name="tendered" type="number" inputmode="decimal" min="' + (due / 100).toFixed(2) + '" step="0.01" required value="' + (due / 100).toFixed(2) + '"></label>'
            + '<p>Change due: <output id="cash-change" aria-live="polite">' + currency(0) + '</output></p>' : '';
          showModal(cashOrder ? 'Cash collection' : button.textContent, cashPanel + '<form data-form="' + d.task + '" data-id="' + esc(d.id) + '">' + (d.status === 'rejected'
            ? '<input name="status" type="hidden" value="rejected">' + area('reason', 'Rejection reason') : '')
            + (d.archive ? '<input name="archive" type="hidden" value="true"><p>Remove this record from the active menu?</p>' : '')
            + cashInputs
            + (d.task === 'refund' ? '<p>Record a cash refund after returning the money. Demo digital refunds are simulated.</p>' + area('reason', 'Refund reason') : '')
            + '<button class="button">' + (cashOrder ? 'Record cash received' : 'Confirm') + '</button><p class="feedback" role="status"></p></form>');
          if (cashOrder) {
            const tendered = dialog.querySelector('[name="tendered"]');
            tendered.addEventListener('input', () => {
              dialog.querySelector('#cash-change').textContent = tendered.checkValidity()
                ? currency(Math.round(Number(tendered.value) * 100) - due) : '—';
            });
          }
        } else {
          const serviceTable = dialog.dataset.serviceTable;
          // Prevent repeat clicks while the write is in progress. Keep table details
          // open after success, and re-enable the button even if the API rejects the action.
          button.disabled = true;
          try {
            const refreshed = await send(d.task, { id: d.id, status: d.status, toggle: !!d.toggle, readyAt: d.readyAt, servingVersion: d.servingVersion, line: d.line, prepAt: d.prepAt });
            if (dialog.open && serviceTable) showServiceTable(serviceTable);
            else if (!refreshed) heading.focus({ preventScroll: true });
          }
          finally { button.disabled = false; }
        }
      }
      // Export recorded analytics as CSV. Refund amounts are negative and business
      // versus simulated payments follow the selected scope. Revoke the temporary URL
      // after starting the download so it does not remain allocated in the browser.
      if (d.export !== undefined) {
        const csv = rows => rows.map(row => row.map(value => '"' + String(value).replaceAll('"', '""') + '"').join(',')).join('\r\n');
        const rows = [['Order', 'Philippine date', 'Timestamp (UTC)', 'Type', 'Method', 'Amount (PHP)'], ...data.analytics.activity.filter(row => (['simulated', 'paymongo_test'].includes(row.method)) === (salesSelection.paymentScope === 'test')).map(row =>
          [row.number, row.date, row.timestamp, row.type, ['simulated', 'paymongo_test'].includes(row.method) ? 'QR Ph test' : row.method, ((row.type === 'refund' ? -row.amount : row.amount) / 100).toFixed(2)])];
        const url = URL.createObjectURL(new Blob([csv(rows)], { type: 'text/csv' }));
        const a = document.createElement('a'); a.href = url; a.download = salesSelection.paymentScope === 'test' ? 'kusinaflow-test-payments.csv' : 'kusinaflow-sales.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    // api() or a feature helper can throw/reject. Click actions show that message
    // in the global toast; they do not silently mark the requested action successful.
    } catch (error) { notify(error.message, true); }
  });
  // All staff confirmation/edit forms arrive here. Read their data-form task and
  // data-id, normalize browser FormData, then send it to the matching staff API route.
  // Stop normal navigation so validation errors can remain next to the edited fields.
  dialog.addEventListener('submit', async event => {
    const { dialog, heading, data, send, asDataURL, basePath, navigateStaff } = getContext();
    let { selectedMenu } = getContext();
    event.preventDefault();
    const form = event.target;
    if (dialog.dataset.saving === 'true') return;
    const values = new FormData(form);
    const task = form.dataset.form;
    const id = form.dataset.id;
    const input = { ...Object.fromEntries(values), ...(id ? { id } : {}) };
    // Do not send cash tendered as a payment amount: the server derives the balance
    // from its order record. Convert the special queue option into an empty assignment.
    if (task === 'payment') delete input.tendered;
    if (task === 'reassign-serving' && input.employee === 'queue') input.employee = '';
    const feedback = form.querySelector('.feedback');
    const button = form.querySelector('button:not([type="button"])');
    const label = button.innerHTML;
    dialog.dataset.saving = 'true';
    form.setAttribute('aria-busy', 'true');
    dialog.querySelector('[data-close]')?.setAttribute('aria-disabled', 'true');
    button.disabled = true;
    button.textContent = 'Saving…';
    feedback.textContent = 'Saving…';
    try {
      // Menu forms display pesos and text add-ons; storage expects integer centavos
      // and structured option objects. Read file data before sending, and explicitly
      // include unchecked checkbox values because FormData otherwise omits them.
      // Before saving a dish, translate the editor’s friendly inputs into what
      // the server expects: pesos become centavos, extras become a list, and
      // checkboxes become explicit yes/no choices.
      if (task === 'menu-item' && !input.archive) {
        input.image = await asDataURL(values.get('photo')) || input.image;
        delete input.photo;
        input.price = Math.round(Number(input.price) * 100);
        input.options = input.options.split('\n').filter(s => s.trim()).map(s => {
          const [name, price] = s.split('|');
          return { name, price: price?.trim() ? Math.round(Number(price) * 100) : null };
        });
        input.pairs = values.getAll('pairs');
        input.available = values.has('available'); input.featured = values.has('featured');
      }
      if (task === 'table') { delete input.id; input.code = id; input.active = values.has('active'); }
      if (task === 'branch') input.orderingPaused = values.has('orderingPaused');
      if (task === 'category' && !id) input.menuId = selectedMenu;
      if (task === 'promotion') input.active = values.has('active');
      // Convert percentage inputs to basis points (for example 12% becomes 1200).
      // The server uses those integers for new quotes; old orders retain their totals.
      if (task === 'settings') {
        input.taxBps = Math.round(Number(input.taxBps) * 100);
        input.serviceBps = Math.round(Number(input.serviceBps) * 100);
        input.targetMinutes = Number(input.targetMinutes);
          input.orderEditGraceSeconds = Number(input.orderEditGraceSeconds);
        input.payAfterEnabled = values.has('payAfterEnabled');
        input.assistanceEnabled = values.has('assistanceEnabled');
      }
      if (task === 'table-order') { Object.assign(input, readOrderEditor(form)); input.visit = Number(input.visit); delete input.newDish; delete input.quantity; delete input.option; delete input.notes; }
      if (task === 'table-ready') input.visit = Number(input.visit);
      // Convert form units once before the API; submitted orders keep their recorded totals.
      // send() throws if the write fails, but returns false if the write succeeded
      // and the follow-up read failed. Close on either successful-write result to avoid
      // encouraging duplicate submissions; the connection notice explains stale data.
      const refreshed = await send(task, input);
      // The server has accepted the save. Close the editor so staff can continue.
      // If the save worked but refreshing the screen failed, the connection notice
      // asks them to wait for updated information rather than submit the save again.
      dialog.close();
      if (!refreshed) heading.focus({ preventScroll: true });
      if (refreshed && task === 'menu' && !id) {
        selectedMenu = getContext().data.menus.find(menu => menu.name === input.name.trim())?.id || 'default';
        getContext().selectedMenu = selectedMenu;
        const url = new URL(basePath + '/menu', location.origin);
        url.searchParams.set('menu', selectedMenu);
        navigateStaff(url, { view: 'menu' }, true);
      }
    // A failed form write stays open with its error beside the Save button. The
    // finally block restores that button so staff can correct the input and retry.
    } catch (error) { feedback.textContent = error.message; }
    finally {
      delete dialog.dataset.saving;
      form.removeAttribute('aria-busy');
      dialog.querySelector('[data-close]')?.removeAttribute('aria-disabled');
      button.disabled = false;
      button.innerHTML = label;
    }
  });

}
