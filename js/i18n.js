/* English and Spanish for the Valley Fever Exposure Risk.

   Static text is written twice in the page, as <span data-l="en"> and <span data-l="es">, and CSS
   shows one set. Attributes (aria-label, placeholder, alt, title) carry their Spanish in
   data-es-<attribute>. Short SVG labels carry it in data-es and get their text swapped.
   Text built by the page's scripts goes through T(english, spanish).

   The choice comes from ?lang=es in the address, then from the last choice on this device, and
   is English otherwise. Changing it fires a "vf:lang" event so each part of the page can redraw. */
(function () {
  'use strict';
  var root = document.documentElement;
  var ATTRS = ['aria-label', 'placeholder', 'alt', 'title', 'content'];
  var TITLE = {
    en: 'Valley Fever Exposure Risk | Cal/OSHA (concept)',
    es: 'Riesgo de exposición a la fiebre del valle | Cal/OSHA (propuesta)'
  };

  function initial() {
    var l = null;
    try { l = new URLSearchParams(location.search).get('lang'); } catch (e) { /* old browser */ }
    if (l !== 'es' && l !== 'en') { try { l = localStorage.getItem('vfLang'); } catch (e) { l = null; } }
    return l === 'es' ? 'es' : 'en';
  }

  var I = window.VFI18N = { lang: initial() };
  window.T = function (en, es) { return I.lang === 'es' ? es : en; };

  /* Whole numbers from 0 to 9 are written as words, and 10 and up stay as figures. NW(n) gives the
     word in the current language; fem asks for the Spanish feminine "una" for 1. */
  var WORDS = { en: ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'],
               es: ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve'] };
  window.NW = function (n, fem) {
    if (n >= 0 && n < 10 && n === Math.floor(n)) return (I.lang === 'es' && n === 1 && fem) ? 'una' : WORDS[I.lang][n];
    return String(n);
  };

  function swapAttrs(l) {
    ATTRS.forEach(function (a) {
      document.querySelectorAll('[data-es-' + a + ']').forEach(function (el) {
        if (!el.hasAttribute('data-en-' + a)) el.setAttribute('data-en-' + a, el.getAttribute(a) || '');
        el.setAttribute(a, el.getAttribute('data-' + l + '-' + a));
      });
    });
    document.querySelectorAll('[data-es]').forEach(function (el) {
      if (!el.hasAttribute('data-en')) el.setAttribute('data-en', el.textContent);
      el.textContent = el.getAttribute('data-' + l);
    });
  }

  function apply(l, quiet) {
    I.lang = l;
    root.lang = l;
    root.classList.toggle('es', l === 'es');
    document.title = TITLE[l];
    swapAttrs(l);
    document.querySelectorAll('[data-setlang]').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-setlang') === l ? 'true' : 'false');
    });
    if (!quiet) {
      try { localStorage.setItem('vfLang', l); } catch (e) { /* private mode */ }
      try {
        var u = new URL(location.href);
        if (l === 'es') u.searchParams.set('lang', 'es'); else u.searchParams.delete('lang');
        history.replaceState(null, '', u.toString());
      } catch (e) { /* file:// or old browser */ }
      var ev;
      try { ev = new CustomEvent('vf:lang', { detail: l }); }
      catch (e) { ev = document.createEvent('CustomEvent'); ev.initCustomEvent('vf:lang', false, false, l); }
      document.dispatchEvent(ev);
    }
  }
  I.set = function (l) { if (l !== I.lang) apply(l); };

  document.addEventListener('DOMContentLoaded', function () {
    apply(I.lang, true);
    document.querySelectorAll('[data-setlang]').forEach(function (b) {
      b.addEventListener('click', function () { I.set(b.getAttribute('data-setlang')); });
    });
  });
})();
