/* ============================================================
   watermusic · music view
   evi.wtf refuses to be framed directly (X-Frame-Options SAMEORIGIN,
   frame-ancestors 'self'), and its /embed/ route only draws a small
   profile card. So the music view is full screen and runs the Opium
   tunnel: type evi.wtf there once and the real site opens inside it.
   The tunnel keeps its own storage, so the Evi sign-in survives a
   reload and every watermusic account on this browser.
   ============================================================ */
(function () {
    'use strict';
    var CONFIG_KEY = 'wm.config.v5';
    var LEGACY_KEY = 'wm.config.v3';

    /* the view runs proxy.html?embed=1 in its frame; do not build a second copy there */
    if (new URLSearchParams(location.search).get('embed') === '1') return;

    var config = {};
    try { config = JSON.parse(localStorage.getItem(CONFIG_KEY) || localStorage.getItem(LEGACY_KEY) || '{}') || {}; } catch (e) { config = {}; }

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
        '<span class="wmv-hint">Type <em>evi.wtf</em>, then sign in. Slow? Use Open in a tab.</span>' +
        '<a class="wmv-link" href="https://evi.wtf/home" target="_blank" rel="noopener">Open in a tab</a>' +
        '<button type="button" class="wmv-reload" id="wmvReload" aria-label="Reload the tunnel" title="Reload the tunnel">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/></svg>' +
        '</button>' +
        '<button type="button" class="wmv-x" id="wmvClose" aria-label="Close music" title="Close (Esc)">&times;</button>' +
        '</div>' +
        '<div class="wmv-frame"><iframe id="wmvFrame" title="Evi through the tunnel" allow="autoplay; clipboard-write; encrypted-media; fullscreen; microphone; camera"></iframe></div>';
    document.body.appendChild(view);

    var frame = view.querySelector('#wmvFrame');

    function open() {
        view.classList.add('open');
        view.setAttribute('aria-hidden', 'false');
        document.body.classList.add('wmv-lock');
        document.querySelectorAll('[data-music-toggle]').forEach(function (b) {
            b.classList.add('on');
            b.setAttribute('aria-expanded', 'true');
        });
        if (!frame.getAttribute('src')) frame.src = './proxy.html?embed=1';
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
    view.querySelector('#wmvReload').addEventListener('click', function () {
        if (frame.getAttribute('src')) frame.src = frame.getAttribute('src');
    });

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
