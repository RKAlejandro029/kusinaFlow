// Bind once per staffPage: route delegated controls to their owning feature.
import { api, notify, root } from '../app.js';

export function bindStaffEvents(
  state, slug,
  { content, dialog, reportBranch },
  { editForm, kitchen, service, menu, tables, settings, analytics, actions }
) {
  reportBranch.addEventListener('change', event => {
    if (event.target.id !== 'sales-branch') return;
    state.salesSelection.branch = event.target.value;
    analytics.renderSales('sales-branch');
  });
  content.addEventListener('change', event => {
    if (event.target.name === 'kitchen-station') return kitchen.changeStation(event.target.value);
    if (event.target.name === 'admin-menu') return menu.changeMenu(event.target.value);
    const key = {
      'sales-branch': 'branch',
      'sales-status': 'status',
      'sales-payment-scope': 'paymentScope'
    }[event.target.id];
    if (!key) return;
    state.salesSelection[key] = event.target.value;
    analytics.renderSales(event.target.id);
  });
  content.addEventListener('submit', event => {
    if (event.target.id !== 'sales-search-form') return;
    event.preventDefault();
    state.salesSelection.search = event.target.querySelector('#sales-search').value;
    analytics.renderSales('sales-search');
  });
  root.addEventListener('click', async event => {
    const button = event.target.closest('button');
    if (!button) return;
    const d = button.dataset;
    try {
      if (d.sound !== undefined) {
        await kitchen.toggleKitchenSound();

        return;
      }
      if (d.close !== undefined) dialog.close();
      if (d.logout !== undefined) {
        await api('logout', {}, 'POST');
        location.assign('/login?restaurant=' + slug);
      }
      if (d.edit) editForm(d.edit, d.id);
      if (d.serviceTable) service.showServiceTable(d.serviceTable);
      if (d.salesMode !== undefined) analytics.toggleSample();
      if (d.salesDays) analytics.changeDays(d.salesDays);
      if (d.saleOrder) analytics.showTransaction(d.saleOrder);
      if (d.qr) tables.showQR(d.qr);
      if (d.print !== undefined) window.print();
      if (d.reset !== undefined) settings.confirmReset();
      if (d.task) await actions.runTask(button);
      if (d.export !== undefined) analytics.exportCSV();
    } catch (error) {
      notify(error.message, true);
    }
  });

}
