/* Valley Fever Exposure Risk: pages.
   The site is one file split into four pages, each a <div class="page"> whose id is its link:
   #home, #kern-county-and-workers, #map-and-data and #about-the-data. This script shows one page
   at a time. A link to any section (#symptoms, #map, #checked and so on) opens the page that holds
   it and scrolls there, so the back button and shared links work. Without JavaScript every page
   shows, one after another, and ?view=all does the same on purpose. */
(function () {
  'use strict';
  var pages = [].slice.call(document.querySelectorAll('.page'));
  if (!pages.length) return;
  /* ?view=all shows every page in one long page, for printing or reviewing the whole site */
  if (/[?&]view=all\b/.test(location.search)) { document.documentElement.classList.add('allpages'); return; }
  var cur = null;
  var BASE = { en: 'Valley Fever Exposure Risk | Cal/OSHA (concept)', es: 'Riesgo de exposición a la fiebre del valle | Cal/OSHA (propuesta)' };

  function lang() { return window.VFI18N && VFI18N.lang === 'es' ? 'es' : 'en'; }
  function pageOf(el) {
    while (el && !(el.classList && el.classList.contains('page'))) el = el.parentNode;
    return el || null;
  }
  function setTitle() {
    var l = lang();
    document.title = (cur && cur !== pages[0] ? cur.getAttribute('data-t-' + l) + ' | ' : '') + BASE[l];
  }

  /* Show page p. target is the element the link pointed at (the page itself or a section in it).
     focus moves keyboard and screen reader focus to the new heading after a link is followed. */
  function show(p, target, focus) {
    p = p || pages[0];
    var changed = p !== cur;
    pages.forEach(function (q) { q.hidden = q !== p; });
    cur = p;
    document.querySelectorAll('.nav [data-page]').forEach(function (a) {
      var on = a.getAttribute('data-page') === p.id;
      a.classList.toggle('on', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    setTitle();
    /* charts on a page that was hidden were drawn at a default width, so redraw them */
    if (changed) {
      var ev;
      try { ev = new Event('resize'); } catch (e) { ev = document.createEvent('Event'); ev.initEvent('resize', false, false); }
      window.dispatchEvent(ev);
    }
    var section = target && target !== p ? target : null;
    if (section) section.scrollIntoView({ block: 'start' });
    else if (changed || target === p) window.scrollTo(0, 0);
    if (focus) {
      var h = section ? (section.matches('h1,h2,h3') ? section : section.querySelector('h1,h2') || section) : p.querySelector('h1') || p;
      if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1');
      try { h.focus({ preventScroll: true }); } catch (e) { h.focus(); }
    }
  }

  function route(focus) {
    var id = '';
    try { id = decodeURIComponent(location.hash.slice(1)); } catch (e) { id = location.hash.slice(1); }
    var el = id ? document.getElementById(id) : null;
    var p = el ? pageOf(el) : null;
    if (!p) { show(pages[0], null, false); return; }
    show(p, el, focus);
  }

  /* for scripts: open the page that holds this id and scroll to it */
  window.VFGo = function (id) {
    var el = document.getElementById(id);
    if (!el) return;
    if (location.hash !== '#' + id) {
      try { history.pushState(null, '', '#' + id); } catch (e) { /* file:// */ }
    }
    show(pageOf(el), el, true);
  };

  window.addEventListener('hashchange', function () { route(true); });
  document.addEventListener('vf:lang', setTitle);
  document.addEventListener('DOMContentLoaded', setTitle);   /* after js/i18n.js sets the base title */
  document.documentElement.classList.add('paged');
  route(false);
  /* the browser jumps to the page's own element after loading, which hides the site header;
     a link to a whole page should open at the top */
  window.addEventListener('load', function () {
    var el = document.getElementById(location.hash.slice(1));
    if (el && el.classList.contains('page')) window.scrollTo(0, 0);
  });
})();
