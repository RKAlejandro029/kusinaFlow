import { api } from './app.js';
import { createStaffState } from './staff/state.js';
import { createStaffNavigation } from './staff/navigation.js';
import { createStaffRefresh } from './staff/refresh.js';
import { createDialogs } from './staff/dialogs.js';
import { createStaffForms } from './staff/forms.js';
import { createStaffActions } from './staff/actions.js';
import { bindStaffEvents } from './staff/events.js';
import { createOrderTickets } from './staff/order-ticket.js';
import { createOrders } from './staff/order.js';
import { createKitchen } from './staff/kitchen.js';
import { createService } from './staff/service.js';
import { createOverview } from './staff/overview.js';
import { createMenu, menuFromUrl } from './staff/menu.js';
import { createTables } from './staff/tables.js';
import { createAnalytics } from './staff/analytics.js';
import { createPeople } from './staff/people.js';
import { createPromotions } from './staff/promotions.js';
import { createPayments } from './staff/payments.js';
import { createSettings } from './staff/settings.js';

// app.js still loads this entry with import('./staff.js') for every staff route.
export async function staffPage(slug, view) {
  const state = createStaffState(await api('staff'));
  const branch = id => state.data.branches.find(row => row.id === id)?.name || id;
  const menuItem = id => state.data.menu.find(row => row.id === id);

  // Navigation creates the shell first. These callbacks run after wiring below.
  const navigation = createStaffNavigation(state, slug, view, {
    render,
    menuFromUrl: url => menuFromUrl(state.data, url),
    disconnectSales: () => analytics.disconnect(),
    updateStatus: () => updates.updateStatus()
  });
  const { basePath, navigateStaff, elements } = navigation;
  const { content, dialog, heading, soundButton, reportBranch } = elements;
  const { showModal, form } = createDialogs(dialog);
  const { ticket, orderActions } = createOrderTickets(state, { branch });

  const orders = createOrders(state, { content, branch, ticket });
  const kitchen = createKitchen(state, { ticket, content, soundButton, form, render });
  const service = createService(state, { branch, ticket, orderActions, dialog, showModal, form });
  const overview = createOverview(state, { slug, basePath, ticket });
  const menu = createMenu(state, { content, menuItem, form, render, navigateStaff, basePath });
  const tables = createTables(state, { slug, branch, serviceTableMap: service.serviceTableMap, showModal, form });
  const analytics = createAnalytics(state, { content, reportBranch, showModal });
  const people = createPeople(state, { form, showModal });
  const promotions = createPromotions(state, { menuItem, form });
  const payments = createPayments(state, { orderActions });
  const settings = createSettings(state, { slug, form, showModal });
  const screens = {
    Overview: overview, Kitchen: kitchen, Service: service, Menu: menu,
    Tables: tables, People: people, Promotions: promotions, Payments: payments,
    Settings: settings
  };

  function render() {
    if (state.denied) return navigation.renderDenied();
    // Orders keeps its focused filters mounted; Analytics manages its canvas.
    if (state.active === 'Orders') return orders.render();
    if (state.active === 'Analytics') return analytics.renderSales();
    content.innerHTML = screens[state.active].render();
  }

  const updates = createStaffRefresh(state, slug, elements, {
    render,
    updateStaffContext: navigation.updateStaffContext,
    playNewOrderSound: kitchen.playNewOrderSound
  });
  const { send } = updates;
  const actions = createStaffActions(state, {
    dialog, heading, showModal, send, showServiceTable: service.showServiceTable
  });
  const { editForm } = createStaffForms({
    dialog, heading, send, kitchen, service, menu, tables, people, promotions, settings
  });
  bindStaffEvents(state, slug, elements, {
    editForm, kitchen, service, menu, tables, settings, analytics, actions
  });

  navigation.updateHeading();
  render();
  updates.start();
}
