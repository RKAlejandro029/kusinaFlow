// Customer page controller: owns the current visit, cart and navigation; delegates each feature to its module.
import { createMenu } from './menu.js';
import { createCart } from './cart.js';
import { createCheckout } from './checkout.js';
import { createOrderTracking } from './order-tracking.js';
import { createAssistance } from './assistance.js';
import { createProviderPayment } from './payment.js';
import { currency, esc, labels, manilaClock } from '../shared/formatting.js';
import { ui, setCopy } from '../i18n.js';
import { setApiContext, api } from '../shared/api.js';
import { restaurant, root, shell, icon, photos, notify, qrURL } from '../app.js';
import { keepViewSynced } from '../sync.js';
import { orderEditorHTML, addOrderEditorLine, readOrderEditor } from '../shared/order-editor.js';
import { playFeedback } from '../shared/motion.js';

function readCart(key) {
  try {
    const data = JSON.parse(sessionStorage.getItem(key) || '[]');
    return Array.isArray(data) ? data.filter(line => typeof line?.id === 'string'
      && Number.isInteger(line.quantity) && line.quantity >= 1 && line.quantity <= 20
      && Array.isArray(line.options) && line.options.every(option => typeof option === 'string')
      && (typeof line.notes === 'string' || line.notes == null)).slice(0, 30) : [];
  }
  catch { return []; }
}
function remember(key, value) {
  try { sessionStorage.setItem(key, JSON.stringify(value)); } catch { /* Cart remains usable for this visit. */ }
}
const amount = (item, line) => (item.price + item.options.filter(o => line.options.includes(o.id)).reduce((sum, option) => sum + option.price, 0)) * line.quantity;
const totals = data => '<dl class="totals"><div><dt><span data-copy="Subtotal">Subtotal</span></dt><dd>' + currency(data.subtotal) + '</dd></div>'
  + (data.tax ? '<div><dt>Tax</dt><dd>' + currency(data.tax) + '</dd></div>' : '')
  + (data.service ? '<div><dt>Service charge</dt><dd>' + currency(data.service) + '</dd></div>' : '')
  + '<div class="total"><dt><span data-copy="Total">Total</span></dt><dd>' + currency(data.total) + '</dd></div></dl>';

// app.js calls this for a table URL. Establish the guest visit, restore its
// cart, compose the feature functions and route delegated controls. The server
// binds orders/requests to the visit; local storage is convenience, not authority.
export async function guestPage(slug, code) {
  // Features read current page state on each call, including polling updates.
  const getFeatureContext = () => ({
    get amount() { return amount; },
    get api() { return api; },
    get assistanceOptions() { return assistanceOptions; },
    get attemptKey() { return attemptKey; },
    get cart() { return cart; },
    set cart(value) { cart = value; },
    get cartTotal() { return cartTotal; },
    get category() { return category; },
    get checkoutKey() { return checkoutKey; },
    set checkoutKey(value) { checkoutKey = value; },
    get checkoutSignature() { return checkoutSignature; },
    set checkoutSignature(value) { checkoutSignature = value; },
    get checkoutTotal() { return checkoutTotal; },
    get customerName() { return customerName; },
    set checkoutTotal(value) { checkoutTotal = value; },
    get content() { return content; },
    get data() { return data; },
    get dialog() { return dialog; },
    get feedbackCategories() { return feedbackCategories; },
    get finishCheckout() { return finishCheckout; },
    get icon() { return icon; },
    get itemById() { return itemById; },
    get linesHTML() { return linesHTML; },
    get manilaClock() { return manilaClock; },
    get modal() { return modal; },
    get notify() { return notify; },
    get orderNote() { return orderNote; },
    set orderNote(value) { orderNote = value; },
    get orderNoteKey() { return orderNoteKey; },
    get photos() { return photos; },
    get refreshCart() { return refreshCart; },
    get refreshMenu() { return refreshMenu; },
    get remember() { return remember; },
    get search() { return search; },
    set search(value) { search = value; },
    get syncCart() { return syncCart; },
    get totals() { return totals; },
    get upsertOrder() { return upsertOrder; },
    get visitClosed() { return visitClosed; }
  });
  const { refreshMenu, showMenu, customize } = createMenu(getFeatureContext);
  const { refreshCart, showCart, editLineNote } = createCart(getFeatureContext);
  const { checkout, finishCheckout } = createCheckout(getFeatureContext);
  const { linesHTML, showOrders, billDetails, feedbackDialog, splitDialog } = createOrderTracking(getFeatureContext);
  const { showAssistance } = createAssistance(getFeatureContext);

  setApiContext({ slug, table: code });
  let data = await api('menu');
  const visit = data.visit ?? 0;
  const visitEnded = 'This visit has ended. Scan your table QR to start a new visit.';
  let visitClosed = false;
  setApiContext({ slug, table: code, visit });
  if (data.hasAccount) await api('session', {}, 'POST');
  const cartRestaurant = slug === restaurant ? root.dataset.cartRestaurant || slug : slug;
  const nameKey = 'guest-name:' + cartRestaurant;
  let customerName = '';
  try { customerName = (localStorage.getItem(nameKey) || '').trim().slice(0, 80); } catch { /* Still usable without device storage. */ }
  function saveCustomerName(value) {
    customerName = String(value || '').trim().slice(0, 80);
    try { localStorage.setItem(nameKey, customerName); } catch { /* Keep the name in memory for this page. */ }
  }
  const cartKey = 'cart:' + cartRestaurant + ':' + code + (visit ? ':' + visit : '');
  const attemptKey = cartKey + ':checkout';
  const orderNoteKey = cartKey + ':order-note';
  let orderNote = '';
  try { orderNote = JSON.parse(sessionStorage.getItem(orderNoteKey) || '""'); } catch { /* A note can still be entered. */ }
  if (typeof orderNote !== 'string') orderNote = '';
  let cart = readCart(cartKey);
  let category = '';
  let search = '';
  let active = 'menu';
  let checkoutKey = null;
  let checkoutSignature = '';
  let checkoutTotal = 0;
  let checkoutBusy = false;
  try {
    const saved = JSON.parse(sessionStorage.getItem(attemptKey) || 'null');
    if (saved?.signature === JSON.stringify(cart) && /^[a-f0-9]{32}$/.test(saved.key)) {
      checkoutSignature = saved.signature;
      checkoutKey = saved.key;
    }
  } catch { /* A fresh checkout can still proceed. */ }
  shell('<main class="wrap guest table-guest"><section class="menu-head"><div><p class="guest-location">' + esc(data.name) + ' · ' + esc(data.branch) + ' · Table ' + esc(data.table) + (data.demo ? ' · Demo' : '') + '</p><h1 id="guest-heading" tabindex="-1"><span data-copy="Menu">Menu</span></h1></div><button class="button light guest-call" aria-label="Request assistance" data-copy-aria-label="Request assistance" data-guest="assistance">' + icon('bell') + '</button></section>'
    + '<section id="guest-content"></section><nav class="guest-navigation" aria-label="Guest views" data-copy-aria-label="Guest views"><button type="button" data-view="menu">' + icon('menu') + ui('Menu') + '</button><button type="button" data-view="orders">' + icon('orders') + ui('Your orders') + '</button></nav><dialog id="guest-dialog" aria-labelledby="guest-dialog-title"></dialog></main>');
  const content = document.querySelector('#guest-content');
  const dialog = document.querySelector('#guest-dialog');
  const nameButton = document.createElement('button');
  nameButton.type = 'button';
  nameButton.className = 'button light';
  nameButton.dataset.guest = 'name';
  nameButton.innerHTML = ui('Change name');
  document.querySelector('.menu-head > div').append(nameButton);
  function askName() {
    modal('What’s your name?', '<p>' + ui('We’ll use your name to identify your orders at this table.') + '</p>'
      + '<form id="guest-name"><label>' + ui('Your name') + '<input name="customerName" maxlength="80" autocomplete="given-name" required value="' + esc(customerName) + '"></label>'
      + '<p class="muted">' + ui('Your name is remembered on this device for this restaurant.') + '</p><button class="button">' + ui('Continue to menu') + '</button></form>');
    dialog.querySelector('.close').hidden = !customerName;
    dialog.querySelector('input').focus();
  }
  const { openProviderPayment, checkProviderPayment } = createProviderPayment({ api, modal, upsertOrder, dialog, isActive: () => !visitClosed });
  let lastProviderCheck = 0;
  const connection = document.createElement('p');
  connection.className = 'connection-notice';
  connection.setAttribute('role', 'status');
  connection.hidden = true;
  const ordering = document.createElement('p');
  ordering.className = 'connection-notice';
  ordering.setAttribute('role', 'status');
  function updateOrdering() {
    ordering.textContent = data.orderingMessage || '';
    ordering.hidden = !data.orderingMessage;
    document.querySelector('.guest-call').hidden = data.assistanceEnabled === false;
  }
  content.before(connection, ordering);
  updateOrdering();
  const itemById = id => data.menu.find(item => item.id === id);
  const cartTotal = () => cart.reduce((sum, line) => { const item = itemById(line.id); return sum + (item ? amount(item, line) : 0); }, 0);
  function syncCart() { remember(cartKey, cart); }

  // Switch Menu versus Your orders and render the corresponding feature.
  // Keep navigation state in the controller so background updates refresh the
  // current view rather than creating a second page controller.
  function selectView(view) {
    active = view;
    document.querySelectorAll('[data-view]').forEach(tab => tab.setAttribute('aria-current', tab.dataset.view === view ? 'page' : 'false'));
    setCopy(document.querySelector('#guest-heading'), view === 'menu' ? 'Menu' : 'Your orders');
    if (view === 'menu') showMenu();
    else {
      document.querySelector('.table-guest').classList.remove('has-cart');
      showOrders();
    }
  }
  function modal(title, inner) {
    delete dialog.dataset.providerOrder;
    dialog.innerHTML = '<div class="modal-head"><h2 id="guest-dialog-title" tabindex="-1">' + ui(title) + '</h2><button class="button light close" type="button" data-guest="close" aria-label="Close dialog" data-copy-aria-label="Close dialog">×</button></div>' + inner;
    if (!dialog.open) {
      dialog.showModal();
      playFeedback(dialog, 'dialog');
    }
    dialog.querySelector("h2").focus();
  }
  const assistanceOptions = { waiter: 'Call a waiter', water: 'Drinking water', utensils: 'Extra utensils', napkins: 'Napkins', table: 'Table assistance' };


  function addToCart(line) {
    if (cart.length >= 30) return notify('Your cart is full.', true);
    cart.push(line);
    syncCart();
    dialog.close();
    refreshCart();
    playFeedback(document.querySelector('.cart-bar button'), 'cart');
    notify('Added to cart.');
  }

  const feedbackCategories = { food: 'Food quality', service: 'Service', wait: 'Waiting time', cleanliness: 'Cleanliness', value: 'Value for money' };


  let refreshing = false;
  let orderRevision = 0;
  // Scheduled by sync.js. Check any pending provider payment periodically, then
  // fetch the latest menu/orders. Preserve cart/edit focus where possible, and
  // stop old-visit actions when the server reports that the table visit ended.
  async function refresh() {
    if (refreshing) return;
    refreshing = true;
    try {
      const revision = orderRevision;
      const next = await api('menu', { cart: cart.map(row => row.id).join(',') });
      if (revision !== orderRevision || navigator.onLine === false) return;
      if ((next.visit ?? 0) !== visit || visitClosed) {
        // End the old phone view as soon as Service clears the table. Clear
        // stored drafts too, so a new visit cannot restore the previous basket.
        // Late checkout/payment responses must not put an old order back here.
        if (!visitClosed) {
          visitClosed = true;
          orderRevision++;
          cart = []; orderNote = ''; checkoutKey = null; checkoutSignature = ''; checkoutTotal = 0;
          syncCart(); remember(orderNoteKey, ''); remember(attemptKey, null);
          delete dialog.dataset.providerOrder;
          if (dialog.open) dialog.close();
        }
        Object.assign(next, { orderingMessage: visitEnded, visitEnded: true, orders: [], visitOrderIds: [], billRequests: [],
          assistanceRequests: [], assistance: false, session: undefined });
      }
      connection.hidden = true;
      connection.textContent = '';
      const changed = (JSON.stringify(next.orders) !== JSON.stringify(data.orders)
        || JSON.stringify(next.billRequests) !== JSON.stringify(data.billRequests)
        || JSON.stringify(next.visitOrderIds) !== JSON.stringify(data.visitOrderIds));
      const updatedOrders = next.orders.filter(order => {
        const prior = data.orders.find(row => row.id === order.id);
        return prior && (prior.status !== order.status || prior.payment.status !== order.payment.status || prior.kitchenReleased !== order.kitchenReleased);
      });
      const orderingChanged = next.orderingMessage !== data.orderingMessage || next.assistanceEnabled !== data.assistanceEnabled;
      const categoriesChanged = JSON.stringify(next.categories) !== JSON.stringify(data.categories);
      const menuChanged = categoriesChanged || JSON.stringify(next.menu) !== JSON.stringify(data.menu) || JSON.stringify(next.recommendations) !== JSON.stringify(data.recommendations);
      const previousAssistance = data.assistanceRequests;
      data = next;
      if (orderingChanged) updateOrdering();
      if (changed && active === 'orders') showOrders();
      if (updatedOrders.length) {
        const order = updatedOrders[0];
        notify(updatedOrders.length > 1 ? updatedOrders.length + ' orders updated. Open Your orders for details.' : 'Order #' + order.number + ': '
          + (order.payAfter && order.kitchenReleased && order.status === 'received'
            ? 'Service sent your order to the kitchen.' : labels[order.status] + ', payment ' + labels[order.payment.status] + '.'));
      }
      if (active === 'menu' && categoriesChanged) {
        if (!data.categories.some(row => row.id === category)) category = '';
        const searchHadFocus = document.activeElement?.id === 'search';
        showMenu();
        if (searchHadFocus) content.querySelector('#search').focus();
      } else if (orderingChanged || menuChanged && document.activeElement?.id !== 'search') refreshMenu();
      if (menuChanged) refreshCart();
      if (visitClosed) refreshCart();
      if (dialog.open && dialog.querySelector('[data-assistance-kind]') &&
        JSON.stringify(previousAssistance) !== JSON.stringify(next.assistanceRequests)) showAssistance();
      // Read the current table visit before asking PayMongo about a payment.
      // A closed session's provider error must not prevent the table reset.
      const pendingProvider = !visitClosed && data.orders.find(order => order.payment.method === 'paymongo_test' && ['pending', 'expired'].includes(order.payment.status) && !['completed','rejected','cancelled'].includes(order.status));
      if (pendingProvider && Date.now() - lastProviderCheck > 5000) {
        lastProviderCheck = Date.now();
        await checkProviderPayment(pendingProvider.id);
      }
    } finally { refreshing = false; }
  }
  // Publish a returned order into the local list. Interactive operations move
  // to Your orders; quiet payment checks update the visible order list only, so
  // a background status check cannot pull a customer away from browsing the menu.
  function upsertOrder(order, { quiet = false } = {}) {
    if (visitClosed) return;
    orderRevision++;
    data.orders = [order, ...data.orders.filter(row => row.id !== order.id)].sort((a, b) => b.number - a.number);
    if (quiet) { if (active === 'orders') showOrders(); return; }
    selectView('orders');
    document.querySelector('#guest-heading').focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  root.addEventListener('click', async event => {
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    const d = button.dataset;
    try {
      if (d.guest === 'name' || !customerName && button.closest('.table-guest') && !button.closest('#guest-name')) { askName(); return; }
      if (button.hasAttribute('data-add-order-line')) { addOrderEditorLine(button.closest('form'), data.menu); return; }
      if (d.editOrder) {
        const order = data.orders.find(row => row.id === d.editOrder);
        if (!order?.canEdit) { await refresh(); return notify('Your order is with Service now. Ask a staff member for changes.', true); }
        modal('Edit order #' + order.number, '<p class="muted">Update your items below. Set quantity to 0 to remove a dish.</p><form id="edit-order" data-id="' + esc(order.id)
          + '" data-revision="' + (order.revision || 0) + '">' + orderEditorHTML(data.menu, order)
          + '<button class="button">Save changes</button><p class="feedback" role="status"></p></form>');
        return;
      }
      if (d.view) {
        selectView(d.view);
        document.querySelector('#guest-heading').focus({ preventScroll: true });
        window.scrollTo(0, 0);
      }
      // The customer chose a category such as Drinks. Show only matching menu
      // items; an empty category means show everything. This does not place an order.
      if (d.category !== undefined) { category = d.category; refreshMenu(); }
      if (d.item) customize(itemById(d.item));
      // The customer pressed Add on a dish with no customization step. Put one
      // serving in their basket only if the restaurant still allows ordering it.
      if (d.quickAdd) {
        const item = itemById(d.quickAdd);
        if (item?.available && !data.orderingMessage) addToCart({ id: item.id, quantity: 1, options: [], notes: '' });
      }
      if (d.lineNote !== undefined) editLineNote(Number(d.lineNote));
      if (d.remove !== undefined) { cart.splice(Number(d.remove), 1); syncCart(); showCart(); refreshCart(); }
      if (d.guest === 'close') dialog.close();
      if (d.guest === 'print-payment') window.print();
      if (d.guest === 'cart') showCart();
      // Review order asks the server for the latest prices before the customer
      // commits. Temporarily disable the button so repeated taps do not open it twice.
      if (d.guest === 'checkout') {
        const label = button.innerHTML;
        button.disabled = true;
        button.setAttribute('aria-busy', 'true');
        button.innerHTML = ui('Reviewing prices…');
        try { await checkout(); } finally {
          button.disabled = false;
          button.removeAttribute('aria-busy');
          button.innerHTML = label;
        }
      }
      if (d.guest === 'assistance') showAssistance();
      // The customer asked for help, such as drinking water. Save the request
      // so Service can see it on the floor screen, then show that staff were notified.
      // A finished table visit cannot send new requests.
      if (d.assistanceKind) {
        if (data.orderingMessage === visitEnded) return notify(visitEnded, true);
        button.disabled = true;
        try {
          await api('assistance', { kind: d.assistanceKind }, 'POST');
          orderRevision++;
          data.assistanceRequests = [...(data.assistanceRequests || []).filter(row => row.kind !== d.assistanceKind),
            { kind: d.assistanceKind, resolved: false }];
          if (dialog.open) showAssistance();
          notify('Staff have been notified.');
        }
        finally { button.disabled = false; }
      }
      if (d.orderFeedback) {
        const order = data.orders.find(row => row.id === d.orderFeedback);
        if (order) feedbackDialog(order);
      }
      if (d.billDetails || d.paymentDetails) {
        const order = data.orders.find(row => row.id === (d.billDetails || d.paymentDetails));
        if (order) billDetails(order, order.payment.status === 'paid');
      }
      // The customer asked to settle their bill. Notify Service and remember the
      // request on this screen. Asking for the bill does not count as paying it.
      if (d.bill) {
        button.disabled = true;
        try {
          await api('bill-out', { id: d.bill }, 'POST');
          orderRevision++;
          data.billRequests = [...new Set([...(data.billRequests || []), d.bill])];
          showOrders();
          if (dialog.open) billDetails(data.orders.find(row => row.id === d.bill), false);
          notify('Bill requested. Staff have been notified.');
        } finally { button.disabled = false; }
      }
      // Reorder copies available dishes from an earlier order back into the
      // basket. Keep only add-ons still on the menu; the customer reviews today’s
      // prices before another order is sent.
      if (d.reorder) {
        const order = data.orders.find(row => row.id === d.reorder);
        const available = order.items.filter(row => itemById(row.id)?.available);
        if (!available.length) return notify('The dishes from this order are unavailable.', true);
        const newLines = available.slice(0, 30 - cart.length).map(row => ({ id: row.id, quantity: row.quantity,
          options: row.options.filter(o => itemById(row.id).options.some(current => current.id === o.id)).map(o => o.id), notes: row.notes }));
        if (!newLines.length) return notify('Your cart is full.', true);
        cart.push(...newLines);
        syncCart(); selectView('menu'); showCart();
        if (newLines.length !== order.items.length) notify('Only available items that fit in the cart were added.');
      }
      if (d.split) splitDialog(data.orders.find(row => row.id === d.split));
      // Open the real PayMongo sandbox QR for this order, or ask the server for
      // a replacement when its old QR expired. The adjacent Check button asks
      // whether PayMongo has confirmed payment; it cannot approve payment itself.
      if (d.providerPay) await openProviderPayment(data.orders.find(row => row.id === d.providerPay));
      if (d.providerCheck) await checkProviderPayment(d.providerCheck);
      // This is the original make-believe demo payment, separate from PayMongo.
      // It lets a tester try success/failure without sending money. Its sample QR
      // is deliberately not a usable bank-payment code.
      if (d.pay) {
        let order = data.orders.find(row => row.id === d.pay);
        const share = order?.splits.find(row => row.id === d.share);
        if (!order || (d.share && !share)) return;
        if (!order.payment.testExpiresAt || Date.parse(order.payment.testExpiresAt) <= Date.now() || order.payment.status === 'failed') {
          order = await api('renew-test-payment', { id: order.id }, 'POST');
          upsertOrder(order);
        }
        modal('QR Ph test payment', '<div class="qr-print"><img width="128" height="128" alt="Sample QR, not payable" src="'
          + qrURL('https://example.invalid/kusinaflow-qr-test') + '"><p><strong>Sample QR · Not payable</strong></p>'
          + '<p>Order #' + order.number + ' · ' + currency(share?.amount ?? order.total) + '</p><p>Expires ' + esc(manilaClock.format(new Date(order.payment.testExpiresAt))) + ' (Philippine time).</p>'
          + '<p>This is a simulation. Do not scan it to pay; no money is transferred.</p></div>'
          + '<form id="pay" data-id="' + esc(d.pay) + '" data-share="' + esc(d.share) + '"><div class="actions"><button class="button" name="outcome" value="approve">'
          + (share ? 'Simulate share payment' : 'Simulate full payment') + '</button>'
          + (d.share ? '' : '<button class="button light" name="outcome" value="fail">Simulate failure</button>') + '</div><p class="feedback" role="status"></p></form>');
      }
    } catch (error) { notify(error.message, true); }
  });
  dialog.addEventListener('input', event => {
    if (event.target.name !== 'orderNote') return;
    orderNote = event.target.value;
    remember(orderNoteKey, orderNote);
  });
  dialog.addEventListener('change', event => {
    if (event.target.dataset.qty === undefined) return;
    if (!event.target.checkValidity()) return event.target.reportValidity();
    cart[Number(event.target.dataset.qty)].quantity = Number(event.target.value);
    syncCart(); showCart(); refreshCart();
  });
  dialog.addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.target;
    const values = new FormData(form, event.submitter);
    if (form.id === 'guest-name') {
      const input = form.elements.customerName;
      if (!String(values.get('customerName') || '').trim()) {
        input.setCustomValidity('Please enter your name.');
        input.reportValidity();
        input.addEventListener('input', () => input.setCustomValidity(''), { once: true });
        return;
      }
      saveCustomerName(values.get('customerName'));
      dialog.close();
      return;
    }
    // The customer saved a note for one basket item, such as no onions. Keep
    // it with that item and return to the basket; nothing goes to Kitchen yet.
    if (form.id === 'item-note') {
      const line = cart[Number(form.dataset.index)];
      if (line) {
        line.notes = String(values.get('notes') || '').trim();
        syncCart();
      }
      showCart();
      dialog.querySelector('[data-line-note="' + Number(form.dataset.index) + '"]')?.focus();
      return;
    }
    // The customer finished choosing quantity, extras and a kitchen note. Add
    // that choice to the basket. Placing the restaurant order happens later.
    if (form.id === 'customize') {
      addToCart({ id: form.dataset.id, quantity: Number(values.get('quantity')), options: values.getAll('option'), notes: values.get('notes') });
      return;
    }
    if (form.id === 'checkout' && !String(values.get('customerName') || '').trim()) {
      const input = form.elements.customerName;
      input.setCustomValidity('Please enter your name.');
      input.reportValidity();
      input.addEventListener('input', () => input.setCustomValidity(''), { once: true });
      return;
    }
    // Do not accept another submission while the current one is being sent.
    // This protects against accidental double taps while the connection is slow.
    if (checkoutBusy) return;
    checkoutBusy = true;
    const buttons = form.querySelectorAll('button');
    buttons.forEach(button => { button.disabled = true; });
    const feedback = form.querySelector('.feedback');
    feedback.textContent = 'Saving…';
    try {
      let order;
      // Place order sends the basket and reviewed total to the restaurant.
      // Only clear the basket after the server returns the saved order, so a failed
      // request does not make the customer lose their choices.
      if (form.id === 'checkout') {
        saveCustomerName(values.get('customerName'));
        const choice = values.get('method');
        order = await api('order', { method: choice === 'after' ? 'cash' : choice, timing: choice === 'after' ? 'after' : 'now',
          key: checkoutKey, lines: cart, expectedTotal: checkoutTotal, orderNote, customerName }, 'POST');
        if (visitClosed) return;
        finishCheckout(order);
      } else if (form.id === 'edit-order') {
        // Review current server prices immediately before saving. The API also
        // checks the fixed deadline inside its database write, so a late click
        // cannot replace a ticket that Service is already allowed to accept.
        const input = readOrderEditor(form);
        const signature = JSON.stringify(input);
        if (form.dataset.reviewedSignature !== signature) {
          const quote = await api('quote', { lines: input.lines }, 'POST');
          if (visitClosed) return;
          form.dataset.reviewedSignature = signature;
          form.dataset.reviewedTotal = quote.total;
          feedback.textContent = 'New total: ' + currency(quote.total) + '. Check your items, then confirm your changes.';
          form.querySelector('button:not([type="button"])').textContent = 'Confirm ' + currency(quote.total);
          return;
        }
        order = await api('edit-order', { ...input, id: form.dataset.id, revision: Number(form.dataset.revision), expectedTotal: Number(form.dataset.reviewedTotal) }, 'POST');
      } else if (form.id === 'split') {
        order = await api('split', { id: form.dataset.id, mode: values.get('mode'), diners: values.get('diners').split('\n').map(s => s.trim()).filter(Boolean),
          assignments: values.getAll('assignment').map(value => value === '' ? -1 : Number(value)) }, 'POST');
      } else if (form.id === 'order-feedback') {
        const categories = Object.fromEntries(Object.keys(feedbackCategories).map(key => [key, Number(values.get(key))]));
        order = await api('feedback', { id: form.dataset.id, rating: Number(values.get('rating')), categories, comment: values.get('comment') }, 'POST');
      } else {
        order = await api('pay', { id: form.dataset.id, split: form.dataset.share, outcome: values.get('outcome') }, 'POST');
      }
      if (visitClosed) return;
      dialog.close(); upsertOrder(order);
      if (form.id === 'checkout' && order.payment.method === 'paymongo_test') await openProviderPayment(order);
      notify(form.id === 'checkout' ? (order.canEdit ? 'Please check your order. You can still make changes.' : order.payAfter ? 'Order sent to Service for review.'
        : order.payment.method === 'cash' ? 'Order sent to Service for cash collection.'
          : 'Order placed. Open QR Ph test payment to send it to the kitchen.') : form.id === 'order-feedback' ? 'Thanks for your feedback.'
          : form.id === 'pay' && order.payment.status === 'paid' ? 'Test payment complete. Order sent to Kitchen.' : 'Order updated.');
    } catch (error) {
      if (visitClosed) return;
      // The restaurant reports that checkout could not use the previous state.
      // Ask for a fresh review instead of repeatedly sending the old total. If
      // review also fails, leave its explanation beside the form for the customer.
      if (form.id === 'checkout' && error.status === 409) {
        try {
          await checkout(values.get('method'));
          if (dialog.open) dialog.querySelector('.feedback').textContent = 'Your total changed. Review the new amount before placing your order.';
        } catch (quoteError) {
          feedback.textContent = quoteError.message;
        }
      } else {
        feedback.textContent = error.message;
        if (form.id === 'edit-order' && error.status === 409) {
          delete form.dataset.reviewedSignature;
          form.querySelector('button:not([type="button"])').textContent = 'Review changes';
        }
      }
    }
    finally { checkoutBusy = false; buttons.forEach(button => { button.disabled = false; }); }
  });
  document.addEventListener('cancel', event => { if (checkoutBusy || !customerName && !visitClosed) event.preventDefault(); }, true);
  selectView('menu');
  if (!customerName) askName();
  keepViewSynced(refresh, message => {
    if (!connection.hidden && connection.textContent === message) return;
    connection.hidden = false;
    setCopy(connection, message);
  });
}
