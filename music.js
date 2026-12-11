/* ============================================================
   watermusic · Evi music side panel
   evi.wtf itself refuses to be framed (X-Frame-Options SAMEORIGIN,
   frame-ancestors 'self'), but its embed route allows it:
   https://evi.wtf/embed/<profile> answers with frame-ancestors *.
   So the panel frames that, and the profile name is saved here.
   ============================================================ */
(function () {
    'use strict';
    var CONFIG_KEY = 'wm.config.v5';
    var LEGACY_KEY = 'wm.config.v3';

    var config = {};
    try { config = JSON.parse(localStorage.getItem(CONFIG_KEY) || localStorage.getItem(LEGACY_KEY) || '{}') || {}; } catch (e) { config = {}; }
    function saveConfig() { try { localStorage.setItem(CONFIG_KEY, JSON.stringify(config)); } catch (e) { } }

    function clean(name) { return String(name || '').replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 40); }
    var user = clean(config.eviUser) || 'evi';

    var panel = document.createElement('aside');
    panel.className = 'wmm';
    panel.id = 'wmm';
    panel.setAttribute('aria-label', 'Music');
    panel.setAttribute('aria-hidden', 'true');
    panel.innerHTML =
        '<div class="wmm-head">' +
        '<b>Music</b><span class="wmm-state" id="wmmState">Evi</span>' +
        '<a class="wmm-open" href="https://evi.wtf/home" target="_blank" rel="noopener">Open Evi</a>' +
        '<button type="button" class="wmm-x" id="wmmClose" aria-label="Close music">&times;</button>' +
        '</div>' +
        '<div class="wmm-frame"><iframe id="wmmFrame" title="Evi player" allow="autoplay; clipboard-write; encrypted-media; fullscreen"></iframe></div>' +
        '<form class="wmm-user" id="wmmUser">' +
        '<label for="wmmName">Evi profile</label>' +
        '<input id="wmmName" type="text" spellcheck="false" autocomplete="off" aria-label="Evi profile name">' +
        '<button type="submit">Load</button>' +
        '</form>';
    document.body.appendChild(panel);

    var frame = panel.querySelector('#wmmFrame');
    var nameInput = panel.querySelector('#wmmName');
    var stateLabel = panel.querySelector('#wmmState');

    function load() {
        frame.src = 'https://evi.wtf/embed/' + encodeURIComponent(user);
        nameInput.value = user;
        stateLabel.textContent = user;
    }

    function open() {
        panel.classList.add('open');
        panel.setAttribute('aria-hidden', 'false');
        document.querySelectorAll('[data-music-toggle]').forEach(function (b) {
            b.classList.add('on');
            b.setAttribute('aria-expanded', 'true');
        });
        if (!frame.getAttribute('src')) load();
    }
    function close() {
        panel.classList.remove('open');
        panel.setAttribute('aria-hidden', 'true');
        document.querySelectorAll('[data-music-toggle]').forEach(function (b) {
            b.classList.remove('on');
            b.setAttribute('aria-expanded', 'false');
        });
    }
    function toggle() { panel.classList.contains('open') ? close() : open(); }

    panel.querySelector('#wmmClose').addEventListener('click', close);

    panel.querySelector('#wmmUser').addEventListener('submit', function (e) {
        e.preventDefault();
        var next = clean(nameInput.value);
        if (!next) { nameInput.focus(); return; }
        user = next;
        config.eviUser = next;
        saveConfig();
        load();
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
        if (e.key === 'Escape' && panel.classList.contains('open')) close();
    });

    window.wmMusic = { open: open, close: close, toggle: toggle, load: load };
})();
