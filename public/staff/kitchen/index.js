// Kitchen queue: displays released orders in preparation lanes, optionally filtered by station.
import { ui } from '../../i18n.js';

export function createKitchenIndex(getContext) {
  // Group only kitchen-released orders into New, In progress and Recently ready.
  // An optional station filter narrows tickets to relevant item preparation stations.
  // Use the common ticket renderer so status/issue controls retain the same API
  // routing and authorization contract as other screens.
  function kitchen() {
    const { data, stationFor, kitchenStation, toolbar, select, ticket } = getContext();

    // These are the three work areas the kitchen sees. Each one lists the
    // order stages that belong there, plus what to say when there is no work.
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
      // Put each eligible order in the correct work area and show the longest
      // waiting first. Pay-now orders must be paid; pay-after orders need Service
      // approval before they can appear in this kitchen queue.
      const orders = data.orders.filter(order => statuses.includes(order.status) && order.kitchenReleased
        && (!kitchenStation || order.items.some(line => stationFor(line) === kitchenStation))).sort((a, b) =>
        Date.parse(a.serviceApprovedAt || a.payment.paidAt || a.createdAt) - Date.parse(b.serviceApprovedAt || b.payment.paidAt || b.createdAt));
      return '<section class="kitchen-column" data-lane="' + index + '"><h2>' + ui(title) + ' <span>' + orders.length + '</span></h2>' + (orders.length ? orders.map(ticket).join('') : '<p class="muted">' + fallback + '</p>') + '</section>';
    }).join('') + '</div>';
  }

  return { kitchen };
}
