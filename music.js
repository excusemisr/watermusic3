/* ============================================================
   watermusic · music view
   Our own full-screen radio player. The stations are public
   radio feeds played straight into an <audio> element — no
   widget, no frame, no account. The station, volume, mute and
   "was playing" flag live in localStorage under wm.radio.v1.
   ============================================================ */
(function () {
    'use strict';

    var CONFIG_KEY = 'wm.config.v5';
    var LEGACY_KEY = 'wm.config.v3';
    var STORE_KEY = 'wm.radio.v1';

    var config = {};
    try { config = JSON.parse(localStorage.getItem(CONFIG_KEY) || localStorage.getItem(LEGACY_KEY) || '{}') || {}; } catch (e) { config = {}; }

    /* Every stream is a public HTTPS radio feed. Edit this list to change the player. */
    var STATIONS = [
        { id: 'groove-salad', name: 'Groove Salad', genre: 'Chill', blurb: 'Downtempo, ambient and mellow beats. SomaFM.', url: 'https://ice1.somafm.com/groovesalad-128-mp3', tint: '#7be0c8' },
        { id: 'lush', name: 'Lush', genre: 'Chill', blurb: 'Soft vocals over mellow electronic beds. SomaFM.', url: 'https://ice1.somafm.com/lush-128-mp3', tint: '#f39ac6' },
        { id: 'deep-space-one', name: 'Deep Space One', genre: 'Ambient', blurb: 'Slow, deep ambient for focus. SomaFM.', url: 'https://ice1.somafm.com/deepspaceone-128-mp3', tint: '#7fa2ff' },
        { id: 'fluid', name: 'Fluid', genre: 'Beats', blurb: 'Instrumental hip-hop and downtempo. SomaFM.', url: 'https://ice1.somafm.com/fluid-128-mp3', tint: '#ffb86b' },
        { id: 'beat-blender', name: 'Beat Blender', genre: 'Electronic', blurb: 'Late-night downtempo and house. SomaFM.', url: 'https://ice1.somafm.com/beatblender-128-mp3', tint: '#67c8ff' },
        { id: 'nightride', name: 'Nightride FM', genre: 'Synthwave', blurb: 'Outrun, retrowave and neon nights.', url: 'https://stream.nightride.fm/nightride.mp3', tint: '#ff6bd6' },
        { id: 'indie-pop-rocks', name: 'Indie Pop Rocks', genre: 'Indie', blurb: 'New and classic indie pop. SomaFM.', url: 'https://ice1.somafm.com/indiepop-128-mp3', tint: '#ff8f7a' },
        { id: 'underground-80s', name: 'Underground 80s', genre: '80s', blurb: 'New wave, post-punk and synthpop. SomaFM.', url: 'https://ice1.somafm.com/u80s-128-mp3', tint: '#b79cff' },
        { id: 'fip', name: 'FIP', genre: 'Eclectic', blurb: 'Jazz, rock, soul and more from Paris.', url: 'https://icecast.radiofrance.fr/fip-midfi.mp3', tint: '#ffd166' },
        { id: 'fip-jazz', name: 'FIP Jazz', genre: 'Jazz', blurb: 'Jazz across the decades.', url: 'https://icecast.radiofrance.fr/fipjazz-midfi.mp3', tint: '#62b6ff' },
        { id: 'fip-groove', name: 'FIP Groove', genre: 'Soul', blurb: 'Soul, funk and R&B grooves.', url: 'https://icecast.radiofrance.fr/fipgroove-midfi.mp3', tint: '#ffbe5c' },
        { id: 'radio-paradise', name: 'Radio Paradise', genre: 'Rock & mix', blurb: 'Hand-picked rock and electronic mix.', url: 'https://stream.radioparadise.com/mp3-128', tint: '#ff7e6b' }
    ];

    function readSaved() {
        var raw = null;
        try { raw = JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); } catch (e) { raw = null; }
        if (!raw || typeof raw !== 'object') raw = {};
        var index = 0;
        STATIONS.forEach(function (st, i) { if (st.id === raw.station) index = i; });
        var volume = typeof raw.volume === 'number' && isFinite(raw.volume) ? raw.volume : 0.7;
        volume = Math.min(1, Math.max(0, volume));
        return { station: index, volume: volume, muted: !!raw.muted, playing: !!raw.playing };
    }

    var saved = readSaved();
    var current = saved.station;
    var wantPlay = saved.playing;
    var status = 'paused';
    var timer = null;
    var mediaBound = false;

    var audio = new Audio();
    audio.preload = 'none';
    audio.volume = saved.volume;
    audio.muted = saved.muted;

    var ICON_PLAY = '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 8 5.2z"/></svg>';
    var ICON_PAUSE = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4.2" height="14" rx="1.2"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.2"/></svg>';
    var ICON_PREV = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 6.5v11L9.5 12z" fill="currentColor" stroke="none"/><path d="M5.5 6v12"/></svg>';
    var ICON_NEXT = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 6.5v11L14.5 12z" fill="currentColor" stroke="none"/><path d="M18.5 6v12"/></svg>';
    var ICON_VOL = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.4L12 18.2V5.8L7.4 9.5z" fill="currentColor" stroke="none"/><path d="M15.4 9.2a4 4 0 0 1 0 5.6"/><path d="M17.8 6.7a7.5 7.5 0 0 1 0 10.6"/></svg>';
    var ICON_MUTE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.4L12 18.2V5.8L7.4 9.5z" fill="currentColor" stroke="none"/><path d="M15.5 9.5l4.5 5M20 9.5l-4.5 5"/></svg>';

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
        '<span class="wmv-hint">Free public radio. Station and volume are saved on this device.</span>' +
        '<button type="button" class="wmv-x" id="wmvClose" aria-label="Close music" title="Close (Esc)">&times;</button>' +
        '</div>' +
        '<div class="wmv-stage">' +
        '<div class="wmv-wrap">' +
        '<div class="wmv-player">' +
        '<div class="wmv-head">' +
        '<div class="wmv-art" id="wmvArt" aria-hidden="true"></div>' +
        '<div class="wmv-meta">' +
        '<div class="wmv-kicker">' +
        '<span class="wmv-genre" id="wmvGenre"></span>' +
        '<span class="wmv-sep" aria-hidden="true">&middot;</span>' +
        '<span class="wmv-status" id="wmvStatus" data-state="paused" role="status" aria-live="polite"><i aria-hidden="true"></i><span id="wmvStatusText">Paused</span></span>' +
        '</div>' +
        '<h2 class="wmv-name" id="wmvName"></h2>' +
        '<p class="wmv-blurb" id="wmvBlurb"></p>' +
        '</div>' +
        '</div>' +
        '<div class="wmv-controls">' +
        '<div class="wmv-transport">' +
        '<button type="button" class="wmv-ic" id="wmvPrev" aria-label="Previous station" title="Previous station">' + ICON_PREV + '</button>' +
        '<button type="button" class="wmv-play" id="wmvPlay" aria-label="Play" title="Play">' + ICON_PLAY + '</button>' +
        '<button type="button" class="wmv-ic" id="wmvNext" aria-label="Next station" title="Next station">' + ICON_NEXT + '</button>' +
        '</div>' +
        '<div class="wmv-vol">' +
        '<button type="button" class="wmv-ic sm" id="wmvMute" aria-label="Mute" title="Mute">' + ICON_VOL + '</button>' +
        '<input type="range" id="wmvVol" min="0" max="100" step="1" value="70" aria-label="Volume">' +
        '<span class="wmv-volnum" id="wmvVolNum">70</span>' +
        '</div>' +
        '</div>' +
        '</div>' +
        '<div class="wmv-pick">' +
        '<div class="wmv-pick-head"><span>Stations</span><span class="wmv-count">' + STATIONS.length + ' streams</span></div>' +
        '<div class="wmv-list" id="wmvList" role="group" aria-label="Stations"></div>' +
        '</div>' +
        '<p class="wmv-foot">Streams play straight from each station&rsquo;s public feed. Nothing loads until you press play.</p>' +
        '</div>' +
        '</div>';
    document.body.appendChild(view);

    var el = {
        status: view.querySelector('#wmvStatus'),
        statusText: view.querySelector('#wmvStatusText'),
        art: view.querySelector('#wmvArt'),
        genre: view.querySelector('#wmvGenre'),
        name: view.querySelector('#wmvName'),
        blurb: view.querySelector('#wmvBlurb'),
        play: view.querySelector('#wmvPlay'),
        prev: view.querySelector('#wmvPrev'),
        next: view.querySelector('#wmvNext'),
        mute: view.querySelector('#wmvMute'),
        vol: view.querySelector('#wmvVol'),
        volNum: view.querySelector('#wmvVolNum'),
        list: view.querySelector('#wmvList')
    };

    STATIONS.forEach(function (st, i) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'wmv-st';
        b.setAttribute('data-station', String(i));
        b.setAttribute('aria-pressed', 'false');
        b.style.setProperty('--tint', st.tint);
        b.innerHTML = '<span class="wmv-st-top"><i class="wmv-st-dot" aria-hidden="true"></i><b class="wmv-st-name"></b><span class="wmv-st-genre"></span></span><span class="wmv-st-blurb"></span>';
        b.querySelector('.wmv-st-name').textContent = st.name;
        b.querySelector('.wmv-st-genre').textContent = st.genre;
        b.querySelector('.wmv-st-blurb').textContent = st.blurb;
        el.list.appendChild(b);
    });

    function save() {
        try {
            localStorage.setItem(STORE_KEY, JSON.stringify({
                station: STATIONS[current].id,
                volume: Math.round(saved.volume * 100) / 100,
                muted: !!audio.muted,
                playing: !!wantPlay
            }));
        } catch (e) { }
    }

    function setStatus(next, text) {
        status = next;
        var labels = { paused: 'Paused', connecting: 'Connecting…', playing: 'Playing', error: 'Stream unavailable' };
        var active = next === 'playing' || next === 'connecting';
        el.status.setAttribute('data-state', next);
        el.statusText.textContent = text || labels[next] || '';
        el.play.classList.toggle('is-on', active);
        el.play.setAttribute('aria-label', active ? 'Pause' : 'Play');
        el.play.title = active ? 'Pause' : 'Play';
        el.play.innerHTML = active ? ICON_PAUSE : ICON_PLAY;
        if ('mediaSession' in navigator) {
            try { navigator.mediaSession.playbackState = active ? 'playing' : 'paused'; } catch (e) { }
        }
    }

    function updateVolume() {
        var pct = Math.round(saved.volume * 100);
        el.vol.value = pct;
        el.vol.style.setProperty('--fill', pct + '%');
        el.volNum.textContent = pct;
        var off = audio.muted || saved.volume === 0;
        el.mute.classList.toggle('is-off', off);
        el.mute.innerHTML = off ? ICON_MUTE : ICON_VOL;
        el.mute.setAttribute('aria-label', audio.muted ? 'Unmute' : 'Mute');
        el.mute.title = audio.muted ? 'Unmute' : 'Mute';
    }

    function syncMedia() {
        if (!('mediaSession' in navigator)) return;
        var st = STATIONS[current];
        try {
            if (typeof MediaMetadata === 'function') {
                navigator.mediaSession.metadata = new MediaMetadata({ title: st.name, artist: 'watermusic radio', album: st.genre });
            }
            if (!mediaBound) {
                mediaBound = true;
                navigator.mediaSession.setActionHandler('play', function () { start(); });
                navigator.mediaSession.setActionHandler('pause', function () { stop(); });
                navigator.mediaSession.setActionHandler('nexttrack', function () { select(current + 1); });
                navigator.mediaSession.setActionHandler('previoustrack', function () { select(current - 1); });
            }
        } catch (e) { }
    }

    function render() {
        var st = STATIONS[current];
        view.style.setProperty('--wv-tint', st.tint);
        el.art.textContent = st.name.charAt(0);
        el.genre.textContent = st.genre;
        el.name.textContent = st.name;
        el.blurb.textContent = st.blurb;
        Array.prototype.forEach.call(el.list.children, function (b, i) {
            var on = i === current;
            b.classList.toggle('on', on);
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        updateVolume();
        syncMedia();
    }

    function clearWatch() {
        if (timer) { clearTimeout(timer); timer = null; }
    }

    function release() {
        clearWatch();
        try {
            audio.pause();
            audio.removeAttribute('src');
            audio.load();
        } catch (e) { }
    }

    function fail(message) {
        clearWatch();
        wantPlay = false;
        save();
        release();
        setStatus('error', message || 'Stream unavailable — try another');
    }

    function start() {
        var st = STATIONS[current];
        clearWatch();
        wantPlay = true;
        save();
        audio.src = st.url;
        setStatus('connecting');
        var p = null;
        try { p = audio.play(); } catch (e) { fail('This browser could not play the stream'); return; }
        if (p && typeof p.then === 'function') {
            p.then(null, function (err) {
                if (status !== 'connecting' || !wantPlay) return;
                if (err && err.name === 'NotAllowedError') {
                    clearWatch();
                    wantPlay = false;
                    save();
                    setStatus('paused', 'Press play to listen');
                }
            });
        }
        timer = setTimeout(function () {
            if (wantPlay && status === 'connecting') fail('No answer — try another station');
        }, 14000);
    }

    function stop() {
        clearWatch();
        wantPlay = false;
        save();
        release();
        setStatus('paused');
    }

    function select(index) {
        var next = ((index % STATIONS.length) + STATIONS.length) % STATIONS.length;
        if (next === current) {
            if (!wantPlay) start();
            return;
        }
        clearWatch();
        current = next;
        render();
        start();
    }

    audio.addEventListener('playing', function () {
        clearWatch();
        setStatus('playing');
    });
    audio.addEventListener('waiting', function () {
        if (wantPlay && status === 'playing') setStatus('connecting', 'Buffering…');
    });
    audio.addEventListener('stalled', function () {
        if (wantPlay && status === 'playing') setStatus('connecting', 'Buffering…');
    });
    audio.addEventListener('error', function () {
        if (!audio.getAttribute('src') || !wantPlay) return;
        fail();
    });

    function open() {
        view.classList.add('open');
        view.setAttribute('aria-hidden', 'false');
        document.body.classList.add('wmv-lock');
        document.querySelectorAll('[data-music-toggle]').forEach(function (b) {
            b.classList.add('on');
            b.setAttribute('aria-expanded', 'true');
        });
        render();
        if (wantPlay) start(); else setStatus('paused');
    }

    function close() {
        if (wantPlay) save();
        release();
        setStatus('paused');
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

    el.play.addEventListener('click', function () {
        if (wantPlay && (status === 'playing' || status === 'connecting')) stop();
        else start();
    });
    el.prev.addEventListener('click', function () { select(current - 1); });
    el.next.addEventListener('click', function () { select(current + 1); });
    el.mute.addEventListener('click', function () {
        audio.muted = !audio.muted;
        saved.muted = audio.muted;
        updateVolume();
        save();
    });
    el.vol.addEventListener('input', function () {
        saved.volume = Math.max(0, Math.min(1, Number(el.vol.value) / 100));
        audio.volume = saved.volume;
        if (saved.volume > 0 && audio.muted) {
            audio.muted = false;
            saved.muted = false;
        }
        updateVolume();
    });
    el.vol.addEventListener('change', save);
    el.list.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('.wmv-st') : null;
        if (!btn) return;
        select(Number(btn.getAttribute('data-station')));
    });

    document.addEventListener('click', function (e) {
        var trigger = e.target.closest ? e.target.closest('[data-music-toggle]') : null;
        if (!trigger) return;
        e.preventDefault();
        toggle();
    });

    document.addEventListener('keydown', function (e) {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        var active = document.activeElement;
        var tag = active ? active.tagName : '';
        var typing = active && (tag === 'TEXTAREA' || tag === 'SELECT' || active.isContentEditable || (tag === 'INPUT' && !/^(range|button|checkbox|radio)$/.test(active.type || '')));
        if (typing) return;
        if (config.panicKey && e.key.toLowerCase() === String(config.panicKey).toLowerCase()) return;
        if (e.key.toLowerCase() === 'm') { e.preventDefault(); toggle(); return; }
        if (e.key === 'Escape' && view.classList.contains('open')) { e.preventDefault(); close(); }
    });

    render();
    window.wmMusic = { open: open, close: close, toggle: toggle };
})();
