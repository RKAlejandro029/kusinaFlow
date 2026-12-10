// Promotion list and menu references for the administrator.
import { esc } from '../../shared/formatting.js';

export function createPromotionsPage(getContext) {
  // List configured offers with readable menu-item references and validity data.
  // Edit controls route to the promotion editor; saves go through staff API rules
  // so quoted discounts use server configuration rather than browser calculations.
  function promotions() {
    const { toolbar, edit, table, data, menuItem } = getContext();
    return toolbar('Menu promotions', edit('promotion', '', 'Add promotion'))
      + table(['Promotion', 'Dish', 'Status', 'Action'], data.promotions.map(row => [esc(row.name), esc(menuItem(row.item)?.name), row.active ? 'Active' : 'Inactive', edit('promotion', row.id)]), 'No promotions have been added.');
  }
  return { promotions };
}
