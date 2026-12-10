// Shared escaped HTML, currency in centavos, status labels and Philippine-time formatting.
import { ui } from '../i18n.js';

const peso = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });
export const manilaClock = new Intl.DateTimeFormat('en-PH', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Manila' });
export const currency = value => peso.format(value / 100);
export const esc = (value = '') => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const labels = { received: 'Order received', confirmed: 'Confirmed', preparing: 'Preparing', ready: 'Ready to serve', served: 'Served', completed: 'Completed', cancelled: 'Cancelled', rejected: 'Rejected', paid: 'Paid', failed: 'Failed', pending: 'Pending', refunded: 'Refunded' };
export const badge = status => '<span class="status ' + esc(status) + '">' + ui(labels[status] || status) + '</span>';
export const time = date => {
  const instant = new Date(date);
  return Number.isFinite(+instant) ? manilaClock.format(instant) : '—';
};
