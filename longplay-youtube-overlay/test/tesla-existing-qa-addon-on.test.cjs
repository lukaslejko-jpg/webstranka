'use strict';

// Re-run the existing, unchanged QA assertions with the optional addon enabled.
// This is simulated DOM/YT execution, not a physical device acceptance test.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');

const appRoot = path.resolve(__dirname, '..');
const filename = path.join(appRoot, 'qa-regression.cjs');
const addon = fs.readFileSync(path.join(appRoot, 'public/tesla-terminal-end-addon.js'), 'utf8');
const main = fs.readFileSync(path.join(appRoot, 'public/tesla-app.js'), 'utf8');
let qa = fs.readFileSync(filename, 'utf8');
const sourceLine = /^const js = .+;$/m;
const urlLine = "const stateUrl = new URL(remote ? '/?remote=1&s=fixture-session' : '/',ORIGIN);";
assert.match(qa, sourceLine);
assert.ok(qa.includes(urlLine), 'QA URL plumbing must match before enabling the addon');
qa = qa.replace(sourceLine, () => 'const js = ' + JSON.stringify(addon + '\n' + main) + ';')
  .replace(urlLine, "const stateUrl = new URL(remote ? '/?remote=1&s=fixture-session' : '/?teslaEndFix=1',ORIGIN);");
const run = new Module(filename, module);
run.filename = filename;
run.paths = module.paths;
run._compile(qa, filename);
