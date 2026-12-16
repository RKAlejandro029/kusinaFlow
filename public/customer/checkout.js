// Checkout review and retry recovery. The same unchanged cart reuses its attempt key to avoid duplicate orders.
import { esc } from '../shared/formatting.js';

export function createCheckout(getContext) {
  // Ask /api/quote for authoritative availability, options and totals before
  // showing review. If the same attempt already created an order, recover it
  // instead of offering another submission. API errors propagate to the caller.
  async function checkout(choice = 'cash') {
    if (getContext().visitClosed) return;
    const state = getContext();
    const { cart, api, finishCheckout, dialog, upsertOrder, notify, remember, attemptKey, modal, data, linesHTML, totals, orderNote, customerName = '' } = getContext();

    // Use cart content as the retry identity. An unchanged cart retains its
    // checkout key; changing it creates a fresh key. The server uses that key with
    // the guest session to return the original order after a repeated submission.
    const signature = JSON.stringify(cart);
    const quote = await api('quote', { lines: cart, ...(signature === state.checkoutSignature ? { key: state.checkoutKey } : {}) }, 'POST');
    // Service may have cleared this visit while the quote was in flight.
    // Ignore both fresh quotes and recovered orders before writing draft state.
    if (getContext().visitClosed) return;
    if (quote.existingOrder) {
      finishCheckout(quote.existingOrder);
      dialog.close();
      upsertOrder(quote.existingOrder);
      notify('Order found. View its current status below.');
      return;
    }
    if (signature !== state.checkoutSignature) {
      state.checkoutKey = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
      state.checkoutSignature = signature;
      remember(attemptKey, { signature, key: state.checkoutKey });
    }
    // Remember the amount the customer is about to approve. Send it back when
    // they place the order so the server can stop checkout if prices have changed.
    state.checkoutTotal = quote.total;
    modal('Review your order', '<p>' + esc(data.name) + ' · Table ' + esc(data.table) + '</p>' + linesHTML(quote) + totals(quote)
      + '<form id="checkout"><label>Your name<input name="customerName" maxlength="80" autocomplete="given-name" required value="' + esc(customerName) + '" placeholder="Who is this order for?"></label><p class="muted">Each phone can order separately at the same table.</p><label><span data-copy="Whole-order note (optional)">Whole-order note (optional)</span><textarea name="orderNote" maxlength="250" rows="2">' + esc(orderNote) + '</textarea></label>'
      + '<fieldset><legend><span data-copy="Payment option">Payment option</span></legend>'
      + '<label class="check"><input type="radio" name="method" value="cash"' + (choice === 'cash' ? ' checked' : '') + '><span><strong><span data-copy="Cash now">Cash now</span></strong><br><small><span data-copy="Pay Service. Kitchen starts after your full payment is recorded.">Pay Service. Kitchen starts after your full payment is recorded.</span></small></span></label>'
      + (data.payAfterEnabled ? '<label class="check"><input type="radio" name="method" value="after"' + (choice === 'after' ? ' checked' : '') + '><span><strong><span data-copy="Pay later">Pay later</span></strong><br><small><span data-copy="Service reviews the order before Kitchen starts. Pay cash when you’re ready to settle the bill.">Service reviews the order before Kitchen starts. Pay cash when you’re ready to settle the bill.</span></small></span></label>' : '')
      + (data.demo && !data.paymongoTestEnabled ? '<label class="check"><input type="radio" name="method" value="simulated"' + (choice === 'simulated' ? ' checked' : '') + '><span><strong><span data-copy="QR Ph test payment">QR Ph test payment</span></strong><br><small><span data-copy="For demo use. No money is collected.">For demo use. No money is collected.</span></small></span></label>' : '')
      + (data.paymongoTestEnabled ? '<label class="check"><input type="radio" name="method" value="paymongo_test"' + (choice === 'paymongo_test' ? ' checked' : '') + '><span><strong>PayMongo QR Ph · Sandbox</strong><br><small>Test the provider connection using PayMongo’s simulator.</small></span></label>' : '')
      + '</fieldset>'
      + '<div class="actions"><button class="button"><span data-copy="Place order">Place order</span></button><button type="button" class="button light" data-guest="cart"><span data-copy="Edit cart">Edit cart</span></button></div><p class="feedback" role="status"></p></form>');
  }

  // Called only after an order is created/recovered. Remember the order for
  // this visit, then clear cart, notes and checkout attempt. Write through context
  // setters so both the controller and persisted session cart agree.
  function finishCheckout(order) {
    if (getContext().visitClosed) return;
    const state = getContext();
    const { data, syncCart, remember, orderNoteKey, attemptKey } = getContext();

    data.visitOrderIds = [...new Set([...(data.session ? data.visitOrderIds ?? [] : []), order.id])];
    state.cart = [];
    syncCart();
    state.orderNote = '';
    remember(orderNoteKey, '');
    state.checkoutSignature = '';
    remember(attemptKey, null);
  }

  return { checkout, finishCheckout };
}
