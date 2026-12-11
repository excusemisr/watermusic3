/* ============================================================
   watermusic · app
   - single source of truth for config, catalog and the game viewer
   - game loading is cached (memory + Cache API) and prefetched on hover
   ============================================================ */
(function () {
    'use strict';

    /* ---------------- constants ---------------- */
    const ROOT = new URL('./', location.href).href;
    const COVER_URL = 'https://cdn.jsdelivr.net/gh/gnmathcopy/covers@main';
    // Game pages are real files on this server now: gamehosting/gnmath/<id>-fix*.html,
    // copied straight from github.com/gn-math/html. Nothing is fetched from a CDN,
    // nothing is rewritten into play.html, and each game runs on this origin, so the
    // saves the game writes stay put.
    const HTML_URL = ROOT + 'gamehosting/gnmath';
    // 3kh0 only supplies the extras gn-math has no page for (the trolling shelf);
    // those copies live on this site's own mirror and shard repos, never 3kh0.net.
    const KH0_INDEX = ROOT + 'data/3kh0.json';
    const KH0_LOCAL = ROOT + 'gamehosting/3kh0/';
    const SHARDS_URL = ROOT + 'data/shards.json';
    // The Clickteam FNAF builds are 2.6 GB in total — far more than this repo (or
    // GitHub Pages) can hold — so fnaf.html runs on this site and pulls the game
    // from a CDN. The tab stays on our own domain; nothing here gets bigger.
    const FNAF_LOADER = ROOT + 'fnaf.html?g=';
    const HD_FNAF = {
        '38': { g: '1' },
        '39': { g: '2' },
        '40': { g: '3' },
        '41': { g: '4' },
        '185': { g: 'sl', host: 'githack' },   // its resources are over jsDelivr's 20 MB cap
        '190': { g: 'w' },
        '191': { g: 'ps' },
        '192': { g: 'ucn' }
    };
    // the manifest ships with the site, so the shelf loads even with every CDN blocked
    const ZONES_URLS = [
        ROOT + 'data/zones.json?v=3',
        'https://cdn.jsdelivr.net/gh/gnmathcopy/assets@main/zones.json',
        'https://raw.githubusercontent.com/gnmathcopy/assets/main/zones.json'
    ];
    const LOCAL_BASE = ROOT + 'gamehosting/';
    const PLAY_URL = ROOT + 'play.html?id=';
    const SOUNDBOARD_URL = ROOT + 'soundboard/index.html';
    const CONFIG_KEY = 'wm.config.v5';
    const RISK_KEY = 'wm.risk.ok';
    const ZONES_CACHE_KEY = 'wm.zones.v3';
    const FAV_KEY = 'wm.favorites';
    const RECENT_KEY = 'wm.recent';
    const GAME_CACHE = 'wm-games-v1';
    const PAGE_SIZE = 60;

    /* ---------------- the shelf is a short list ----------------
       Only the ids below are let into the catalog. Everything else in the
       manifest is dropped, so this stays a hand-picked set of games people
       actually know instead of 500 random uploads. Add an id here to bring a
       game back (the number in a ?id=NN link); remove it to drop one. A game
       that is not listed is invisible everywhere — grid, search, palette,
       recents, featured.
       ---------------------------------------------------------------- */
    // taken off the shelf on 25 november, all slop: 212 (a second Cut the Rope),
    // 543 Jelly Drift, 544 Plinko, 571 Layers Roll, 572 Lazy Jumper,
    // 573 Man Runner 2048, 574 Pottery Master, 577 Steal Brainrot Online,
    // 197 Elastic Man, 257 Google Baseball, 515 PacMan (Horror). Add an id back
    // here to bring one back.
    const CATALOG_IDS = new Set([
        '1', '2', '3', '5', '7', '8', '11', '12', '24', '26', '38', '39',
        '40', '41', '44', '45', '46', '47', '48', '49', '50', '51', '52', '53',
        '54', '55', '56', '59', '60', '61', '62', '63', '64', '65', '67', '68',
        '69', '71', '72', '73', '74', '75', '76', '78', '79', '80', '81', '82',
        '83', '84', '85', '88', '89', '90', '91', '95', '96', '97', '98', '99',
        '100', '102', '103', '104', '105', '106', '107', '109', '110', '111', '112', '114',
        '119', '120', '124', '125', '126', '129', '130', '146', '151', '169', '170', '173',
        '174', '175', '176', '177', '178', '179', '180', '181', '182', '183', '297', '298',
        '299', '300', '301', '185', '186', '187', '190', '191', '192', '194', '195', '196',
        '199', '200', '201', '203', '205', '206', '213', '214', '215', '216',
        '217', '218', '219', '220', '221', '222', '223', '224', '225', '226', '227', '228',
        '229', '230', '231', '232', '233', '234', '235', '236', '237', '238', '239', '240',
        '241', '242', '243', '244', '245', '246', '247', '248', '249', '250', '251', '252',
        '259', '261', '262', '263', '264', '266', '267', '269', '270', '271', '272',
        '273', '276', '278', '279', '283', '287', '288', '289', '290', '291', '292', '293',
        '303', '304', '305', '309', '312', '313', '314', '316', '333', '334', '335', '336',
        '337', '338', '339', '340', '341', '342', '344', '345', '346', '350', '360', '361',
        '368', '369', '370', '427', '428', '430', '433', '435', '436', '438', '440', '444',
        '445', '446', '448', '449', '450', '451', '456', '457', '460', '461', '465', '466',
        '467', '468', '470', '471', '474', '481', '489', '490', '501', '505', '506', '507',
        '508', '512', '520', '524', '542', '547', '548', '549', '550',
        '554', '559', '569', '585', '883'
    ]);
    // work, but only when they get their own tab
    const FORCE_TAB_IDS = new Set(['264', '26', '44', '448', '883']);
    // what to show if recommended.html cannot be read (file:// or offline)
    const RECOMMENDED_FALLBACK = [
        { id: '179', name: 'Soundboard' },
        { id: '91', name: 'Gunspin' },
        { id: '569', name: 'Happy Wheels' },
        { id: '186', name: 'Ragdoll Archers' },
        { id: '44', name: 'Ragdoll Hit' },
        { id: '96', name: 'Moto X3M' },
        { id: '75', name: 'Bloons TD 5' },
        { id: '370', name: 'Smash Karts' },
        { id: '223', name: "Papa's Freezeria" },
        { id: '7', name: 'Jetpack Joyride' },
        { id: '12', name: 'Subway Surfers: San Francisco' },
        { id: '544', name: 'Plinko' },
        { id: '173', name: 'Drift Hunters' }
    ];

    const FONTS = {
        outfit: { label: 'Outfit', stack: "'Outfit', system-ui, -apple-system, 'Segoe UI', sans-serif" },
        grotesk: { label: 'Grotesk', stack: "'Space Grotesk', system-ui, -apple-system, sans-serif" },
        sora: { label: 'Sora', stack: "'Sora', system-ui, -apple-system, sans-serif" },
        mono: { label: 'Mono', stack: "'JetBrains Mono', ui-monospace, 'Cascadia Mono', monospace" }
    };
    const THUMBS = { square: '1/1', wide: '16/10', portrait: '4/5' };
    // one-click looks: theme + accent, so a preset changes the whole palette
    const THEME_BG = { midnight: '#08080b', amoled: '#000000', ocean: '#050d12', light: '#f3f3ef' };
    const THEME_PRESETS = [
        { key: 'lime', label: 'Midnight lime', theme: 'midnight', accent: '#d7ff3e' },
        { key: 'terminal', label: 'Terminal', theme: 'amoled', accent: '#39ff88' },
        { key: 'vapor', label: 'Vapor', theme: 'midnight', accent: '#ff6bd6' },
        { key: 'ember', label: 'Ember', theme: 'amoled', accent: '#ff7a3d' },
        { key: 'ice', label: 'Ice', theme: 'ocean', accent: '#4cc9f0' },
        { key: 'reef', label: 'Reef', theme: 'ocean', accent: '#00e0c6' },
        { key: 'grape', label: 'Grape', theme: 'midnight', accent: '#b388ff' },
        { key: 'paper', label: 'Daylight', theme: 'light', accent: '#ffcc00' }
    ];
    const DEFAULTS = {
        // appearance
        theme: 'midnight', accent: '#d7ff3e', font: 'grotesk',
        glass: true, blur: 16, blobs: false, stars: false, grain: true, motion: true,
        // layout
        columns: 4, thumb: 'square', labels: 'below', spacing: 'normal',
        // playback
        prefetch: true, cacheGames: true, external: 'tab', sort: 'name', riskEvery: true, openInTab: true,
        // privacy
        cloakPreset: 'none', cloakTitle: 'watermusic', cloakIcon: '',
        panicKey: '', panicUrl: 'about:blank', autoBlank: false
    };

    /* ---------------- tiny helpers ---------------- */
    const $ = (id) => document.getElementById(id);
    const el = (sel, root) => (root || document).querySelector(sel);
    function escapeHtml(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }
    function escapeReg(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
    function debounce(fn, ms) {
        let t; return function () { clearTimeout(t); const a = arguments; t = setTimeout(() => fn.apply(this, a), ms); };
    }
    function hexToRgb(hex) {
        hex = String(hex || '').replace('#', '');
        if (hex.length === 3) hex = hex.split('').map((c) => c + c).join('');
        if (!/^[0-9a-fA-F]{6}$/.test(hex)) return '215,255,62';
        const n = parseInt(hex, 16);
        return ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255);
    }
    function normalizeHex(hex) {
        hex = String(hex || '').trim().replace('#', '');
        if (/^[0-9a-fA-F]{3}$/.test(hex)) hex = hex.split('').map((c) => c + c).join('');
        return /^[0-9a-fA-F]{6}$/.test(hex) ? '#' + hex.toLowerCase() : '#d7ff3e';
    }
    function titleFromFolder(folder) {
        return String(folder)
            .replace(/[-_]+/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .replace(/\b\w/g, (c) => c.toUpperCase()) || folder;
    }
    function store(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { } requestSync(); }
    function read(key, fallback) {
        try { const v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; } catch (e) { return fallback; }
    }
    function toast(message) {
        const wrap = $('toastWrap'); if (!wrap) return;
        const t = document.createElement('div');
        t.className = 'toast';
        t.textContent = message;
        wrap.appendChild(t);
        setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 260); }, 2400);
    }

    /* ---------------- config ---------------- */
    // v5 changes the "warn me every time" default, so carry v4 appearance prefs over
    const storedConfig = read(CONFIG_KEY, null);
    const legacyConfig = storedConfig || read('wm.config.v4', null) || {};
    let config = Object.assign({}, DEFAULTS, legacyConfig);
    if (!storedConfig) {
        config.riskEvery = true;
        store(CONFIG_KEY, config);
    }
    if (config.glass === false && config.blur == null) config.blur = 0;

    function saveConfig() { store(CONFIG_KEY, config); flashSaved(); }
    let savedTimer;
    function flashSaved() {
        const pill = $('saveState'); if (!pill) return;
        pill.textContent = 'saving…';
        clearTimeout(savedTimer);
        savedTimer = setTimeout(() => { pill.textContent = 'saved'; }, 500);
    }

    function applyConfig() {
        const html = document.documentElement;
        const font = FONTS[config.font] || FONTS.outfit;
        html.dataset.theme = config.theme;
        html.dataset.labels = config.labels;
        html.dataset.spacing = config.spacing;
        html.dataset.glass = config.glass ? 'on' : 'off';
        html.dataset.bg = config.blobs ? 'glow' : 'plain';
        html.dataset.stars = config.stars ? 'on' : 'off';
        html.dataset.grain = config.grain ? 'on' : 'off';
        html.dataset.motion = config.motion ? 'full' : 'reduced';
        html.style.setProperty('--accent', config.accent);
        html.style.setProperty('--accent-rgb', hexToRgb(config.accent));
        html.style.setProperty('--blur', (config.glass ? config.blur : 0) + 'px');
        html.style.setProperty('--font', font.stack);
        html.style.setProperty('--thumb', THUMBS[config.thumb] || THUMBS.square);
        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.setAttribute('content', config.theme === 'light' ? '#e9edf6' : (config.theme === 'amoled' ? '#000000' : '#05060c'));
        layoutColumns();
    }

    function layoutColumns() {
        const w = window.innerWidth;
        let cols = Number(config.columns) || 4;
        if (w < 560) cols = 2;
        else if (w < 900) cols = Math.min(cols, 3);
        else if (w < 1240) cols = Math.min(cols, 4);
        document.documentElement.style.setProperty('--cols', cols);
        document.documentElement.style.setProperty('--gap', w < 560 ? '12px' : (config.spacing === 'compact' ? '11px' : '20px'));
    }

    /* ---------------- catalog ---------------- */
    let games = [];
    let kh0Slugs = new Map();   // our cdn id -> { slug, url }
    let kh0Extras = [];         // cards for games only 3kh0 hosts

    // the Trolling shelf: these belong there whatever they are called, so the key
    // wins over whatever CATEGORY_RULES guessed from the name
    const TROLLING_KEYS = new Set([
        'cdn:179',              // soundboard
        'cdn:507',              // the impossible quiz
        'local:freqgen',        // frequency generator
        '3kh0:fake-virus',
        '3kh0:edgenotfound',
        '3kh0:tv-static',
        '3kh0:bigredbutton',
        '3kh0:gimme-the-airpod',
        '3kh0:game-inside',
        '3kh0:there-is-no-game'
    ]);
    function applyTrolling(list) {
        list.forEach((g) => { if (TROLLING_KEYS.has(g.key)) g.category = 'trolling'; });
        return list;
    }
    let popularity = {};
    // the list from recommended.html — [{ id, name, why }], in display order
    let recommended = [];

    function recIndex(idStr) {
        return recommended.findIndex((r) => r.id === String(idStr));
    }

    /* recommended.html is the one place the list lives: the page shows it and
       this reads the same JSON out of it, so the strip, the pin order and the
       page can never drift apart. */
    async function loadRecommended() {
        try {
            const res = await fetch(ROOT + 'recommended.html', { cache: 'no-cache' });
            if (res.ok) {
                const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
                const node = doc.getElementById('recommended-data');
                const list = node ? JSON.parse(node.textContent) : null;
                if (Array.isArray(list) && list.length) {
                    return list
                        .filter((e) => e && (e.id || e.local))
                        .map((e) => ({ id: String(e.local || e.id), name: e.name || '', why: e.why || '' }));
                }
            }
        } catch (e) { /* file:// or offline — fall through to the built-in list */ }
        return RECOMMENDED_FALLBACK.map((e) => ({ id: e.id, name: e.name, why: '' }));
    }
    let favs = new Set(read(FAV_KEY, []));
    let recent = read(RECENT_KEY, []);
    const state = { query: '', category: 'all', starred: false, sort: config.sort || 'name' };
    let riskAccepted = read(RISK_KEY, false);
    let pendingRisk = null;
    let pendingPreload = null;
    let pendingInline = false;

    const CATEGORY_RULES = [
        { key: 'trolling', label: 'Trolling', words: ['troll', 'cat mario', 'rage game', 'rage quit', 'get trolled', 'prank', 'syobon', 'joke game'] },
        { key: 'horror', label: 'Horror', words: ['five nights', 'fnaf', 'freddy', 'granny', 'baldi', 'backrooms', 'bendy', 'ink machine', 'buckshot', 'cat home', 'neighbor', 'r.e.p.o', 'repo', 'slender', 'scary'] },
        { key: 'shooter', label: 'Shooter', words: ['shooter', 'shoot', 'gun', 'bazooka', 'doom', '1v1', 'superhot', 'hotline', 'snowbattle', 'blade ball', 'gunspin', 'johnny trigger', 'sniper', 'war'] },
        { key: 'racing', label: 'Racing', words: ['race', 'racing', 'drift', 'moto', 'hill climb', 'highway', 'turbo', 'drive', 'driven', 'offroad', 'snow rider', 'bike', 'truck'] },
        { key: 'sports', label: 'Sports', words: ['basket', 'football', 'soccer', 'tennis', 'retro bowl', 'pool', 'carrom', 'archery', 'golf', 'volley', 'cricket', 'darts', 'chess', 'boxing'] },
        { key: 'music', label: 'Music', words: ['funkin', 'fnf', 'magic tiles', 'dance of fire', 'osu', 'sprunki', 'piano', 'beat', 'rhythm', 'soundboard'] },
        { key: 'puzzle', label: 'Puzzle', words: ['2048', 'wordle', 'bloxorz', 'color', 'match', 'sort', 'cut the rope', 'candy', 'maze', 'draw', 'trivia', 'guess', 'tiles', 'coreball', 'slice', 'sudoku', 'mahjong'] },
        { key: 'strategy', label: 'Strategy', words: ['bloons', 'tower', 'papa', 'plants vs zombies', 'state.io', 'defense', 'lords', 'king', 'card', 'clash', 'chess'] },
        { key: 'platformer', label: 'Platformer', words: ['vex', 'tiny square', 'parkour', 'slope', 'tunnel', 'run', 'jump', 'stickman', 'helix', 'temple run', 'subway', 'ice dodo', 'stacky', 'flappy', 'geometry', 'hardest', 'fireboy', 'watergirl', 'bottle'] },
        { key: 'sandbox', label: 'Sandbox', words: ['minecraft', 'world box', 'melon', 'playground', 'sandbox', 'build', 'craft'] },
        { key: 'sim', label: 'Sim', words: ['bitlife', 'pou', 'cookie clicker', 'fishing', 'achievement', 'life', 'shop', 'city', 'duck life', 'idle'] },
        { key: 'action', label: 'Action', words: ['ragdoll', 'combat', 'duelist', 'battle', 'ninja', 'sword', 'fighting', 'gladi', 'attack', 'brawl', 'bouncy', 'crazy cattle'] },
        { key: 'multiplayer', label: 'Multiplayer', words: ['.io', '1v1', 'among', 'paper', 'random', 'party'] }
    ];

    function categorize(name) {
        const n = String(name || '').toLowerCase();
        for (const rule of CATEGORY_RULES) {
            if (rule.words.some((w) => n.includes(w))) return rule.key;
        }
        return 'other';
    }

    function normalizeCdn(z, index) {
        const raw = String(z.url || '');
        const soundboard = String(z.id) === '179' || /soundboard/i.test(z.name || '');
        // only a URL that is literally http(s) in the manifest points at another site;
        // {HTML_URL}/x.html entries are single-file games served by the CDN
        const external = /^https?:/i.test(raw);
        const resolved = raw.replace('{COVER_URL}', COVER_URL).replace('{HTML_URL}', HTML_URL);
        const idStr = String(z.id);
        const name = z.name || ('Game ' + z.id);
        const hidden = !CATALOG_IDS.has(idStr);
        const rec = recIndex(idStr);
        return {
            key: 'cdn:' + z.id,
            id: z.id,
            name: name,
            hidden: hidden,
            // recommended games float to the top of the grid, in list order
            pinned: rec >= 0,
            recRank: rec,
            forceTab: FORCE_TAB_IDS.has(idStr),
            cover: String(z.cover || '').replace('{COVER_URL}', COVER_URL).replace('{HTML_URL}', HTML_URL),
            // the soundboard ships with the site, so play our own copy instead of the manifest one
            url: soundboard ? SOUNDBOARD_URL : resolved,
            // every page in the manifest is a file on this server, so the viewer points
            // the frame straight at it: no fetch, no srcdoc, no play.html in between
            type: soundboard ? 'soundboard' : (external ? 'external' : 'hosted'),
            hostedBy: soundboard || external ? '' : 'watermusic',
            source: 'cdn',
            author: z.author || '',
            authorLink: z.authorLink || '',
            category: categorize(z.name),
            featured: index === 0
        };
    }

    function normalizeLocal(entry) {
        let folder, name, thumb, tags = [], author = '', file = '';
        if (typeof entry === 'string') {
            folder = entry.trim();
        } else if (entry && typeof entry === 'object') {
            folder = entry.folder || entry.slug || entry.dir || entry.id || entry.name;
            name = entry.title || entry.displayName || entry.label;
            thumb = entry.thumbnail || entry.thumb || entry.image || entry.photo;
            tags = Array.isArray(entry.tags) ? entry.tags : (entry.category ? [entry.category] : []);
            author = entry.author || '';
            file = entry.file || entry.entry || entry.page || '';
        }
        folder = String(folder || '').replace(/^\/+|\/+$/g, '');
        if (!folder || folder.indexOf('..') !== -1) return null;
        const base = LOCAL_BASE + folder + '/';
        // the page is index.html unless games.json names another file
        const page = String(file || 'index.html').replace(/^\.?\/+/, '');
        const game = {
            key: 'local:' + folder,
            id: folder,
            name: name || titleFromFolder(folder),
            cover: thumb ? (thumb.match(/^https?:/i) ? thumb : base + thumb.replace(/^\.?\//, '')) : base + 'photo.png',
            url: base + page,
            type: 'local',
            source: 'local',
            author: author,
            authorLink: '',
            category: tags.length ? categorize(tags.join(' ')) : categorize(folder),
            featured: false,
            tags: tags
        };
        return game;
    }

    // the manifest ships two entries with id 1 (Bowmasters + OvO); without this
    // they share one key and starring/opening one hits the other
    function dedupeKeys(list) {
        const seen = new Map();
        list.forEach((g) => {
            const n = seen.get(g.key) || 0;
            seen.set(g.key, n + 1);
            if (n) g.key = g.key + '-' + (n + 1);
        });
        return list;
    }

    function readZonesCache() {
        const cached = read(ZONES_CACHE_KEY, null);
        return cached && Array.isArray(cached.data) && cached.data.length ? cached.data : null;
    }

    async function fetchZones() {
        for (const url of ZONES_URLS) {
            try {
                const ctrl = new AbortController();
                const timer = setTimeout(() => ctrl.abort(), 12000);
                const res = await fetch(url, { signal: ctrl.signal });
                clearTimeout(timer);
                if (!res.ok) continue;
                const json = await res.json();
                if (Array.isArray(json) && json.length) return json;
            } catch (e) { /* try the next mirror */ }
        }
        return null;
    }

    async function fetchLocalGames() {
        const out = [];
        let list = null;
        const bust = '?v=' + Date.now();
        try {
            const res = await fetch(LOCAL_BASE + 'games.json' + bust, { cache: 'no-store' });
            if (res.ok) {
                const json = await res.json();
                if (Array.isArray(json)) list = json;
                else if (json && Array.isArray(json.games)) list = json.games;
            }
        } catch (e) { }
        if (!list) {
            try {
                const res = await fetch(LOCAL_BASE + 'games.txt' + bust, { cache: 'no-store' });
                if (res.ok) {
                    const text = await res.text();
                    list = text.split(/\r?\n/).map((s) => s.trim()).filter((s) => s && !s.startsWith('#'));
                }
            } catch (e) { }
        }
        if (!list) {
            // last resort: a plain directory listing (works on servers with autoindex on)
            try {
                const res = await fetch(LOCAL_BASE, { cache: 'no-store' });
                if (res.ok) {
                    const text = await res.text();
                    const doc = new DOMParser().parseFromString(text, 'text/html');
                    const found = [];
                    doc.querySelectorAll('a[href]').forEach((a) => {
                        const href = a.getAttribute('href') || '';
                        if (!/\/$/.test(href) || /^https?:/i.test(href) || href.startsWith('..') || href.startsWith('/')) return;
                        const folder = href.replace(/\/+$/, '');
                        if (/^[A-Za-z0-9._-]+$/.test(folder)) found.push(folder);
                    });
                    if (found.length) list = found;
                }
            } catch (e) { }
        }
        (list || []).forEach((entry) => {
            const game = normalizeLocal(entry);
            if (game) out.push(game);
        });
        return out;
    }

    /* ---------------- 3kh0's copies ---------------- */
    // Their builds are ordinary pages, mirrored onto this server by
    // scripts/mirror-3kh0.py, so these games skip play.html entirely.
    // The 1 GB mirror is split across five GitHub Pages repos, one folder each
    // (scripts/split-shards.py decides who holds what). On localhost the copy on
    // disk wins, so development never waits on a shard; `?shards=remote` forces
    // the hosted ones so a split can be tested before it is pushed.
    let shards = null;
    let shardsTried = false;

    async function fetchShards() {
        if (shardsTried) return shards;
        shardsTried = true;
        try {
            const res = await fetch(SHARDS_URL + '?v=' + Date.now(), { cache: 'no-store' });
            if (!res.ok) return (shards = null);
            const forced = new URLSearchParams(location.search).get('shards') === 'remote';
            if (!forced && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) return (shards = null);
            const json = await res.json();
            if (!json || !Array.isArray(json.repos) || !json.shards) return (shards = null);
            return (shards = json);
        } catch (e) { return (shards = null); }
    }

    // where one game lives: its own shard repo, or the local mirror
    function kh0Base(slug) {
        if (!shards) return KH0_LOCAL;
        const n = shards.shards[slug];
        const repo = n ? shards.repos[n - 1] : null;
        if (!repo) return KH0_LOCAL;
        return String(shards.origin).replace(/\/$/, '') + '/' + repo + '/' + String(shards.path || 'gamehosting/3kh0/');
    }

    // covers moved with their game, so they have to follow the same shard
    function kh0Cover(cover, slug) {
        if (!cover) return '';
        if (/^https?:/i.test(cover)) return cover;
        const rel = String(cover).replace(/^\.?\//, '');
        const prefix = 'gamehosting/3kh0/';
        if (rel.indexOf(prefix) === 0) return kh0Base(slug) + rel.slice(prefix.length);
        return ROOT + rel;
    }

    async function fetchKh0() {
        try {
            const res = await fetch(KH0_INDEX + '?v=' + Date.now(), { cache: 'no-store' });
            if (!res.ok) return null;
            const json = await res.json();
            await fetchShards();
            // the games are mirrored into gamehosting/3kh0/<slug>/ and its shard
            // repos, so nothing has to reach lite.3kh0.net, which school filters block
            const localBase = ROOT + String(json.base || 'gamehosting/3kh0/').replace(/^\.?\//, '');
            const list = Array.isArray(json.games) ? json.games : [];
            const extras = [];
            kh0Slugs = new Map();
            list.forEach((entry) => {
                const slug = String(entry.slug || '').replace(/[^\w.-]/g, '');
                if (!slug) return;
                const url = (shards ? kh0Base(slug) : localBase) + slug + '/index.html';
                (entry.replaces || []).forEach((id) => kh0Slugs.set(String(id), { slug: slug, url: url }));
                if (!entry.add) return;
                extras.push({
                    key: '3kh0:' + slug,
                    id: '3kh0:' + slug,
                    slug: slug,
                    name: entry.title || slug,
                    cover: kh0Cover(entry.cover, slug),
                    url: url,
                    type: 'hosted',
                    hostedBy: 'watermusic',
                    source: '3kh0',
                    author: 'watermusic',
                    authorLink: '',
                    category: categorize(entry.title || slug),
                    featured: false
                });
            });
            return extras;
        } catch (e) { return null; }
    }

    // nothing is swapped for a 3kh0 build any more: every game in the manifest now
    // opens our own copy of gn-math's page. Only the extras 3kh0 has and gn-math
    // doesn't (the trolling shelf) are still added, and from our own mirrors.
    function withKh0(list) {
        // FNAF comes from irv77's HTML5 builds, one folder per game
        list.forEach((game) => {
            if (game.source !== 'cdn') return;
            const fnaf = HD_FNAF[String(game.id)];
            if (!fnaf) return;
            game.url = FNAF_LOADER + fnaf.g + (fnaf.host ? '&h=' + fnaf.host : '');
            game.type = 'hosted';
            game.hostedBy = 'irv77';
        });
        const seenUrls = new Set();
        return list.concat(kh0Extras).filter((game) => {
            if (seenUrls.has(game.url)) return false;
            seenUrls.add(game.url);
            return true;
        });
    }

    async function fetchPopularity() {
        try {
            const res = await fetch('https://data.jsdelivr.com/v1/stats/packages/gh/gnmathcopy/html@main/files?period=year');
            if (!res.ok) return;
            const data = await res.json();
            const map = {};
            (Array.isArray(data) ? data : []).forEach((file) => {
                const m = String(file.name || '').match(/\/(\d+)\.html$/);
                if (m) map[m[1]] = (file.hits && file.hits.total) || 0;
            });
            popularity = map;
            if (state.sort === 'popular') render();
        } catch (e) { }
    }

    /* ---------------- rendering ---------------- */
    let filtered = [];
    let rendered = 0;
    const grid = $('grid');

    function visibleGames() {
        const q = state.query.trim().toLowerCase();
        return games.filter((g) => {
            if (state.starred && !favs.has(g.key)) return false;
            if (state.category !== 'all' && g.category !== state.category) return false;
            if (q) {
                const hay = (g.name + ' ' + (g.tags || []).join(' ') + ' ' + (g.author || '')).toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        }).sort((a, b) => {
            // the grid is one plain list now. Recommended games keep their own
            // strip above it instead of being pinned to the top of every sort.
            switch (state.sort) {
                case 'popular': return (popularity[b.id] || 0) - (popularity[a.id] || 0) || a.name.localeCompare(b.name);
                case 'id': return String(a.id).localeCompare(String(b.id), undefined, { numeric: true });
                case 'random': return Math.random() - 0.5;
                default: return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
            }
        });
    }

    function nameMarkup(name, query) {
        const safe = escapeHtml(name);
        if (!query) return safe;
        try {
            return safe.replace(new RegExp('(' + escapeReg(escapeHtml(query)) + ')', 'ig'), '<mark>$1</mark>');
        } catch (e) { return safe; }
    }

    // a card with no cover (or one that fails to load) shows its initials
    function initials(name) {
        const words = String(name || '?').trim().split(/\s+/).filter(Boolean);
        if (!words.length) return '?';
        return (words.length > 1 ? words[0].charAt(0) + words[1].charAt(0) : words[0].slice(0, 2)).toUpperCase();
    }

    function cardHTML(game, query, eager, index) {
        const fav = favs.has(game.key);
        const meta = game.author ? escapeHtml(game.author) : '';
        const name = escapeHtml(game.name);
        // the play button is a real <button> covering the tile, and the star is a
        // sibling button on top of it — a button inside a button is invalid and
        // screen readers cannot pick the star out of it
        return '' +
            '<article class="card' + (game.pinned ? ' pinned' : '') + '" data-key="' + escapeHtml(game.key) + '">' +
                '<button class="card-play" type="button" aria-label="Play ' + name + '"></button>' +
                '<div class="thumb-wrap">' +
                    '<span class="cover-fallback" aria-hidden="true">' + escapeHtml(initials(game.name)) + '</span>' +
                    '<img class="thumb" src="' + escapeHtml(game.cover) + '" alt="" ' + (eager ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"') + ' decoding="async">' +
                    (game.pinned ? '<span class="pin"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3.6l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.9z"/></svg>Recommended</span>' : '') +
                    '<button class="fav' + (fav ? ' on' : '') + '" data-fav="' + escapeHtml(game.key) + '" type="button" aria-label="Star ' + name + '" title="Star ' + name + '">' +
                        '<svg viewBox="0 0 24 24" fill="' + (fav ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M12 3.6l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.9z"/></svg>' +
                    '</button>' +
                    (game.forceTab ? '<span class="newtab" title="Opens in its own tab"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6"/><path d="M20 4l-8 8"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>New tab</span>' : '') +
                    '<span class="play-pop">Play</span>' +
                '</div>' +
                '<div class="info">' +
                    '<div class="name">' + nameMarkup(game.name, query) + '</div>' +
                    (meta ? '<div class="meta">' + meta + '</div>' : '') +
                '</div>' +
            '</article>';
    }

    function appendPage() {
        if (rendered >= filtered.length) { updateStatus(); return; }
        const next = filtered.slice(rendered, rendered + PAGE_SIZE);
        const html = next.map((g, i) => cardHTML(g, state.query, rendered + i < 8, rendered + i)).join('');
        grid.insertAdjacentHTML('beforeend', html);
        rendered += next.length;
        updateStatus();
    }

    function updateStatus() {
        const status = $('gridStatus');
        const total = filtered.length;
        $('allCount').textContent = total;
        // the starred view is a filter, not a separate page — say so, or the
        // heading reads "All games 1" and looks broken
        $('viewTitle').textContent = state.starred ? 'Starred' : 'Library';
        $('categoryNav').hidden = !!state.starred;
        if (!games.length) { status.innerHTML = ''; return; }
        if (!total) {
            status.innerHTML = '';
            return;
        }
        if (rendered < total) {
            status.innerHTML = '<span class="loading-dots"><i></i><i></i><i></i></span> showing ' + rendered + ' of ' + total;
        } else {
            status.innerHTML = total > PAGE_SIZE ? 'that\'s all ' + total + ' games' : '';
        }
    }

    function render() {
        filtered = visibleGames();
        rendered = 0;
        grid.innerHTML = '';
        if (!filtered.length) {
            let title = games.length ? 'No games match that' : 'Loading games…';
            let sub = games.length ? 'Try another search or category.' : 'Hang tight, fetching the library.';
            if (state.starred && !favs.size) {
                title = 'Nothing starred yet';
                sub = 'Tap the star on any tile and it shows up here.';
            }
            grid.innerHTML = '<div class="empty"><b>' + title + '</b>' + sub + '</div>';
            updateStatus();
            return;
        }
        appendPage();
        renderCategoryCounts();
    }

    function renderCategories() {
        const nav = $('categoryNav');
        const cats = [{ key: 'all', label: 'All' }].concat(CATEGORY_RULES.map((r) => ({ key: r.key, label: r.label })));
        nav.innerHTML = cats.map((c) => (
            '<button class="chip' + (state.category === c.key ? ' active' : '') + '" data-cat="' + c.key + '" type="button">' +
            c.label + '<span class="n" data-count="' + c.key + '"></span></button>'
        )).join('');
        renderCategoryCounts();
    }

    function renderCategoryCounts() {
        if (!games.length) return;
        const counts = { all: games.length };
        games.forEach((g) => { counts[g.category] = (counts[g.category] || 0) + 1; });
        document.querySelectorAll('[data-count]').forEach((node) => {
            const key = node.getAttribute('data-count');
            node.textContent = counts[key] ? counts[key] : '';
        });
    }

    function renderRecommended() {
        const section = $('recSection');
        const row = $('recRow');
        if (!section || !row) return;
        const items = recommended
            .map((r) => games.find((g) => String(g.id) === r.id))
            .filter(Boolean);
        if (!items.length) { section.hidden = true; row.innerHTML = ''; return; }
        section.hidden = false;
        row.innerHTML = items.map((g, i) => cardHTML(g, '', i < 6, i)).join('');
    }

    function renderRecent() {
        const section = $('recentSection');
        const row = $('recentRow');
        const items = recent.map((key) => games.find((g) => g.key === key)).filter(Boolean).slice(0, 12);
        if (!items.length) { section.hidden = true; row.innerHTML = ''; return; }
        section.hidden = false;
        row.innerHTML = items.map((g, i) => cardHTML(g, '', false, i)).join('');
    }

    function renderSpotlight() {
        const game = games.find((g) => g.recRank === 0) || games.find((g) => g.featured) || games[0];
        if (!game) return;
        $('spTitle').textContent = game.name;
        $('spSub').textContent = game.author ? 'by ' + game.author : 'straight from the shelf';
        $('spBg').style.backgroundImage = 'url("' + game.cover + '")';
        $('spotlight').dataset.key = game.key;
        // warm the featured cover so the hero never flashes empty
        const img = new Image();
        img.src = game.cover;
    }

    function updateStats() {
        const gamesNode = $('statGames');
        if (gamesNode) gamesNode.textContent = games.length;
        $('footCount').textContent = games.length;
        const mast = $('mastCount');
        if (mast) mast.textContent = games.length;
        const starred = $('statStarred');
        if (starred) starred.textContent = favs.size;
        document.querySelectorAll('[data-game-count]').forEach((n) => {
            n.textContent = games.length + ' games';
        });
        updateCacheStat();
    }

    async function updateCacheStat() {
        const node = $('statCached');
        if (!node) return;
        try {
            if (!('caches' in window)) { node.textContent = '—'; return; }
            const cache = await caches.open(GAME_CACHE);
            const keys = await cache.keys();
            node.textContent = keys.length;
        } catch (e) { node.textContent = '—'; }
    }

    /* ---------------- favorites / recent ---------------- */
    function toggleFav(key) {
        if (favs.has(key)) { favs.delete(key); toast('Removed from starred'); }
        else { favs.add(key); toast('Starred'); }
        store(FAV_KEY, Array.from(favs));
        document.querySelectorAll('[data-fav="' + CSS.escape(key) + '"]').forEach((btn) => {
            const on = favs.has(key);
            btn.classList.toggle('on', on);
            const path = btn.querySelector('svg');
            if (path) path.setAttribute('fill', on ? 'currentColor' : 'none');
        });
        if (currentGame && currentGame.key === key) updateFavButton();
        updateStats();
        if (state.starred) render();
    }

    function pushRecent(game) {
        if (game) addPlay(game);
        recent = [game.key].concat(recent.filter((k) => k !== game.key)).slice(0, 16);
        store(RECENT_KEY, recent);
        renderRecent();
    }

    /* ---------------- game loading ---------------- */
    const memCache = new Map();
    function memSet(key, html) {
        memCache.set(key, html);
        if (memCache.size > 8) memCache.delete(memCache.keys().next().value);
    }
    async function gameCache() {
        if (!config.cacheGames || !('caches' in window)) return null;
        try { return await caches.open(GAME_CACHE); } catch (e) { return null; }
    }

    const inflight = new Map();
    // relative paths inside a game page have to resolve from the CDN, not from
    // this site; pages that ship their own <base> already do
    function withBase(html) {
        if (!html || /<base[\s>]/i.test(html)) return html;
        const tag = '<base href="' + HTML_URL + '/">';
        if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, (m) => m + tag);
        if (/<html[^>]*>/i.test(html)) return html.replace(/<html[^>]*>/i, (m) => m + '<head>' + tag + '</head>');
        return tag + html;
    }

    async function fetchGameHTML(game, onProgress) {
        if (memCache.has(game.key)) { onProgress(1); return memCache.get(game.key); }
        // a hover-prefetch may already be downloading this game — share that request
        if (inflight.has(game.key)) return inflight.get(game.key);
        const task = downloadGameHTML(game, onProgress);
        inflight.set(game.key, task);
        try {
            return await task;
        } finally {
            if (inflight.get(game.key) === task) inflight.delete(game.key);
        }
    }

    async function downloadGameHTML(game, onProgress) {
        const cache = await gameCache();
        if (cache) {
            try {
                const hit = await cache.match(game.url);
                if (hit) {
                    const text = await hit.text();
                    memSet(game.key, text);
                    onProgress(1);
                    return text;
                }
            } catch (e) { }
        }
        const res = await fetch(game.url, { cache: 'default' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const total = Number(res.headers.get('content-length') || 0);
        let text;
        if (res.body && res.body.getReader && total > 0) {
            const reader = res.body.getReader();
            const chunks = [];
            let got = 0;
            for (; ;) {
                const step = await reader.read();
                if (step.done) break;
                chunks.push(step.value);
                got += step.value.length;
                onProgress(Math.min(0.98, got / total));
            }
            const merged = new Uint8Array(got);
            let off = 0;
            chunks.forEach((c) => { merged.set(c, off); off += c.length; });
            text = new TextDecoder('utf-8').decode(merged);
        } else {
            text = await res.text();
        }
        onProgress(1);
        memSet(game.key, text);
        if (cache) {
            try {
                cache.put(game.url, new Response(text, { headers: { 'content-type': 'text/html; charset=utf-8' } }))
                    .then(updateCacheStat)
                    .catch(() => { });
            } catch (e) { }
        }
        return text;
    }

    const prefetched = new Set();
    async function prefetch(game) {
        if (!config.prefetch || !game || game.type !== 'cdn' || prefetched.has(game.key)) return;
        prefetched.add(game.key);
        if (memCache.has(game.key)) return;
        const cache = await gameCache();
        if (cache) {
            try { if (await cache.match(game.url)) return; } catch (e) { }
        }
        fetchGameHTML(game, () => { }).catch(() => { prefetched.delete(game.key); });
    }

    /* ---------------- viewer ---------------- */
    let currentGame = null;
    let frame = $('vFrame');
    let frameArmed = false;
    let openToken = 0;
    let stallTimer = null;
    let slowTimer = null;
    const viewer = $('viewer');
    const loader = $('vLoader');

    function makeFrame() {
        const fresh = document.createElement('iframe');
        fresh.id = 'vFrame';
        fresh.title = 'Game';
        fresh.setAttribute('allow', 'autoplay; fullscreen; gamepad; clipboard-write; microphone; camera');
        fresh.setAttribute('allowfullscreen', '');
        fresh.addEventListener('load', () => { if (frameArmed) hideLoader(); });
        frame.replaceWith(fresh);
        frame = fresh;
        frameArmed = false;
    }

    let loaderGen = 0;
    function showLoader(game) {
        loaderGen++;
        loader.classList.remove('hide');
        loader.classList.add('show');
        $('loaderTitle').textContent = 'Loading ' + (game ? game.name : 'game') + '…';
        $('loaderSub').textContent = 'Reaching the game server.';
        $('loaderBar').style.width = '6%';
        $('loaderActions').innerHTML = '';
        clearTimeout(slowTimer);
        slowTimer = setTimeout(() => {
            $('loaderSub').textContent = 'Still going — slow connection? You can pop it out in a new tab.';
            $('loaderActions').innerHTML =
                '<button class="v-btn" data-loader="pop" type="button">Open in new tab</button>' +
                '<button class="v-btn" data-loader="cancel" type="button">Cancel</button>';
        }, 7000);
    }

    function hideLoader() {
        clearTimeout(slowTimer);
        clearTimeout(stallTimer);
        $('loaderBar').style.width = '100%';
        loader.classList.add('hide');
        const gen = ++loaderGen;
        setTimeout(() => {
            // only dismiss the overlay if no newer game started in the meantime
            if (gen === loaderGen && loader.classList.contains('hide')) {
                loader.classList.remove('show', 'hide');
            }
        }, 380);
    }

    function loaderError(message) {
        clearTimeout(slowTimer);
        $('loaderTitle').textContent = 'Could not load that game';
        $('loaderSub').textContent = message;
        $('loaderBar').style.width = '0%';
        $('loaderActions').innerHTML =
            '<button class="v-btn" data-loader="retry" type="button">Try again</button>' +
            '<button class="v-btn" data-loader="pop" type="button">Open in new tab</button>' +
            '<button class="v-btn" data-loader="cancel" type="button">Close</button>';
    }

    function updateFavButton() {
        const on = currentGame ? favs.has(currentGame.key) : false;
        $('vFav').classList.toggle('on', on);
        const svg = $('vFav').querySelector('svg');
        if (svg) svg.setAttribute('fill', on ? 'currentColor' : 'none');
        const label = $('vFav').querySelector('span');
        if (label) label.textContent = on ? 'Starred' : 'Star';
    }

    function setUrlHash() {
        if (!currentGame) return;
        const before = location.href;
        const url = new URL(location.href);
        url.searchParams.delete('id');
        url.searchParams.delete('local');
        url.searchParams.delete('g');
        if (currentGame.source === 'local') url.searchParams.set('local', currentGame.id);
        else if (currentGame.source === '3kh0') url.searchParams.set('g', currentGame.slug);
        else if (/^\d+$/.test(String(currentGame.id))) url.searchParams.set('id', currentGame.id);
        if (url.toString() === before) return;
        history.pushState({ game: currentGame.key }, '', url.toString());
    }

    function clearUrlHash() {
        const url = new URL(location.href);
        url.searchParams.delete('id');
        url.searchParams.delete('local');
        url.searchParams.delete('g');
        history.replaceState({}, '', url.toString());
    }

    function needsRisk(game) {
        // games served from this site never trigger the notice
        if (!game || game.type === 'local' || game.type === 'soundboard') return false;
        if (game.type === 'hosted' && game.hostedBy === 'watermusic') return false;
        if (config.riskEvery) return true;
        return !riskAccepted;
    }

    let riskCooldown = null;

    function showRisk(game, preloaded, inline) {
        pendingRisk = game;
        pendingPreload = preloaded || null;
        pendingInline = !!inline;
        const nameNode = $('riskGameName');
        if (nameNode) nameNode.textContent = game.name;
        const foot = $('riskFoot');
        if (foot) {
            foot.textContent = config.riskEvery
                ? 'you will see this before every game \u00b7 turn it off in Settings'
                : 'you accept this once \u00b7 turn warnings back on in Settings';
        }
        const dontAsk = $('riskDontAsk');
        if (dontAsk) dontAsk.checked = false;
        $('riskGate').classList.add('open');

        // 3 second lock-out so the notice can't be clicked straight past
        const accept = $('riskAccept');
        clearInterval(riskCooldown);
        riskCooldown = null;
        if (accept) {
            let left = 3;
            accept.disabled = true;
            accept.classList.add('cooling');
            accept.textContent = 'Let me play (' + left + ')';
            riskCooldown = setInterval(() => {
                left -= 1;
                if (left <= 0) {
                    clearInterval(riskCooldown);
                    riskCooldown = null;
                    accept.disabled = false;
                    accept.classList.remove('cooling');
                    accept.textContent = 'Let me play';
                    accept.focus();
                } else {
                    accept.textContent = 'Let me play (' + left + ')';
                }
            }, 1000);
        }
    }

    /* ---------------- welcome ---------------- */
    // shown once per browser, in place of the update log a first-time visitor has
    // no reason to care about. A shared link goes straight to its game instead.
    const WELCOME_KEY = 'wm.welcome.v1';

    function buildWelcomeWall() {
        const wall = $('welcomeWall');
        if (!wall || wall.childElementCount) return;
        const pool = games.filter((g) => g.cover).slice(0, 40);
        if (!pool.length) return;
        const perCol = Math.ceil(pool.length / 4);
        let html = '';
        for (let c = 0; c < 4; c++) {
            const slice = pool.slice(c * perCol, c * perCol + perCol);
            if (!slice.length) break;
            // each card twice so the column drifts without a visible jump
            const tiles = slice.concat(slice).map((g) =>
                '<span><img src="' + escapeHtml(g.cover) + '" alt="" loading="lazy" decoding="async"></span>'
            ).join('');
            html += '<div class="welcome-col" style="--dur:' + (42 + c * 9) + 's;--dir:' + (c % 2 ? 'reverse' : 'normal') + '">' + tiles + '</div>';
        }
        wall.innerHTML = html;
    }

    // the shelf can render twice (cached first, then fresh), so the numbers are
    // filled again once the real catalog lands
    function fillWelcomeStats() {
        if (!games.length) return;
        const cats = new Set(games.map((g) => g.category)).size;
        if ($('welcomeGames')) $('welcomeGames').textContent = games.length;
        if ($('welcomeCats')) $('welcomeCats').textContent = cats;
    }

    function showWelcome() {
        const gate = $('welcome');
        if (!gate || read(WELCOME_KEY, false)) return false;
        const params = new URLSearchParams(location.search);
        if (params.get('id') || params.get('local') || params.get('g')) return false;
        buildWelcomeWall();
        fillWelcomeStats();
        // having said hello, do not then show the release notes on the next visit
        store(UPDATE_KEY, UPDATE_ID);
        gate.classList.add('open');
        gate.setAttribute('aria-hidden', 'false');
        document.body.classList.add('welcome-open');
        const start = $('welcomeStart');
        if (start) setTimeout(() => start.focus(), 80);
        return true;
    }

    function closeWelcome() {
        const gate = $('welcome');
        if (!gate || !gate.classList.contains('open')) return;
        gate.classList.remove('open');
        gate.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('welcome-open');
        store(WELCOME_KEY, true);
    }

    function wireWelcome() {
        const start = $('welcomeStart');
        const random = $('welcomeRandom');
        const skip = $('welcomeSkip');
        if (skip) skip.addEventListener('click', closeWelcome);
        if (start) start.addEventListener('click', () => {
            closeWelcome();
            const section = $('games');
            if (section) section.scrollIntoView({ behavior: 'auto', block: 'start' });
        });
        if (random) random.addEventListener('click', () => { closeWelcome(); randomGame(); });
    }

    /* ---------------- update log ---------------- */
    const UPDATE_KEY = 'wm.updates.seen';
    const UPDATE_ID = '2026-11-25-accounts-and-no-slop';

    function closeUpdateLog() {
        const gate = $('updateLog');
        if (!gate) return;
        gate.classList.remove('open');
        store(UPDATE_KEY, UPDATE_ID);
    }

    function showUpdateLog() {
        const gate = $('updateLog');
        if (!gate) return;
        const ok = $('updateClose');
        if (ok && !ok.dataset.wired) {
            ok.dataset.wired = '1';
            ok.addEventListener('click', closeUpdateLog);
            gate.addEventListener('click', (e) => { if (e.target === gate) closeUpdateLog(); });
        }
        if (read(UPDATE_KEY, '') === UPDATE_ID) return;
        gate.classList.add('open');
    }

    function closeRisk() {
        pendingRisk = null;
        pendingPreload = null;
        pendingInline = false;
        clearInterval(riskCooldown);
        riskCooldown = null;
        const accept = $('riskAccept');
        if (accept) {
            accept.disabled = false;
            accept.classList.remove('cooling');
            accept.textContent = 'Let me play';
        }
        $('riskGate').classList.remove('open');
        if (!currentGame) clearUrlHash();
    }

    function acceptRisk() {
        const accept = $('riskAccept');
        if (accept && accept.disabled) return;
        const game = pendingRisk;
        const preloaded = pendingPreload;
        const inline = pendingInline;
        riskAccepted = true;
        store(RISK_KEY, true);
        const dontAsk = $('riskDontAsk');
        if (dontAsk && dontAsk.checked) setConfig('riskEvery', false);
        closeRisk();
        if (game) openGame(game, preloaded, true, inline);
    }

    // every game opens in its own tab by default; the in-page viewer is opt-in
    // because a lot of these titles refuse to run inside a frame
    // the CDN serves the game pages as text/plain, so a tab pointed straight at
    // the manifest URL prints the source. cdn games go through play.html, which
    // downloads the page and writes it into a real document.
    function launchUrl(game) {
        return game && game.type === 'cdn' && /^\d+$/.test(String(game.id))
            ? PLAY_URL + encodeURIComponent(String(game.id))
            : game.url;
    }

    function launchInTab(game) {
        if (!game || !game.url) return false;
        pushRecent(game);
        // the tab is opened straight from the click, so the blocker never sees a
        // background open
        const win = window.open(launchUrl(game), '_blank');
        if (!win) return false;
        try { win.opener = null; } catch (e) { }
        return true;
    }

    async function openGame(game, preloaded, skipRisk, inline) {
        if (!game) return;
        if (!skipRisk && needsRisk(game)) { showRisk(game, preloaded, inline); return; }
        // owner-flagged: these only behave inside their own tab
        if (game.forceTab) {
            pushRecent(game);
            const win = window.open(launchUrl(game), '_blank');
            if (win) { try { win.opener = null; } catch (e) {} return; }
            // popup blocker: offer a real link instead of a dead click
            const wrap = $('toastWrap');
            if (wrap) {
                const t = document.createElement('div');
                t.className = 'toast';
                const label = document.createElement('span');
                label.textContent = 'your browser blocked the tab \u00b7 ';
                const link = document.createElement('a');
                link.href = launchUrl(game);
                link.target = '_blank';
                link.rel = 'noopener';
                link.textContent = 'open ' + game.name;
                t.appendChild(label);
                t.appendChild(link);
                wrap.appendChild(t);
                setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 260); }, 9000);
            }
            return;
        }
        if (config.openInTab !== false && !inline) {
            if (launchInTab(game)) return;
            toast('Your browser blocked the new tab — showing it here instead.');
        }
        currentGame = game;
        const token = ++openToken;
        viewer.classList.add('open');
        document.body.style.overflow = 'hidden';
        $('vName').textContent = game.name;
        $('vMeta').textContent = game.author ? game.author : '';
        updateFavButton();
        setUrlHash();
        pushRecent(game);
        makeFrame();
        showLoader(game);
        clearTimeout(stallTimer);

        if (game.type === 'external') {
            if (config.external === 'tab') {
                window.open(game.url, '_blank', 'noopener');
                closeGame();
                return;
            }
            frameArmed = true;
            frame.src = game.url;
            $('loaderSub').textContent = 'Waiting on the game\u2019s own page…';
            return;
        }

        if (game.type === 'local' || game.type === 'soundboard' || game.type === 'hosted') {
            frameArmed = true;
            frame.src = game.url;
            $('loaderBar').style.width = '55%';
            $('loaderSub').textContent = game.hostedBy
                ? 'Opening ' + game.hostedBy + '\u2019s copy of the game…'
                : 'Starting the local game…';
            stallTimer = setTimeout(() => {
                if (frameArmed) $('loaderSub').textContent = 'Taking a while. If nothing shows, the file may be missing.';
            }, 8000);
            return;
        }

        try {
            const html = preloaded || await fetchGameHTML(game, (p) => {
                if (token !== openToken) return;
                $('loaderBar').style.width = Math.max(6, Math.round(p * 100)) + '%';
                $('loaderSub').textContent = p < 1 ? 'Downloading game files…' : 'Starting the game…';
            });
            if (token !== openToken) return;
            frameArmed = true;
            frame.srcdoc = withBase(html);
            stallTimer = setTimeout(() => {
                if (frameArmed) $('loaderSub').textContent = 'Game is starting slowly — you can pop it out in a new tab.';
            }, 9000);
        } catch (err) {
            if (token !== openToken) return;
            loaderError('That game could not be downloaded (' + (err && err.message ? err.message : 'network error') + ').');
        }
    }

    function closeGame() {
        openToken++;
        frameArmed = false;
        clearTimeout(stallTimer);
        clearTimeout(slowTimer);
        viewer.classList.remove('open');
        document.body.style.overflow = '';
        loader.classList.remove('show', 'hide');
        currentGame = null;
        makeFrame();
        clearUrlHash();
    }

    function restartGame() {
        if (!currentGame) return;
        const g = currentGame;
        openGame(g, null, true, true);
    }

    async function popOut() {
        if (!currentGame) return;
        const g = currentGame;
        if (g.type === 'cdn') {
            const tab = window.open(launchUrl(g), '_blank');
            if (!tab) { toast('Popup blocked — allow popups to open games in a tab.'); return; }
            try { tab.opener = null; } catch (e) { }
            return;
        }
        if (g.type === 'local' || g.type === 'soundboard' || g.type === 'hosted') {
            window.open(g.url, '_blank', 'noopener');
            return;
        }
        const win = window.open('about:blank', '_blank');
        if (!win) { toast('Popup blocked — allow popups to open games in a tab.'); return; }
        try {
            const html = await fetchGameHTML(g, () => { });
            win.document.open();
            win.document.write(html);
            win.document.close();
        } catch (e) {
            win.close();
            toast('Could not open that game in a new tab.');
        }
    }

    function fullscreenGame() {
        const node = frame;
        if (!node) return;
        if (node.requestFullscreen) node.requestFullscreen().catch(() => { });
        else if (node.webkitRequestFullscreen) node.webkitRequestFullscreen();
        else if (node.msRequestFullscreen) node.msRequestFullscreen();
    }

    function downloadGame() {
        if (!currentGame || currentGame.type !== 'cdn') { toast('That one can\u2019t be saved.'); return; }
        const g = currentGame;
        fetchGameHTML(g, () => { }).then((html) => {
            const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = g.name.replace(/[^\w.-]+/g, '_') + '.html';
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        }).catch(() => toast('Download failed.'));
    }

    /* ---------------- cards wiring ---------------- */
    function findGame(key) { return games.find((g) => g.key === key); }

    document.addEventListener('click', (e) => {
        const favBtn = e.target.closest('[data-fav]');
        if (favBtn) {
            e.preventDefault();
            e.stopPropagation();
            toggleFav(favBtn.getAttribute('data-fav'));
            return;
        }
        const card = e.target.closest('.card');
        if (card && card.dataset.key) {
            e.preventDefault();
            const game = findGame(card.dataset.key);
            if (game) openGame(game);
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        const card = e.target.closest && e.target.closest('.card');
        if (card && card.dataset.key && document.activeElement === card) {
            e.preventDefault();
            const game = findGame(card.dataset.key);
            if (game) openGame(game);
        }
    });

    function attachHoverPrefetch() {
        let hoverTimer;
        document.addEventListener('pointerover', (e) => {
            const card = e.target.closest && e.target.closest('.card');
            if (!card || !card.dataset.key) return;
            clearTimeout(hoverTimer);
            hoverTimer = setTimeout(() => {
                const game = findGame(card.dataset.key);
                if (game) prefetch(game);
            }, 120);
        }, { passive: true });
        document.addEventListener('pointerout', () => clearTimeout(hoverTimer), { passive: true });
    }

    // reveal thumbnails once decoded
    document.addEventListener('load', (e) => {
        const img = e.target;
        if (img && img.classList && img.classList.contains('thumb')) img.classList.add('loaded');
    }, true);
    document.addEventListener('error', (e) => {
        const img = e.target;
        if (img && img.classList && img.classList.contains('thumb')) {
            // a dead cover used to leave an empty black tile; show the initials
            const wrap = img.closest('.thumb-wrap');
            if (wrap) wrap.classList.add('no-cover');
            img.classList.add('loaded');
            img.hidden = true;
        }
    }, true);

    /* ---------------- settings sheet ---------------- */
    const PANELS = [
        { key: 'appearance', label: 'Appearance', icon: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17"/>' },
        { key: 'layout', label: 'Layout', icon: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/>' },
        { key: 'playback', label: 'Playback', icon: '<path d="M8 5v14l11-7z"/>' },
        { key: 'privacy', label: 'Hide tab', icon: '<path d="M2.5 12s3.6-6.5 9.5-6.5S21.5 12 21.5 12 17.9 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.6"/>' },
        { key: 'account', label: 'Account', icon: '<circle cx="12" cy="8" r="3.4"/><path d="M4.6 20.2c0-3.4 3.3-5.6 7.4-5.6s7.4 2.2 7.4 5.6"/>' },
        { key: 'data', label: 'Data', icon: '<ellipse cx="12" cy="6" rx="7" ry="2.6"/><path d="M5 6v12c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6V6"/>' },
        { key: 'about', label: 'About', icon: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.6v.2"/>' }
    ];
    let activePanel = 'appearance';

    function seg(key, options, value) {
        return '<div class="seg" data-seg="' + key + '">' + options.map((o) => (
            '<button type="button" data-val="' + o[0] + '" class="' + (String(value) === String(o[0]) ? 'on' : '') + '">' + o[1] + '</button>'
        )).join('') + '</div>';
    }
    function row(title, hint, control) {
        return '<div class="row"><div class="row-text"><b>' + title + '</b>' + (hint ? '<small>' + hint + '</small>' : '') + '</div><div class="control">' + control + '</div></div>';
    }
    function toggle(key, value) {
        return '<label class="switch"><input type="checkbox" data-check="' + key + '"' + (value ? ' checked' : '') + '><span></span></label>';
    }

    function isPresetOn(p) {
        return config.theme === p.theme && normalizeHex(config.accent) === p.accent;
    }

    function panelAppearance() {
        const accentChoices = ['#7c8cff', '#00e0c6', '#ff6b9d', '#ffb347', '#4cc9f0', '#b388ff'];
        const current = normalizeHex(config.accent);
        const custom = accentChoices.indexOf(current) === -1;
        return '' +
            '<section><h4>Themes</h4><span class="hint">One click sets the background and the accent together.</span>' +
                '<div class="presets">' + THEME_PRESETS.map((p) => (
                    '<button class="preset' + (isPresetOn(p) ? ' on' : '') + '" type="button" data-preset="' + p.key + '" aria-pressed="' + (isPresetOn(p) ? 'true' : 'false') + '">' +
                    '<span class="preset-swatch" style="background:' + THEME_BG[p.theme] + '"><i style="background:' + p.accent + '"></i></span>' +
                    '<span class="preset-name">' + p.label + '</span></button>'
                )).join('') + '</div>' +
            '</section>' +
            '<section><h4>Theme</h4><span class="hint">The base palette for the whole site.</span>' +
                seg('theme', [['midnight', 'Midnight'], ['amoled', 'AMOLED'], ['ocean', 'Ocean'], ['light', 'Light']], config.theme) +
            '</section>' +
            '<section><h4>Accent colour</h4><span class="hint">Buttons, highlights and glows follow this colour.</span>' +
                '<div class="swatches">' +
                accentChoices.map((c) => '<button class="swatch' + (c === current ? ' on' : '') + '" type="button" data-accent="' + c + '" style="background:' + c + '" aria-label="' + c + '"></button>').join('') +
                '<label class="swatch custom' + (custom ? ' on' : '') + '" title="Custom accent"><input type="color" id="accentPicker" value="' + current + '"></label>' +
                '</div>' +
                '<div class="field" style="margin-top:12px"><input type="text" id="accentHex" value="' + current + '" placeholder="#7c8cff" aria-label="Accent hex"><button class="btn" type="button" data-action="accent-default">Reset</button></div>' +
            '</section>' +
            '<section><h4>Typeface</h4><span class="hint">Pick the font used across the interface.</span>' +
                seg('font', Object.keys(FONTS).map((k) => [k, FONTS[k].label]), config.font) +
            '</section>' +
            '<section><h4>Glass</h4>' +
                row('Liquid glass', 'Frosted blur behind panels and bars.', toggle('glass', config.glass)) +
                row('Blur intensity', 'How frosted the glass looks.', '<input type="range" min="0" max="40" step="2" data-range="blur" value="' + config.blur + '"><span class="pill" id="blurValue">' + config.blur + 'px</span>') +
            '</section>' +
            '<section><h4>Background</h4>' +
                row('Aurora glow', 'Soft animated colour blobs.', toggle('blobs', config.blobs)) +
                row('Stars', 'Tiny star field overlay.', toggle('stars', config.stars)) +
                row('Film grain', 'Subtle texture over the background.', toggle('grain', config.grain)) +
                row('Reduce motion', 'Stop animations and hover movement.', toggle('motion', !config.motion)) +
            '</section>';
    }

    function panelLayout() {
        return '' +
            '<section><h4>Grid</h4><span class="hint">Four games per row by default — bigger thumbnails, fewer rows to scroll.</span>' +
                row('Games per row', 'On small screens this adapts automatically.', seg('columns', [['3', '3'], ['4', '4'], ['5', '5'], ['6', '6']], config.columns)) +
                row('Thumbnail shape', 'Square keeps the original art uncropped.', seg('thumb', [['square', 'Square'], ['wide', 'Wide'], ['portrait', 'Tall']], config.thumb)) +
                row('Spacing', 'Comfortable or dense.', seg('spacing', [['normal', 'Normal'], ['compact', 'Compact']], config.spacing)) +
            '</section>' +
            '<section><h4>Card labels</h4>' +
                row('Title position', 'Where the game name sits on a card.', seg('labels', [['below', 'Below'], ['overlay', 'Overlay'], ['hidden', 'Hidden']], config.labels)) +
            '</section>' +
            '<section><h4>Preview</h4><div class="preview-tile" id="layoutPreview"></div></section>';
    }

    function panelPlayback() {
        return '' +
            '<section><h4>Speed</h4><span class="hint">Games are cached after the first load, so the second launch is instant.</span>' +
                row('Prefetch on hover', 'Start downloading a game as soon as you hover it.', toggle('prefetch', config.prefetch)) +
                row('Cache games on this device', 'Stores played games locally for instant replays.', toggle('cacheGames', config.cacheGames)) +
                row('Default sort', 'Used when the page loads.', seg('sort', [['name', 'A-Z'], ['id', 'Newest'], ['popular', 'Played'], ['random', 'Shuffle']], config.sort)) +
            '</section>' +
            '<section><h4>Launch</h4>' +
                row('Open games in a new tab', 'On by default. Turning it off plays games inside this page instead.', toggle('openInTab', config.openInTab !== false)) +
                row('Stubborn games', 'Some refuse the in-page viewer — open them in a tab instead.', seg('external', [['tab', 'New tab'], ['frame', 'In page']], config.external)) +
                row('Warn me every time', 'Show the “not hosted by me” notice before every launch.', toggle('riskEvery', config.riskEvery)) +
                '<div class="field" style="margin-top:12px"><button class="btn" type="button" data-action="risk-reset">Show the warning again</button></div>' +
            '</section>' +
            '<section><h4>Game cache</h4>' +
                '<div class="preview-tile"><div><div class="pv-name" id="cacheTitle">Checking…</div><div class="pv-meta" id="cacheMeta">Games stored in your browser</div></div>' +
                '<button class="btn danger" type="button" data-action="clear-cache">Clear cache</button></div>' +
            '</section>';
    }

    const CLOAK_PRESETS = {
        none: ['No disguise', 'watermusic', 'favicon.png'],
        quizlet: ['Quizlet', 'Quizlet', 'https://quizlet.com/favicon.ico'],
        google: ['Google', 'Google', 'https://www.google.com/favicon.ico'],
        classroom: ['Google Classroom', 'Google Classroom', 'https://ssl.gstatic.com/classroom/ic_product_classroom_32.png'],
        desmos: ['Desmos', 'Desmos', 'https://www.desmos.com/favicon.ico']
    };

    function panelPrivacy() {
        return '' +
            '<section><h4>Tab disguise</h4><span class="hint">Change the tab title and icon so it looks like something else.</span>' +
                row('Preset', 'Quick disguises for school.', seg('cloakPreset', [['none', 'None'], ['quizlet', 'Quizlet'], ['google', 'Google'], ['classroom', 'Classroom'], ['desmos', 'Desmos'], ['custom', 'Custom']], config.cloakPreset)) +
                '<div class="field" style="margin-top:12px"><input type="text" id="cloakTitle" placeholder="Tab title" value="' + escapeHtml(config.cloakTitle) + '"><button class="btn" type="button" data-action="apply-cloak">Apply</button></div>' +
                '<div class="field" style="margin-top:8px"><input type="text" id="cloakIcon" placeholder="Icon URL" value="' + escapeHtml(config.cloakIcon) + '"></div>' +
            '</section>' +
            '<section><h4>Panic key</h4><span class="hint">Press this key anywhere to leave the page instantly.</span>' +
                row('Current key', 'Click to rebind.', '<button class="btn" type="button" data-action="rebind-panic">' + (config.panicKey ? escapeHtml(config.panicKey) : 'Set key') + '</button>') +
                row('Destination', 'Where the panic key sends you.', '<input type="text" data-text="panicUrl" value="' + escapeHtml(config.panicUrl) + '" style="width:170px" class="btn">') +
            '</section>' +
            '<section><h4>Cloaked window</h4>' +
                row('Open in about:blank on launch', 'Reloads the site inside a blank tab.', toggle('autoBlank', config.autoBlank)) +
                '<div class="field" style="margin-top:12px"><button class="btn" type="button" data-action="cloak-blank">Open in about:blank now</button></div>' +
            '</section>';
    }

    function panelData() {
        return '' +
            '<section><h4>Stored data</h4><span class="hint">Everything lives in your browser — nothing is sent anywhere.</span>' +
                '<div class="preview-tile"><div><div class="pv-name">Library cache</div><div class="pv-meta">Game list and covers metadata</div></div><button class="btn" type="button" data-action="clear-zones">Refresh library</button></div>' +
                '<div class="preview-tile"><div><div class="pv-name">Starred games</div><div class="pv-meta">' + favs.size + ' starred</div></div><button class="btn danger" type="button" data-action="clear-favs">Clear</button></div>' +
                '<div class="preview-tile"><div><div class="pv-name">Recently played</div><div class="pv-meta">' + recent.length + ' games</div></div><button class="btn danger" type="button" data-action="clear-recent">Clear</button></div>' +
            '</section>' +
            '<section><h4>Reset</h4><div class="field"><button class="btn danger" type="button" data-action="reset-settings">Reset all settings</button></div></section>';
    }

    function panelAbout() {
        return '' +
            '<section><h4>watermusic</h4><span class="hint">A free games portal that runs in your browser. ' + (syncOn() ? 'With an account, your stars, settings and game saves are tied to the username and load on any device you sign in on.' : 'Accounts and progress are kept in this browser only, because no account server is configured.') + '</span>' +
                row('Version', 'Catalogue release', '<span class="pill">3.3</span>') +
                row('Index', 'Everything playable in this build.', '<span class="pill">' + games.length + ' games</span>') +
            '</section>' +
            '<section><h4>Links</h4>' +
                '<div class="field"><a class="btn" href="https://moonlight-hub.pages.dev/" target="_blank" rel="noopener">Moonlight Hub</a></div>' +
            '</section>';
    }


    /* ---------------- accounts ----------------
       An account is a named snapshot of this browser's localStorage, which is
       also where the games keep their saves because they run on this origin.
       Switching accounts swaps the snapshot in, so stars, settings and every
       game save move together. Nothing leaves the device.
       ---------------------------------------------------------------- */
    const ACCT_KEY = 'wm.accounts.v1';
    const STATS_KEY = 'wm.stats';
    const ACCT_SKIP = [ACCT_KEY];

    function acctDb() {
        const db = read(ACCT_KEY, null);
        if (db && Array.isArray(db.list) && db.data) return db;
        return { list: [], current: null, data: {} };
    }
    function acctWrite(db) { store(ACCT_KEY, db); }
    function acctId() { return 'a' + Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36); }
    function acctName(db) {
        const cur = db.list.filter((a) => a.id === db.current)[0];
        return cur ? cur.name : 'Guest';
    }
    function snapshotKeys() {
        const out = {};
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (!key || ACCT_SKIP.indexOf(key) !== -1) continue;
            out[key] = localStorage.getItem(key);
        }
        return out;
    }
    function restoreKeys(keys) {
        const keep = {};
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key && ACCT_SKIP.indexOf(key) !== -1) keep[key] = localStorage.getItem(key);
        }
        try { localStorage.clear(); } catch (e) { }
        Object.keys(keep).forEach((k) => { try { localStorage.setItem(k, keep[k]); } catch (e) { } });
        Object.keys(keys || {}).forEach((k) => { try { localStorage.setItem(k, keys[k]); } catch (e) { } });
    }
    function acctSaveCurrent(db) {
        if (!db.current) return;
        const rec = db.data[db.current] || {};
        rec.keys = snapshotKeys();
        db.data[db.current] = rec;
        acctWrite(db);
    }
    function acctCreate(name, cred, remote) {
        const db = acctDb();
        acctSaveCurrent(db);
        // a new account starts from whatever is on screen right now
        const base = db.current && db.data[db.current] ? db.data[db.current].keys : snapshotKeys();
        const id = acctId();
        const label = String(name || '').trim().slice(0, 24) || ('Player ' + (db.list.length + 1));
        db.list.push({
            id: id,
            name: label,
            created: Date.now(),
            salt: cred && cred.salt ? cred.salt : '',
            hash: cred && cred.hash ? cred.hash : '',
            remoteId: remote && remote.id ? remote.id : '',
            access: remote && remote.access ? remote.access : '',
            refresh: remote && remote.refresh ? remote.refresh : ''
        });
        db.data[id] = { keys: base || {} };
        db.current = id;
        acctWrite(db);
        toast('Signed in as ' + label);
        renderSheet();
        if (remote) requestSync();
    }
    function acctSwitch(id) {
        const db = acctDb();
        if (!db.list.filter((a) => a.id === id).length) return;
        acctSaveCurrent(db);
        const target = (db.data[id] && db.data[id].keys) || {};
        db.current = id;
        acctWrite(db);
        restoreKeys(target);
        try { sessionStorage.setItem('wm.auth.signed', '1'); } catch (e) { }
        location.reload();
    }
    function acctLogout() {
        const db = acctDb();
        acctSaveCurrent(db);
        db.current = null;
        acctWrite(db);
        location.reload();
    }
    function acctDelete(id) {
        const db = acctDb();
        const hit = db.list.filter((a) => a.id === id)[0];
        db.list = db.list.filter((a) => a.id !== id);
        delete db.data[id];
        if (db.current === id) db.current = null;
        acctWrite(db);
        renderSheet();
        toast(hit ? 'Removed ' + hit.name : 'Account removed');
    }

    /* ---------------- cloud sync ----------------
       Optional Supabase backend. Usernames map to <name>@players.watermusic.app
       because that is what Supabase auth takes; the display name stays the
       username. One row per user in wm_state holds the same localStorage
       snapshot the local accounts already use, so stars, settings and game
       saves move with the account instead of dying with the browser.
       With sync-config.js left empty everything still works, on this device.
       ---------------------------------------------------------------- */
    var SYNC = (window.WM_SYNC && window.WM_SYNC.url && window.WM_SYNC.key)
        ? { url: String(window.WM_SYNC.url).replace(/\/+$/, ''), key: window.WM_SYNC.key }
        : null;
    const SYNC_DOMAIN = 'players.watermusic.app';
    let syncTimer = 0;
    let syncBusy = false;

    function syncOn() { return !!SYNC; }
    function syncEmail(name) {
        const local = String(name).toLowerCase().replace(/[^a-z0-9._-]/g, '');
        return (local || 'player') + '@' + SYNC_DOMAIN;
    }
    function syncAccount() {
        const db = acctDb();
        const cur = db.list.filter((a) => a.id === db.current)[0];
        return cur && cur.remoteId && cur.access ? cur : null;
    }
    async function syncCall(path, opts) {
        const res = await fetch(SYNC.url + path, opts);
        const text = await res.text();
        let body = null;
        try { body = text ? JSON.parse(text) : null; } catch (e) { }
        return { ok: res.ok, status: res.status, body: body };
    }
    function syncMessage(res, fallback) {
        const b = res.body || {};
        return b.msg || b.error_description || b.message || b.error || fallback;
    }
    function syncHeaders(token, extra) {
        return Object.assign({
            apikey: SYNC.key,
            Authorization: 'Bearer ' + (token || ''),
            'Content-Type': 'application/json'
        }, extra || {});
    }
    async function syncSignup(name, password) {
        const res = await syncCall('/auth/v1/signup', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', apikey: SYNC.key },
            body: JSON.stringify({ email: syncEmail(name), password: password })
        });
        if (!res.ok) throw new Error(syncMessage(res, 'That username could not be registered.'));
        if (res.body && res.body.access_token) return res.body;
        // some Supabase projects hand back no session until the address is confirmed
        return null;
    }
    async function syncLogin(name, password) {
        const res = await syncCall('/auth/v1/token?grant_type=password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', apikey: SYNC.key },
            body: JSON.stringify({ email: syncEmail(name), password: password })
        });
        if (res.status === 400 || res.status === 401) return null;
        if (!res.ok) throw new Error(syncMessage(res, 'Could not reach the account server.'));
        return res.body;
    }
    async function syncRefresh() {
        const acct = syncAccount();
        if (!acct || !acct.refresh) return false;
        const res = await syncCall('/auth/v1/token?grant_type=refresh_token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', apikey: SYNC.key },
            body: JSON.stringify({ refresh_token: acct.refresh })
        });
        if (!res.ok) return false;
        const db = acctDb();
        const rec = db.list.filter((a) => a.id === acct.id)[0];
        if (rec) {
            rec.access = res.body.access_token;
            rec.refresh = res.body.refresh_token || rec.refresh;
            acctWrite(db);
        }
        return true;
    }
    // the snapshot rides on the user record itself, so an account needs no table
    // and no policies: just a project, a username and a password
    function syncSnapshot() {
        const keys = snapshotKeys();
        // the game catalog is a cache, not progress; it is refetched on any device
        delete keys['wm.zones.v2'];
        delete keys['wm.zones.v3'];
        return keys;
    }
    async function syncPull(acct) {
        const res = await syncCall('/auth/v1/user', { headers: syncHeaders(acct.access) });
        if (!res.ok) throw new Error(syncMessage(res, 'Could not load the account.'));
        const meta = res.body && res.body.user_metadata;
        return meta && meta.wm ? meta.wm : null;
    }
    async function syncPushNow() {
        const acct = syncAccount();
        if (!SYNC || !acct || syncBusy) return false;
        syncBusy = true;
        try {
            const res = await syncCall('/auth/v1/user', {
                method: 'PUT',
                headers: syncHeaders(acct.access),
                body: JSON.stringify({ data: { wm: syncSnapshot() } })
            });
            if (res.status === 401 && (await syncRefresh())) {
                syncBusy = false;
                return syncPushNow();
            }
            if (!res.ok) throw new Error(syncMessage(res, 'Could not save this account.'));
            const db = acctDb();
            const rec = db.list.filter((a) => a.id === acct.id)[0];
            if (rec) { rec.at = Date.now(); acctWrite(db); }
            return true;
        } catch (e) {
            console.warn('[sync]', e.message);
            return false;
        } finally {
            syncBusy = false;
        }
    }
    function requestSync() {
        if (!SYNC) return;
        if (syncTimer) clearTimeout(syncTimer);
        syncTimer = setTimeout(() => { syncTimer = 0; syncPushNow(); }, 2500);
    }

    function statsRead() {
        const s = read(STATS_KEY, null);
        return s && typeof s === 'object' ? s : { plays: 0, xp: 0, streak: 0, day: '', last: {} };
    }
    function levelOf(xp) { return 1 + Math.floor(Math.sqrt(Math.max(0, xp || 0) / 40)); }
    // one launch can pass through pushRecent twice (new tab, then the in-page
    // viewer as a fallback), so count a game once per few seconds
    let lastPlay = { key: '', at: 0 };
    function addPlay(game) {
        const now = Date.now();
        if (lastPlay.key === game.key && now - lastPlay.at < 4000) return;
        lastPlay = { key: game.key, at: now };
        const s = statsRead();
        const day = new Date().toISOString().slice(0, 10);
        const yest = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
        if (s.day !== day) {
            s.streak = s.day === yest ? (s.streak || 0) + 1 : 1;
            s.day = day;
        }
        if (!s.last) s.last = {};
        const fresh = !s.last[game.key];
        const gain = fresh ? 25 : 5;
        const before = levelOf(s.xp);
        s.plays = (s.plays || 0) + 1;
        s.xp = (s.xp || 0) + gain;
        s.last[game.key] = 1;
        statsWrite(s);
        const after = levelOf(s.xp);
        if (after > before) toast('Level ' + after + ' · ' + s.xp + ' XP');
    }
    function statsWrite(s) { store(STATS_KEY, s); }

    function panelAccount() {
        const db = acctDb();
        const s = statsRead();
        const cur = acctName(db);
        const remote = syncAccount();
        const syncLine = !syncOn()
            ? 'Only on this browser \u2014 no account server is configured.'
            : remote
                ? 'Synced with the account server' + (remote.at ? ' \u00b7 last save ' + new Date(remote.at).toLocaleTimeString() : '')
                : 'Made before sync existed \u2014 log out and back in to attach it.';
        const rows = db.list.map((a) => (
            '<div class="preview-tile"><div><div class="pv-name">' + escapeHtml(a.name) + (a.id === db.current ? ' \u00b7 signed in' : '') + '</div>' +
            '<div class="pv-meta">added ' + new Date(a.created).toLocaleDateString() + '</div></div></div>'
        )).join('') || '<span class="hint">No accounts on this device yet.</span>';
        return '' +
            '<section><h4>Signed in</h4><span class="hint"><b>' + escapeHtml(cur) + '</b> \u00b7 level ' + levelOf(s.xp) +
                ' \u00b7 ' + (s.plays || 0) + ' games played' + (s.streak ? ' \u00b7 ' + s.streak + '-day streak' : '') + '</span>' +
                '<span class="hint" style="margin-top:6px">' + escapeHtml(syncLine) + '</span>' +
                '<div class="field" style="margin-top:12px">' +
                    (remote ? '<button class="btn" type="button" data-action="acct-sync">Save now</button>' : '') +
                    '<button class="btn" type="button" data-action="acct-logout">Log out</button></div>' +
            '</section>' +
            '<section><h4>Accounts here</h4><span class="hint">Each username keeps its own stars, settings and game saves. A password is needed to get back into one.</span>' + rows + '</section>' +
            '<section><h4>Add another account</h4><span class="hint">This one starts from what is on screen right now.</span>' +
                '<div class="field" style="margin-top:12px"><input type="text" id="acctName" placeholder="Username" maxlength="24" autocomplete="off"></div>' +
                '<div class="field" style="margin-top:8px"><input type="password" id="acctPass" placeholder="Password, 4+ characters" maxlength="64" autocomplete="new-password"></div>' +
                '<div class="field" style="margin-top:10px"><button class="btn primary" type="button" data-action="acct-new">Create and switch</button></div>' +
                '<p class="hint" id="acctErr" style="margin-top:8px;color:#ff8080"></p>' +
            '</section>';
    }

    async function acctCreateFromPanel() {
        const nameNode = $('acctName');
        const passNode = $('acctPass');
        const err = $('acctErr');
        const say = (m) => { if (err) err.textContent = m || ''; };
        const name = nameNode ? nameNode.value.trim() : '';
        const pass = passNode ? passNode.value : '';
        if (!name) { say('Pick a username first.'); return; }
        if (pass.length < 4) { say('Passwords need at least four characters.'); return; }
        const db = acctDb();
        if (db.list.some((a) => a.name.toLowerCase() === name.toLowerCase())) { say('That username is taken on this device.'); return; }
        const salt = randomSalt();
        const hash = await hashPassword(pass, salt);
        acctCreate(name, { salt: salt, hash: hash });
    }

    /* ---------------- sign-in gate ----------------
       Comes up on launch while this browser has no account. Registering takes
       whatever is already on screen (stars, settings, saves) as the account, so
       the only thing a player has to do is pick a username and password. Logging
       in checks the password and swaps that snapshot back in.
       ---------------------------------------------------------------- */
    const AUTH_TAB_KEY = 'wm.auth.tab';

    function randomSalt() {
        if (window.crypto && crypto.getRandomValues) {
            const bytes = new Uint8Array(12);
            crypto.getRandomValues(bytes);
            return Array.prototype.map.call(bytes, (b) => ('0' + b.toString(16)).slice(-2)).join('');
        }
        let out = '';
        for (let i = 0; i < 24; i++) out += Math.floor(Math.random() * 16).toString(16);
        return out;
    }
    function sha256(text) {
        if (window.crypto && window.crypto.subtle && window.TextEncoder) {
            return crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)).then((buf) => {
                return Array.prototype.map.call(new Uint8Array(buf), (b) => ('0' + b.toString(16)).slice(-2)).join('');
            });
        }
        // no WebCrypto (file://): better than keeping the password in the clear
        let h = 5381;
        for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
        return Promise.resolve('djb2:' + h.toString(16));
    }
    function hashPassword(password, salt) { return sha256(salt + ':' + password); }
    function legacyPinHash(pin) { return sha256('wm:' + pin); }

    // accounts made before passwords existed kept a PIN in `pin`
    async function passwordMatches(acct, password) {
        if (acct.salt && acct.hash) return (await hashPassword(password, acct.salt)) === acct.hash;
        if (acct.pin) return (await legacyPinHash(password)) === acct.pin;
        return !password;
    }

    function authSay(text) {
        const node = $('authErr');
        if (node) node.textContent = text || '';
    }
    function fillAuthHint() {
        const node = $('authKnown');
        if (!node) return;
        const names = acctDb().list.map((a) => a.name);
        node.textContent = names.length
            ? 'On this device: ' + names.join(', ')
            : 'No accounts on this device yet \u2014 register first.';
    }
    function authTab(which) {
        const reg = $('authRegister');
        const log = $('authLogin');
        if (reg) reg.hidden = which !== 'register';
        if (log) log.hidden = which !== 'login';
        document.querySelectorAll('#authTabs [data-auth-tab]').forEach((b) => {
            b.classList.toggle('on', b.getAttribute('data-auth-tab') === which);
        });
        try { sessionStorage.setItem(AUTH_TAB_KEY, which); } catch (e) { }
        authSay('');
        if (which === 'login') fillAuthHint();
    }
    function showAuthGate() {
        const gate = $('authGate');
        if (!gate) return;
        // a sign-in reload lands here one step before the page settles, so let
        // that one pass through and show the card on every start after it
        try {
            if (sessionStorage.getItem('wm.auth.signed') === '1') {
                sessionStorage.removeItem('wm.auth.signed');
                return;
            }
        } catch (e) { }
        const db = acctDb();
        const signed = db.current ? acctName(db) : '';
        const tabs = $('authTabs');
        const reg = $('authRegister');
        const log = $('authLogin');
        const contRow = $('authContinueRow');
        const cont = $('authContinue');
        const foot = $('authFoot');
        if (foot) {
            foot.textContent = syncOn()
                ? 'Sign in once \u00b7 stars, settings and saves follow you to any device'
                : 'This build has no account server \u00b7 add one in sync-config.js to sync across devices';
        }
        if (signed) {
            if (tabs) tabs.hidden = true;
            if (reg) reg.hidden = true;
            if (log) log.hidden = true;
            if (contRow) contRow.hidden = false;
            if (cont) cont.textContent = 'Continue as ' + signed;
        } else {
            if (tabs) tabs.hidden = false;
            if (contRow) contRow.hidden = true;
            let tab = 'register';
            try { tab = sessionStorage.getItem(AUTH_TAB_KEY) || 'register'; } catch (e) { }
            authTab(tab === 'login' ? 'login' : 'register');
        }
        gate.classList.add('open');
        setTimeout(() => {
            const n = signed ? $('authContinue') : ($('authRegister').hidden ? $('authUser') : $('authName'));
            if (n) n.focus();
        }, 80);
    }
    function closeAuthGate() {
        const gate = $('authGate');
        if (gate) gate.classList.remove('open');
    }
    async function authRegister() {
        const name = $('authName') ? $('authName').value.trim() : '';
        const password = $('authPass') ? $('authPass').value : '';
        if (!name) { authSay('Pick a username first.'); return; }
        if (password.length < 4) { authSay('Passwords need at least four characters.'); return; }
        const db = acctDb();
        if (db.list.some((a) => a.name.toLowerCase() === name.toLowerCase())) {
            authSay('That username is taken on this device.');
            return;
        }
        if (syncOn()) {
            authSay('Creating your account\u2026');
            let session = null;
            try {
                session = await syncSignup(name, password);
                if (!session) session = await syncLogin(name, password);
            } catch (e) {
                authSay(e.message);
                return;
            }
            if (!session) {
                authSay('The account server wants an email confirmation. Turn that off in Supabase, then try again.');
                return;
            }
            const salt = randomSalt();
            const hash = await hashPassword(password, salt);
            acctCreate(name, { salt: salt, hash: hash }, {
                id: session.user.id, access: session.access_token, refresh: session.refresh_token
            });
            await syncPushNow();
            authSay('');
            closeAuthGate();
            toast('Account created \u00b7 it follows you to any device');
            return;
        }
        const salt = randomSalt();
        const hash = await hashPassword(password, salt);
        acctCreate(name, { salt: salt, hash: hash });
        closeAuthGate();
    }
    async function authLogin() {
        const name = $('authUser') ? $('authUser').value.trim() : '';
        const password = $('authPassLogin') ? $('authPassLogin').value : '';
        if (!name) { authSay('Type your username.'); return; }

        if (syncOn()) {
            authSay('Checking your account\u2026');
            let session = null;
            try {
                session = await syncLogin(name, password);
            } catch (e) {
                authSay(e.message);
                return;
            }
            if (!session) { authSay('That username and password do not match.'); return; }
            const remote = { remoteId: session.user.id, access: session.access_token };
            let keys = null;
            try {
                keys = await syncPull(remote);
            } catch (e) {
                authSay(e.message);
                return;
            }
            const db = acctDb();
            acctSaveCurrent(db);
            let rec = db.list.filter((a) => a.name.toLowerCase() === name.toLowerCase())[0];
            const salt = randomSalt();
            const hash = await hashPassword(password, salt);
            if (!rec) {
                rec = { id: acctId(), name: name.slice(0, 24), created: Date.now() };
                db.list.push(rec);
            }
            rec.salt = salt;
            rec.hash = hash;
            rec.remoteId = remote.remoteId;
            rec.access = remote.access;
            rec.refresh = session.refresh_token || '';
            rec.at = Date.now();
            db.current = rec.id;
            db.data[rec.id] = { keys: keys || snapshotKeys() };
            acctWrite(db);
            // put the account's stars, settings and saves on this device before the reload
            restoreKeys(keys || {});
            closeAuthGate();
            try { sessionStorage.setItem('wm.auth.signed', '1'); } catch (e) { }
            toast('Signed in as ' + rec.name);
            location.reload();
            return;
        }

        const acct = acctDb().list.filter((a) => a.name.toLowerCase() === name.toLowerCase())[0];
        if (!acct) { authSay('No account with that username on this device.'); return; }
        if (!(await passwordMatches(acct, password))) { authSay('That password is not right.'); return; }
        closeAuthGate();
        acctSwitch(acct.id);
    }
    function wireAuthGate() {
        const gate = $('authGate');
        if (!gate) return;
        gate.addEventListener('click', (e) => {
            const tab = e.target.closest('[data-auth-tab]');
            if (tab) { authTab(tab.getAttribute('data-auth-tab')); return; }
            const action = e.target.closest('[data-action]');
            if (!action) return;
            const kind = action.getAttribute('data-action');
            if (kind === 'auth-register') authRegister();
            else if (kind === 'auth-login') authLogin();
        });
        const skip = $('authSkip');
        if (skip) skip.addEventListener('click', closeAuthGate);
        const cont = $('authContinue');
        if (cont) cont.addEventListener('click', closeAuthGate);
        const alt = $('authSwitch');
        if (alt) alt.addEventListener('click', () => {
            const tabs = $('authTabs');
            const row = $('authContinueRow');
            if (tabs) tabs.hidden = false;
            if (row) row.hidden = true;
            authTab('login');
        });
        [['authPassLogin', authLogin], ['authPass', authRegister], ['authName', authRegister], ['authUser', authLogin]].forEach((pair) => {
            const node = $(pair[0]);
            if (node) node.addEventListener('keydown', (e) => { if (e.key === 'Enter') pair[1](); });
        });
    }

    const PANEL_RENDER = {
        appearance: panelAppearance,
        layout: panelLayout,
        playback: panelPlayback,
        privacy: panelPrivacy,
        account: panelAccount,
        data: panelData,
        about: panelAbout
    };

    function renderSheet() {
        $('sheetNav').innerHTML = PANELS.map((p) => (
            '<button type="button" data-panel="' + p.key + '" class="' + (activePanel === p.key ? 'active' : '') + '">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + p.icon + '</svg>' +
            p.label + '</button>'
        )).join('');
        $('sheetContent').innerHTML = PANELS.map((p) => (
            '<div class="panel ' + (activePanel === p.key ? 'active' : '') + '" id="panel-' + p.key + '">' + PANEL_RENDER[p.key]() + '</div>'
        )).join('');
        if (activePanel === 'playback') refreshCacheInfo();
        if (activePanel === 'layout') renderLayoutPreview();
    }

    function renderLayoutPreview() {
        const node = $('layoutPreview');
        if (!node) return;
        node.innerHTML = '<div><div class="pv-name">' + config.columns + ' games per row · ' + config.thumb + '</div>' +
            '<div class="pv-meta">' + FONTS[config.font].label + ' font · ' + config.labels + ' labels</div></div>' +
            '<div style="display:flex;gap:6px">' + new Array(Math.min(6, Number(config.columns))).fill(0).map(() => (
                '<span style="width:18px;height:18px;border-radius:5px;background:rgba(var(--accent-rgb),.5)"></span>'
            )).join('') + '</div>';
    }

    async function refreshCacheInfo() {
        const title = $('cacheTitle');
        const meta = $('cacheMeta');
        if (!title) return;
        try {
            if (!('caches' in window)) { title.textContent = 'Not supported'; meta.textContent = 'This browser has no Cache API'; return; }
            const cache = await caches.open(GAME_CACHE);
            const keys = await cache.keys();
            title.textContent = keys.length + ' game' + (keys.length === 1 ? '' : 's') + ' cached';
            if ('storage' in navigator && navigator.storage.estimate) {
                const est = await navigator.storage.estimate();
                const used = ((est.usage || 0) / 1048576).toFixed(1);
                meta.textContent = 'About ' + used + ' MB used on this device';
            } else {
                meta.textContent = 'Stored in your browser';
            }
        } catch (e) {
            title.textContent = 'Cache unavailable';
        }
    }

    function openSettings(panel) {
        if (panel) activePanel = panel;
        renderSheet();
        $('settingsSheet').classList.add('open');
    }
    function closeSettings() { $('settingsSheet').classList.remove('open'); }

    // a preset is only "on" while its exact theme + accent pair is active
    function syncPresetState() {
        document.querySelectorAll('[data-preset]').forEach((b) => {
            const p = THEME_PRESETS.find((x) => x.key === b.getAttribute('data-preset'));
            const on = p ? isPresetOn(p) : false;
            b.classList.toggle('on', on);
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
    }

    function setConfig(key, value, opts) {
        config[key] = value;
        saveConfig();
        applyConfig();
        syncPresetState();
        if (!opts || !opts.keepPanel) {
            if (activePanel === 'layout') renderLayoutPreview();
        }
        if (key === 'sort') { state.sort = value; render(); }
        if (key === 'cacheGames' || key === 'prefetch') { /* no re-render needed */ }
    }

    function rebindPanic() {
        const btn = document.querySelector('[data-action="rebind-panic"]');
        if (btn) btn.textContent = 'Press a key…';
        const handler = (e) => {
            e.preventDefault();
            e.stopImmediatePropagation();
            document.removeEventListener('keydown', handler, true);
            if (e.key !== 'Escape') {
                config.panicKey = e.key;
                saveConfig();
            }
            renderSheet();
        };
        setTimeout(() => document.addEventListener('keydown', handler, true), 50);
    }

    function applyCloakPreset(value) {
        config.cloakPreset = value;
        const preset = CLOAK_PRESETS[value];
        if (value === 'none') {
            // removing the disguise has to put the real title back
            document.title = 'watermusic - play something';
            setFavicon('favicon.png');
        }
        if (preset && value !== 'none') {
            config.cloakTitle = preset[1];
            config.cloakIcon = preset[2];
            document.title = preset[1];
            setFavicon(preset[2]);
        }
        saveConfig();
        renderSheet();
    }

    function applyCloak() {
        const titleNode = $('cloakTitle');
        const iconNode = $('cloakIcon');
        config.cloakTitle = titleNode ? titleNode.value : config.cloakTitle;
        config.cloakIcon = iconNode ? iconNode.value : config.cloakIcon;
        config.cloakPreset = 'custom';
        document.title = config.cloakTitle || 'watermusic';
        setFavicon(config.cloakIcon || 'favicon.png');
        saveConfig();
        toast('Tab disguise applied');
    }

    function setFavicon(href) {
        let link = document.querySelector("link[rel~='icon']");
        if (!link) {
            link = document.createElement('link');
            link.rel = 'icon';
            document.head.appendChild(link);
        }
        link.href = href || 'favicon.png';
    }

    function cloakToBlank() {
        const url = location.href;
        const win = window.open('about:blank');
        if (!win) { toast('Popup blocked — allow popups for this site.'); return; }
        win.document.write('<!doctype html><title>.</title><script>location.replace(' + JSON.stringify(url) + ');<\/script>');
        win.document.close();
        setTimeout(() => { try { location.replace('about:blank'); } catch (e) { } }, 200);
    }

    // settings interactions
    const sheetNav = $('sheetNav');
    if (sheetNav) {
        // the tab rail is a sibling of the content pane, so it needs its own listener
        sheetNav.addEventListener('click', (e) => {
            const navBtn = e.target.closest('[data-panel]');
            if (!navBtn) return;
            activePanel = navBtn.getAttribute('data-panel');
            document.querySelectorAll('#sheetNav button').forEach((b) => b.classList.toggle('active', b === navBtn));
            document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('active', p.id === 'panel-' + activePanel));
            if (activePanel === 'playback') refreshCacheInfo();
            if (activePanel === 'layout') renderLayoutPreview();
        });
    }

    const sheetContent = $('sheetContent');
    if (sheetContent) {
        sheetContent.addEventListener('click', (e) => {
            const segBtn = e.target.closest('.seg button');
            if (segBtn) {
                const segNode = segBtn.closest('.seg');
                const key = segNode.getAttribute('data-seg');
                let value = segBtn.getAttribute('data-val');
                if (key === 'columns') value = Number(value);
                if (key === 'motion') value = !(value === 'reduced');
                segNode.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === segBtn));
                if (key === 'cloakPreset') { applyCloakPreset(value); return; }
                setConfig(key, value);
                return;
            }
            const presetBtn = e.target.closest('[data-preset]');
            if (presetBtn) {
                const preset = THEME_PRESETS.find((p) => p.key === presetBtn.getAttribute('data-preset'));
                if (preset) {
                    config.theme = preset.theme;
                    setConfig('accent', preset.accent);
                    renderSheet();
                    toast(preset.label + ' applied');
                }
                return;
            }
            const accentBtn = e.target.closest('[data-accent]');
            if (accentBtn) {
                setConfig('accent', accentBtn.getAttribute('data-accent'));
                document.querySelectorAll('.swatch').forEach((s) => s.classList.toggle('on', s === accentBtn));
                const hex = $('accentHex');
                if (hex) hex.value = accentBtn.getAttribute('data-accent');
                return;
            }
            const action = e.target.closest('[data-action]');
            if (action) {
                const kind = action.getAttribute('data-action');
                if (kind === 'accent-default') { setConfig('accent', '#d7ff3e'); renderSheet(); }
                else if (kind === 'clear-cache') {
                    caches.delete(GAME_CACHE).then(() => { refreshCacheInfo(); updateCacheStat(); toast('Game cache cleared'); });
                } else if (kind === 'clear-zones') {
                    localStorage.removeItem(ZONES_CACHE_KEY);
                    location.reload();
                } else if (kind === 'clear-favs') {
                    favs = new Set(); store(FAV_KEY, []); render(); renderSheet(); toast('Starred games cleared');
                } else if (kind === 'clear-recent') {
                    recent = []; store(RECENT_KEY, []); renderRecent(); renderSheet(); toast('Recent games cleared');
                } else if (kind === 'reset-settings') {
                    config = Object.assign({}, DEFAULTS);
                    store(CONFIG_KEY, config);
                    applyConfig(); renderSheet(); render();
                    toast('Settings reset');
                } else if (kind === 'risk-reset') {
                    riskAccepted = false;
                    store(RISK_KEY, false);
                    toast('The notice will show again');
                } else if (kind === 'acct-new') {
                    acctCreateFromPanel();
                } else if (kind === 'acct-sync') {
                    syncPushNow().then((ok) => {
                        toast(ok ? 'Account saved to the server' : 'Could not save right now \u2014 still on this device');
                        renderSheet();
                    });
                } else if (kind === 'acct-logout') {
                    acctLogout();
                } else if (kind === 'acct-delete') {
                    acctDelete(action.getAttribute('data-id'));
                } else if (kind === 'apply-cloak') {
                    applyCloak();
                } else if (kind === 'rebind-panic') {
                    rebindPanic();
                } else if (kind === 'cloak-blank') {
                    cloakToBlank();
                }
            }
        });

        sheetContent.addEventListener('change', (e) => {
            const check = e.target.closest('[data-check]');
            if (check) {
                const key = check.getAttribute('data-check');
                if (key === 'motion') setConfig('motion', !check.checked);
                else if (key === 'openInTab') {
                    // turning the safe default off needs an explicit warning
                    if (check.checked) setConfig('openInTab', true);
                    else { check.checked = true; showTabGate(); }
                }
                else setConfig(key, check.checked);
                return;
            }
            const select = e.target.closest('[data-select]');
            if (select) {
                const key = select.getAttribute('data-select');
                let value = select.value;
                if (key === 'cloakPreset') { applyCloakPreset(value); return; }
                setConfig(key, value);
                return;
            }
            if (e.target.id === 'accentPicker') {
                setConfig('accent', e.target.value);
                const hex = $('accentHex');
                if (hex) hex.value = e.target.value;
            }
        });

        sheetContent.addEventListener('input', debounce((e) => {
            if (e.target.id === 'accentPicker') {
                setConfig('accent', e.target.value);
                const hex = $('accentHex');
                if (hex) hex.value = e.target.value;
                return;
            }
            if (e.target.id === 'accentHex') {
                const value = normalizeHex(e.target.value);
                if (value) setConfig('accent', value);
                return;
            }
            const range = e.target.closest('[data-range]');
            if (range) {
                const key = range.getAttribute('data-range');
                setConfig(key, Number(range.value));
                const label = $('blurValue');
                if (label) label.textContent = range.value + 'px';
            }
        }, 60));

        sheetContent.addEventListener('change', (e) => {
            const text = e.target.closest('[data-text]');
            if (text) setConfig(text.getAttribute('data-text'), text.value);
        });
    }

    /* ---------------- top bar ---------------- */
    const SORTS = [['name', 'Name A-Z'], ['id', 'Newest ID'], ['popular', 'Most played'], ['random', 'Shuffle']];
    function renderSortMenu() {
        const menu = $('sortMenu');
        menu.innerHTML = SORTS.map((s) => (
            '<button type="button" data-sort="' + s[0] + '" class="' + (state.sort === s[0] ? 'on' : '') + '">' + s[1] + '</button>'
        )).join('') + '<hr><button type="button" data-sort-action="reset">Reset filters</button>';
    }

    const searchBar = $('searchBar');
    const debouncedSearch = debounce(() => {
        state.query = searchBar.value;
        render();
    }, 110);
    searchBar.addEventListener('input', debouncedSearch);

    $('sortBtn').addEventListener('click', (e) => {
        e.stopPropagation();
        renderSortMenu();
        $('sortMenu').classList.toggle('open');
    });
    document.addEventListener('click', (e) => {
        if (!e.target.closest('#sortMenu') && !e.target.closest('#sortBtn')) $('sortMenu').classList.remove('open');
    });
    $('sortMenu').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-sort]');
        if (btn) {
            state.sort = btn.getAttribute('data-sort');
            setConfig('sort', state.sort);
            render();
            $('sortMenu').classList.remove('open');
            return;
        }
        if (e.target.closest('[data-sort-action]')) {
            state.query = ''; state.category = 'all';
            setStarredOnly(false);
            searchBar.value = '';
            renderCategories();
            render();
            $('sortMenu').classList.remove('open');
        }
    });

    $('categoryNav').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-cat]');
        if (!btn) return;
        state.category = btn.getAttribute('data-cat');
        document.querySelectorAll('#categoryNav .chip').forEach((c) => c.classList.toggle('active', c === btn));
        render();
    });

    function setStarredOnly(on) {
        state.starred = !!on;
        // keep the sidebar honest: starred filter on = Starred highlighted, off = Games
        document.querySelectorAll('[data-nav]').forEach((b) => {
            const nav = b.getAttribute('data-nav');
            if (nav === 'starred') b.classList.toggle('active', state.starred);
            else if (nav === 'games') b.classList.toggle('active', !state.starred);
        });
    }

    function randomGame() {
        const pool = filtered.length ? filtered : games;
        if (!pool.length) return;
        openGame(pool[Math.floor(Math.random() * pool.length)]);
    }
    $('randomBtn').addEventListener('click', randomGame);
    const heroRandom = $('heroRandom');
    if (heroRandom) heroRandom.addEventListener('click', randomGame);
    const spRandom = $('spRandom');
    if (spRandom) spRandom.addEventListener('click', (e) => { e.stopPropagation(); randomGame(); });

    $('spotlight').addEventListener('click', () => {
        const key = $('spotlight').dataset.key;
        const game = key ? findGame(key) : (games.find((g) => g.featured) || games[0]);
        if (game) openGame(game);
    });
    $('spotlight').addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('spotlight').click(); }
    });

    $('clearRecent').addEventListener('click', () => {
        recent = []; store(RECENT_KEY, []); renderRecent(); toast('Recent games cleared');
    });

    document.querySelectorAll('[data-nav]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const nav = btn.getAttribute('data-nav');
            document.querySelectorAll('[data-nav]').forEach((b) => b.classList.toggle('active', b === btn));
            if (nav === 'starred') {
                setStarredOnly(true);
                render();
                $('games').scrollIntoView({ behavior: 'smooth', block: 'start' });
            } else if (nav === 'recent') {
                // scrolls to the "jump back in" row instead of filtering

                if (recent.length) $('recentSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
                else toast('No recent games yet');
            } else {
                setStarredOnly(false);
                render();
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        });
    });

    /* ---------------- viewer buttons ---------------- */
    $('vClose').addEventListener('click', closeGame);
    $('vFull').addEventListener('click', fullscreenGame);
    $('vReload').addEventListener('click', restartGame);
    $('vPop').addEventListener('click', popOut);
    $('vFav').addEventListener('click', () => { if (currentGame) toggleFav(currentGame.key); });
    $('riskAccept').addEventListener('click', acceptRisk);
    $('riskCancel').addEventListener('click', closeRisk);

    function showTabGate() {
        const gate = $('tabGate');
        if (!gate) return;
        gate.classList.add('open');
        setTimeout(() => { const keep = $('tabGateKeep'); if (keep) keep.focus(); }, 60);
    }
    function closeTabGate() {
        const gate = $('tabGate');
        if (gate) gate.classList.remove('open');
    }
    if ($('tabGateKeep')) $('tabGateKeep').addEventListener('click', closeTabGate);
    if ($('tabGateOff')) $('tabGateOff').addEventListener('click', () => {
        closeTabGate();
        setConfig('openInTab', false);
        renderSheet();
        toast('Games now open inside this page');
    });
    if ($('tabGate')) $('tabGate').addEventListener('click', (e) => { if (e.target === e.currentTarget) closeTabGate(); });
    $('riskGate').addEventListener('click', (e) => { if (e.target === e.currentTarget) closeRisk(); });
    $('vLoader').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-loader]');
        if (!btn) return;
        const kind = btn.getAttribute('data-loader');
        if (kind === 'retry' && currentGame) openGame(currentGame, null, true, true);
        else if (kind === 'pop') popOut();
        else if (kind === 'cancel') closeGame();
    });
    // download button is added here so the toolbar stays compact on mobile
    (function addDownloadButton() {
        const actions = document.querySelector('.v-actions');
        if (!actions) return;
        const btn = document.createElement('button');
        btn.className = 'v-btn';
        btn.id = 'vDownload';
        btn.type = 'button';
        btn.title = 'Download this game as HTML';
        btn.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v10"/><path d="M8 11l4 4 4-4"/><path d="M5 19h14"/></svg><span>Save</span>';
        btn.addEventListener('click', downloadGame);
        actions.appendChild(btn);
    })();

    /* ---------------- settings + global keys ---------------- */
    $('settingsBtn').addEventListener('click', () => openSettings());
    $('settingsClose').addEventListener('click', closeSettings);
    $('settingsSheet').addEventListener('click', (e) => { if (e.target === e.currentTarget) closeSettings(); });

    document.addEventListener('keydown', (e) => {
        const typing = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable);
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
            e.preventDefault();
            searchBar.focus();
            searchBar.select();
            return;
        }
        if (e.key === 'Escape') {
            if ($('welcome') && $('welcome').classList.contains('open')) { closeWelcome(); return; }
            if ($('updateLog') && $('updateLog').classList.contains('open')) { closeUpdateLog(); return; }
            if ($('tabGate').classList.contains('open')) { closeTabGate(); return; }
            if ($('riskGate').classList.contains('open')) { closeRisk(); return; }
            if ($('settingsSheet').classList.contains('open')) { closeSettings(); return; }
            if (viewer.classList.contains('open')) { closeGame(); return; }
            $('sortMenu').classList.remove('open');
            return;
        }
        if (viewer.classList.contains('open') || $('settingsSheet').classList.contains('open')) return;
        if (!typing && e.key === '/') { e.preventDefault(); searchBar.focus(); return; }
        if (!typing && e.key.toLowerCase() === 'r' && !e.ctrlKey && !e.metaKey) { randomGame(); return; }
        if (!typing && config.panicKey && e.key.toLowerCase() === String(config.panicKey).toLowerCase()) {
            location.href = config.panicUrl || 'about:blank';
        }
    });

    window.addEventListener('popstate', () => {
        const params = new URLSearchParams(location.search);
        const id = params.get('id');
        const local = params.get('local');
        const slug = params.get('g');
        if (!id && !local && !slug) {
            if (currentGame) closeGame();
            return;
        }
        const game = local
            ? games.find((g) => g.source === 'local' && g.id === local)
            : slug
                ? games.find((g) => g.source === '3kh0' && g.slug === slug)
                : games.find((g) => String(g.id) === String(id));
        if (game && (!currentGame || currentGame.key !== game.key)) openGame(game, null, false, true);
    });

    window.addEventListener('resize', debounce(layoutColumns, 120));

    /* ---------------- boot ---------------- */
    function startSyncObserver() {
        const sentinel = $('sentinel');
        if (!('IntersectionObserver' in window)) return;
        const io = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting && rendered < filtered.length) appendPage();
            });
        }, { rootMargin: '600px 0px' });
        io.observe(sentinel);
    }

    async function applyDeepLink(early) {
        const params = new URLSearchParams(location.search);
        const id = params.get('id');
        const local = params.get('local');
        const slug = params.get('g');
        if (!id && !local && !slug) return false;
        let game = null;
        if (local) game = games.find((g) => g.source === 'local' && g.id === local);
        if (!game && slug) game = games.find((g) => g.source === '3kh0' && g.slug === slug);
        if (!game && id) game = games.find((g) => String(g.id) === String(id));
        if (!game) return false;
        let preloaded = null;
        if (early) {
            try { preloaded = await early; } catch (e) { preloaded = null; }
            if (preloaded) memSet(game.key, preloaded);
        }
        if (location.hash.indexOf('embed') !== -1 && preloaded) {
            document.open();
            document.write(withBase(preloaded));
            document.close();
            return true;
        }
        // arriving on a shared link is not a click on a card, so stay in the page
        openGame(game, preloaded, false, true);
        return true;
    }

    function boot() {
        applyConfig();
        wireAuthGate();
        showAuthGate();
        renderCategories();
        renderSortMenu();
        attachHoverPrefetch();
        startSyncObserver();
        wireWelcome();
        // the welcome screen waits for the shelf so its wall has covers to show;
        // a first visit gets it, everyone else gets the update log once per release

        const cached = readZonesCache();
        const recReady = loadRecommended();
        const kh0Ready = fetchKh0();

        (async () => {
            recommended = await recReady;
            const extras = await kh0Ready;
            if (extras) kh0Extras = extras;
            if (cached) {
                games = applyTrolling(withKh0(dedupeKeys(cached.map(normalizeCdn).filter((g) => !g.hidden))));
                renderAll();
            }

            const [zones, localGames] = await Promise.all([fetchZones(), fetchLocalGames()]);
            if (zones) store(ZONES_CACHE_KEY, { at: Date.now(), data: zones });
            const cdnGames = dedupeKeys((zones || cached || []).map(normalizeCdn).filter((g) => !g.hidden));
            games = applyTrolling(withKh0(cdnGames).concat(localGames));
            renderAll();
            await applyDeepLink(null);
            fetchPopularity();
        })();

        // refresh the featured card + stats once data lands
        let firstRunDone = false;
        function firstRun() {
            if (firstRunDone || !games.length) return;
            firstRunDone = true;
            if (!showWelcome()) showUpdateLog();
        }

        function renderAll() {
            render();
            renderSpotlight();
            renderRecommended();
            renderRecent();
            updateStats();
            firstRun();
            if ($('welcome') && $('welcome').classList.contains('open')) fillWelcomeStats();
        }

        // re-render recent when it becomes available
        if (config.autoBlank && !sessionStorage.getItem('wm.blanked')) {
            sessionStorage.setItem('wm.blanked', '1');
            setTimeout(cloakToBlank, 400);
        }
        if (config.cloakPreset && config.cloakPreset !== 'none' && config.cloakTitle) {
            document.title = config.cloakTitle;
            setFavicon(config.cloakIcon || 'favicon.png');
        }
    }

    /* ---------------- school filter shim (kept from the original) ---------------- */
    const BLOCKED = ['deledao', 'goguardian', 'lightspeed', 'linewize', 'securly', '.edu/'];
    function isBlocked(url) {
        try {
            const host = new URL(url, location.origin).hostname + '/';
            return BLOCKED.some((s) => host.includes(s));
        } catch (e) { return false; }
    }
    const nativeFetch = window.fetch;
    window.fetch = function (input) {
        const url = typeof input === 'string' ? input : (input && input.url) || '';
        if (url && isBlocked(url)) return Promise.reject(new Error('blocked'));
        return nativeFetch.apply(this, arguments);
    };
    const nativeOpen = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (method, url) {
        if (url && isBlocked(url)) return;
        return nativeOpen.apply(this, arguments);
    };

    if (syncAccount()) {
        requestSync();
        window.addEventListener('pagehide', () => { syncPushNow(); });
        // games write straight to localStorage inside their frame, so poll as well
        setInterval(() => { if (document.visibilityState === 'visible') syncPushNow(); }, 30000);
    }

    /* ---------------- concept hooks ----------------
       additive only: concept.js needs to read the catalog, open a game and
       toggle a star. Nothing here changes the app's existing behaviour.
       ---------------------------------------------------------------- */
    window.wm = {
        games: () => games,
        isFav: (key) => favs.has(key),
        toggleFav: (key) => toggleFav(key),
        open: (key) => { const game = findGame(key); if (game) openGame(game); },
        current: () => currentGame,
        random: () => randomGame(),
        reduced: () => !config.motion || window.matchMedia('(prefers-reduced-motion: reduce)').matches
    };

    boot();
})();
