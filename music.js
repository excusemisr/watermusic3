/* ============================================================
   watermusic · Evi music side panel
   Evi refuses to be framed (X-Frame-Options: SAMEORIGIN and
   frame-ancestors 'self'), so this panel uses the Evi partner API
   instead. It needs a publishable key (evi_pk_…) that Evi has
   registered for this site. The key stays in this browser.
   ============================================================ */
(function () {
    'use strict';
    var CONFIG_KEY = 'wm.config.v5';
    var LEGACY_KEY = 'wm.config.v3';
    var API = 'https://evi.wtf/partners/deceit/api/v1';

    var config = {};
    try { config = JSON.parse(localStorage.getItem(CONFIG_KEY) || localStorage.getItem(LEGACY_KEY) || '{}') || {}; } catch (e) { config = {}; }
    function saveConfig() { try { localStorage.setItem(CONFIG_KEY, JSON.stringify(config)); } catch (e) { } }

    var panel = document.createElement('aside');
    panel.className = 'wmm';
    panel.id = 'wmm';
    panel.setAttribute('aria-label', 'Music');
    panel.setAttribute('aria-hidden', 'true');
    panel.innerHTML =
        '<div class="wmm-head">' +
        '<b>Music</b><span class="wmm-state" id="wmmState">offline</span>' +
        '<button type="button" class="wmm-x" id="wmmClose" aria-label="Close music">&times;</button>' +
        '</div>' +
        '<div class="wmm-body" id="wmmBody"></div>';
    document.body.appendChild(panel);

    var audio = document.createElement('audio');
    audio.id = 'wmmAudio';
    audio.preload = 'none';
    document.body.appendChild(audio);

    var body = panel.querySelector('#wmmBody');
    var stateLabel = panel.querySelector('#wmmState');
    var eviKey = config.eviKey || '';
    var queue = [];
    var index = -1;

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
        });
    }
    function mmss(ms) {
        var s = Math.max(0, Math.round((ms || 0) / 1000));
        return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    }
    function setState(text) { stateLabel.textContent = text; }

    function open() {
        panel.classList.add('open');
        panel.setAttribute('aria-hidden', 'false');
        document.querySelectorAll('[data-music-toggle]').forEach(function (b) { b.classList.add('on'); b.setAttribute('aria-expanded', 'true'); });
        render();
    }
    function close() {
        panel.classList.remove('open');
        panel.setAttribute('aria-hidden', 'true');
        document.querySelectorAll('[data-music-toggle]').forEach(function (b) { b.classList.remove('on'); b.setAttribute('aria-expanded', 'false'); });
    }
    function toggle() { panel.classList.contains('open') ? close() : open(); }

    /* ---------- states ---------- */
    function render() {
        if (!eviKey) {
            setState('needs a key');
            body.innerHTML =
                '<p class="wmm-msg"><b>Evi cannot be put in a frame.</b> It sends <code>X-Frame-Options: SAMEORIGIN</code>, so the browser refuses to show evi.wtf inside this page. The panel uses the Evi music API instead.</p>' +
                '<div class="wmm-step"><i>1</i><span>Ask Evi for a <b>publishable</b> key (<code>evi_pk_…</code>) and tell them this site\’s address.</span></div>' +
                '<div class="wmm-step"><i>2</i><span>Paste the key here. It stays in this browser.</span></div>' +
                '<div class="wmm-keyrow"><input id="wmmKey" type="text" placeholder="evi_pk_…" spellcheck="false" autocomplete="off"><button id="wmmSave" type="button">Save</button></div>' +
                '<a class="wmm-link" href="https://evi.wtf/home" target="_blank" rel="noopener">Open Evi in a new tab</a>' +
                '<p class="wmm-credit">Signed in on its own tab, Evi keeps its own session. Nothing is created or logged in from here.</p>';
            panel.querySelector('#wmmSave').addEventListener('click', function () {
                var v = panel.querySelector('#wmmKey').value.trim();
                if (!/^evi_pk_/.test(v)) {
                    var input = panel.querySelector('#wmmKey');
                    input.style.borderColor = '#ff6b6b';
                    input.focus();
                    return;
                }
                eviKey = v;
                config.eviKey = v;
                saveConfig();
                render();
            });
            return;
        }
        setState(audio.paused ? 'ready' : 'playing');
        body.innerHTML =
            '<form class="wmm-find" id="wmmFind"><input id="wmmQuery" type="search" placeholder="Search a song or artist…" autocomplete="off"><button type="submit">Find</button></form>' +
            '<div id="wmmNow"></div>' +
            '<div class="wmm-res" id="wmmRes"></div>' +
            '<div class="wmm-line"><i id="wmmBar"></i></div>' +
            '<p class="wmm-credit">Catalogue and audio by <a class="wmm-link" href="https://evi.wtf" target="_blank" rel="noopener" style="display:inline">evi.wtf</a>. Stream links expire after a few minutes.</p>';
        panel.querySelector('#wmmFind').addEventListener('submit', function (e) {
            e.preventDefault();
            search(panel.querySelector('#wmmQuery').value.trim());
        });
        paintNow();
    }

    function search(q) {
        if (!q) return;
        var res = panel.querySelector('#wmmRes');
        res.innerHTML = '<p class="wmm-msg">Searching…</p>';
        fetch(API + '/search?q=' + encodeURIComponent(q.slice(0, 120)) + '&limit=12', {
            headers: { Authorization: 'Bearer ' + eviKey }
        }).then(function (r) { return r.json().then(function (b) { return { ok: r.ok, status: r.status, body: b }; }); })
            .then(function (out) {
                if (!out.ok) {
                    var code = (out.body && out.body.error && out.body.error.code) || ('http ' + out.status);
                    var hint = code === 'origin_not_allowed' || code === 'origin_required'
                        ? 'Evi has not registered this site\’s address. Ask them to add it.'
                        : code === 'invalid_api_key' || code === 'api_key_required'
                            ? 'That key is not valid. Paste a publishable key that starts with evi_pk_.'
                            : 'Evi said: ' + code + '.';
                    res.innerHTML = '<p class="wmm-msg">' + esc(hint) + '</p>';
                    return;
                }
                queue = (out.body.data && out.body.data.items) || [];
                if (!queue.length) { res.innerHTML = '<p class="wmm-msg">No tracks for that search.</p>'; return; }
                res.innerHTML = queue.map(function (t, i) {
                    return '<button type="button" data-track="' + i + '">' +
                        '<img src="' + esc(t.artwork && t.artwork.small) + '" alt="" loading="lazy">' +
                        '<span class="t"><b>' + esc(t.title) + '</b><span>' + esc(t.artist) + '</span></span>' +
                        '<span class="d">' + mmss(t.duration_ms) + '</span></button>';
                }).join('');
                res.querySelectorAll('[data-track]').forEach(function (b) {
                    b.addEventListener('click', function () { play(Number(b.getAttribute('data-track'))); });
                });
                play(0);
            })
            .catch(function () {
                res.innerHTML = '<p class="wmm-msg">No answer from Evi. Check the connection, or that the key is still live.</p>';
            });
    }

    function play(i) {
        var t = queue[i];
        if (!t || !t.audio || !t.audio.stream_url) return;
        index = i;
        audio.src = t.audio.stream_url;
        audio.play().then(function () { setState('playing'); paintNow(); })
            .catch(function () { setState('ready'); paintNow(); });
    }

    function paintNow() {
        var box = panel.querySelector('#wmmNow');
        if (!box) return;
        var t = queue[index];
        if (!t) { box.innerHTML = '<p class="wmm-msg">Search for a song to start.</p>'; return; }
        box.innerHTML = '<div class="wmm-now">' +
            '<img src="' + esc(t.artwork && t.artwork.small) + '" alt="">' +
            '<span class="n"><b>' + esc(t.title) + '</b><span>' + esc(t.artist) + '</span></span>' +
            '<button class="play" id="wmmPlay" type="button" aria-label="Play or pause">' +
            (audio.paused
                ? '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5l12 7-12 7z"/></svg>'
                : '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>') +
            '</button></div>';
        panel.querySelector('#wmmPlay').addEventListener('click', function () {
            if (audio.paused) audio.play(); else audio.pause();
        });
    }

    /* ---------- wiring ---------- */
    panel.querySelector('#wmmClose').addEventListener('click', close);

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

    audio.addEventListener('play', function () { setState('playing'); paintNow(); });
    audio.addEventListener('pause', function () { setState('ready'); paintNow(); });
    audio.addEventListener('timeupdate', function () {
        var bar = panel.querySelector('#wmmBar');
        if (!bar || !audio.duration) return;
        bar.style.width = ((audio.currentTime / audio.duration) * 100).toFixed(1) + '%';
    });
    audio.addEventListener('ended', function () {
        if (index + 1 < queue.length) play(index + 1); else { setState('ready'); paintNow(); }
    });
    audio.addEventListener('error', function () {
        if (!audio.src) return;
        setState('link expired');
        var res = panel.querySelector('#wmmRes');
        if (res) res.innerHTML = '<p class="wmm-msg">That stream link expired. Search again for a fresh one.</p>';
    });

    window.wmMusic = { open: open, close: close, toggle: toggle };
})();
