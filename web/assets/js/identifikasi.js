import { el } from './table.js';

const input = document.querySelector('[data-file]');
const resultPanel = document.querySelector('[data-result]');
const resultBody = document.querySelector('[data-result-body]');
const noMatch = document.querySelector('[data-no-match]');
const dropzone = document.querySelector('[data-dropzone]');

let index = null;

async function loadIndex() {
  if (index) return index;
  const [familiesRes, sigRes] = await Promise.all([
    fetch('/data/families.json'),
    fetch('/data/signatures.json'),
  ]);
  const families = await familiesRes.json();
  const signatures = await sigRes.json();
  index = { families: families.items ?? [], signatures: signatures.items ?? [] };
  return index;
}

function row(term, value) {
  const dt = el('dt', { text: term });
  const dd = el('dd');
  if (value instanceof Node) dd.append(value);
  else dd.textContent = value;
  return [dt, dd];
}

function extensionOf(name) {
  const parts = name.split('.');
  return parts.length > 1 ? `.${parts.at(-1).toLowerCase()}` : '';
}

function matchByExtension(ext, data) {
  if (!ext) return [];
  return data.signatures.filter(
    (s) => s.type === 'extension' && s.value.toLowerCase() === ext,
  );
}

function matchByNoteName(name, data) {
  const lower = name.toLowerCase();
  return data.signatures.filter(
    (s) => s.type === 'note_name' && lower.includes(s.value.toLowerCase()),
  );
}

function matchByMarker(text, data) {
  const lower = text.toLowerCase();
  return data.signatures.filter(
    (s) => s.type === 'marker' && lower.includes(s.value.toLowerCase()),
  );
}

function familyById(id, data) {
  return data.families.find((f) => f.id === id);
}

async function inspect(file) {
  const data = await loadIndex();
  const hits = [];
  const notes = [];

  const ext = extensionOf(file.name);
  const extHits = matchByExtension(ext, data);
  if (extHits.length) hits.push(...extHits);
  else if (ext) notes.push(`Ekstensi ${ext} belum ada di daftar tanda pengenal kami.`);

  const nameHits = matchByNoteName(file.name, data);
  if (nameHits.length) hits.push(...nameHits);

  if (file.size <= 4 * 1024 * 1024) {
    const head = new Uint8Array(await file.slice(0, 64).arrayBuffer());
    const asText = new TextDecoder('utf-8', { fatal: false }).decode(head);
    if (!/[\u0000-\u0008\u000e-\u001f]/.test(asText)) {
      const body = await file.slice(0, 4096).text();
      const markerHits = matchByMarker(body, data);
      if (markerHits.length) hits.push(...markerHits);
    }
  }

  render(file, ext, hits, notes, data);
}

function render(file, ext, hits, notes, data) {
  const uniqueFamilies = [...new Set(hits.map((h) => h.familyId))];
  const nodes = [];

  nodes.push(...row('Nama berkas', file.name));
  nodes.push(...row('Ukuran', `${file.size.toLocaleString('id-ID')} bita`));
  nodes.push(...row('Ekstensi', ext || 'tidak ada'));

  if (uniqueFamilies.length === 0) {
    resultPanel.hidden = true;
    noMatch.hidden = false;
    if (notes.length) {
      noMatch.querySelector('p').textContent = notes[0];
    }
    return;
  }

  noMatch.hidden = true;
  resultPanel.hidden = false;

  const list = el('ul');
  for (const id of uniqueFamilies) {
    const family = familyById(id, data);
    const li = el('li');
    if (family) {
      const link = el('a', { href: `/dekripsi.html?q=${encodeURIComponent(family.name)}` });
      link.textContent = family.name;
      li.append(link);
    } else {
      li.textContent = `${id} (belum ada di direktori)`;
    }
    list.append(li);
  }
  nodes.push(...row('Keluarga cocok', list));

  for (const note of notes) nodes.push(...row('Catatan', note));

  resultBody.replaceChildren(...nodes);
}

input?.addEventListener('change', () => {
  const file = input.files?.[0];
  if (file) inspect(file);
});

for (const type of ['dragenter', 'dragover']) {
  dropzone?.addEventListener(type, (e) => {
    e.preventDefault();
    dropzone.dataset.drag = 'true';
  });
}

for (const type of ['dragleave', 'drop']) {
  dropzone?.addEventListener(type, () => {
    dropzone.dataset.drag = 'false';
  });
}

dropzone?.addEventListener('drop', (e) => {
  e.preventDefault();
  const file = e.dataTransfer?.files?.[0];
  if (file) inspect(file);
});
