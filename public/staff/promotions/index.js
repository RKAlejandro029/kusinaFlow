// Promotion list and menu references for the administrator.
import { esc } from '../../shared/formatting.js';

export function createPromotionsPage(getContext) {
  function promotions() {
    const { toolbar, edit, table, data, menuItem } = getContext();
    return toolbar('Menu promotions', edit('promotion', '', 'Add promotion'))
      + table(['Promotion', 'Dish', 'Status', 'Action'], data.promotions.map(row => [esc(row.name), esc(menuItem(row.item)?.name), row.active ? 'Active' : 'Inactive', edit('promotion', row.id)]), 'No promotions have been added.');
  }
  return { promotions };
}
