// Dipanggil di <head> sebelum layar digambar, supaya pilihan bahasa tidak berkedip.
// Untuk halaman yang punya dua URL, file ini hanya menyimpan pilihan; perpindahan
// ditangani app.js karena butuh peta rute.
(function () {
  var stored = null;
  try {
    stored = localStorage.getItem('pratikara-lang');
  } catch (e) {
    stored = null;
  }
  var lang = stored || 'id';
  document.documentElement.setAttribute('data-lang', lang);

  var neutral = document.documentElement.getAttribute('data-lang-mode') === 'neutral';
  if (!neutral) return;

  var map = {};
  try {
    var node = document.getElementById('lang-routes');
    if (node) map = JSON.parse(node.textContent)[lang] || {};
  } catch (e) {
    map = {};
  }

  // Tanpa ini, memilih English lalu mengklik menu akan mendarat di halaman Indonesia.
  function applyRoutes() {
    if (!Object.keys(map).length) return;
    var links = document.querySelectorAll('[data-route]');
    for (var i = 0; i < links.length; i += 1) {
      var key = links[i].getAttribute('data-route');
      if (map[key]) links[i].setAttribute('href', map[key]);
    }
  }

  function applyAll() {
    document.documentElement.setAttribute('data-lang', lang);
    applyRoutes();
    var select = document.querySelector('[data-lang-neutral]');
    if (select) select.value = lang;
  }

  document.addEventListener('DOMContentLoaded', function () {
    applyAll();

    var select = document.querySelector('[data-lang-neutral]');
    if (!select) return;

    select.addEventListener('change', function (event) {
      lang = event.currentTarget.value;
      try {
        localStorage.setItem('pratikara-lang', lang);
      } catch (e) {
        /* penyimpanan diblokir, pilihan tetap berlaku untuk halaman ini */
      }
      map = {};
      try {
        var node = document.getElementById('lang-routes');
        if (node) map = JSON.parse(node.textContent)[lang] || {};
      } catch (e) {
        map = {};
      }
      applyAll();
    });
  });
})();
