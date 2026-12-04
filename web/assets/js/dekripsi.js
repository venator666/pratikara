import { el, renderTable, setCount, statusNode } from './table.js';
import { t } from './i18n.js';

const PAGE_SIZE = 50;
const tbody = document.querySelector('[data-rows]');
const search = document.querySelector('[data-search]');
const countNode = document.querySelector('[data-count]');
const moreBtn = document.querySelector('[data-more]');
const emptyNode = document.querySelector('[data-empty]');

let all = [];
let filtered = [];
let shown = PAGE_SIZE;
let activeStatus = 'all';

const COLUMNS = [
  {
    class: 'family',
    value: (d) => {
      // Halaman keluarga hanya punya satu alamat untuk dua bahasa, bukan /en/decryptors/.
      // Bahasa dipilih di halaman itu sendiri lewat label dua bahasa.
      const link = el('a', { href: `/dekripsi/${d.familySlug}/` });
      link.textContent = d.family;
      return link;
    },
    html: true,
  },
  { class: 'ext', value: (d) => (d.extensions?.length ? d.extensions.join(' ') : t('dekripsi.tanpaEkstensi')) },
  { value: (d) => d.tool },
  { value: (d) => d.vendor },
  { value: (d) => statusNode(d.status ?? 'none'), html: true },
];


function matches(item, query) {
  if (!query) return true;
  const hay = [
    item.family,
    item.tool,
    item.vendor,
    ...(item.aliases ?? []),
    ...(item.extensions ?? []),
  ]
    .join(' ')
    .toLowerCase();
  return hay.includes(query);
}

function apply() {
  const query = (search?.value ?? '').trim().toLowerCase();
  filtered = all.filter(
    (item) => matches(item, query) && (activeStatus === 'all' || item.status === activeStatus),
  );
  shown = PAGE_SIZE;
  paint();
}

function paint() {
  const slice = filtered.slice(0, shown);
  renderTable(tbody, slice, COLUMNS);
  setCount(countNode, slice.length, filtered.length);

  const isEmpty = filtered.length === 0;
  emptyNode?.toggleAttribute('hidden', !isEmpty);
  if (isEmpty && search?.value) {
    emptyNode.querySelector('[data-empty-query]').textContent = search.value.trim();
  }
  moreBtn?.toggleAttribute('hidden', filtered.length <= shown);
}

search?.addEventListener('input', apply);

for (const chip of document.querySelectorAll('[data-status-filter]')) {
  chip.addEventListener('click', () => {
    activeStatus = chip.dataset.statusFilter;
    for (const other of document.querySelectorAll('[data-status-filter]')) {
      other.setAttribute('aria-pressed', String(other === chip));
    }
    apply();
  });
}

moreBtn?.addEventListener('click', () => {
  shown += PAGE_SIZE;
  paint();
});

const res = await fetch('/data/decryptors.json');
const data = await res.json();
all = data.items ?? [];

const initialQuery = new URLSearchParams(location.search).get('q');
if (initialQuery && search) {
  search.value = initialQuery;
}

apply();
