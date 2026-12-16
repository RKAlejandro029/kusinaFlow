// Sandbox QR dialog and server-backed payment checks. Only provider confirmation releases the order to Kitchen.
import { esc, currency, manilaClock } from '../shared/formatting.js';

export function createProviderPayment({ api, modal, upsertOrder, dialog, isActive = () => true }) {
  // Called after sandbox checkout or when reopening payment. POST the order ID
  // to the server, which verifies ownership and creates/reuses a provider QR.
  // Render only its returned result; a paid order closes this dialog immediately.
  // Request errors reject to the customer controller, which displays feedback.
  async function openProviderPayment(order) {
    // Ask our server for the QR, not PayMongo directly from the browser. Our
    // server knows this order’s true amount and keeps the secret API key private.
    const result = await api('paymongo-test/create', { id: order.id }, 'POST');
    // Service may have cleared this table while the provider request was slow.
    // Never reopen an old party's payment dialog after its visit has ended.
    if (!isActive()) return;
    upsertOrder(result.order);
    if (result.order.payment.status === 'paid') { dialog.close(); return; }
    const qr = result.qr;
    modal('Pay with QR Ph',
      '<section class="provider-payment" aria-label="QR payment">'
      + '<div class="provider-qr"><img width="224" height="224" alt="PayMongo sandbox QR; use the simulator to test payment" src="' + esc(qr.imageUrl) + '"></div>'
      + '<div class="provider-summary"><strong class="provider-amount">' + currency(order.total) + '</strong><p>Order #' + esc(order.number) + ' · PayMongo <span class="provider-test-label">Test mode</span></p>'
      + '<p class="provider-expiry">Valid until ' + esc(manilaClock.format(new Date(qr.expiresAt))) + ' · Philippine time</p></div>'
      + '<a class="provider-save" download="kusinaflow-test-qr.png" href="' + esc(qr.imageUrl) + '">Save QR image</a>'
      + '<div class="provider-status"><span class="provider-status-dot" aria-hidden="true"></span><p role="status" data-provider-message>Waiting for payment</p></div>'
      + '<p class="provider-test-note">Sandbox only. Use the test simulator; do not scan with a bank or wallet app.</p>'
      + '<div class="provider-actions"><button class="button" type="button" data-provider-renew data-provider-pay="' + esc(order.id) + '" hidden>Generate new QR</button><a class="button" data-provider-simulator href="' + esc(qr.testUrl) + '" target="_blank" rel="noopener noreferrer">Open test simulator</a>'
      + '<button class="button light" type="button" data-provider-check="' + esc(order.id) + '">Check payment status</button></div>'
      + '<p class="provider-help">Payment updates automatically. Your order goes to Kitchen once confirmed.</p></section>');
    // Remember which order this dialog belongs to. A later background check must
    // not close or rewrite a dialog the customer has opened for a different task.
    dialog.dataset.providerOrder = order.id;
  }
  // Ask the server to retrieve/validate PayMongo status, then publish its order.
  // The browser never submits a paid=true claim. Paid closes the matching dialog;
  // expired hides QR/download/simulator links and offers renewal through the same
  // openProviderPayment path. quiet keeps background checks from changing pages.
  async function checkProviderPayment(id) {
    const { order } = await api('paymongo-test/check', { id }, 'POST');
    if (!isActive()) return order;
    upsertOrder(order, { quiet: true });
    if (dialog.dataset.providerOrder === id) {
      if (order.payment.status === 'paid') { delete dialog.dataset.providerOrder; dialog.close(); }
      else {
        const message = dialog.querySelector('[data-provider-message]');
        const expired = order.payment.status === 'expired' || Date.parse(order.payment.expiresAt) <= Date.now();
        if (message) message.textContent = expired ? 'This QR has expired. Generate a new code to continue.' : 'Waiting for payment';
        const renew = dialog.querySelector('[data-provider-renew]');
        const simulator = dialog.querySelector('[data-provider-simulator]');
        // A QR that cannot be paid should no longer look usable. Replace its
        // payment link with Generate new QR, hide the old image/download, and explain
        // that the guest needs a new code. Keep the unpaid order itself.
        if (renew) renew.hidden = !expired;
        if (simulator) simulator.hidden = expired;
        const qr = dialog.querySelector('.provider-qr');
        if (qr) qr.hidden = expired;
        const save = dialog.querySelector('.provider-save');
        if (save) save.hidden = expired;
        const expiry = dialog.querySelector('.provider-expiry');
        if (expiry && expired) expiry.textContent = 'QR no longer valid';
      }
    }
    return order;
  }
  return { openProviderPayment, checkProviderPayment };
}
