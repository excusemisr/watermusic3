/* ============================================================
   watermusic · music view
   evi.wtf refuses to be framed (X-Frame-Options SAMEORIGIN,
   frame-ancestors 'self'). Only /embed/<profile> allows framing, and
   that draws a small player card. The tunnels are not a way round it:
   they are decoy study pages that redirect to clever.com, so the view
   does not load them. It shows the live Evi card and a button that
   opens the real site in a tab, signed out, where the visitor makes
   their own account and stays signed in.
   ============================================================ */
(function () {
    'use strict';
    var CONFIG_KEY = 'wm.config.v5';
    var LEGACY_KEY = 'wm.config.v3';

    /* the view runs proxy.html?embed=1 in its frame; do not build a second copy there */
    if (new URLSearchParams(location.search).get('embed') === '1') return;

    var config = {};
    try { config = JSON.parse(localStorage.getItem(CONFIG_KEY) || localStorage.getItem(LEGACY_KEY) || '{}') || {}; } catch (e) { config = {}; }

    var profile = (config.eviUser || 'evi').replace(/[^a-z0-9_.-]/gi, '') || 'evi';

    var view = document.createElement('section');
    view.className = 'wmv';
    view.id = 'wmv';
    view.setAttribute('role', 'dialog');
    view.setAttribute('aria-modal', 'true');
    view.setAttribute('aria-label', 'Music');
    view.setAttribute('aria-hidden', 'true');
    view.innerHTML =
        '<div class="wmv-bar">' +
        '<b>Music</b>' +
        '<span class="wmv-hint">Evi blocks frames. Open it in a tab — it stays signed in.</span>' +
        '<a class="wmv-open" href="https://evi.wtf/home" target="_blank" rel="noopener">Open Evi</a>' +
        '<button type="button" class="wmv-x" id="wmvClose" aria-label="Close music" title="Close (Esc)">&times;</button>' +
        '</div>' +
        '<div class="wmv-stage">' +
        '<iframe class="wmv-card" id="wmvCard" title="Evi player" src="https://evi.wtf/embed/' + profile + '" allow="autoplay; clipboard-write; encrypted-media; fullscreen; microphone; camera"></iframe>' +
        '<p class="wmv-note">Live from <b>evi.wtf</b>. The site opens signed out — make your own account there and it stays signed in.</p>' +
        '<a class="wmv-cta" href="https://evi.wtf/home" target="_blank" rel="noopener">Open Evi</a>' +
        '</div>';
    document.body.appendChild(view);

    function open() {
        view.classList.add('open');
        view.setAttribute('aria-hidden', 'false');
        document.body.classList.add('wmv-lock');
        document.querySelectorAll('[data-music-toggle]').forEach(function (b) {
            b.classList.add('on');
            b.setAttribute('aria-expanded', 'true');
        });
    }
    function close() {
        view.classList.remove('open');
        view.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('wmv-lock');
        document.querySelectorAll('[data-music-toggle]').forEach(function (b) {
            b.classList.remove('on');
            b.setAttribute('aria-expanded', 'false');
        });
    }
    function toggle() { view.classList.contains('open') ? close() : open(); }

    view.querySelector('#wmvClose').addEventListener('click', close);

    document.addEventListener('click', function (e) {
        var trigger = e.target.closest('[data-music-toggle]');
        if (!trigger) return;
        e.preventDefault();
        toggle();
    });

    document.addEventListener('keydown', function (e) {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        var el = document.activeElement;
        if (el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable)) return;
        if (config.panicKey && e.key.toLowerCase() === String(config.panicKey).toLowerCase()) return;
        if (e.key.toLowerCase() === 'm') { e.preventDefault(); toggle(); return; }
        if (e.key === 'Escape' && view.classList.contains('open')) close();
    });

    window.wmMusic = { open: open, close: close, toggle: toggle };
})();
