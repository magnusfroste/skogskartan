/* Röst från Shipholm: färdiga MP3-filer i /ljud, med webbläsarens röst som reserv.
 *
 * ljud/lines.js fyller window.__ROST = { "exakt mening": "filnamn" }.
 * speak()-funktionen i appen frågar först __rost(text) och hoppar över
 * webbläsarens talsyntes när filen finns.
 *
 *   window.__rost(text)      -> true om en fil spelades
 *   window.__rost(text, true)  -> samma (nu finns kvar för gamla anrop)
 *   window.__rostStopp()      -> stoppar pågående fil och tömmer kön (barnet lämnar skärmen,
 *                                 en stopp- eller ljud av-knapp)
 *   window.__rostFinns(text)  -> true om texten har en fil
 *
 * Kö: ingen replik klipps någonsin av. Sägs något medan en replik hörs väntar
 * det tills repliken är slut; ett tryck medan något hörs blir näst på tur.
 * Högst 2 repliker väntar (den äldsta som väntar faller bort) och samma text
 * köas aldrig två gånger i rad. __rostStopp() stoppar och tömmer kön.
 */
(function () {
  var ROST = (window.__ROST = window.__ROST || {});
  var inne = null, senast = 0;

  var inneText = null, ko = [], koVakt = null, tryckNu = null, serie = 0, laddar = false;

  function stopp() {
    ko = [];
    serie++;
    laddar = false;
    inneText = null;
    if (inne) {
      try { inne.pause(); } catch (e) {}
      try { inne.currentTime = 0; } catch (e) {}
      inne = null;
    }
  }
  window.__rostStopp = stopp;
  window.__rostFinns = function (text) { return !!(text && ROST[text.trim()]); };

  function kolla(text) { return ROST[String(text).trim()]; }
  function spelar() { return laddar || !!(inne && !inne.paused && !inne.ended); }
  window.__rostTalar = function () { return spelar() || ko.length > 0; };
  /* sägs repliken inifrån ett tryck (eller en tangent) just nu? då: det trycket */
  function franTryck() {
    var e = window.event;
    return e && e.isTrusted && /^(pointer|mouse|touch|key|click|dblclick)/.test(e.type) ? e : null;
  }
  function nyckel(x) { return typeof x === 'string' ? x : '\u00a7' + x.sag; }
  function nasta() {
    if (!ko.length || spelar()) return;
    starta(ko.shift());
  }
  /* reserv om 'ended' aldrig kommer (nekad, fel, avbruten) */
  function vakta() {
    if (koVakt) return;
    koVakt = setInterval(function () {
      if (!ko.length) { clearInterval(koVakt); koVakt = null; return; }
      nasta();
    }, 300);
  }
  function klar(a) {
    if (inne !== a) return;
    inne = null;
    inneText = null;
    nasta();
  }
  function koa(x) {
    var sista = ko.length ? nyckel(ko[ko.length - 1]) : inneText;
    if (sista !== nyckel(x)) { ko.push(x); if (ko.length > 2) ko.shift(); }
    vakta();
  }

  function starta(x) {
    var id = kolla(x);
    if (!id) return false;
    try {
      var a = new Audio('ljud/' + id + '.mp3');
      a.preload = 'auto';
      a.addEventListener('ended', function () { klar(a); });
      a.addEventListener('error', function () { klar(a); });
      inne = a;
      inneText = x;
      var p = a.play();
      if (p && p.catch) p.catch(function () { klar(a); /* tyst: ljud kräver ett tryck först */ });
      return true;
    } catch (e) {
      return false;
    }
  }

  window.__rost = function (text, nu) {
    if (!text || !kolla(text)) return false;
    text = String(text);
    var e = franTryck();
    if (e && e !== tryckNu) {
      tryckNu = e;
      /* barnets tryck: inget spelas -> direkt (Safari kräver det inifrån trycket) */
      if (!spelar()) { ko = []; return starta(text); }
      /* något spelas: låt det tala klart, det senaste trycket väntar näst på tur */
      ko = (inneText === text) ? [] : [text];
      vakta();
      return true;
    }
    if (spelar() || ko.length) { koa(text); return true; }
    return starta(text);
  };

  /* Ett tryck på sidan låser upp ljudet i iOS/Safari: spela en tyst fil en gång. */
  function ljudStart() {
    try {
      var a = new Audio('ljud/' + (window.__ROST_TYST || Object.keys(ROST)[0] && ROST[Object.keys(ROST)[0]] || '') + '.mp3');
      a.volume = 0;
      var p = a.play();
      if (p && p.catch) p.catch(function () {});
      setTimeout(function () { try { a.pause(); } catch (e) {} }, 60);
    } catch (e) {}
    window.removeEventListener('pointerdown', ljudStart);
  }
  window.addEventListener('pointerdown', ljudStart, { once: true });
})();