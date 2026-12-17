// Offline tests for scripts/install-dev-rules.mjs.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {
  copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync,
  symlinkSync, utimesSync, writeFileSync,
} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const installer = fileURLToPath(new URL('./install-dev-rules.mjs', import.meta.url));
const source = fileURLToPath(new URL('../dev-rules.md', import.meta.url));
const sourceBytes = readFileSync(source);

function sha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'install-dev-rules-test-'));
  t.after(() => rmSync(dir, {recursive: true, force: true}));
  return dir;
}

function run(args, {home = tmpdir(), script = installer} = {}) {
  return spawnSync(process.execPath, [script, ...args], {
    encoding: 'utf8',
    timeout: 5000,
    env: {HOME: home, PATH: process.env.PATH},
  });
}

test('fresh install copies dev-rules.md and hashes match', (t) => {
  const dir = fixture(t);
  const dest = join(dir, 'nested', 'CLAUDE.md');
  const result = run([dest]);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /installed:/);
  assert.deepEqual(readFileSync(dest), sourceBytes);
  assert.equal(sha256(readFileSync(dest)), sha256(sourceBytes));

  const destDir = join(dir, 'existing-dir');
  mkdirSync(destDir);
  const dirResult = run([destDir]);
  assert.equal(dirResult.status, 0, dirResult.stderr);
  assert.deepEqual(readFileSync(join(destDir, 'dev-rules.md')), sourceBytes);
});

test('default destination is ~/.claude/CLAUDE.md', (t) => {
  const home = fixture(t);
  const result = run([], {home});
  assert.equal(result.status, 0, result.stderr);
  const dest = join(home, '.claude', 'CLAUDE.md');
  assert.equal(sha256(readFileSync(dest)), sha256(sourceBytes));
});

test('identical destination is a no-op success', (t) => {
  const dir = fixture(t);
  const dest = join(dir, 'CLAUDE.md');
  writeFileSync(dest, sourceBytes);
  const oldTime = new Date(1000000000000);
  utimesSync(dest, oldTime, oldTime);
  const result = run([dest]);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /unchanged/);
  assert.deepEqual(readFileSync(dest), sourceBytes);
  assert.equal(statSync(dest).mtimeMs, oldTime.getTime());
});

test('mismatched destination stops without --force and leaves file untouched', (t) => {
  const dir = fixture(t);
  const dest = join(dir, 'CLAUDE.md');
  const original = 'different local rules\n';
  writeFileSync(dest, original);
  const result = run([dest]);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /refusing to overwrite/);
  assert.match(result.stderr, /SHA-256 mismatch/);
  assert.equal(readFileSync(dest, 'utf8'), original);
});

test('--force overwrites a mismatched destination', (t) => {
  const dir = fixture(t);
  const dest = join(dir, 'CLAUDE.md');
  writeFileSync(dest, 'old rules\n');
  const result = run(['--force', dest]);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /installed:/);
  assert.deepEqual(readFileSync(dest), sourceBytes);
  assert.equal(sha256(readFileSync(dest)), sha256(sourceBytes));
});

test('--check reports match, mismatch and missing without writing', (t) => {
  const dir = fixture(t);
  const missing = join(dir, 'new', 'CLAUDE.md');
  const mismatch = join(dir, 'mismatch.md');
  const match = join(dir, 'match.md');
  writeFileSync(mismatch, 'other\n');
  writeFileSync(match, sourceBytes);

  const missingResult = run(['--check', missing]);
  assert.notEqual(missingResult.status, 0);
  assert.match(missingResult.stdout, /^missing: /m);
  assert.equal(existsSync(missing), false);
  assert.equal(existsSync(join(dir, 'new')), false);

  const mismatchResult = run(['--check', mismatch]);
  assert.notEqual(mismatchResult.status, 0);
  assert.match(mismatchResult.stdout, /^mismatch: /m);
  assert.equal(readFileSync(mismatch, 'utf8'), 'other\n');

  const forcedCheck = run(['--check', '--force', mismatch]);
  assert.notEqual(forcedCheck.status, 0);
  assert.equal(readFileSync(mismatch, 'utf8'), 'other\n');

  const matchResult = run(['--check', match]);
  assert.equal(matchResult.status, 0, matchResult.stderr);
  assert.match(matchResult.stdout, /^match: /m);
  assert.deepEqual(readFileSync(match), sourceBytes);
});

test('missing source fails without writing the destination', (t) => {
  const dir = fixture(t);
  const fakeRepo = join(dir, 'repo');
  const fakeScript = join(fakeRepo, 'scripts', 'install-dev-rules.mjs');
  mkdirSync(join(fakeRepo, 'scripts'), {recursive: true});
  copyFileSync(installer, fakeScript);
  // Invoke through a symlinked directory (like /var -> /private/var on macOS)
  // so main-module detection must resolve real paths on every platform.
  const linkedRepo = join(dir, 'repo-link');
  symlinkSync(fakeRepo, linkedRepo, 'dir');
  const linkedScript = join(linkedRepo, 'scripts', 'install-dev-rules.mjs');
  const dest = join(dir, 'CLAUDE.md');
  const result = run([dest], {script: linkedScript});
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /missing source/);
  assert.equal(existsSync(dest), false);
});

test('unknown option exits with usage error', () => {
  const result = run(['--bogus']);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /unknown option/);
});
