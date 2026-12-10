/*!
 * i18n.js — KO/EN bilingual overlay, zero network requests. (i18n.template v3.0 런타임)
 *
 * 화면의 한국어 문자열을 그대로 키로 삼아 영어판으로 바꾼다. ?lang=en 링크·저장된 선택·
 * 브라우저 언어 순으로 언어를 정하고, 언어 바꿈 링크를 헤더에 끼워 넣는다.
 * 동적으로 그려지는 내용은 MutationObserver 로 다시 훑는다.
 */
(function () {
  'use strict';

  var DICT = __DICT__;
  var TITLE_EN = __TITLE_EN__;
  var META_EN = __META_EN__;

  var KO = /[\uac00-\ud7af]/;
  var LS_KEY = 'i18n-lang';
  var ATTRS = ['placeholder', 'aria-label', 'title', 'alt', 'aria-description'];
  var BOT = /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|embedly|pinterest|kakaotalk|telegrambot|whatsapp|discordbot/i;

  var script = document.currentScript || document.querySelector('script[src*="i18n.js"]');
  var ds = (script && script.dataset) || {};
  var slotSel = ds.slot || '';

  function paramLang() {
    try {
      var v = String(new URLSearchParams(location.search).get('lang') || '').toLowerCase();
      return v === 'en' || v === 'ko' ? v : '';
    } catch (e) { return ''; }
  }
  function storedLang() {
    try {
      var v = String(localStorage.getItem(LS_KEY) || '').toLowerCase();
      return v === 'en' || v === 'ko' ? v : '';
    } catch (e) { return ''; }
  }
  function remember(lang) {
    try { localStorage.setItem(LS_KEY, lang); } catch (e) { /* private mode */ }
  }
  function autoLang() {
    try {
      if (BOT.test(navigator.userAgent || '')) return 'ko';
      var tz = '';
      try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { tz = ''; }
      var nav = String(navigator.language || '').toLowerCase();
      if (tz === 'Asia/Seoul' || nav.indexOf('ko') === 0) return 'ko';
      return 'en';
    } catch (e) { return 'ko'; }
  }

  var q = paramLang();
  var lang = q || storedLang() || autoLang();
  if (q) remember(q);
  var isEN = lang === 'en';

  try {
    document.documentElement.lang = lang;
    document.documentElement.setAttribute('data-lang', lang);
  } catch (e) { /* noop */ }

  function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function lookup(s) {
    var k = norm(s);
    if (!k || !KO.test(k)) return null;
    return Object.prototype.hasOwnProperty.call(DICT, k) ? DICT[k] : null;
  }

  function applyAttrs(root) {
    var els = root.querySelectorAll('[placeholder],[aria-label],[title],[alt],[aria-description]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var tag = (el.tagName || '').toLowerCase();
      if (tag === 'script' || tag === 'style') continue;
      for (var j = 0; j < ATTRS.length; j++) {
        var a = ATTRS[j];
        var v = el.getAttribute(a);
        if (!v || !KO.test(v)) continue;
        var t = lookup(v);
        if (t != null) el.setAttribute(a, t);
      }
    }
  }

  function applyText(root) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var jobs = [];
    var n;
    while ((n = walker.nextNode())) {
      if (!n.nodeValue || !KO.test(n.nodeValue)) continue;
      var parent = (n.parentNode && n.parentNode.nodeName || '').toLowerCase();
      if (parent === 'script' || parent === 'style') continue;
      var t = lookup(n.nodeValue);
      if (t != null) jobs.push([n, t]);
    }
    for (var i = 0; i < jobs.length; i++) jobs[i][0].nodeValue = jobs[i][1];
  }

  function applyAll() {
    if (!document.body) return;
    applyText(document.body);
    applyAttrs(document.body);
    if (isEN) {
      if (document.title) document.title = TITLE_EN;
      Object.keys(META_EN).forEach(function (k) {
        var sel = 'meta[property="' + k + '"],meta[name="' + k + '"]';
        var el = document.querySelector(sel);
        if (el) el.setAttribute('content', META_EN[k]);
      });
    }
  }

  function buildSwitch() {
    var host = null;
    if (slotSel) {
      try { host = document.querySelector(slotSel); } catch (e) { host = null; }
    }
    var box = document.createElement('span');
    box.className = 'lang-switch';
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', isEN ? 'Language' : '언어');
    function hrefFor(l) {
      try {
        var u = new URL(location.href);
        u.searchParams.set('lang', l);
        return u.pathname + u.search;
      } catch (e) { return '?lang=' + l; }
    }
    box.innerHTML =
      '<a href="' + hrefFor('ko') + '" lang="ko" hreflang="ko" data-set="ko"' + (isEN ? '' : ' aria-current="true"') + '>KO</a>' +
      '<span class="ls-sep" aria-hidden="true">/</span>' +
      '<a href="' + hrefFor('en') + '" lang="en" hreflang="en" data-set="en"' + (isEN ? ' aria-current="true"' : '') + '>EN</a>';
    box.addEventListener('click', function (e) {
      var a = e.target;
      while (a && a !== box && !(a.getAttribute && a.getAttribute('data-set'))) a = a.parentNode;
      if (a && a !== box) remember(a.getAttribute('data-set'));
    });
    var css = '.lang-switch{display:inline-flex;align-items:center;gap:2px;margin-left:10px;font:700 12px/1 var(--mono,system-ui);letter-spacing:.04em}'
      + '.lang-switch a{display:inline-flex;align-items:center;justify-content:center;min-width:44px;min-height:44px;border-radius:999px;color:var(--muted,#44524d);text-decoration:none}'
      + '.lang-switch a[aria-current="true"]{background:var(--navy-soft,#dde8e1);color:var(--navy,#1f3b33)}'
      + '.lang-switch .ls-sep{color:var(--rule,#c8d2cb)}';
    var st = document.createElement('style');
    st.textContent = css;
    document.head.appendChild(st);
    if (host) host.appendChild(box); else document.body.appendChild(box);
  }

  function start() {
    if (isEN) applyAll();
    buildSwitch();
    if (!isEN) return;
    var pending = false;
    var obs = new MutationObserver(function () {
      if (pending) return;
      pending = true;
      setTimeout(function () { pending = false; applyAll(); }, 60);
    });
    obs.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
