// Kitchen queue: displays released orders in preparation lanes, optionally filtered by station.
import { ui } from '../../i18n.js';

export function createKitchenIndex(getContext) {
  function kitchen() {
    const { data, stationFor, kitchenStation, toolbar, select, ticket } = getContext();

    const columns = [
      [['received'], 'New orders', 'No new kitchen orders.'],
      [['confirmed', 'preparing'], 'In progress', 'Nothing being prepared.'],
      [['ready'], 'Recently ready', 'Nothing ready to serve.']
    ];
    const stationNames = new Set(data.orders.filter(order => order.kitchenReleased && ['received', 'confirmed', 'preparing', 'ready'].includes(order.status))
      .flatMap(order => order.items.map(stationFor)));
    if (kitchenStation) stationNames.add(kitchenStation);
    const stationPicker = [...stationNames].some(name => name !== 'General')
      ? toolbar('Kitchen station', select('kitchen-station', 'Show tickets for', [['', 'All stations'], ...[...stationNames].sort().map(name => [name, name])], kitchenStation)) : '';
    return stationPicker + '<div class="kitchen-grid">' + columns.map(([statuses, title, fallback], index) => {
      const orders = data.orders.filter(order => statuses.includes(order.status) && order.kitchenReleased
        && (!kitchenStation || order.items.some(line => stationFor(line) === kitchenStation))).sort((a, b) =>
        Date.parse(a.serviceApprovedAt || a.payment.paidAt || a.createdAt) - Date.parse(b.serviceApprovedAt || b.payment.paidAt || b.createdAt));
      return '<section class="kitchen-column" data-lane="' + index + '"><h2>' + ui(title) + ' <span>' + orders.length + '</span></h2>' + (orders.length ? orders.map(ticket).join('') : '<p class="muted">' + fallback + '</p>') + '</section>';
    }).join('') + '</div>';
  }

  return { kitchen };
}
