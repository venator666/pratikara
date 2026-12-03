const html = document.documentElement;
const stored = localStorage.getItem('waluya-theme');
if (stored === 'light' || stored === 'dark') {
  html.dataset.theme = stored;
} else if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
  html.dataset.theme = 'dark';
}

document.querySelector('[data-theme-toggle]')?.addEventListener('click', () => {
  const next = html.dataset.theme === 'dark' ? 'light' : 'dark';
  html.dataset.theme = next;
  localStorage.setItem('waluya-theme', next);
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

for (const link of document.querySelectorAll('.nav-list a')) {
  const here = location.pathname.replace(/\/$/, '/index.html');
  if (link.getAttribute('href') === here) {
    link.setAttribute('aria-current', 'page');
  }
}
