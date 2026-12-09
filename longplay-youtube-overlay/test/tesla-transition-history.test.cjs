'use strict';

/*
 * Historical behavior evidence only; no application files are changed.
 * Run from anywhere inside the repository:
 *   node --test longplay-youtube-overlay/test/tesla-transition-history.test.cjs
 *
 * This executes complete, pinned application sources in the pinned repository QA
 * harness (fake DOM, YouTube player, network, Audio and clock). It does not run
 * real media and cannot establish Tesla/iPhone/Hisense background capability.
 * A passing assertion that a newer revision does NOT advance records the
 * regression; it must not be reported as a successful playback fix.
 */
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const Module = require('node:module');
const path = require('node:path');
const {test} = require('node:test');

const repository = execFileSync('git', ['rev-parse', '--show-toplevel'], {
  cwd: process.cwd(), encoding: 'utf8'
}).trim();
const root = 'longplay-youtube-overlay/';
const revisions = [
  {label: 'baseline 3e2a7655', sha: '3e2a7655cbc7ae7fd10dd1d4ed857415e237f562', fallback: 1},
  {label: 'change 84a95241', sha: '84a95241d6ffa16a49c7b170db37981808c0d83d', fallback: 0},
  {label: 'live fb8d0762', sha: 'fb8d07623c5d72ed5a4a99dafcbae6f57441d2c9', fallback: 0}
];
const live = revisions[2].sha;
function readAt(sha, relativePath) {
  return execFileSync('git', ['show', sha + ':' + root + relativePath], {
    cwd: repository, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024
  });
}
const originalHarness = readAt(live, 'qa-regression.cjs');
const testsBegin = originalHarness.indexOf("test('baseline markup");
assert.ok(testsBegin > 0, 'pinned QA harness must have the expected test boundary');
const harnessOnly = originalHarness.slice(0, testsBegin);
const html = readAt(live, 'public/index.html');

function harnessFor(revision) {
  const source = readAt(revision.sha, 'public/tesla-app.js');
  // Change only harness plumbing: supply pinned sources without a disk copy and
  // let the caller execute the 80 ms callback without firing unrelated timers.
  const code = harnessOnly
    .replace(/^const js = .+;$/m, () => 'const js = ' + JSON.stringify(source) + ';')
    .replace(/^const html = .+;$/m, () => 'const html = ' + JSON.stringify(html) + ';')
    .replace('async timers(){await runTimers(timeouts);}',
      'async timers(delay){await runTimers(timeouts,v=>delay===undefined||v.n===delay);}')
    + '\nmodule.exports={harness};';
  const filename = path.join(repository, root, 'test', '__historical-harness.cjs');
  const moduleForHarness = new Module(filename, module);
  moduleForHarness.filename = filename;
  moduleForHarness.paths = module.paths;
  moduleForHarness._compile(code, filename);
  return moduleForHarness.exports.harness();
}

async function startedFixture(revision) {
  const h = harnessFor(revision);
  await h.boot();
  await h.search('fixture search');
  await h.click(h.lookup('.card')[0]);
  assert.equal(h.player().loads.length, 1, 'one initial load');
  h.player().emit(h.state.PLAYING);
  h.doc.hidden = true;
  h.doc.visibilityState = 'hidden';
  return h;
}

for (const revision of revisions) {
  for (const actualState of ['PLAYING', 'ENDED_WITHOUT_CALLBACK']) {
    test(revision.label + ': missing ENDED callback with running parent timer / ' + actualState, async () => {
      const h = await startedFixture(revision);
      h.player().time = 99.5; // API duration is 100 s; no ENDED callback is emitted.
      if (actualState === 'ENDED_WITHOUT_CALLBACK')h.player().status = h.state.ENDED;
      await h.playbackTick();
      await h.timers(80);
      const advances = h.player().loads.length - 1;
      assert.equal(advances, revision.fallback);
      if (advances)assert.notEqual(h.player().loads[1], h.player().loads[0]);
    });
  }

  test(revision.label + ': delivered ENDED callback advances exactly once (control)', async () => {
    const h = await startedFixture(revision);
    h.player().time = 100;
    h.player().emit(h.state.ENDED);
    assert.equal(h.player().loads.length - 1, 1);
    assert.notEqual(h.player().loads[1], h.player().loads[0]);
  });

  test(revision.label + ': suspended parent receives neither callback nor timer; no advance', async () => {
    const h = await startedFixture(revision);
    h.player().time = 100;
    h.player().status = h.state.ENDED;
    // Deliberately execute neither playbackTick() nor timers() nor emit().
    // This models absent parent execution, not real browser suspension behavior.
    assert.equal(h.player().loads.length - 1, 0);
  });
}

test('live fb8d0762: simulated native A → B does not synchronize current track', async () => {
  const h = await startedFixture(revisions[2]);
  const titleA = h.$('now').textContent;
  h.doc.hidden = false;
  h.doc.visibilityState = 'visible';
  h.player().videoId = 'bbbbbbbbbbb';
  h.player().time = 0;
  h.player().emit(h.state.PLAYING);
  assert.equal(h.$('now').textContent, titleA);
  assert.equal(JSON.parse(h.storage.get('teslaYT:last')).id, 'aaaaaaaaaaa');
  assert.equal(h.player().loads.length, 1);
});
