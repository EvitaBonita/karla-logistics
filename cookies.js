/* ==========================================================================
   Karla Logistic — cookie lišta + správa souhlasu (CZ / PL / EN)
   --------------------------------------------------------------------------
   • Měřicí a reklamní skripty se načtou AŽ po souhlasu návštěvníka.
   • Volba se ukládá do localStorage (klíč STORAGE_KEY) – nezbytné úložiště.
   • Google Consent Mode v2: výchozí stav "denied", po souhlasu "granted".
   • Lištu lze znovu otevřít odkazem s atributem [data-cookie-settings]
     nebo voláním window.KarlaCookies.open().

   NASTAVENÍ: doplňte ID nástrojů, které chcete používat. Prázdné = nepoužívá se.
   ========================================================================== */
(function () {
  'use strict';

  var CONFIG = {
    GA4_ID:        '',   // Google Analytics 4, např. 'G-XXXXXXXXXX'      → kategorie Analytické
    GOOGLE_ADS_ID: '',   // Google Ads (konverze), např. 'AW-XXXXXXXXX'   → kategorie Marketingové
    META_PIXEL_ID: '',   // Meta (Facebook) Pixel, např. '1234567890'     → kategorie Marketingové
  };

  // Zvyšte číslo, pokud přidáte nový nástroj – všem návštěvníkům se lišta zobrazí znovu.
  var CONSENT_VERSION = 1;
  var STORAGE_KEY = 'karla_cookie_consent';

  /* ── Texty ─────────────────────────────────────────────────────────── */
  var T = {
    cs: {
      title: 'Používáme cookies',
      text: 'Nezbytné cookies zajišťují fungování webu. S vaším souhlasem použijeme také analytické a marketingové cookies, které nám pomáhají měřit návštěvnost a zlepšovat naše kampaně. Souhlas můžete kdykoli změnit v patičce webu.',
      policy: 'Zásady ochrany osobních údajů',
      acceptAll: 'Přijmout vše',
      rejectAll: 'Odmítnout vše',
      settings: 'Nastavení',
      save: 'Uložit volby',
      settingsTitle: 'Nastavení cookies',
      close: 'Zavřít',
      alwaysOn: 'Vždy aktivní',
      tools: 'Nástroje',
      noTools: 'Momentálně nepoužíváme žádné nástroje této kategorie.',
      cats: {
        necessary: ['Nezbytné', 'Zajišťují základní funkce webu, např. uložení vaší volby cookies. Bez nich web nemůže správně fungovat.'],
        analytics: ['Analytické', 'Pomáhají nám pochopit, jak návštěvníci web používají (např. počet návštěv), abychom ho mohli zlepšovat.'],
        marketing: ['Marketingové', 'Slouží k zobrazování relevantní reklamy a měření účinnosti našich kampaní.'],
      },
    },
    pl: {
      title: 'Używamy plików cookies',
      text: 'Niezbędne pliki cookies zapewniają działanie strony. Za Państwa zgodą użyjemy również analitycznych i marketingowych plików cookies, które pomagają nam mierzyć ruch i ulepszać nasze kampanie. Zgodę można w każdej chwili zmienić w stopce strony.',
      policy: 'Polityka prywatności',
      acceptAll: 'Akceptuj wszystkie',
      rejectAll: 'Odrzuć wszystkie',
      settings: 'Ustawienia',
      save: 'Zapisz wybór',
      settingsTitle: 'Ustawienia cookies',
      close: 'Zamknij',
      alwaysOn: 'Zawsze aktywne',
      tools: 'Narzędzia',
      noTools: 'Obecnie nie używamy żadnych narzędzi z tej kategorii.',
      cats: {
        necessary: ['Niezbędne', 'Zapewniają podstawowe funkcje strony, np. zapamiętanie Państwa wyboru dotyczącego cookies. Bez nich strona nie może działać prawidłowo.'],
        analytics: ['Analityczne', 'Pomagają nam zrozumieć, w jaki sposób odwiedzający korzystają ze strony (np. liczba wizyt), abyśmy mogli ją ulepszać.'],
        marketing: ['Marketingowe', 'Służą do wyświetlania odpowiednich reklam i mierzenia skuteczności naszych kampanii.'],
      },
    },
    en: {
      title: 'We use cookies',
      text: 'Necessary cookies keep the website working. With your consent, we will also use analytics and marketing cookies that help us measure traffic and improve our campaigns. You can change your consent at any time in the website footer.',
      policy: 'Privacy Policy',
      acceptAll: 'Accept all',
      rejectAll: 'Reject all',
      settings: 'Settings',
      save: 'Save choices',
      settingsTitle: 'Cookie settings',
      close: 'Close',
      alwaysOn: 'Always active',
      tools: 'Tools',
      noTools: 'We currently do not use any tools in this category.',
      cats: {
        necessary: ['Necessary', 'Provide basic website functions, such as remembering your cookie choice. The website cannot work properly without them.'],
        analytics: ['Analytics', 'Help us understand how visitors use the website (e.g. number of visits) so that we can improve it.'],
        marketing: ['Marketing', 'Used to show relevant advertising and to measure the effectiveness of our campaigns.'],
      },
    },
  };
  var lang = (document.documentElement.lang || 'cs').slice(0, 2);
  var t = T[lang] || T.cs;

  var TOOLS = {
    necessary: [],
    analytics: CONFIG.GA4_ID ? ['Google Analytics'] : [],
    marketing: [].concat(CONFIG.GOOGLE_ADS_ID ? ['Google Ads'] : [], CONFIG.META_PIXEL_ID ? ['Meta Pixel'] : []),
  };

  /* ── Úložiště ──────────────────────────────────────────────────────── */
  function readConsent() {
    try {
      var c = JSON.parse(localStorage.getItem(STORAGE_KEY));
      return c && c.v === CONSENT_VERSION ? c : null;
    } catch (e) { return null; }
  }
  function writeConsent(analytics, marketing) {
    var c = { v: CONSENT_VERSION, analytics: !!analytics, marketing: !!marketing, ts: new Date().toISOString() };
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(c)); } catch (e) { /* soukromý režim apod. */ }
    return c;
  }

  /* ── Google Consent Mode v2 – výchozí stav: vše zamítnuto ─────────── */
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  gtag('consent', 'default', {
    ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
    analytics_storage: 'denied', functionality_storage: 'granted', security_storage: 'granted',
    wait_for_update: 500,
  });

  /* ── Načtení nástrojů po souhlasu ─────────────────────────────────── */
  var loaded = { gtag: false, meta: false };

  function loadScript(src) {
    var s = document.createElement('script');
    s.async = true; s.src = src;
    document.head.appendChild(s);
  }

  function apply(c) {
    gtag('consent', 'update', {
      analytics_storage:  c.analytics ? 'granted' : 'denied',
      ad_storage:         c.marketing ? 'granted' : 'denied',
      ad_user_data:       c.marketing ? 'granted' : 'denied',
      ad_personalization: c.marketing ? 'granted' : 'denied',
    });

    var useGA  = c.analytics && CONFIG.GA4_ID;
    var useAds = c.marketing && CONFIG.GOOGLE_ADS_ID;
    if ((useGA || useAds) && !loaded.gtag) {
      loaded.gtag = true;
      loadScript('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(CONFIG.GA4_ID || CONFIG.GOOGLE_ADS_ID));
      gtag('js', new Date());
    }
    if (useGA)  gtag('config', CONFIG.GA4_ID, { anonymize_ip: true });
    if (useAds) gtag('config', CONFIG.GOOGLE_ADS_ID);

    if (c.marketing && CONFIG.META_PIXEL_ID && !loaded.meta) {
      loaded.meta = true;
      /* Oficiální Meta Pixel snippet */
      !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
      n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
      n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
      t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
      document,'script','https://connect.facebook.net/en_US/fbevents.js');
      window.fbq('init', CONFIG.META_PIXEL_ID);
      window.fbq('track', 'PageView');
    }
    if (!c.marketing && loaded.meta && window.fbq) window.fbq('consent', 'revoke');
  }

  /* ── Styly (tokeny z docs/design-tokens.md) ───────────────────────── */
  var css = '' +
    '.kc-banner{position:fixed;left:0;right:0;bottom:0;z-index:60;background:#181818;color:#fff;border-top:1px solid rgba(255,255,255,.1);font-family:Inter,system-ui,sans-serif;box-shadow:0 -4px 24px rgba(0,0,0,.25)}' +
    '.kc-inner{max-width:72rem;margin:0 auto;padding:1.25rem 1rem;display:flex;flex-direction:column;gap:1rem}' +
    '@media(min-width:1024px){.kc-inner{flex-direction:row;align-items:center;justify-content:space-between;padding:1.25rem 2rem;gap:2rem}}' +
    '.kc-title{font-weight:700;font-size:1rem;margin:0 0 .35rem}' +
    '.kc-text{font-size:.875rem;line-height:1.6;color:rgba(255,255,255,.75);margin:0;max-width:46rem}' +
    '.kc-text a,.kc-desc a{color:#fff;text-decoration:underline}' +
    '.kc-actions{display:flex;flex-wrap:wrap;gap:.5rem;flex-shrink:0}' +
    '.kc-btn{font:600 .875rem/1 Inter,system-ui,sans-serif;padding:.8rem 1.25rem;border:1px solid transparent;border-radius:0;cursor:pointer;flex:1 1 auto;white-space:nowrap;transition:background-color .15s,border-color .15s}' +
    '.kc-primary{background:#E01020;color:#fff}.kc-primary:hover{background:#C00E1C}' +
    '.kc-secondary{background:transparent;color:#fff;border-color:rgba(255,255,255,.45)}.kc-secondary:hover{border-color:#fff;background:rgba(255,255,255,.08)}' +
    '.kc-btn:focus-visible,.kc-x:focus-visible,.kc-switch input:focus-visible+span{outline:2px solid #E01020;outline-offset:3px}' +
    '.kc-overlay{position:fixed;inset:0;z-index:70;background:rgba(24,24,24,.75);display:flex;align-items:center;justify-content:center;padding:1rem}' +
    '.kc-modal{background:#fff;color:#181818;width:100%;max-width:36rem;max-height:calc(100vh - 2rem);overflow:auto;font-family:Inter,system-ui,sans-serif}' +
    '.kc-head{display:flex;align-items:center;justify-content:space-between;padding:1.25rem 1.5rem;border-bottom:1px solid rgba(24,24,24,.1)}' +
    '.kc-head h2{font-size:1.25rem;font-weight:700;margin:0}' +
    '.kc-x{background:none;border:0;font-size:1.75rem;line-height:1;cursor:pointer;color:#505050;padding:.25rem .5rem}' +
    '.kc-cat{padding:1.1rem 1.5rem;border-bottom:1px solid rgba(24,24,24,.1)}' +
    '.kc-row{display:flex;align-items:center;justify-content:space-between;gap:1rem}' +
    '.kc-name{font-weight:600}' +
    '.kc-desc{font-size:.875rem;line-height:1.6;color:#505050;margin:.4rem 0 0}' +
    '.kc-tools{font-size:.75rem;color:#505050;margin:.4rem 0 0}' +
    '.kc-always{font-size:.75rem;font-weight:600;color:#505050;white-space:nowrap}' +
    '.kc-switch{position:relative;display:inline-block;width:2.75rem;height:1.5rem;flex-shrink:0}' +
    '.kc-switch input{position:absolute;opacity:0;width:100%;height:100%;margin:0;cursor:pointer;z-index:1}' +
    '.kc-switch span{position:absolute;inset:0;background:#505050;transition:background-color .15s}' +
    '.kc-switch span::after{content:"";position:absolute;top:.2rem;left:.2rem;width:1.1rem;height:1.1rem;background:#fff;transition:transform .15s}' +
    '.kc-switch input:checked+span{background:#E01020}.kc-switch input:checked+span::after{transform:translateX(1.25rem)}' +
    '.kc-foot{display:flex;flex-wrap:wrap;gap:.5rem;padding:1.25rem 1.5rem}' +
    '.kc-foot .kc-secondary{color:#181818;border-color:rgba(24,24,24,.45)}.kc-foot .kc-secondary:hover{border-color:#181818;background:#F5F5F5}' +
    '@media(prefers-reduced-motion:reduce){.kc-btn,.kc-switch span,.kc-switch span::after{transition:none}}';

  function el(tag, attrs, html) {
    var e = document.createElement(tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (html != null) e.innerHTML = html;
    return e;
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]; }); }

  var banner, overlay, lastFocus;

  function decide(analytics, marketing) {
    var c = writeConsent(analytics, marketing);
    apply(c);
    hideBanner();
    closeSettings();
  }

  /* ── Lišta ─────────────────────────────────────────────────────────── */
  function showBanner() {
    if (banner) return;
    banner = el('div', { class: 'kc-banner', role: 'region', 'aria-label': t.title, lang: lang });
    banner.innerHTML =
      '<div class="kc-inner">' +
        '<div><p class="kc-title">' + esc(t.title) + '</p>' +
        '<p class="kc-text">' + esc(t.text) + ' <a href="gdpr.html" target="_blank" rel="noopener">' + esc(t.policy) + '</a></p></div>' +
        '<div class="kc-actions">' +
          '<button type="button" class="kc-btn kc-secondary" data-kc="settings">' + esc(t.settings) + '</button>' +
          '<button type="button" class="kc-btn kc-secondary" data-kc="reject">' + esc(t.rejectAll) + '</button>' +
          '<button type="button" class="kc-btn kc-primary" data-kc="accept">' + esc(t.acceptAll) + '</button>' +
        '</div>' +
      '</div>';
    banner.addEventListener('click', function (e) {
      var a = e.target.getAttribute && e.target.getAttribute('data-kc');
      if (a === 'accept') decide(true, true);
      else if (a === 'reject') decide(false, false);
      else if (a === 'settings') openSettings();
    });
    document.body.appendChild(banner);
  }
  function hideBanner() { if (banner) { banner.remove(); banner = null; } }

  /* ── Detailní nastavení ────────────────────────────────────────────── */
  function catHTML(key, checked) {
    var c = t.cats[key];
    var control = key === 'necessary'
      ? '<span class="kc-always">' + esc(t.alwaysOn) + '</span>'
      : '<label class="kc-switch"><input type="checkbox" id="kc-' + key + '"' + (checked ? ' checked' : '') +
        ' aria-describedby="kc-' + key + '-desc"><span aria-hidden="true"></span></label>';
    var tools = key === 'necessary' ? '' :
      '<p class="kc-tools">' + esc(t.tools) + ': ' + esc(TOOLS[key].length ? TOOLS[key].join(', ') : t.noTools) + '</p>';
    return '<div class="kc-cat"><div class="kc-row">' +
      (key === 'necessary' ? '<span class="kc-name">' + esc(c[0]) + '</span>' : '<label class="kc-name" for="kc-' + key + '">' + esc(c[0]) + '</label>') +
      control + '</div><p class="kc-desc" id="kc-' + key + '-desc">' + esc(c[1]) + '</p>' + tools + '</div>';
  }

  function openSettings() {
    if (overlay) return;
    lastFocus = document.activeElement;
    var c = readConsent() || { analytics: false, marketing: false };
    overlay = el('div', { class: 'kc-overlay', lang: lang });
    overlay.innerHTML =
      '<div class="kc-modal" role="dialog" aria-modal="true" aria-labelledby="kc-title">' +
        '<div class="kc-head"><h2 id="kc-title">' + esc(t.settingsTitle) + '</h2>' +
        '<button type="button" class="kc-x" data-kc="close" aria-label="' + esc(t.close) + '">&times;</button></div>' +
        catHTML('necessary', true) + catHTML('analytics', c.analytics) + catHTML('marketing', c.marketing) +
        '<div class="kc-foot">' +
          '<button type="button" class="kc-btn kc-secondary" data-kc="reject">' + esc(t.rejectAll) + '</button>' +
          '<button type="button" class="kc-btn kc-secondary" data-kc="save">' + esc(t.save) + '</button>' +
          '<button type="button" class="kc-btn kc-primary" data-kc="accept">' + esc(t.acceptAll) + '</button>' +
        '</div>' +
      '</div>';
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) return closeSettings();
      var a = e.target.getAttribute && e.target.getAttribute('data-kc');
      if (a === 'close') closeSettings();
      else if (a === 'accept') decide(true, true);
      else if (a === 'reject') decide(false, false);
      else if (a === 'save') decide(document.getElementById('kc-analytics').checked, document.getElementById('kc-marketing').checked);
    });
    overlay.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') return closeSettings();
      if (e.key !== 'Tab') return;
      var f = overlay.querySelectorAll('button, input');
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    document.body.appendChild(overlay);
    overlay.querySelector('.kc-x').focus();
  }
  function closeSettings() {
    if (!overlay) return;
    overlay.remove(); overlay = null;
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
  }

  /* ── Start ─────────────────────────────────────────────────────────── */
  window.KarlaCookies = { open: openSettings, get: readConsent };

  function init() {
    var style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);

    document.addEventListener('click', function (e) {
      var link = e.target.closest && e.target.closest('[data-cookie-settings]');
      if (link) { e.preventDefault(); openSettings(); }
    });

    var c = readConsent();
    if (c) apply(c); else showBanner();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}());
