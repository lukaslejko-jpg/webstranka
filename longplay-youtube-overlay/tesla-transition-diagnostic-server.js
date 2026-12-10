/* Temporary, passive diagnostics on an existing remote GET. Client reports are
 * untrusted metadata, never playback commands. No request identifiers are read.
 */
export const DIAGNOSTIC_EXPIRES_AT = Date.parse('2026-12-11T00:00:00Z');
export const DIAGNOSTIC_WINDOW_MS = 15 * 60 * 1000;
export const DIAGNOSTIC_MAX_ENCODED = 2000;
export const DIAGNOSTIC_MAX_PAGES = 100;
export const DIAGNOSTIC_MAX_PAGE_BATCHES = 120;
export const DIAGNOSTIC_MAX_TOTAL_BATCHES = 600;

const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const integer = (min, max) => value => Number.isSafeInteger(value) && value >= min && value <= max;
const oneOf = values => { const allowed = new Set(values); return value => allowed.has(value); };
const boolean = value => typeof value === 'boolean';
const eventFields = Object.freeze({
  t: integer(0, DIAGNOSTIC_WINDOW_MS),
  q: integer(1, 4095),
  k: oneOf(['boot', 'sample', 'state-in', 'state-accept', 'state-reject',
    'load-request', 'cue-request', 'autoplay-blocked', 'yt-error', 'app-pause',
    'media-pause', 'pause-call', 'failure', 'handoff-arm', 'handoff-fire', 'handoff-cancel',
    'app-play', 'visibility']),
  b: oneOf(['main-diag-20261210-1', 'diag-20261210-1', 'mobile-diag-20261210-1']),
  r: oneOf(['none', 'no-current', 'unapplied', 'identity', 'state-mismatch',
    'pause-pending', 'recovery', 'seek', 'intent', 'duplicate', 'unplayed',
    'reset', 'playing', 'ended', 'stale', 'policy', 'load-error']),
  x: integer(0, 1000000), a: integer(0, 1000000),
  g: integer(0, 1000000), z: integer(0, 1000000),
  s: oneOf([-1, 0, 1, 2, 3, 5]), y: oneOf([-1, 0, 1, 2, 3, 5]),
  i: oneOf(['match', 'missing', 'other']),
  p: integer(0, 86400000), d: integer(0, 86400000),
  w: boolean, o: boolean,
  v: oneOf(['visible', 'hidden', 'prerender', 'unknown']),
  u: oneOf(['tesla', 'apple', 'tv', 'desktop', 'other']),
  j: boolean, f: oneOf(['default', 'on', 'off', 'invalid']),
  m: boolean, n: boolean, h: boolean, c: boolean,
  mm: boolean,
  ql: integer(0, 2000), cl: integer(0, 2000), nl: integer(0, 2000),
  ci: integer(-1, 1999), ni: integer(-1, 1999), pm: boolean,
  ec: integer(0, 1000)
});

function sanitizeBatch(raw) {
  if (typeof raw !== 'string' || raw.length > DIAGNOSTIC_MAX_ENCODED ||
      encodeURIComponent(raw).length > DIAGNOSTIC_MAX_ENCODED) return null;
  const input = JSON.parse(raw);
  if (!record(input) || Object.keys(input).length !== 3 ||
      !own(input, 'v') || !own(input, 'p') || !own(input, 'e') || input.v !== 1 ||
      typeof input.p !== 'string' || !/^[0-9a-f]{24}$/.test(input.p) ||
      !Array.isArray(input.e) || input.e.length < 1 || input.e.length > 6) return null;
  const events = [];
  for (const event of input.e) {
    if (!record(event) || !own(event, 't') || !own(event, 'q') || !own(event, 'k')) return null;
    for (const key of Object.keys(event)) {
      if (!own(eventFields, key) || !eventFields[key](event[key])) return null;
    }
    if ((own(event, 'b') && event.k !== 'boot') ||
        (own(event, 'ec') && event.k !== 'yt-error')) return null;
    const clean = {};
    for (const key of Object.keys(eventFields)) if (own(event, key)) clean[key] = event[key];
    events.push(clean);
  }
  return {v: 1, p: input.p, e: events};
}

export function createTeslaTransitionDiagnosticMiddleware({
  now = Date.now,
  log = (marker, json) => console.log(marker, json)
} = {}) {
  const pages = new Map();
  let total = [];
  return function teslaTransitionDiagnostic(req, _res, next) {
    try {
      const raw = req.query?.td;
      if (raw === undefined || req.method !== 'GET') return;
      const at = now();
      if (!Number.isSafeInteger(at) || at < 0) return;
      if (at >= DIAGNOSTIC_EXPIRES_AT) { pages.clear(); total = []; return; }
      const batch = sanitizeBatch(raw);
      if (!batch) return;

      // Rolling limits, lazy expiry, and no active-page eviction. Invalid input
      // never allocates a page, and full budgets produce no additional logs.
      const since = at - DIAGNOSTIC_WINDOW_MS;
      total = total.filter(time => time > since);
      for (const [page, times] of pages) {
        const recent = times.filter(time => time > since);
        if (recent.length) pages.set(page, recent); else pages.delete(page);
      }
      if (total.length >= DIAGNOSTIC_MAX_TOTAL_BATCHES) return;
      let times = pages.get(batch.p);
      if ((!times && pages.size >= DIAGNOSTIC_MAX_PAGES) ||
          (times && times.length >= DIAGNOSTIC_MAX_PAGE_BATCHES)) return;
      if (!times) { times = []; pages.set(batch.p, times); }
      times.push(at); total.push(at);
      log('tesla_transition_diagnostic', JSON.stringify({source: 'client_report', receivedAt: at, ...batch}));
    } catch {
      // Diagnostics must not affect remote polling, including logger failure.
    } finally {
      next();
    }
  };
}
