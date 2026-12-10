import assert from 'node:assert/strict';
import {test} from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import http from 'node:http';
import {once} from 'node:events';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {
  createTeslaTransitionDiagnosticMiddleware,
  DIAGNOSTIC_EXPIRES_AT,
  DIAGNOSTIC_WINDOW_MS
} from '../tesla-transition-diagnostic-server.js';

const START = Date.parse('2026-12-10T08:00:00Z');
const nonce = number => number.toString(16).padStart(24, '0');
const event = (extra = {}) => ({t: 100, q: 1, k: 'sample', ...extra});
const batch = (extra = {}) => ({v: 1, p: nonce(1), e: [event()], ...extra});
let responseTouches = 0;
const untouchedResponse = new Proxy({}, {
  get() { responseTouches++; throw new Error('diagnostics read response'); },
  set() { responseTouches++; throw new Error('diagnostics changed response'); }
});

function fixture(options = {}) {
  let time = START;
  const logs = [];
  const middleware = createTeslaTransitionDiagnosticMiddleware({
    now: () => time,
    log: (...args) => logs.push(args),
    ...options
  });
  function invoke(value = batch(), {method = 'GET', query, reqExtra = {}} = {}) {
    let passed = 0;
    const before = responseTouches;
    const req = {method, query: query === undefined ? {td: typeof value === 'string' ? value : JSON.stringify(value)} : query};
    Object.defineProperties(req, Object.getOwnPropertyDescriptors(reqExtra));
    middleware(req, untouchedResponse, () => { passed++; });
    assert.equal(passed, 1, 'every path passes to the original handler exactly once');
    assert.equal(responseTouches, before, 'response must not be accessed, even inside a swallowed exception');
  }
  return {logs, middleware, invoke, setTime(value) { time = value; }};
}

test('no td immediately passes without clock, log, response or unrelated request access', () => {
  let clocks = 0, unrelated = 0;
  const h = fixture({now() { clocks++; return START; }});
  const reqExtra = {};
  for (const key of ['headers', 'body', 'ip', 'cookies']) Object.defineProperty(reqExtra, key, {
    get() { unrelated++; throw new Error('unrelated request field read'); }, enumerable: false
  });
  for (const method of ['GET', 'HEAD', 'POST']) h.invoke(undefined, {method, query: {}, reqExtra});
  assert.equal(h.logs.length, 0);
  assert.equal(clocks, 0); assert.equal(unrelated, 0);
});

test('valid batches log only sanitized metadata with server time and client-report label', () => {
  const h = fixture();
  const data = batch({e: [event({k: 'boot', b: 'main-diag-20261210-1', r: 'none',
    x: 1, a: 1, g: 1, z: 0, s: 1, y: 1, i: 'match', p: 99500, d: 100000,
    w: true, o: false, v: 'visible', u: 'tesla', j: true, f: 'default',
    m: true, n: true, h: false, c: false}), event({q: 2, k: 'yt-error', ec: 5})]});
  h.invoke(data, {query: {td: JSON.stringify(data), session: 'private-session'},
    reqExtra: {ip: 'private-ip', headers: {cookie: 'private-cookie', 'user-agent': 'private-raw-UA'}}});
  assert.equal(h.logs.length, 1);
  assert.equal(h.logs[0][0], 'tesla_transition_diagnostic');
  assert.deepEqual(JSON.parse(h.logs[0][1]), {source: 'client_report', receivedAt: START, ...data});
  assert.doesNotMatch(JSON.stringify(h.logs), /private-|session|cookie|user-agent/);
});

test('one through six events and the final client-window millisecond are accepted', () => {
  const h = fixture();
  for (let count = 1; count <= 6; count++) {
    h.invoke(batch({e: Array.from({length: count}, (_, i) => event({q: i + 1, t: 900000}))}));
  }
  assert.equal(h.logs.length, 6);
});

test('mobile boot and playlist scalars are accepted without track identifiers or raw UA', () => {
  const h = fixture();
  const data = batch({e: [
    event({k: 'boot', b: 'mobile-diag-20261210-1', mm: true, u: 'apple'}),
    event({q: 2, k: 'sample', x: 1, ql: 3, cl: 3, ci: 1, nl: 3, ni: 1,
      pm: true, i: 'match', s: 2, p: 0, d: 197000, v: 'hidden'}),
    event({q: 3, k: 'autoplay-blocked', x: 1}),
    event({q: 4, k: 'app-play'}),
    event({q: 5, k: 'visibility', v: 'visible'})
  ]});
  h.invoke(data);
  assert.equal(h.logs.length, 1);
  assert.deepEqual(JSON.parse(h.logs[0][1]), {source: 'client_report', receivedAt: START, ...data});
  assert.doesNotMatch(JSON.stringify(h.logs), /videoId|title|rawUA|session|cookie/);
});

test('mobile counts and flags reject invalid values without changing the route response', () => {
  const h = fixture();
  for (const fields of [
    {mm: 1}, {pm: 'true'}, {ql: -1}, {ql: 2001}, {cl: 1.5}, {cl: null},
    {nl: '3'}, {nl: 2001}, {ci: -2}, {ci: 2000}, {ni: -2}, {ni: 0.1},
    {playlist: ['aaaaaaaaaaa']}, {currentId: 'aaaaaaaaaaa'}, {nativeIds: []},
    {k: 'sample', b: 'mobile-diag-20261210-1'}
  ]) h.invoke(batch({e: [event(fields)]}));
  assert.equal(h.logs.length, 0);
  h.invoke(batch({e: [event({mm: false, ql: 2000, cl: 0, ci: -1, nl: 2000, ni: 1999, pm: false})]}));
  assert.equal(h.logs.length, 1);
});

test('invalid schema, extra fields, arbitrary strings and out-of-range values are silently rejected', () => {
  const invalid = [
    null, [], {}, {...batch(), v: 2}, {...batch(), p: 'not-a-diagnostic-nonce'},
    {...batch(), p: 'A'.repeat(24)}, {...batch(), session: 'private-session'},
    {...batch(), e: []}, {...batch(), e: Array.from({length: 7}, () => event())},
    {...batch(), e: [null]}, {...batch(), e: [[]]}, {...batch(), e: [{t: 1, k: 'sample'}]},
    ...[
      {title: 'private-title'}, {videoId: 'private-video'}, {rawUA: 'private-UA'},
      {ip: 'private-ip'}, {cookie: 'private-cookie'}, {k: 'arbitrary-event'},
      {r: 'arbitrary-reason'}, {b: 'arbitrary-build'}, {i: 'arbitrary-identity'},
      {v: 'arbitrary-visibility'}, {u: 'arbitrary-platform'}, {f: 'arbitrary-flag'},
      {t: -1}, {t: 900001}, {t: 1.5}, {q: 0}, {q: 4096},
      {x: 1000001}, {a: -1}, {g: '1'}, {z: null}, {s: 4}, {y: '1'},
      {p: -1}, {d: 86400001}, {w: 1}, {o: 'false'}, {j: null},
      {m: []}, {n: {}}, {h: 0}, {c: 1},
      {b: 'diag-20261210-1'}, {ec: 5}, {k: 'yt-error', ec: 1001}
    ].map(fields => batch({e: [event(fields)]}))
  ];
  const h = fixture();
  for (const data of invalid) h.invoke(data);
  assert.equal(h.logs.length, 0);
});

test('malformed, prototype-key, duplicate td and non-string query input cannot leak data', () => {
  const h = fixture();
  for (const raw of ['', 'not-json-private', '{', '\ud800',
    JSON.stringify(batch()).replace('"v":1', '"__proto__":{"private":"secret"},"v":1'),
    JSON.stringify(batch()).replace('"k":"sample"', '"k":"sample","constructor":"private"')]) h.invoke(raw);
  for (const td of [[JSON.stringify(batch()), JSON.stringify(batch())], {}, null, 1, true]) h.invoke(undefined, {query: {td}});
  assert.equal(h.logs.length, 0);
});

test('both raw and URI-encoded input limits are enforced before logging', () => {
  const h = fixture();
  h.invoke(' '.repeat(2001));
  const encodedOversize = ' '.repeat(700) + JSON.stringify(batch());
  assert.ok(encodedOversize.length < 2000);
  assert.ok(encodeURIComponent(encodedOversize).length > 2000);
  h.invoke(encodedOversize);
  assert.equal(h.logs.length, 0);
});

test('HEAD and POST with td do not log', () => {
  const h = fixture();
  h.invoke(batch(), {method: 'HEAD'}); h.invoke(batch(), {method: 'POST'});
  assert.equal(h.logs.length, 0);
});

test('clock, query and logger exceptions always pass through without a diagnostic response', () => {
  fixture({now() { throw new Error('private-clock-error'); }}).invoke();
  fixture({log() { throw new Error('private-log-error'); }}).invoke();
  const h = fixture();
  let passed = 0;
  h.middleware({method: 'GET', get query() { throw new Error('private-query-error'); }}, untouchedResponse, () => { passed++; });
  assert.equal(passed, 1); assert.equal(h.logs.length, 0);
});

test('fixed expiry accepts the preceding millisecond and rejects at and after the deadline', () => {
  const h = fixture();
  h.setTime(DIAGNOSTIC_EXPIRES_AT - 1); h.invoke();
  h.setTime(DIAGNOSTIC_EXPIRES_AT); h.invoke();
  h.setTime(DIAGNOSTIC_EXPIRES_AT + 1); h.invoke();
  assert.equal(h.logs.length, 1);
  for (const time of [NaN, Infinity, -1, 1.5]) { h.setTime(time); h.invoke(); }
  assert.equal(h.logs.length, 1);
});

test('per-page rate limit is a rolling 120 batches per 15 minutes', () => {
  const h = fixture();
  for (let i = 0; i < 60; i++) h.invoke();
  h.setTime(START + DIAGNOSTIC_WINDOW_MS - 1000);
  for (let i = 0; i < 60; i++) h.invoke();
  h.invoke(); assert.equal(h.logs.length, 120);
  h.setTime(START + DIAGNOSTIC_WINDOW_MS - 1); h.invoke(); assert.equal(h.logs.length, 120);
  h.setTime(START + DIAGNOSTIC_WINDOW_MS + 1);
  for (let i = 0; i < 60; i++) h.invoke();
  h.invoke(); assert.equal(h.logs.length, 180);
});

test('at most 100 active page nonces are retained; active entries are not evicted', () => {
  const h = fixture();
  for (let i = 1; i <= 100; i++) h.invoke(batch({p: nonce(i)}));
  h.invoke(batch({p: nonce(101)})); assert.equal(h.logs.length, 100);
  h.invoke(batch({p: nonce(1)})); assert.equal(h.logs.length, 101);
  h.setTime(START + DIAGNOSTIC_WINDOW_MS + 1);
  h.invoke(batch({p: nonce(101)})); assert.equal(h.logs.length, 102);
});

test('global rolling budget stops rotating nonces after 600 batches and later expires', () => {
  const h = fixture();
  for (let page = 1; page <= 5; page++) for (let i = 0; i < 120; i++) h.invoke(batch({p: nonce(page)}));
  h.invoke(batch({p: nonce(6)})); assert.equal(h.logs.length, 600);
  h.setTime(START + DIAGNOSTIC_WINDOW_MS - 1); h.invoke(batch({p: nonce(6)})); assert.equal(h.logs.length, 600);
  h.setTime(START + DIAGNOSTIC_WINDOW_MS + 1); h.invoke(batch({p: nonce(6)})); assert.equal(h.logs.length, 601);
});

test('invalid data cannot reserve page slots or consume valid-event budgets', () => {
  const h = fixture();
  for (let i = 1; i <= 110; i++) h.invoke(batch({p: nonce(i), e: [event({title: 'private'})]}));
  for (let i = 1; i <= 100; i++) h.invoke(batch({p: nonce(i)}));
  assert.equal(h.logs.length, 100);
});

test('throwing loggers still count against the bounded attempt budget', () => {
  let attempts = 0;
  const h = fixture({log() { attempts++; throw new Error('private'); }});
  for (let i = 0; i < 121; i++) h.invoke();
  assert.equal(attempts, 120);
});

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const baseline = execFileSync('git', ['show', '0947cf0d95b67ddd3d0d82eb44cbebe562b478d9:longplay-youtube-overlay/server.js'], {cwd: appRoot, encoding: 'utf8'});
const current = fs.readFileSync(path.join(appRoot, 'server.js'), 'utf8');
const importLine = "import {createTeslaTransitionDiagnosticMiddleware} from './tesla-transition-diagnostic-server.js';\n";
const registration = "app.get('/api/simple-remote', createTeslaTransitionDiagnosticMiddleware());\n";

test('actual mobile collector batches pass the server contract without private input fields', () => {
  const mobile = fs.readFileSync(path.join(appRoot, 'public/stabilna/tesla-app.js'), 'utf8');
  const end = mobile.indexOf('/* MOBILE_TRANSITION_DIAGNOSTICS_END */');
  assert.ok(end > 0);
  let elapsed = 0;
  class Clock extends Date { static now() { return START + elapsed; } }
  const scope = {window: {}, location: {search: ''}, URLSearchParams, Date: Clock,
    crypto: {getRandomValues(array) { array.fill(17); return array; }},
    performance: {now() { return elapsed; }}};
  vm.runInNewContext(mobile.slice(0, end), scope);
  const client = scope.window.MobileTransitionDiagnostics;
  assert.equal(client.active, true);
  client.record('boot', {b: 'mobile-diag-20261210-1', mm: true, u: 'apple'});
  client.record('load-request', {x: 1, mm: true, ql: 3, cl: 3, ci: 0});
  client.record('state-in', {x: 1, s: 2, y: 2, p: 0, d: 197000,
    nl: 3, ni: 1, pm: true, i: 'match', v: 'hidden',
    videoId: 'private-video', title: 'private-title', rawUA: 'private-UA'});
  client.record('autoplay-blocked', {x: 1, s: 2});
  const h = fixture();
  let sent = 0;
  for (let attempt = 0; attempt < 4; attempt++) {
    const encoded = client.batch();
    if (encoded) {
      assert.ok(encoded.length <= 2000);
      h.invoke(decodeURIComponent(encoded));
      sent++;
    }
    elapsed += 10000;
  }
  assert.equal(h.logs.length, sent, 'every actual client batch is accepted');
  const events = h.logs.flatMap(item => JSON.parse(item[1]).e);
  assert.deepEqual(events.map(item => item.k), ['boot', 'load-request', 'state-in', 'autoplay-blocked']);
  assert.doesNotMatch(JSON.stringify(h.logs), /private-|videoId|title|rawUA/);
});

test('server change is exactly an import and registration before the unchanged existing GET route', () => {
  assert.ok(current.startsWith(importLine));
  assert.equal(current.split(registration).length - 1, 1);
  assert.equal(current.replace(importLine, '').replace(registration, ''), baseline);
  assert.ok(current.indexOf(registration) < current.indexOf('const remoteEpoch=randomUUID();'));
});

// Exercise the exact unchanged GET/POST callbacks from the pinned server source
// over node:http. This avoids starting the app's unrelated search/smoke network
// paths; it is an HTTP contract test, not a complete Express runtime test.
const remoteSource = baseline.slice(baseline.indexOf('const remoteEpoch=randomUUID();'), baseline.indexOf("app.get('/apple-touch-icon.png'"));
async function remoteServer(middleware) {
  const handlers = new Map(), mem = new Map();
  const app = {get(p, h) { handlers.set('GET ' + p, h); }, post(p, h) { handlers.set('POST ' + p, h); }};
  vm.runInNewContext(remoteSource, {app, mem, randomUUID: () => 'fixed-test-remote-epoch'});
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const key = (req.method === 'HEAD' ? 'GET' : req.method) + ' ' + url.pathname;
    const handler = handlers.get(key);
    if (!handler) { res.statusCode = 404; res.end('not found'); return; }
    req.query = {};
    for (const name of new Set(url.searchParams.keys())) {
      const values = url.searchParams.getAll(name); req.query[name] = values.length === 1 ? values[0] : values;
    }
    if (req.method === 'POST') {
      let raw = ''; for await (const chunk of req) raw += chunk;
      req.body = JSON.parse(raw || '{}');
    }
    res.set = (key, value) => { res.setHeader(key, value); return res; };
    res.status = code => { res.statusCode = code; return res; };
    res.json = value => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(value)); };
    const next = () => handler(req, res);
    if (middleware && (req.method === 'GET' || req.method === 'HEAD')) middleware(req, res, next); else next();
  });
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  return {server, origin: 'http://127.0.0.1:' + server.address().port};
}
async function reply(origin, route, options) {
  const response = await fetch(origin + route, options);
  return {status: response.status, cache: response.headers.get('cache-control'), type: response.headers.get('content-type'), text: await response.text()};
}

test('OFF, valid/invalid td, HEAD, duplicate td and logger exceptions preserve the existing remote HTTP contract', async () => {
  const captured = [];
  const servers = await Promise.all([
    remoteServer(),
    remoteServer(createTeslaTransitionDiagnosticMiddleware({now: () => START, log: (...args) => captured.push(args)})),
    remoteServer(createTeslaTransitionDiagnosticMiddleware({now: () => START, log() { throw new Error('private'); }}))
  ]);
  try {
    const payload = JSON.stringify({session: 'contract-session', track: {id: 'aaaaaaaaaaa', title: 'fixture-only'}});
    const posts = await Promise.all(servers.map(s => reply(s.origin, '/api/simple-remote', {method: 'POST', headers: {'content-type': 'application/json'}, body: payload})));
    assert.deepEqual(posts[1], posts[0]); assert.deepEqual(posts[2], posts[0]);
    const td = encodeURIComponent(JSON.stringify(batch()));
    for (const suffix of ['', '&td=' + td, '&td=invalid', '&td=' + td + '&td=' + td]) {
      const replies = await Promise.all(servers.map(s => reply(s.origin, '/api/simple-remote?session=contract-session' + suffix)));
      assert.deepEqual(replies[1], replies[0]); assert.deepEqual(replies[2], replies[0]);
      assert.equal(JSON.parse(replies[0].text).seq, 1);
    }
    for (const route of ['/api/simple-remote?session=contract-session', '/api/simple-remote?session=contract-session&td=' + td]) {
      const heads = await Promise.all(servers.map(s => reply(s.origin, route, {method: 'HEAD'})));
      assert.deepEqual(heads[1], heads[0]); assert.deepEqual(heads[2], heads[0]);
    }
    const missing = await Promise.all(servers.map(s => reply(s.origin, '/api/tesla-diagnostic')));
    assert.deepEqual(missing[1], missing[0]); assert.equal(missing[0].status, 404);
    assert.equal(captured.length, 1);
    assert.doesNotMatch(JSON.stringify(captured), /contract-session|aaaaaaaaaaa|fixture-only/);
  } finally {
    await Promise.all(servers.map(({server}) => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); })));
  }
});
