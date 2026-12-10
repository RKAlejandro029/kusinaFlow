// Register delegated controls once. Each callback reads current state at interaction time.
// This module routes clicks and submits; page modules own markup and the server owns permissions.
export function bindStaffEvents(getContext) {
  const { content, dialog, root } = getContext();
  content.addEventListener('change', event => {
    const { content, salesSelection, renderSales, render } = getContext();
    let { kitchenStation, selectedMenu } = getContext();
    if (event.target.name === 'kitchen-station') {
      kitchenStation = event.target.value; getContext().kitchenStation = kitchenStation;
      render();
      content.querySelector('[name="kitchen-station"]')?.focus();
      return;
    }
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
  content.addEventListener('submit', event => {
    const { root, salesSelection, renderSales } = getContext();
    if (event.target.id !== 'sales-search-form') return;
    event.preventDefault();
    salesSelection.search = event.target.querySelector('#sales-search').value;
    renderSales('sales-search');
  });
  root.addEventListener('click', async event => {
    const { content, dialog, heading, salesSelection, renderSales, api, slug, editForm, showServiceTable, sampleSales, data, currency, esc, badge, time, showModal, guestUrl, qrURL, area, send, notify, toggleKitchenSound } = getContext();
    let { salesSample } = getContext();
    const button = event.target.closest('button');
    if (!button) return;
    const d = button.dataset;
    try {
      if (d.sound !== undefined) { await toggleKitchenSound(); return; }
      if (d.close !== undefined) dialog.close();
      if (d.logout !== undefined) { await api('logout', {}, 'POST'); location.assign('/login?restaurant=' + slug); }
      if (d.edit) editForm(d.edit, d.id);
      if (d.serviceTable) showServiceTable(d.serviceTable);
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
      if (d.task) {
        if (d.status === 'rejected' || d.archive || d.task === 'payment' || d.task === 'refund') {
          const cashOrder = d.task === 'payment' ? data.orders.find(row => row.id === d.id) : null;
          const cashShare = cashOrder?.splits.find(row => row.id === d.share);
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
          button.disabled = true;
          try {
            const refreshed = await send(d.task, { id: d.id, status: d.status, toggle: !!d.toggle, readyAt: d.readyAt, servingVersion: d.servingVersion, line: d.line, prepAt: d.prepAt });
            if (dialog.open && serviceTable) showServiceTable(serviceTable);
            else if (!refreshed) heading.focus({ preventScroll: true });
          }
          finally { button.disabled = false; }
        }
      }
      if (d.export !== undefined) {
        const csv = rows => rows.map(row => row.map(value => '"' + String(value).replaceAll('"', '""') + '"').join(',')).join('\r\n');
        const rows = [['Order', 'Philippine date', 'Timestamp (UTC)', 'Type', 'Method', 'Amount (PHP)'], ...data.analytics.activity.filter(row => (row.method === 'simulated') === (salesSelection.paymentScope === 'test')).map(row =>
          [row.number, row.date, row.timestamp, row.type, row.method === 'simulated' ? 'QR Ph test' : row.method, ((row.type === 'refund' ? -row.amount : row.amount) / 100).toFixed(2)])];
        const url = URL.createObjectURL(new Blob([csv(rows)], { type: 'text/csv' }));
        const a = document.createElement('a'); a.href = url; a.download = salesSelection.paymentScope === 'test' ? 'kusinaflow-test-payments.csv' : 'kusinaflow-sales.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch (error) { notify(error.message, true); }
  });
  dialog.addEventListener('submit', async event => {
    const { dialog, heading, data, send, asDataURL, basePath, navigateStaff } = getContext();
    let { selectedMenu } = getContext();
    event.preventDefault();
    const form = event.target;
    const values = new FormData(form);
    const task = form.dataset.form;
    const id = form.dataset.id;
    const input = { ...Object.fromEntries(values), ...(id ? { id } : {}) };
    if (task === 'payment') delete input.tendered;
    if (task === 'reassign-serving' && input.employee === 'queue') input.employee = '';
    const feedback = form.querySelector('.feedback');
    const button = form.querySelector('button');
    button.disabled = true;
    feedback.textContent = 'Saving…';
    try {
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
      if (task === 'settings') {
        input.taxBps = Math.round(Number(input.taxBps) * 100);
        input.serviceBps = Math.round(Number(input.serviceBps) * 100);
        input.targetMinutes = Number(input.targetMinutes);
        input.payAfterEnabled = values.has('payAfterEnabled');
        input.assistanceEnabled = values.has('assistanceEnabled');
      }
      if (task === 'table-ready') input.visit = Number(input.visit);
      // Convert form units once before the API; submitted orders keep their recorded totals.
      const refreshed = await send(task, input);
      dialog.close();
      if (!refreshed) heading.focus({ preventScroll: true });
      if (refreshed && task === 'menu' && !id) {
        selectedMenu = getContext().data.menus.find(menu => menu.name === input.name.trim())?.id || 'default';
        getContext().selectedMenu = selectedMenu;
        const url = new URL(basePath + '/menu', location.origin);
        url.searchParams.set('menu', selectedMenu);
        navigateStaff(url, { view: 'menu' }, true);
      }
    } catch (error) { feedback.textContent = error.message; }
    finally { button.disabled = false; }
  });

}
