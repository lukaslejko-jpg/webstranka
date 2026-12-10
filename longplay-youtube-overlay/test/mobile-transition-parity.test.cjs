'use strict';

// Observer noninterference only. This executes the actual mobile HTML Storage
// bridge, the whole application script and its real onReady callback in a VM.
// Provider events are injected: these tests do not establish audible playback,
// iPhone/Tesla background support, or a repair of the reported regression.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '../..');
const BASE = '92d676df551ba9d4a13a7443fe3e0874b7493460';
const APP = 'longplay-youtube-overlay/public/stabilna/tesla-app.js';
const HTML = 'longplay-youtube-overlay/public/stabilna/index.html';
const readBase = file => execFileSync('git', ['show', `${BASE}:${file}`], { cwd: ROOT, encoding: 'utf8' });
const baseSources = { app: readBase(APP), html: readBase(HTML) };
const candidateSources = { app: fs.readFileSync(path.join(ROOT, APP), 'utf8'), html: fs.readFileSync(path.join(ROOT, HTML), 'utf8') };
const ORIGIN = 'https://music-tesla-bottom8.onrender.com';
const ACTIVE_AT = Date.UTC(2026, 11, 10, 12, 0, 0);
const EXPIRES_AT = Date.UTC(2026, 11, 11, 0, 0, 0);
const SESSION = 'teslaYT:session';
const ARCHIVE = 'teslaYT:session:20261004-6';
const A = { id: 'aaaaaaaaaaa', title: 'Track A', artist: 'Artist A', duration: 60, art: '' };
const B = { id: 'bbbbbbbbbbb', title: 'Track B', artist: 'Artist B', duration: 60, art: '' };
const C = { id: 'ccccccccccc', title: 'Track C', artist: 'Artist C', duration: 60, art: '' };
const TRACKS = [A, B, C];
const STATE = { UNSTARTED: -1, ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 };
const clone = value => value === undefined ? null : JSON.parse(JSON.stringify(value));
const ids = tracks => tracks.map(track => track.id);
const tickMicrotasks = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };

function storageBridge(html) {
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)]
    .filter(match => !/\bsrc\s*=/i.test(match[1]) && match[2].includes('Storage.prototype') && match[2].includes(ARCHIVE));
  assert.equal(scripts.length, 1, 'Use the actual inline Storage bridge, not a JS-only approximation');
  assert.ok(scripts[0].index < html.indexOf('src="/stabilna/tesla-app.js'), 'Storage bridge runs before the app');
  return scripts[0][2];
}

function savedSession(version = 2) {
  return { version, current: A, view: 'search', items: TRACKS, queue: TRACKS,
    shuffle: false, repeat: false, query: 'saved query', searchQuery: 'saved query' };
}

function fixture(sources, { search = '', now = ACTIVE_AT, saved = savedSession(), last = A, recent = [A], cryptoAvailable = true } = {}) {
  let wallNow = now, monotonicNow = 0, randomState = 17, timerId = 0;
  const traces = { commands: [], getters: [], ui: [], storage: [], timers: [], listeners: [], fetches: [], audio: [] };
  const localData = new Map(), sessionData = new Map();
  if (saved !== null) localData.set(SESSION, JSON.stringify(saved));
  if (last !== null) localData.set('teslaYT:last', JSON.stringify(last));
  localData.set('teslaYT:recent', JSON.stringify(recent));
  const originalSession = localData.get(SESSION);
  // The actual bridge changes this prototype; isolate it for every execution.
  class Storage {
    constructor(name, values) { this.name = name; this.values = values; }
    getItem(key) { const result = this.values.has(String(key)) ? this.values.get(String(key)) : null; traces.storage.push(['get', this.name, String(key), result]); return result; }
    setItem(key, value) { traces.storage.push(['set', this.name, String(key), String(value)]); this.values.set(String(key), String(value)); }
    removeItem(key) { traces.storage.push(['remove', this.name, String(key)]); this.values.delete(String(key)); }
    clear() { traces.storage.push(['clear', this.name]); this.values.clear(); }
  }
  const localStorage = new Storage('local', localData), sessionStorage = new Storage('session', sessionData);
  const nodes = new Map(), timerMap = new Map(), eventMap = new Map();
  let generatedCards = [], generatedLikes = [];
  function listen(target, event, callback, options) {
    const key = `${target}:${event}`;
    if (!eventMap.has(key)) eventMap.set(key, []);
    eventMap.get(key).push(callback);
    traces.listeners.push([target, event, clone(options)]);
  }
  function element(label, initial = {}) {
    const attrs = new Map(), classes = new Set(), data = { ...initial.dataset }, style = {};
    const values = { textContent: '', innerHTML: '', value: '', hidden: false, src: '', href: '', scrollTop: 0,
      scrollHeight: 2000, clientHeight: 500, ...initial };
    delete values.dataset;
    function ui(op, ...args) { traces.ui.push([label, op, ...clone(args)]); }
    const node = {
      dataset: new Proxy(data, { set(target, key, value) { ui('dataset', key, value); target[key] = value; return true; } }),
      style: new Proxy(style, { set(target, key, value) { ui('style', key, value); target[key] = value; return true; } }),
      classList: {
        add(...names) { ui('class.add', ...names); names.forEach(name => classes.add(name)); },
        remove(...names) { ui('class.remove', ...names); names.forEach(name => classes.delete(name)); },
        contains(name) { return classes.has(name); },
        toggle(name, force) { const enabled = force === undefined ? !classes.has(name) : !!force; ui('class.toggle', name, enabled); if (enabled) classes.add(name); else classes.delete(name); return enabled; }
      },
      setAttribute(key, value) { ui('attribute.set', key, String(value)); attrs.set(key, String(value)); },
      getAttribute(key) { return attrs.has(key) ? attrs.get(key) : null; },
      removeAttribute(key) { ui('attribute.remove', key); attrs.delete(key); },
      addEventListener(event, callback, options) { listen(label, event, callback, options); },
      closest() { return null; },
      focus() { ui('focus'); },
      scrollTo(options) { ui('scrollTo', options); values.scrollTop = options.top || 0; },
      getBoundingClientRect() { return { left: 0, width: 1000, top: 0, bottom: 500 }; },
      querySelector(selector) { return selector === '.browse' ? browse : selector === '.player' ? getNode('player') : null; },
      insertBefore() { ui('insertBefore'); },
      setPointerCapture(id) { ui('setPointerCapture', id); },
      snapshot() { return { values: clone(values), attributes: [...attrs].sort(), classes: [...classes].sort(), dataset: clone(data), style: clone(style) }; }
    };
    style.setProperty = (key, value) => { ui('style.setProperty', key, value); style[key] = value; };
    for (const key of Object.keys(values)) Object.defineProperty(node, key, {
      enumerable: true, get() { return values[key]; }, set(value) {
        ui(key, value); values[key] = value;
        if (label === 'grid' && key === 'innerHTML') {
          generatedCards = [...String(value).matchAll(/class="card" data-i="(\d+)"/g)]
            .map(match => element(`card:${match[1]}`, { dataset: { i: match[1] } }));
          generatedLikes = [...String(value).matchAll(/data-like="(\d+)"/g)]
            .map(match => element(`like:${match[1]}`, { dataset: { like: match[1] } }));
        }
      }
    });
    return node;
  }
  function getNode(id) { if (!nodes.has(id)) nodes.set(id, element(id)); return nodes.get(id); }
  // IDs and navigation come from the production HTML. Rendering is a DOM stub,
  // but no substitute Storage bridge or substitute application bootstrap is used.
  for (const match of sources.html.matchAll(/\bid="([^"]+)"/g)) getNode(match[1]);
  const browse = element('browse'), body = element('body');
  const viewButtons = [...new Set([...sources.html.matchAll(/data-view="([^"]+)"/g)].map(match => match[1]))]
    .map(view => element(`view:${view}`, { dataset: { view } }));
  const filterButtons = [...new Set([...sources.html.matchAll(/data-filter="([^"]+)"/g)].map(match => match[1]))]
    .map(filter => element(`filter:${filter}`, { dataset: { filter } }));
  const document = {
    visibilityState: 'visible', hidden: false, body,
    getElementById: getNode,
    querySelector(selector) { return selector === '.browse' ? browse : null; },
    querySelectorAll(selector) {
      return selector === '.card' ? generatedCards : selector === '[data-like]' ? generatedLikes :
        selector === '[data-view]' ? viewButtons : selector === '[data-filter]' ? filterButtons : [];
    },
    addEventListener(event, callback, options) { listen('document', event, callback, options); }
  };
  function addTimer(kind, callback, delay) {
    const id = ++timerId;
    timerMap.set(id, { kind, callback, delay });
    traces.timers.push(['set', kind, id, delay]);
    return id;
  }
  function clearTimer(kind, id) { traces.timers.push(['clear', kind, id]); timerMap.delete(id); }
  let playerEvents = null, nativeState = STATE.UNSTARTED, nativeIndex = 0, position = 0, duration = 60, playlist = [];
  const get = (name, value) => { traces.getters.push(name); return value; };
  const command = (name, ...args) => traces.commands.push([name, ...clone(args)]);
  const player = {
    getPlayerState() { return get('getPlayerState', nativeState); },
    getCurrentTime() { return get('getCurrentTime', position); },
    getDuration() { return get('getDuration', duration); },
    getPlaylistIndex() { return get('getPlaylistIndex', nativeIndex); },
    getPlaylist() { return get('getPlaylist', [...playlist]); },
    getVideoData() { return get('getVideoData', { video_id: playlist[nativeIndex] || '' }); },
    loadPlaylist(request) {
      command('loadPlaylist', request);
      // Current public YouTube builds accept this existing object form. This
      // harness deliberately does not invent an unsupported-alias failure.
      playlist = Array.from(request.playlist); nativeIndex = request.index || 0;
      position = request.startSeconds || 0; nativeState = STATE.CUED;
    },
    setLoop(value) { command('setLoop', value); },
    loadVideoById(id) { command('loadVideoById', id); playlist = [id]; nativeIndex = 0; position = 0; nativeState = STATE.CUED; },
    playVideo() { command('playVideo'); nativeState = STATE.PLAYING; },
    pauseVideo() { command('pauseVideo'); nativeState = STATE.PAUSED; },
    seekTo(value, allowSeekAhead) { command('seekTo', value, allowSeekAhead); position = value; }
  };
  const pendingSearches = [];
  const fetch = (url, options) => {
    traces.fetches.push([String(url), clone(options)]);
    if (new URL(url, ORIGIN).pathname === '/api/simple-remote') return Promise.resolve({ ok: true, json: async () => ({ seq: 0 }) });
    return new Promise(resolve => pendingSearches.push(resolve));
  };
  class ClockDate extends Date {
    constructor(...args) { super(...(args.length ? args : [wallNow])); }
    static now() { return wallNow; }
  }
  const fixedMath = Object.create(Math);
  fixedMath.random = () => { randomState = randomState * 48271 % 2147483647; return randomState / 2147483647; };
  const context = {
    document, Storage, localStorage, sessionStorage, Date: ClockDate, Math: fixedMath,
    navigator: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1', maxTouchPoints: 5 },
    location: { search, origin: ORIGIN, href: ORIGIN + '/' + search, pathname: '/' },
    performance: { now: () => monotonicNow },
    crypto: cryptoAvailable ? { getRandomValues(array) { for (let i = 0; i < array.length; i++) array[i] = i + 1; return array; } } : undefined,
    URLSearchParams, URL, Blob, Uint8Array, console, innerWidth: 390, innerHeight: 844,
    Audio: function () { traces.audio.push('constructor'); this.play = () => { traces.audio.push('play'); return Promise.resolve(); }; this.pause = () => traces.audio.push('pause'); },
    fetch,
    setTimeout: (callback, delay) => addTimer('timeout', callback, delay),
    setInterval: (callback, delay) => addTimer('interval', callback, delay),
    clearTimeout: id => clearTimer('timeout', id), clearInterval: id => clearTimer('interval', id),
    addEventListener(event, callback, options) { listen('window', event, callback, options); },
    scrollTo(options) { traces.ui.push(['window', 'scrollTo', clone(options)]); },
    YT: { PlayerState: STATE, Player: function (target, options) {
      assert.equal(playerEvents, null, 'Exactly one visible native player instance');
      playerEvents = options.events;
      command('YT.Player', target, { width: options.width, height: options.height, playerVars: options.playerVars, events: Object.keys(options.events).sort() });
      return player;
    } }
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(storageBridge(sources.html), context, { filename: HTML + '#actual-storage-bridge' });
  vm.runInContext(sources.app, context, { filename: APP });

  function fireInterval(delay) {
    const timers = [...timerMap.values()].filter(timer => timer.kind === 'interval' && timer.delay === delay);
    assert.equal(timers.length, 1, `Expected one existing ${delay}ms interval`);
    return timers[0].callback();
  }
  const fixtureApi = {
    traces, context, originalSession,
    advance(milliseconds) { wallNow += milliseconds; monotonicNow += milliseconds; },
    node: getNode,
    ready() { fireInterval(250); assert.ok(playerEvents?.onReady, 'Full app created real event callbacks'); playerEvents.onReady({ target: player }); },
    selectCard(index) { const card = generatedCards[index]; assert.equal(typeof card?.onclick, 'function'); card.onclick({ target: card }); },
    click(id) { assert.equal(typeof getNode(id).onclick, 'function', `${id} must be wired by the real bootstrap`); getNode(id).onclick({ preventDefault() {}, target: getNode(id) }); },
    setNative({ state = nativeState, index = nativeIndex, currentTime = position, nativeDuration = duration } = {}) {
      nativeState = state; nativeIndex = index; position = currentTime; duration = nativeDuration;
    },
    state(state, index = nativeIndex, currentTime = position) { nativeState = state; nativeIndex = index; position = currentTime; playerEvents.onStateChange({ data: state, target: player }); },
    blocked() { playerEvents.onAutoplayBlocked({ target: player }); },
    tick() { fireInterval(350); },
    async poll() { await fireInterval(900); await tickMicrotasks(); },
    fireTimeout(delay) {
      for (const [id, timer] of [...timerMap]) if (timer.kind === 'timeout' && timer.delay === delay) {
        timerMap.delete(id); timer.callback();
      }
    },
    dispatch(target, event) { for (const callback of eventMap.get(`${target}:${event}`) || []) callback({ type: event }); },
    hide() { document.visibilityState = 'hidden'; document.hidden = true; fixtureApi.dispatch('document', 'visibilitychange'); },
    show() { document.visibilityState = 'visible'; document.hidden = false; fixtureApi.dispatch('document', 'visibilitychange'); fixtureApi.dispatch('window', 'pageshow'); },
    async resolveSearches(tracks = []) {
      for (const resolve of pendingSearches.splice(0)) resolve({ ok: true, json: async () => ({ items: tracks.map(track => ({ youtubeId: track.id, ...track })) }) });
      await tickMicrotasks();
    },
    storage() { return { local: [...localData].sort(), session: [...sessionData].sort() }; },
    mainUnchanged() { return localData.get(SESSION) === originalSession; },
    session() { return JSON.parse(localData.get(ARCHIVE) || 'null'); },
    snapshot() {
      return {
        commands: clone(traces.commands), ui: clone(traces.ui), storage: clone(traces.storage),
        finalStorage: fixtureApi.storage(), timers: clone(traces.timers), listeners: clone(traces.listeners), audio: clone(traces.audio),
        pendingTimers: [...timerMap].map(([id, timer]) => [id, timer.kind, timer.delay]),
        nodes: [...nodes].map(([id, node]) => [id, node.snapshot()]), body: body.snapshot(), browse: browse.snapshot(),
        fetches: traces.fetches.map(([url, options]) => {
          const parsed = new URL(url, ORIGIN); parsed.searchParams.delete('td');
          return [parsed.pathname + parsed.search, options];
        })
      };
    },
    batches() {
      return traces.fetches.flatMap(([url]) => {
        const value = new URL(url, ORIGIN).searchParams.get('td');
        return value ? [JSON.parse(value)] : [];
      });
    }
  };
  return fixtureApi;
}

const modes = [
  { name: 'explicit OFF', search: '?teslaDiag=0', now: ACTIVE_AT, enabled: false },
  { name: 'explicit ON', search: '?teslaDiag=1', now: ACTIVE_AT, enabled: true },
  { name: 'unchanged root URL default', search: '', now: ACTIVE_AT, enabled: true },
  { name: 'expired', search: '?teslaDiag=1', now: EXPIRES_AT + 1, enabled: false }
];

async function compare(scenario, mode) {
  const opts = { ...scenario.options, ...mode };
  const before = fixture(baseSources, opts), after = fixture(candidateSources, opts);
  await scenario.run(before);
  await scenario.run(after);
  assert.deepEqual(after.snapshot(), before.snapshot(), `${scenario.name}: ${mode.name} changed app commands, UI, storage, timers, listeners or existing requests`);
  if (!mode.enabled) assert.deepEqual(after.traces.getters, before.traces.getters, 'OFF/expired observer must perform zero extra player getters');
  assert.equal(after.traces.audio.length, 0, 'Mobile observer must not create helper audio');
  assert.equal(after.mainUnchanged(), true, 'Actual HTML bridge must preserve physical main session');
  const batches = after.batches();
  assert.equal(batches.length > 0, mode.enabled, 'ON/default must actually observe; OFF/expired must not send td');
  if (mode.enabled) assert.match(JSON.stringify(batches), /mobile-diag-20261210-1/, 'Expected observer build, not a silently disabled positive test');
  return { before, after };
}

async function pollAfterEvents(f) {
  // The existing poll carries a bounded batch, so drain enough batches to
  // inspect later events without adding a timer or request to the app itself.
  for (let i = 0; i < 4; i++) { f.advance(10001); await f.poll(); }
}
const scenarios = [
  ...[1, 2].map(version => ({
    name: `full saved v${version} queue and last-song startup`, options: { saved: savedSession(version) },
    async run(f) {
      assert.deepEqual(ids(f.session().queue), ids(TRACKS));
      f.ready();
      const loads = f.traces.commands.filter(call => call[0] === 'loadPlaylist');
      assert.equal(loads.length, 1); assert.deepEqual(loads[0][1].playlist, ids(TRACKS));
      assert.equal(f.node('now').textContent, A.title);
      f.state(STATE.PLAYING, 0, 1); f.tick();
      assert.deepEqual(ids(f.session().queue), ids(TRACKS));
      await pollAfterEvents(f);
    }
  })),
  {
    name: 'last-song fallback without a saved session', options: { saved: null, recent: TRACKS },
    async run(f) {
      f.ready(); f.state(STATE.PLAYING, 0, 1); f.tick();
      const loads = f.traces.commands.filter(call => call[0] === 'loadPlaylist');
      assert.equal(loads.length, 1); assert.equal(loads[0][1].playlist[0], A.id);
      assert.deepEqual([...loads[0][1].playlist].sort(), ids(TRACKS).sort());
      await pollAfterEvents(f);
    }
  },
  {
    name: 'empty storage, no track and existing discovery fetches', options: { saved: null, last: null, recent: [] },
    async run(f) {
      f.ready(); f.tick();
      assert.equal(f.traces.commands.filter(call => call[0] === 'loadPlaylist').length, 0);
      assert.equal(f.node('status').getAttribute('data-startup-result'), 'no-track');
      assert.equal(f.traces.fetches.filter(([url]) => url.startsWith('/api/youtube-search')).length, 5);
      await f.resolveSearches([]);
      await pollAfterEvents(f);
    }
  },
  {
    name: 'pending card selection before player onReady',
    async run(f) {
      f.selectCard(1);
      assert.equal(f.traces.commands.filter(call => call[0] === 'loadPlaylist').length, 0);
      f.ready();
      const loads = f.traces.commands.filter(call => call[0] === 'loadPlaylist');
      assert.equal(loads.length, 1); assert.deepEqual(loads[0][1].playlist, [B.id, C.id, A.id]);
      assert.equal(f.node('now').textContent, B.title);
      f.state(STATE.PLAYING, 0, 1); f.tick();
      await pollAfterEvents(f);
    }
  },
  {
    name: 'real Next/Previous handlers and intentional Play/Pause',
    async run(f) {
      f.ready(); f.state(STATE.PLAYING, 0, 10); f.tick();
      f.click('next'); assert.equal(f.node('now').textContent, B.title);
      f.state(STATE.PLAYING, 0, 4); f.click('prev'); assert.equal(f.node('now').textContent, A.title);
      f.state(STATE.PLAYING, 0, 5); f.click('play'); f.state(STATE.PAUSED, 0, 5); f.tick();
      const pausedCommands = clone(f.traces.commands);
      f.advance(5001); f.tick(); assert.deepEqual(f.traces.commands, pausedCommands, 'Observer must never resume an intentional pause');
      f.click('play'); f.state(STATE.PLAYING, 0, 6);
      assert.equal(f.traces.commands.filter(call => call[0] === 'pauseVideo').length, 1);
      assert.equal(f.traces.commands.filter(call => call[0] === 'playVideo').length, 1);
      await pollAfterEvents(f);
    }
  },
  {
    name: 'native B title with PAUSED and late autoplayBlocked after first PLAYING',
    async run(f) {
      f.ready(); f.state(STATE.PLAYING, 0, 59.8); f.tick();
      assert.equal(f.node('status').getAttribute('data-startup-result'), 'playing');
      f.state(STATE.ENDED, 0, 60);
      f.state(STATE.PAUSED, 1, 0); f.tick();
      assert.equal(f.node('now').textContent, B.title);
      assert.equal(f.node('play').getAttribute('aria-label'), 'Prehrať');
      const commandsAtPause = clone(f.traces.commands), uiAtPause = clone(f.traces.ui);
      f.blocked();
      assert.deepEqual(f.traces.ui, uiAtPause, 'Late autoplayBlocked does not alter original startup UI');
      f.fireTimeout(1200); f.advance(5001); f.tick();
      assert.deepEqual(f.traces.commands, commandsAtPause, 'Observer must not convert provider PAUSED into playback commands');
      assert.equal(f.traces.commands.filter(call => call[0] === 'loadPlaylist').length, 1);
      await pollAfterEvents(f);
    }
  },
  {
    name: 'hidden native transition, pagehide and return preserve original commands',
    async run(f) {
      f.ready(); f.state(STATE.PLAYING, 0, 59); f.tick();
      f.hide(); f.dispatch('window', 'pagehide');
      f.state(STATE.ENDED, 0, 60); f.state(STATE.PLAYING, 1, 0.1); f.tick();
      f.fireTimeout(1200); f.show(); f.tick();
      assert.equal(f.node('now').textContent, B.title);
      assert.equal(f.traces.commands.filter(call => call[0] === 'loadPlaylist').length, 1);
      await pollAfterEvents(f);
    }
  }
];

test('mobile HTML differs only in the app cache marker; actual storage bridge is unchanged', () => {
  const stripMarker = html => html.replace(/(src="\/stabilna\/tesla-app\.js)\?v=[^"]+/g, '$1');
  assert.equal(stripMarker(candidateSources.html), stripMarker(baseSources.html));
  assert.equal(storageBridge(candidateSources.html), storageBridge(baseSources.html));
});

for (const scenario of scenarios) for (const mode of modes) {
  test(`passive observer parity: ${scenario.name}; ${mode.name}`, async () => {
    const { after } = await compare(scenario, mode);
    if (mode.enabled && scenario.name.includes('late autoplayBlocked'))
      assert.match(JSON.stringify(after.batches()), /autoplay-blocked/i, 'Observe late blocked event even after original startup watch ends');
  });
}

test('an active observer stops extra getters and telemetry after the 15 minute page lifetime', async () => {
  const before = fixture(baseSources), after = fixture(candidateSources);
  for (const f of [before, after]) { f.ready(); f.state(STATE.PLAYING, 0, 5); f.tick(); await pollAfterEvents(f); }
  assert.ok(after.batches().length, 'Pre-expiry positive control must observe');
  const beforeGetterCount = before.traces.getters.length, afterGetterCount = after.traces.getters.length;
  const beforeFetchCount = before.traces.fetches.length, afterFetchCount = after.traces.fetches.length;
  for (const f of [before, after]) {
    f.advance(15 * 60 * 1000 + 1); f.tick(); f.state(STATE.PAUSED, 0, 5); f.blocked();
    f.hide(); f.show(); await f.poll();
  }
  assert.deepEqual(after.snapshot(), before.snapshot());
  assert.deepEqual(after.traces.getters.slice(afterGetterCount), before.traces.getters.slice(beforeGetterCount), 'Expired observer must stop extra provider reads');
  assert.equal(after.traces.fetches.length - afterFetchCount, before.traces.fetches.length - beforeFetchCount);
  for (const [url] of after.traces.fetches.slice(afterFetchCount)) assert.equal(new URL(url, ORIGIN).searchParams.has('td'), false);
});

test('missing crypto disables collection without changing complete app bootstrap', async () => {
  const scenario = scenarios[1];
  await compare({ ...scenario, options: { ...scenario.options, cryptoAvailable: false } },
    { name: 'missing crypto', search: '', now: ACTIVE_AT, enabled: false });
});
