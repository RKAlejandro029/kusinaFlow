// Restaurant configuration, pricing links, and demo reset confirmation.
import { currency, esc } from '../app.js';
import { area, check, edit, field, table, toolbar } from './ui.js';

export function createSettings(state, { slug, form, showModal }) {
  function settings() {
    return toolbar('General system settings', edit('settings', '', 'Edit settings'))
      + '<dl class="settings"><dt>Restaurant</dt><dd>' + esc(state.data.settings.name)
      + '</dd><dt>Tax</dt><dd>' + state.data.settings.taxBps / 100 + '%</dd><dt>Service charge</dt><dd>'
      + state.data.settings.serviceBps / 100
      + '%</dd><dt>Preparation target</dt><dd>' + state.data.settings.targetMinutes + ' minutes</dd></dl>'
      + '<section class="configuration-menu">' + toolbar(
        'Menu item prices',
        '<a class="button light small" href="/staff/' + slug + '/menu">Manage menu</a>'
      )
      + table(
        ['Dish', 'Price', 'Action'],
        state.data.menu.map(item =>
          [esc(item.name), currency(item.price), edit('menu-item', item.id, 'Edit dish')]),
        'No dishes have been added.'
      )
      + '</section>' + (state.data.demo
        ? toolbar('Demo data') + '<button class="button light" data-reset>Reset demo restaurant</button>'
        : '');
  }

  function editForm(type) {
    if (type === 'settings') {
      const row = state.data.settings;
      form(
        type,
        'Edit restaurant',
        field('name', 'Restaurant name', row.name, 'required')
        + area('description', 'Guest menu description', row.description)
        + field('taxBps', 'Tax (%)', row.taxBps / 100, 'type="number" min="0" max="100" step="0.01" required')
        + field(
          'serviceBps',
          'Service charge (%)',
          row.serviceBps / 100,
          'type="number" min="0" max="100" step="0.01" required'
        )
        + field(
          'targetMinutes',
          'Preparation target (minutes)',
          row.targetMinutes,
          'type="number" min="1" max="240" required'
        )
        + check('payAfterEnabled', 'Allow Pay after with Service approval', row.payAfterEnabled)
        + check('assistanceEnabled', 'Allow digital assistance requests', row.assistanceEnabled)
      );
    }
  }

  function prepareInput(task, input, values) {
    if (task === 'settings') {
      input.taxBps = Math.round(Number(input.taxBps) * 100);
      input.serviceBps = Math.round(Number(input.serviceBps) * 100);
      input.targetMinutes = Number(input.targetMinutes);
      input.payAfterEnabled = values.has('payAfterEnabled');
      input.assistanceEnabled = values.has('assistanceEnabled');
    }
  }

  function confirmReset() {
    showModal(
      'Reset demo restaurant?',
      '<p>Orders, sessions, and menu changes for the demo restaurant will be cleared.</p><form data-form="reset"><button class="button">Reset demo data</button><p role="status" class="feedback"></p></form>'
    );
  }

  return { render: settings, editForm, prepareInput, confirmReset };
}
