// Restaurant configuration summary; stored money and rate values are formatted for display.
import { esc, currency } from '../../shared/formatting.js';

export function createSettingsPage(getContext) {
  // Display current restaurant settings in readable units. The edit button opens
  // forms.js, whose submit path converts percentages to basis points before sending.
  // Reset controls open confirmation; loading this view never resets data.
  function settings() {
    const { toolbar, edit, data, slug, table } = getContext();
    return toolbar('General system settings', edit('settings', '', 'Edit settings'))
      + '<dl class="settings"><dt>Restaurant</dt><dd>' + esc(data.settings.name) + '</dd><dt>Tax</dt><dd>' + data.settings.taxBps / 100 + '%</dd><dt>Service charge</dt><dd>' + data.settings.serviceBps / 100
      + '%</dd><dt>Preparation target</dt><dd>' + data.settings.targetMinutes + ' minutes</dd><dt>Pay later edit period</dt><dd>' + (data.settings.orderEditGraceSeconds ?? 5) + ' seconds</dd></dl>'
      + '<section class="configuration-menu">' + toolbar('Menu item prices', '<a class="button light small" href="/staff/' + slug + '/menu">Manage menu</a>')
      + table(['Dish', 'Price', 'Action'], data.menu.map(item => [esc(item.name), currency(item.price), edit('menu-item', item.id, 'Edit dish')]), 'No dishes have been added.')
      + '</section>' + (data.demo ? toolbar('Demo data') + '<button class="button light" data-reset>Reset demo restaurant</button>' : '');
  }
  return { settings };
}
