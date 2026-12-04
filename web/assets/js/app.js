import { t } from './i18n.js';

const html = document.documentElement;
const stored = localStorage.getItem('pratikara-theme');
if (stored === 'light' || stored === 'dark') {
  html.dataset.theme = stored;
} else if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
  html.dataset.theme = 'dark';
}

document.querySelector('[data-theme-toggle]')?.addEventListener('click', () => {
  const next = html.dataset.theme === 'dark' ? 'light' : 'dark';
  html.dataset.theme = next;
  localStorage.setItem('pratikara-theme', next);
});

const nav = document.querySelector('.site-nav');
const toggle = document.querySelector('[data-nav-toggle]');

function setNav(open) {
  if (!nav || !toggle) return;
  nav.dataset.open = String(open);
  toggle.setAttribute('aria-expanded', String(open));
}

toggle?.addEventListener('click', () => {
  setNav(nav.dataset.open !== 'true');
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && nav?.dataset.open === 'true') {
    setNav(false);
    toggle?.focus();
  }
});

document.querySelector('[data-lang-switch]')?.addEventListener('change', (e) => {
  try {
    localStorage.setItem('pratikara-lang', e.currentTarget.value.startsWith('/en') ? 'en' : 'id');
  } catch {
    /* penyimpanan diblokir, navigasi tetap jalan */
  }
  location.href = e.currentTarget.value;
});

// URL kini berbentuk /dekripsi/ dan /en/decryptors/, bukan lagi berkas .html.
function normalizePath(path) {
  const clean = path.split(/[?#]/)[0];
  return clean.endsWith('/') ? clean : `${clean}/`;
}

const here = normalizePath(location.pathname);
for (const link of document.querySelectorAll('.nav-list a')) {
  if (normalizePath(link.getAttribute('href') ?? '') === here) {
    link.setAttribute('aria-current', 'page');
  }
}

