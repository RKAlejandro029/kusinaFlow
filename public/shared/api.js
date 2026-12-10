// Shared browser API transport: attaches restaurant/visit context and reports timeout or server errors.
import { publishUpdate } from '../sync.js';

let context = {};

export function setApiContext(value) { context = { ...value }; }

export async function api(action, input = {}, method = 'GET') {
  const params = { ...context, ...input };
  const path = '/api/' + action;
  const reading = method === 'GET';
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 15000);
  let response, data;
  try {
    response = await fetch(reading ? path + '?' + new URLSearchParams(params) : path, reading
      ? { cache: 'no-store', signal: controller.signal }
      : { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params), signal: controller.signal });
    data = await response.json().catch(error => {
      if (controller.signal.aborted) throw error;
      return null;
    });
  } catch (error) {
    if (controller.signal.aborted || error.name === 'TimeoutError') {
      throw new Error(reading ? 'The connection is taking too long. Try again.' : 'Could not confirm the request. Check the latest status or try again.');
    }
    throw new Error('Could not connect. Check your internet connection and try again.');
  } finally {
    window.clearTimeout(timeout);
  }
  if (!data || typeof data !== 'object') throw Object.assign(new Error('KusinaFlow could not load this request. Try again.'), { status: response.status });
  if (!response.ok) throw Object.assign(new Error(data.error || 'Request failed.'), { status: response.status });
  if (!reading) publishUpdate();
  return data;
}
