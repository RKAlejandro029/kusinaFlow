// Cart rendering and per-line notes; prices are quoted again by the server during checkout.
import { currency, esc } from '../shared/formatting.js';
import { ui } from '../i18n.js';

export function createCart(getContext) {
  function refreshCart() {
    const { cart, cartTotal } = getContext();

    const bar = document.querySelector('.cart-bar');
    if (!bar) return;
    bar.hidden = !cart.length;
    document.querySelector('.table-guest').classList.toggle('has-cart', Boolean(cart.length));
    const quantity = cart.reduce((sum, line) => sum + line.quantity, 0);
    bar.innerHTML = '<button class="button" data-guest="cart"><span data-copy="View cart">View cart</span> <span>' + quantity + (quantity === 1 ? ' item' : ' items') + ' · ' + currency(cartTotal()) + '</span></button>';
  }

  function showCart() {
    const { modal, cart, itemById, amount, cartTotal } = getContext();

    modal('Your cart', cart.length ? '<div class="cart-lines">' + cart.map((line, index) => {
      const item = itemById(line.id);
      return '<div class="cart-line"><div><strong>' + esc(item?.name || 'Unavailable item') + '</strong><small>' + esc(item?.options.filter(option => line.options.includes(option.id)).map(option => option.name).join(', ')) + (line.notes ? ' · ' + esc(line.notes) : '') + '</small><div class="actions"><button class="text-button" type="button" data-line-note="' + index + '" aria-label="Edit note for ' + esc(item?.name || 'item') + '">' + (line.notes ? ui('Edit note') : ui('Add note')) + '</button><button class="text-button" data-remove="' + index + '"><span data-copy="Remove">Remove</span></button></div></div><label><span data-copy="Qty">Qty</span><input type="number" min="1" max="20" value="' + line.quantity + '" data-qty="' + index + '" aria-label="Quantity for ' + esc(item?.name || 'item') + '"></label><strong>' + currency(item ? amount(item, line) : 0) + '</strong></div>';
    }).join('') + '</div><div class="line-total"><strong><span data-copy="Subtotal">Subtotal</span></strong><strong>' + currency(cartTotal()) + '</strong></div><button class="button" data-guest="checkout"><span data-copy="Review order">Review order</span></button>'
      : '<p class="empty"><span data-copy="Your cart is empty. Add something from the menu.">Your cart is empty. Add something from the menu.</span></p>');
  }

  function editLineNote(index) {
    const { cart, modal, itemById } = getContext();

    const line = cart[index];
    if (!line) return;
    modal('Item note', '<p>' + esc(itemById(line.id)?.name || 'Menu item') + '</p><form id="item-note" data-index="' + index
      + '"><label><span data-copy="Kitchen note">Kitchen note</span><textarea name="notes" maxlength="250" rows="3">' + esc(line.notes || '')
      + '</textarea></label><div class="actions"><button class="button"><span data-copy="Save note">Save note</span></button><button type="button" class="button light" data-guest="cart"><span data-copy="Back to cart">Back to cart</span></button></div></form>');
  }

  return { refreshCart, showCart, editLineNote };
}
