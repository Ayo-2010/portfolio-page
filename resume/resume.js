(function () {
  'use strict';

  var C = window.ResumeCore;
  var add = C.add;

  /* ---------- fallback (file:// or a failed request) ---------- */

  function fail() {
    var root = document.getElementById('resume');
    root.textContent = '';
    root.removeAttribute('aria-busy');

    add(root, 'h1', null, 'Abdullah Abdulwahab');
    add(root, 'p', { class: 'role' }, 'Front-end developer · aspiring full-stack · Nigeria');
    add(root, 'p', { class: 'fallback' },
      'This resume is assembled from the portfolio page, and browsers block a page on disk (file://) from reading another local file. Serve it over HTTP instead — it works on the live site and on localhost.');

    var back = add(root, 'p');
    add(back, 'a', { href: '../' }, 'Open the portfolio instead');
  }

  /* ---------- wire up ---------- */

  var printBtn = document.getElementById('printBtn');
  if (printBtn) {
    printBtn.addEventListener('click', function () { window.print(); });
  }

  if (typeof fetch !== 'function') {
    fail();
    return;
  }

  fetch('../index.html', { cache: 'no-store' })
    .then(function (response) {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return response.text();
    })
    .then(function (html) {
      var doc = new DOMParser().parseFromString(html, 'text/html');
      if (!doc.querySelector('.timeline-list')) throw new Error('Unexpected portfolio markup');
      C.render(document.getElementById('resume'), C.extract(doc));
    })
    .catch(fail);
})();
