import { randomUUID } from 'node:crypto';
import { requireThat } from './orders.mjs';

// Test payments only, using either local or Supabase storage. Provider calls stay
// outside database retries; an explicit server opt-in supplies the test client.
export function createPaymongoCheckout({ client, mutate, orderView }) {
  return async function payment({ slug, action, input, ownSessions, findTable }) {
    // Every read/write revalidates the enabled test client, guest-owned session, table
    // and order method. Guards throw InputError to api.mjs: forbidden sandbox use
    // is 403, an inaccessible payment is 404, and a closed order is 409.
    const owned = current => {
      requireThat(client, 'PayMongo sandbox checkout is unavailable.', 403);
      const table = findTable(current);
      const sessions = ownSessions(current);
      const order = current.orders.find(row => row.id === input.id && row.table === table.code && sessions.some(s => s.id === row.session && !s.closed));
      requireThat(order?.payment.method === 'paymongo_test', 'Test payment not found.', 404);
      requireThat(!['cancelled', 'rejected', 'completed'].includes(order.status), 'This order is closed.', 409);
      return order;
    };
    // Read a detached copy before contacting PayMongo. Do not hold a mutable state
    // reference across network requests; another request may update or replace it.
    const snapshot = await mutate(slug, current => {
      const order = owned(current);
      return structuredClone(order);
    });
    // If this order is already paid, return that result straight away. The
    // customer does not need another QR and should not be asked to pay twice.
    if (snapshot.payment.status === 'paid') return { order: orderView(snapshot) };
    // Check an existing intent before replacing an expired QR or releasing Kitchen.
    if (snapshot.payment.provider?.intentId) {
      const reserved = await mutate(slug, current => {
        const order = owned(current);
        if (Date.now() - (order.payment.checkedAt || 0) < 4000 && action === 'check') return false;
        order.payment.checkedAt = Date.now();
        return true;
      });
      if (!reserved) return { order: orderView(snapshot) };
      // Read both intent and source. PayMongo can expire the source while its intent
      // still says awaiting_next_action, so checking the intent alone leaves a dead QR
      // on screen. Only the saved provider URL supplies the source identifier.
      const sourceId = new URL(snapshot.payment.provider.testUrl).searchParams.get('id');
      const intent = await client.retrieveIntent(snapshot.payment.provider.intentId, { sourceId });
      // Payment must match this exact order, centavo total, PHP currency and test
      // mode. A mismatched response throws 409 and leaves the order unpaid, preventing
      // another intent or wrong amount from releasing Kitchen.
      requireThat(intent.intentId === snapshot.payment.provider.intentId && intent.livemode === false && intent.amount === snapshot.total && intent.currency === 'PHP', 'PayMongo payment details do not match this order.', 409);
      const updated = await mutate(slug, current => {
        const order = owned(current);
        requireThat(order.payment.provider?.intentId === intent.intentId, 'Payment attempt changed. Refresh your order.', 409);
        // Only verified provider success marks payment paid. Record paidAt and one
        // audit entry; repeated checks return the same paid order without adding another
        // payment. The API derives kitchenReleased from that stored paid state.
        if (intent.paid && intent.status === 'succeeded' && order.payment.status !== 'paid') {
          // PayMongo has confirmed the right payment. Mark the order paid and
          // record when it happened. Kitchen eligibility will now include this order;
          // a guest pressing Check payment alone can never cause this step.
          order.payment.status = 'paid';
          order.payment.paidAt = new Date().toISOString();
          current.audit.push({ action: 'paymongo-test-paid', actor: 'provider-verified', subject: order.id, branch: order.branch, at: order.payment.paidAt });
        } else if (order.payment.status !== 'paid' && (intent.sourceStatus === 'expired' || ['awaiting_payment_method', 'cancelled'].includes(intent.status) || Date.parse(order.payment.provider.expiresAt) <= Date.now())) order.payment.status = 'expired';
        return structuredClone(order);
      });
      if (action === 'check' || updated.payment.status === 'paid') return { order: orderView(updated) };
    } else if (action === 'check') return { order: orderView(snapshot) };

    // Reserve a unique creation attempt before the provider call. Reuse an active
    // QR; reject simultaneous generation for 60 seconds. This prevents duplicate
    // provider calls during normal concurrent clicks and database retry callbacks.
    const attempt = randomUUID();
    const reserved = await mutate(slug, current => {
      const order = owned(current);
      if (order.payment.status === 'paid') return { paid: true, order: structuredClone(order) };
      // If the saved QR is still usable, send it back instead of making another.
      // An expired payment must continue below to generate a replacement.
      if (order.payment.status === 'pending' && order.payment.provider && Date.parse(order.payment.provider.expiresAt) > Date.now()) return { existing: structuredClone(order.payment.provider), order: structuredClone(order) };
      requireThat(!order.payment.creatingAt || Date.now() - order.payment.creatingAt > 60000, 'A QR is being generated. Try again shortly.', 409);
      order.payment.creatingAt = Date.now();
      order.payment.attempt = attempt;
      return { order: structuredClone(order) };
    });
    if (reserved.paid) return { order: orderView(reserved.order) };
    if (reserved.existing) return { order: orderView(reserved.order), qr: reserved.existing };
    try {
      // External side effect happens once outside mutate() retries. On return, verify
      // the reservation still belongs to this attempt before persisting its QR and
      // expiry. orderView strips private provider fields from the public order object.
      const qr = await client.createQr({ amount: reserved.order.total, description: 'KusinaFlow SANDBOX order #' + reserved.order.number });
      return await mutate(slug, current => {
        const order = owned(current);
        requireThat(order.payment.attempt === attempt, 'Payment attempt changed. Try again.', 409);
        order.payment.provider = qr;
        order.payment.status = 'pending';
        delete order.payment.creatingAt;
        return { order: orderView(order), qr };
      });
    // If creation fails, release this attempt’s busy marker so a later retry can
    // proceed. Rethrow to api.mjs for the HTTP error response; never mark failed
    // creation as paid or silently show an invented QR.
    } catch (error) {
      await mutate(slug, current => {
        const order = owned(current);
        if (order.payment.attempt === attempt) delete order.payment.creatingAt;
      });
      throw error;
    }
  };
}
