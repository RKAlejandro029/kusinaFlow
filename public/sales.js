import { ui } from './i18n.js';
const manilaDay = timestamp => new Date(Date.parse(timestamp) + 8 * 3600000).toISOString().slice(0, 10);
const dayAt = (now, daysAgo) => manilaDay(new Date(now - daysAgo * 86400000).toISOString());
const terminal = new Set(['cancelled', 'rejected']);

export function sampleSales(now = Date.now()) {
  const dishes = [['Pork Sisig', 26500], ['Chicken Inasal', 22500], ['Beef Kare-Kare', 38500],
    ['Pancit Canton', 19500], ['Garlic Rice', 5500], ['Calamansi Juice', 7500]];
  const branches = [{ id: 'sample-main', name: 'Main branch (sample)' }, { id: 'sample-second', name: 'Second branch (sample)' }];
  const orders = [14, 19, 16, 26, 31, 23, 29].flatMap((count, day) => {
    const date = dayAt(now, 6 - day);
    const open = Date.parse(date + 'T00:00:00+08:00');
    const close = Math.min(now, open + 20 * 3600000);
    const start = Math.min(open + 10 * 3600000, close);
    return Array.from({ length: count }, (_, index) => {
      const number = 1000 + day * 100 + index + 1;
      const paidAt = new Date(start + Math.floor((close - start) * index / count)).toISOString();
      const items = [dishes[(day + index) % 4], dishes[4 + index % 2]].map(([name, price], position) => {
        const quantity = 1 + (index + position) % 3;
        return { name, quantity, amount: price * quantity };
      });
      const refunded = day === 2 && index === 4 || day === 5 && index === 3;
      return {
        id: 'sample-' + number, number, branch: branches[index % 3 === 0 ? 1 : 0].id,
        tableName: String(1 + index % 12).padStart(2, '0'), status: 'completed', splits: [], items,
        total: items.reduce((sum, item) => sum + item.amount, 0),
        payment: { method: 'cash', paidAt, status: refunded ? 'refunded' : 'paid',
          ...(refunded ? { refundedAt: new Date(Date.parse(paidAt) + 900000).toISOString(), refundReason: 'Example cash refund' } : {}) }
      };
    });
  });
  return { orders, branches };
}

export function buildSalesReport(orders, { days = 7, branch = '', now = Date.now(), paymentScope = 'business' } = {}) {
  const dates = Array.from({ length: days }, (_, index) => dayAt(now, days - 1 - index));
  const daily = new Map(dates.map(date => [date, 0]));
  const matches = date => date >= dates[0] && date <= dates.at(-1);
  const previousStart = dayAt(now, days * 2 - 1);
  const previousEnd = dayAt(now, days);
  const dishes = new Map(), branches = new Map(), methods = new Map();
  const transactions = [];
  let collected = 0, refunds = 0, paidOrders = 0, orderValue = 0, previousNet = 0;
  const add = (map, name, value) => map.set(name, (map.get(name) || 0) + value);
  for (const order of orders) {
    if (branch && branch !== order.branch) continue;
    const payment = order.payment;
    if (['simulated', 'paymongo_test'].includes(payment.method) !== (paymentScope === 'test')) continue;
    const entries = order.splits.length
      ? order.splits.filter(share => share.paid).map(share => [share.paidAt || payment.paidAt, share.amount, 'Collection'])
      : [[payment.paidAt, order.total, 'Collection']];
    if (payment.status === 'refunded') entries.push([payment.refundedAt, order.total, 'Refund']);
    for (const [timestamp, amount, kind] of entries) {
      if (!timestamp || !amount || !Number.isFinite(Date.parse(timestamp))) continue;
      const date = manilaDay(timestamp);
      const signed = kind === 'Refund' ? -amount : amount;
      if (date >= previousStart && date <= previousEnd) previousNet += signed;
      if (!matches(date)) continue;
      if (signed < 0) refunds += amount;
      else {
        collected += amount;
        add(methods, payment.method, amount);
      }
      add(daily, date, signed);
      add(branches, order.branch, signed);
      transactions.push({ order, timestamp, amount, kind });
    }
    if (payment.paidAt && Number.isFinite(Date.parse(payment.paidAt)) && matches(manilaDay(payment.paidAt))) {
      paidOrders++;
      orderValue += order.total;
      if (payment.status !== 'refunded' && !terminal.has(order.status)) {
        for (const item of order.items) add(dishes, item.name, item.quantity);
      }
    }
  }
  transactions.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
  return { dates, daily, collected, refunds, net: collected - refunds, paidOrders, orderValue, previousNet,
    dishes, branches, methods, transactions };
}

export function salesDashboard(data, selection, { esc, currency, table }) {
  const report = buildSalesReport(data.orders, selection);
  const branchName = id => data.branches.find(row => row.id === id)?.name || id;
  const paymentName = method => method === 'cash' ? 'Cash' : 'QR Ph test';
  const period = selection.days === 1 ? 'Today' : 'Last ' + selection.days + ' days';
  const date = raw => new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(raw));
  const transactionTime = new Intl.DateTimeFormat('en-PH', {
    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Manila'
  });
  const change = report.previousNet > 0 ? (report.net - report.previousNet) / report.previousNet : null;
  const percent = new Intl.NumberFormat('en-PH', { style: 'percent', signDisplay: 'exceptZero', maximumFractionDigits: 1 });
  const metrics = [
    ['Bills paid', report.paidOrders, 'Counted at full payment'],
    ['Average bill', report.paidOrders ? currency(Math.round(report.orderValue / report.paidOrders)) : '—', 'Per fully paid order'],
    ['Refunds', currency(report.refunds), 'Recorded refunds in this period'],
    ['Refund rate', report.collected ? (100 * report.refunds / report.collected).toFixed(1) + '%' : '—', 'Of money collected']
  ];
  const cards = metrics.map(([label, value, detail]) => '<article><span>' + ui(label) + '</span><strong>' + value + '</strong><small>' + detail + '</small></article>').join('');
  function bars(title, entries, format, label = value => value) {
    const rows = [...entries].sort((a, b) => b[1] - a[1]).slice(0, 6);
    const max = Math.max(1, ...rows.map(([, value]) => Math.abs(value)));
    return '<section class="sales-panel"><h2>' + ui(title) + '</h2>' + (rows.length
      ? '<ul class="sales-bars">' + rows.map(([name, value]) => '<li><span>' + esc(label(name)) + '</span><strong>' + format(value)
        + '</strong><span class="sales-bar-track" aria-hidden="true"><i style="width:' + Math.abs(value) / max * 100 + '%"></i></span></li>').join('') + '</ul>'
      : '<p class="empty"><span data-copy="No recorded activity in this period.">No recorded activity in this period.</span></p>') + '</section>';
  }
  const paidMethods = [...report.methods].sort((a, b) => b[1] - a[1]);
  const methodColors = ['#be1711', '#db6c1c', '#c48f55', '#764028'];
  let accumulated = 0;
  const slices = paidMethods.map(([, amount], index) => {
    const from = accumulated;
    accumulated += amount / report.collected * 100;
    return methodColors[index % methodColors.length] + ' ' + from.toFixed(4) + '% ' + accumulated.toFixed(4) + '%';
  });
  const paymentPanel = '<section class="sales-panel sales-methods"><h2><span data-copy="How guests paid">How guests paid</span></h2>'
    + (slices.length ? '<div class="sales-donut" style="--method-ring:conic-gradient(' + slices.join(',') + ')">'
      + '<div><strong>' + report.paidOrders + '</strong><span>bills paid</span></div></div><ul class="sales-method-list">'
      + paidMethods.map(([method, amount], index) => '<li><span><i aria-hidden="true" style="--method-color:' + methodColors[index % methodColors.length]
        + '"></i>' + esc(paymentName(method)) + '</span><strong>' + currency(amount) + '</strong></li>').join('') + '</ul>'
      : '<p class="empty"><span data-copy="No payments in this period.">No payments in this period.</span></p>') + '</section>';
  const dishes = [...report.dishes].sort((a,b) => b[1] - a[1]).slice(0,6);
  const dishPanel = '<section class="sales-panel"><h2><span data-copy="Top dishes">Top dishes</span></h2>' + (dishes.length
    ? '<ol class="sales-top-dishes">' + dishes.map(([name, count], index) => '<li><span aria-hidden="true">' + (index + 1)
      + '</span><strong>' + esc(name) + '</strong><small>' + count + ' sold</small></li>').join('') + '</ol>'
    : '<p class="empty"><span data-copy="No dishes sold in this period.">No dishes sold in this period.</span></p>') + '</section>';
  const term = selection.search.trim().toLowerCase();
  const transactions = report.transactions.filter(({ order, kind }) => (!selection.status || kind === selection.status)
    && (!term || ('#' + order.number + ' table ' + order.tableName).toLowerCase().includes(term)));
  const transactionRows = transactions.slice(0, 30).map(({ order, timestamp, amount, kind }) => [
    transactionTime.format(new Date(timestamp)), '<button class="text-button" data-sale-order="' + esc(order.id) + '">#' + order.number + '</button>',
    esc(order.tableName), esc(branchName(order.branch)), paymentName(order.payment.method),
    kind === 'Collection' ? currency(amount) : '—', kind === 'Refund' ? currency(amount) : '—', kind
  ]);
  const context = esc(selection.branch ? branchName(selection.branch) : 'All branches') + ' · ' + date(report.dates[0]) + ' to ' + date(report.dates.at(-1)) + ' · Philippine time';
  const comparison = change === null ? period : percent.format(change) + ' vs. previous period';
  return '<section class="sales-dashboard" aria-label="Sales report"><div class="sales-intro"><div><p class="muted">' + context + '</p></div>'
    + '<div class="actions"><button id="sales-mode" class="button light" data-sales-mode>' + ui(selection.sample ? 'View business sales' : 'View sample sales') + '</button>'
    + (selection.sample ? '' : '<button class="button light" data-export><span data-copy="Export last 30 days CSV">Export last 30 days CSV</span></button>') + '</div></div>'
    + (selection.sample ? '<p class="connection-notice"><strong>Sample sales.</strong> Seven days of fictional business activity. Live reports and exports use business transactions.</p>' : '')
    + (!selection.sample && selection.paymentScope === 'test' ? '<p class="connection-notice"><strong>Test payments.</strong> Amounts shown here were simulated. No money was collected.</p>' : '')
    + '<div class="sales-filter"><div class="sales-periods" role="group" aria-label="Reporting period" data-copy-aria-label="Reporting period">'
    + (selection.sample ? [[1, 'Today'], [7, 'Last 7 days']] : [[1, 'Today'], [7, 'Last 7 days'], [30, 'Last 30 days']]).map(([days, label]) =>
      '<button type="button" class="button light small" data-sales-days="' + days + '" aria-pressed="' + (selection.days === days) + '">' + ui(label) + '</button>').join('')
    + '</div><label><span data-copy="Branch">Branch</span><select id="sales-branch"><option value="" data-copy="All branches">All branches</option>' + data.branches.map(branch =>
      '<option value="' + esc(branch.id) + '"' + (branch.id === selection.branch ? ' selected' : '') + '>' + esc(branch.name) + '</option>').join('')
    + '</select></label>' + (selection.sample ? '' : '<label><span data-copy="Payment records">Payment records</span><select id="sales-payment-scope"><option value="business" data-copy="Business payments">Business payments</option><option value="test"' + (selection.paymentScope === 'test' ? ' selected' : '') + ' data-copy="Test payments only">Test payments only</option></select></label>')
    + '</div><section class="sales-hero" aria-labelledby="net-sales-title"><div class="sales-hero-copy">'
    + '<h2 id="net-sales-title"><span data-copy="Net sales">Net sales</span></h2><strong class="sales-hero-total">' + currency(report.net) + '</strong>'
    + '<p class="sales-comparison">' + comparison + '</p><dl class="sales-breakdown"><div><dt><span data-copy="Collected">Collected</span></dt><dd>' + currency(report.collected)
      + '</dd></div><div><dt><span data-copy="Refunded">Refunded</span></dt><dd>' + currency(report.refunds) + '</dd></div></dl></div>'
    + '<div class="sales-panel sales-trend"><h3 class="sr-insights"><span data-copy="Daily net sales">Daily net sales</span></h3>'
    + (report.transactions.length ? '<canvas id="sales-trend" height="200" aria-hidden="true"></canvas><div class="sales-trend-dates" aria-hidden="true">'
      + '<span>' + date(report.dates[0]) + '</span>' + (report.dates.length === 1 ? '' : '<span>' + date(report.dates.at(-1)) + '</span>')
      + '</div><details><summary><span data-copy="Daily sales values (PHP)">Daily sales values (PHP)</span></summary><dl>'
      + [...report.daily].map(([day, value]) => '<div><dt>' + date(day) + '</dt><dd>' + currency(value) + '</dd></div>').join('')
      + '</dl></details>' : '<p><span data-copy="No recorded activity in this period.">No recorded activity in this period.</span></p>') + '</div></section>'
    + '<div class="sales-kpis">' + cards + '</div><div class="sales-charts">'
    + dishPanel + paymentPanel + bars('By branch', report.branches, currency, branchName) + '</div>'
    + '<section class="sales-panel"><h2><span data-copy="Recent transactions">Recent transactions</span></h2><div class="sales-filter"><form id="sales-search-form" class="sales-search"><label><span data-copy="Search order or table">Search order or table</span><input id="sales-search" type="search" value="'
    + esc(selection.search) + '" placeholder="Order # or table" data-copy-placeholder="Order # or table"></label><button class="button light" type="submit"><span data-copy="Search">Search</span></button></form><label><span data-copy="Transaction type">Transaction type</span><select id="sales-status">'
    + [['', 'All types'], ['Collection', 'Collections'], ['Refund', 'Refunds']].map(([value, label]) =>
      '<option value="' + value + '"' + (selection.status === value ? ' selected' : '') + '>' + label + '</option>').join('')
    + '</select></label></div><div id="sales-transactions">'
    + table(['Date and time', 'Order', 'Table', 'Branch', 'Method', 'Collected', 'Refund', 'Type'], transactionRows, 'No transactions match these filters.')
    + (transactions.length > 30 ? '<p class="muted">Showing the 30 most recent matching transactions.</p>' : '')
    + '</div></section></section>';
}

export function drawSalesTrend(canvas, values) {
  const width = canvas.clientWidth;
  const height = 200;
  if (!width) return;
  const pixelRatio = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(pixelRatio, pixelRatio);
  const low = Math.min(0, ...values);
  const high = Math.max(1, ...values);
  const peso = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 });
  const axisLabel = value => peso.format(value / 100);
  ctx.font = '11px system-ui, sans-serif';
  const left = Math.max(ctx.measureText(axisLabel(low)).width, ctx.measureText(axisLabel(high)).width) + 12;
  const plotY = value => 12 + (high - value) * (height - 24) / (high - low);
  const plotX = index => values.length === 1 ? (left + width - 12) / 2 : left + index * (width - left - 12) / (values.length - 1);
  const palette = getComputedStyle(canvas);
  ctx.strokeStyle = palette.getPropertyValue('--line').trim();
  ctx.fillStyle = palette.getPropertyValue('--muted').trim();
  ctx.textBaseline = 'middle';
  for (let line = 0; line < 5; line++) {
    const y = 12 + line * (height - 24) / 4;
    ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(width - 12, y); ctx.stroke();
    if (line === 0 || line === 4) ctx.fillText(axisLabel(line === 0 ? high : low), 0, y);
  }
  const trend = palette.getPropertyValue('--deep').trim();
  ctx.beginPath();
  values.forEach((value, index) => {
    if (index === 0) ctx.moveTo(plotX(index), plotY(value));
    else ctx.lineTo(plotX(index), plotY(value));
  });
  ctx.lineTo(plotX(values.length - 1), plotY(0));
  ctx.lineTo(plotX(0), plotY(0));
  ctx.closePath();
  const fill = ctx.createLinearGradient(0, 0, 0, height);
  fill.addColorStop(0, '#ffa52966');
  fill.addColorStop(1, '#ffa52903');
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = trend;
  ctx.fillStyle = trend;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  values.forEach((value, index) => {
    if (index === 0) ctx.moveTo(plotX(index), plotY(value));
    else ctx.lineTo(plotX(index), plotY(value));
  });
  ctx.stroke();
  values.forEach((value, index) => {
    ctx.beginPath(); ctx.arc(plotX(index), plotY(value), 3, 0, 2 * Math.PI); ctx.fill();
  });
}
