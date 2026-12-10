// Translated, escaped HTML helpers shared by staff screens and editors.
import { ui } from '../i18n.js';
import { esc } from '../app.js';

export const field = (name, title, value = '', attrs = '') =>
  '<label>' + ui(title) + '<input name="' + name + '" value="' + esc(value) + '" ' + attrs + '></label>';

export const area = (name, title, value = '') =>
  '<label>' + ui(title) + '<textarea name="' + name + '" rows="3">' + esc(value) + '</textarea></label>';

export const check = (name, title, enabled) =>
  '<label class="check"><input type="checkbox" name="' + name + '"' + (enabled ? ' checked' : '')
  + '>' + ui(title) + '</label>';

export const select = (name, title, options, chosen) =>
  '<label>' + ui(title) + '<select name="' + name + '" aria-label="' + esc(title) + '" required>'
  + options.map(([value, label]) =>
    '<option value="' + esc(value) + '"' + (value === chosen ? ' selected' : '') + '>' + esc(label)
    + '</option>').join('') + '</select></label>';

export const empty = copy => '<p class="empty">' + ui(copy) + '</p>';

export const edit = (type, id, title = 'Edit') =>
  '<button class="button light small" data-edit="' + type + '" data-id="' + esc(id) + '">'
  + ui(title) + '</button>';

export const command = (task, id, title, extra = '') =>
  '<button class="button light small" data-task="' + task + '" data-id="' + esc(id) + '" ' + extra
  + '>' + ui(title) + '</button>';

export function table(head, rows, fallback) {
  return rows.length
    ? '<div class="table-scroll"><table role="table"><thead role="rowgroup"><tr role="row">'
    + head.map(label => '<th scope="col" role="columnheader">' + ui(label) + '</th>')
      .join('') + '</tr></thead><tbody role="rowgroup">'
    + rows.map(cells => '<tr role="row">' + cells.map((cell, i) =>
      '<td role="cell"><span class="cell-label" aria-hidden="true">' + ui(head[i]) + '</span><div>'
      + cell + '</div></td>').join('') + '</tr>').join('') + '</tbody></table></div>'
    : empty(fallback);
}

export function toolbar(title, button = '') {
  return '<div class="section-head"><h2>' + ui(title) + '</h2>' + button + '</div>';
}
