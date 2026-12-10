// Shared browser API transport: attaches restaurant/visit context and reports timeout or server errors.
import { publishUpdate } from '../sync.js';

let context = {};

// Called when a restaurant/table visit is selected. Copy its identifiers so
// subsequent API calls target that visit; per-call input may override a value.
export function setApiContext(value) { context = { ...value }; }

// Shared request boundary for customer and staff modules. GET sends context
// in the query string; writes send JSON to /api/<action>. Resolve with parsed
// server data, or reject with an Error that the calling screen displays.
export async function api(action, input = {}, method = 'GET') {
  const params = { ...context, ...input };
  const path = '/api/' + action;
  const reading = method === 'GET';
  const controller = new AbortController();
  // Abort a request that takes more than 15 seconds. A timed-out write may still
  // have reached the server, so the error asks the caller to check status rather
  // than assuming failure or blindly creating another order/payment.
  const timeout = window.setTimeout(() => controller.abort(), 15000);
  let response, data;
  try {
    response = await fetch(reading ? path + '?' + new URLSearchParams(params) : path, reading
      ? { cache: 'no-store', signal: controller.signal }
      : { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params), signal: controller.signal });
    // Read the server’s reply as structured information. If the reply is not
    // readable, mark it missing so the checks below can explain that the request
    // could not be loaded, rather than treating unknown text as a success.
    data = await response.json().catch(error => {
      // A request took too long. For a write, we cannot know from this browser
    // whether the server saved it before the timeout, so tell the person to check
    // the latest status before trying again.
    if (controller.signal.aborted) throw error;
      return null;
    });
  // Network/abort failures have no reliable application response. Convert them
  // into customer-readable errors; finally clears the timer on every outcome.
  } catch (error) {
    if (controller.signal.aborted || error.name === 'TimeoutError') {
      throw new Error(reading ? 'The connection is taking too long. Try again.' : 'Could not confirm the request. Check the latest status or try again.');
    }
    throw new Error('Could not connect. Check your internet connection and try again.');
  } finally {
    // The request has finished, whether it worked or failed. Cancel its alarm
    // so it cannot fire later after we have already moved on.
    window.clearTimeout(timeout);
  }
  // Malformed/non-JSON responses and HTTP failures also reject, carrying the
  // HTTP status where available. Staff uses 401 to return to login. The API
  // returns safe error messages; internal server diagnostics are logged server-side.
  if (!data || typeof data !== 'object') throw Object.assign(new Error('KusinaFlow could not load this request. Try again.'), { status: response.status });
  if (!response.ok) throw Object.assign(new Error(data.error || 'Request failed.'), { status: response.status });
  // After a successful write, tell this page and other same-browser tabs to
  // fetch again. The signal contains no order data; other devices discover changes
  // through polling. Return server data rather than reconstructing a result locally.
  if (!reading) publishUpdate();
  return data;
}
