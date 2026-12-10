import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDemo } from '../server/demo.mjs';
import { demoPassword } from '../server/auth.mjs';
import * as shared from '../public/staff/shared.js';
import { createOrdersTicket } from '../public/staff/orders/ticket.js';
import { createKitchenIndex } from '../public/staff/kitchen/index.js';
import { createServiceRequests } from '../public/staff/service/requests.js';
import { createServiceTableMap } from '../public/staff/service/table-map.js';
import { createServiceTableDetails } from '../public/staff/service/table-details.js';
import { createServiceIndex } from '../public/staff/service/index.js';
import { createMenuIndex } from '../public/staff/menu/index.js';
import { createTablesIndex } from '../public/staff/tables/index.js';
import { createOverviewIndex } from '../public/staff/overview/index.js';
import { createTeamPage } from '../public/staff/team/index.js';
import { createPromotionsPage } from '../public/staff/promotions/index.js';
import { createPaymentsPage } from '../public/staff/payments/index.js';
import { createSettingsPage } from '../public/staff/settings/index.js';
import { createForms } from '../public/staff/forms.js';
import { renderSidebar } from '../public/staff/sidebar.js';

test('every extracted staff page and form renders against a real authorized API snapshot', async t => {
  const server = await createDemo({ path: ':memory:' });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const login = await fetch(origin + '/api/login', { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify({ slug: 'mesa-demo', email: 'admin@scanserve.demo', password: demoPassword }) });
  assert.equal(login.status, 200);
  const response = await fetch(origin + '/api/staff?slug=mesa-demo', { headers: { Cookie: login.headers.getSetCookie()[0].split(';')[0] } });
  assert.equal(response.status, 200);
  const data = await response.json();
  let modal;
  const context = { ...shared, data, active: 'Service', basePath: '/staff/mesa-demo', slug: 'mesa-demo', selectedMenu: 'default', kitchenStation: '',
    stationFor: line => line.prepStation || 'General', branch: id => data.branches.find(row => row.id === id)?.name || id,
    menuItem: id => data.menu.find(row => row.id === id), serviceDay: value => new Date(value).toISOString().slice(0, 10),
    serviceDate: new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', timeZone: 'Asia/Manila' }),
    serviceOrderLookupOpen: false, orderLookup: () => '<div id="lookup"></div>',
    openOrders: orders => orders.filter(row => !['completed','cancelled','rejected'].includes(row.status)),
    balanceDue: order => order.total, toolbar: (title, action = '') => '<h2>' + title + '</h2>' + action,
    dialog: { dataset: {} }, showModal: (title, html) => { modal = { title, html }; },
    form: (type, title, html, id) => { modal = { type, title, html, id }; }, notify: message => { modal = { message }; }
  };
  const getContext = () => context;
  for (const factory of [createOrdersTicket,createKitchenIndex,createServiceRequests,createServiceTableMap,createServiceTableDetails,createServiceIndex,createMenuIndex,createTablesIndex,createOverviewIndex,createTeamPage,createPromotionsPage,createPaymentsPage,createSettingsPage,createForms]) Object.assign(context, factory(getContext));
  for (const [name, expected] of [['kitchen','New orders'],['service','Today’s service'],['menu','Dishes'],['tables','Restaurant tables'],['overview','Business setup'],['team','Staff accounts'],['promotions','Menu promotions'],['payments','Payment records'],['settings','General system settings']]) {
    await t.test(name, () => assert.ok(context[name]().includes(expected), name));
  }
  await t.test('sidebar filters navigation by role', () => {
    const markup = role => renderSidebar({ data: { ...data, role }, allowed: shared.sections[role], isAdmin: role === 'admin', roleName: shared.roleNames[role], basePath: context.basePath });
    assert.match(markup('admin'), /data-staff-section="Settings"/);
    assert.doesNotMatch(markup('kitchen'), /data-staff-section="Settings"/);
    assert.doesNotMatch(markup('service'), /class="rail-toggle"/);
  });
  await t.test('table details expose clear-table separately from QR', () => {
    data.sessions.push({ table: 'demo-table-12' });
    context.showServiceTable('demo-table-12');
    assert.match(modal.html, /service-table-reset/);
    assert.match(modal.html, /service-table-qr/);
    assert.equal(context.dialog.dataset.serviceTable, 'demo-table-12');
  });
  await t.test('assistance claims respect ownership', () => {
    data.role = 'service';
    assert.match(context.assistanceActions({ id: 'help', assignment: 'available' }), /Claim request/);
    assert.doesNotMatch(context.assistanceActions({ id: 'help', assignment: 'claimed' }), /data-task=/);
    data.role = 'admin';
  });
  await t.test('ready order actions and ticket change with staff role', () => {
    const order = { ...data.orders[0], id: 'ready-test', status: 'ready', kitchenReleased: true, servingAssignment: 'available', history: [{ status: 'ready', at: new Date().toISOString() }] };
    assert.match(context.ticket(order), /Mark served/);
    context.active = 'Kitchen';
    assert.doesNotMatch(context.orderActions(order), /Mark served/);
    context.active = 'Service';
  });
  const fixtures = [
    ['table-ready','demo-table-12'],['flag-kitchen','order'],['resolve-kitchen','order'],['menu-item',''],['menu-item','sisig'],
    ['table',''],['table','demo-table-12'],['category',''],['menu',''],['branch',''],['branch','qc'],['employee',''],['promotion',''],['settings','']
  ];
  for (const [type,id] of fixtures) await t.test('form ' + type + (id ? ' edit' : ' new'), () => {
    modal = undefined;
    context.editForm(type,id);
    assert.ok(modal?.html?.length, type);
    assert.doesNotMatch(modal.html, /\[object Object\]/);
  });
});
