import { t } from './i18n.js';

function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'text') node.textContent = v;
    else if (k === 'class') node.className = v;
    else node.setAttribute(k, v);
  }
  for (const child of children) node.append(child);
  return node;
}

export function renderRow(item, columns) {
  const tr = el('tr', { 'data-status': item.status ?? 'none' });
  for (const col of columns) {
    const td = el('td', col.class ? { class: col.class } : {});
    const value = col.value(item);
    if (col.html) td.append(value);
    else td.textContent = value ?? '';
    tr.append(td);
  }
  return tr;
}

export function statusNode(status) {
  return el('span', { class: 'status-word', text: t(`status.${status ?? 'none'}`) });
}

export function renderTable(tbody, items, columns) {
  const frag = document.createDocumentFragment();
  for (const item of items) frag.append(renderRow(item, columns));
  tbody.replaceChildren(frag);
}

export function setCount(node, shown, total) {
  if (node) node.textContent = t('dekripsi.hitung', { shown, total });
}

export { el };
