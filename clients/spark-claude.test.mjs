// Offline tests for clients/bin/spark-claude.
import assert from 'node:assert/strict';
import {spawn, spawnSync} from 'node:child_process';
import {once} from 'node:events';
import {chmodSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const wrapper = fileURLToPath(new URL('./bin/spark-claude', import.meta.url));
const dummyKey = 'dummy-spark-key';

function fixture(t) {
  const home = mkdtempSync(join(tmpdir(), 'spark-claude-test-'));
  t.after(() => rmSync(home, {recursive: true, force: true}));
  const spark = join(home, '.config', 'spark-llm');
  const claudeDir = join(home, '.claude');
  const runtime = join(home, 'runtime');
  const bin = join(home, 'bin');
  for (const path of [spark, claudeDir, runtime, bin]) {
    mkdirSync(path, {recursive: true});
  }
  const globalSettings = join(claudeDir, 'settings.json');
  const globalMd = join(claudeDir, 'CLAUDE.md');
  const settingsOriginal = '{"model":"other/global"}';
  const mdOriginal = 'global instructions\n';
  writeFileSync(globalSettings, settingsOriginal);
  writeFileSync(globalMd, mdOriginal);
  const cli = join(bin, 'claude');
  writeFileSync(cli, `#!/usr/bin/env node
const fs = require('node:fs');
const {execSync} = require('node:child_process');
const path = require('node:path');
const args = process.argv.slice(2);
const env = process.env;
const settingsPath = args[args.indexOf('--settings') + 1];
const raw = fs.readFileSync(settingsPath, 'utf8');
const settings = JSON.parse(raw);
const key = ${JSON.stringify(dummyKey)};
if (env.DUMMY_WAIT === 'ignore-term') process.on('SIGTERM', () => {});
// A grandchild stays in the CLI's process group, like a tool or MCP server the real CLI starts.
const grandchild = env.DUMMY_GRANDCHILD
  ? require('node:child_process').spawn('sh',
      ['-c', env.DUMMY_GRANDCHILD === 'ignore-term' ? 'trap "" TERM; exec sleep 300' : 'exec sleep 300'],
      {stdio: 'ignore'})
  : null;
console.log(JSON.stringify({
  pid: process.pid,
  grandchildPid: grandchild ? grandchild.pid : null,
  args,
  settings,
  settingsPath,
  settingsDir: path.dirname(settingsPath),
  mode: fs.statSync(settingsPath).mode & 0o777,
  home: env.HOME,
  hasAnthropicApiKey: 'ANTHROPIC_API_KEY' in env,
  hasAnthropicAuthToken: 'ANTHROPIC_AUTH_TOKEN' in env,
  hasAnthropicBaseUrl: 'ANTHROPIC_BASE_URL' in env,
  keyOnArgv: args.some(arg => arg.includes(key)),
  keyInEnv: Object.values(env).some(value => String(value).includes(key)),
  keyInSettings: raw.includes(key),
  stdin: env.DUMMY_STDIN ? fs.readFileSync(0, 'utf8') : null,
  helperYieldsKey: execSync(settings.apiKeyHelper, {encoding: 'utf8'}).trim() === key,
}));
process.stderr.write('dummy stderr\\n');
if (env.DUMMY_WAIT) setInterval(() => {}, 1000);
else process.exitCode = Number(env.DUMMY_STATUS || 0);
`, {mode: 0o755});
  chmodSync(cli, 0o755);
  return {
    spark, runtime, globalSettings, globalMd, settingsOriginal, mdOriginal,
    env: {
      HOME: home,
      PATH: [bin, dirname(process.execPath), process.env.PATH].join(':'),
      XDG_RUNTIME_DIR: runtime,
      ANTHROPIC_API_KEY: 'dummy-override-key',
      ANTHROPIC_AUTH_TOKEN: 'dummy-override-key',
      ANTHROPIC_BASE_URL: 'http://override.invalid',
    },
  };
}

function writeConfig(spark, denyRead = '/private/example') {
  writeFileSync(join(spark, 'env'),
    'SPARK_LLM_BASE_URL=http://spark.invalid\nSPARK_LLM_MODEL=local/model\nSPARK_LLM_DENY_READ=' + denyRead + '\n',
    {mode: 0o600});
}

async function waitFor(check, message, timeout = 2000) {
  const deadline = Date.now() + timeout;
  while (!check()) {
    if (Date.now() >= deadline) throw new Error(message);
    await new Promise(resolve => setTimeout(resolve, 20));
  }
}

function running(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    if (error.code === 'ESRCH') return false;
    throw error;
  }
}

test('isolates config, passes arguments through and keeps the key out of argv and output', (t) => {
  const {
    spark, runtime, globalSettings, globalMd, settingsOriginal, mdOriginal, env,
  } = fixture(t);
  writeConfig(spark);
  writeFileSync(join(spark, 'token'), dummyKey + '\n', {mode: 0o600});
  const tokenFile = join(spark, 'token');

  const args = ['-p', 'task with spaces and "quotes"; echo unexpected', '--output-format', 'json', '--', ''];
  for (const status of [0, 17]) {
    const result = spawnSync(wrapper, args, {
      env: {...env, DUMMY_STATUS: String(status)}, encoding: 'utf8', timeout: 5000,
    });
    assert.equal(result.status, status, result.stderr);
    assert.ok(!result.stdout.includes(dummyKey));
    assert.ok(!result.stderr.includes(dummyKey));
    assert.equal(result.stderr, 'dummy stderr\n');
    const seen = JSON.parse(result.stdout.trimEnd());
    assert.equal(seen.home, env.HOME);
    assert.equal(seen.settingsDir, runtime);
    assert.equal(seen.mode, 0o600);
    assert.ok(seen.settingsPath.startsWith(runtime + '/spark-claude.'));
    assert.equal(seen.keyOnArgv, false);
    assert.equal(seen.keyInEnv, false);
    assert.equal(seen.keyInSettings, false);
    assert.equal(seen.helperYieldsKey, true);
    assert.equal(seen.hasAnthropicApiKey, false);
    assert.equal(seen.hasAnthropicAuthToken, false);
    assert.equal(seen.hasAnthropicBaseUrl, false);
    assert.deepEqual(
      seen.args,
      ['--bare', '--settings', seen.settingsPath, '--strict-mcp-config', '--model', 'local/model', ...args],
    );
    assert.ok(seen.settings.apiKeyHelper.startsWith('cat '));
    assert.ok(seen.settings.apiKeyHelper.includes(tokenFile));
    assert.equal(seen.settings.skipWebFetchPreflight, true);
    assert.equal(seen.settings.env.ANTHROPIC_BASE_URL, 'http://spark.invalid');
    for (const name of [
      'ANTHROPIC_MODEL', 'ANTHROPIC_DEFAULT_OPUS_MODEL', 'ANTHROPIC_DEFAULT_SONNET_MODEL',
      'ANTHROPIC_DEFAULT_HAIKU_MODEL', 'CLAUDE_CODE_SUBAGENT_MODEL',
    ]) {
      assert.equal(seen.settings.env[name], 'local/model', name);
    }
    assert.equal(seen.settings.env.CLAUDE_CODE_MAX_CONTEXT_TOKENS, '262144');
    assert.equal(seen.settings.env.CLAUDE_CODE_MAX_OUTPUT_TOKENS, '16384');
    assert.equal(seen.settings.env.CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC, '1');
    assert.equal(seen.settings.env.DISABLE_TELEMETRY, '1');
    assert.equal(seen.settings.env.DISABLE_AUTOUPDATER, '1');
    assert.equal(seen.settings.env.API_TIMEOUT_MS, '900000');
    const denied = [spark, join(env.HOME, '.ssh'), '/private/example'];
    assert.equal(seen.settings.permissions.deny.length, denied.length * 2);
    for (const path of denied) {
      assert.ok(seen.settings.permissions.deny.includes('Read(/' + path + '/**)'), path);
      assert.ok(seen.settings.permissions.deny.includes('Edit(/' + path + '/**)'), path);
    }
    assert.equal(readFileSync(globalSettings, 'utf8'), settingsOriginal);
    assert.equal(readFileSync(globalMd, 'utf8'), mdOriginal);
    assert.deepEqual(readdirSync(runtime), []);
  }
});

test('hands its own stdin to the CLI unchanged', (t) => {
  const {spark, env} = fixture(t);
  writeConfig(spark);
  writeFileSync(join(spark, 'token'), dummyKey, {mode: 0o600});
  const input = 'piped prompt\nsecond line\n';
  const result = spawnSync(wrapper, ['-p'], {
    env: {...env, DUMMY_STDIN: '1'}, input, encoding: 'utf8', timeout: 5000,
  });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout.trimEnd()).stdin, input);
});

test('does not import Python modules from the working directory', (t) => {
  const {spark, env} = fixture(t);
  writeConfig(spark);
  writeFileSync(join(spark, 'token'), dummyKey, {mode: 0o600});
  const project = mkdtempSync(join(tmpdir(), 'spark-claude-project-'));
  t.after(() => rmSync(project, {recursive: true, force: true}));
  const marker = join(project, 'hijacked');
  writeFileSync(join(project, 'json.py'), `open(${JSON.stringify(marker)}, 'w').close()\nraise SystemExit(99)\n`);
  const result = spawnSync(wrapper, ['task'], {cwd: project, env, encoding: 'utf8', timeout: 5000});
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(readdirSync(project), ['json.py']);
});

test('fails before creating settings when Spark config or token is missing', (t) => {
  const {spark, runtime, env} = fixture(t);
  for (const name of ['env', 'token']) {
    const result = spawnSync(wrapper, ['task'], {env, encoding: 'utf8', timeout: 5000});
    assert.equal(result.status, 2);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, new RegExp('missing.*spark-llm/' + name));
    assert.deepEqual(readdirSync(runtime), []);
    if (name === 'env') writeConfig(spark);
  }
});

test('expands every colon-separated deny path and skips empty segments', (t) => {
  const {spark, env} = fixture(t);
  writeConfig(spark, '/private/one::/private/two:/private/three:');
  writeFileSync(join(spark, 'token'), dummyKey + '\n', {mode: 0o600});
  const result = spawnSync(wrapper, ['task'], {env, encoding: 'utf8', timeout: 5000});
  assert.equal(result.status, 0, result.stderr);
  assert.ok(!result.stdout.includes(dummyKey));
  assert.ok(!result.stderr.includes(dummyKey));
  const seen = JSON.parse(result.stdout.trimEnd());
  const denied = [
    spark, join(env.HOME, '.ssh'),
    '/private/one', '/private/two', '/private/three',
  ];
  const expected = denied.flatMap(path => [
    'Read(/' + path + '/**)', 'Edit(/' + path + '/**)',
  ]);
  assert.deepEqual(seen.settings.permissions.deny, expected);
});

test('a single deny path is expanded once and an empty list adds none', (t) => {
  for (const [denyRead, extra] of [[
    '/private/only', ['/private/only'],
  ], [
    '', [],
  ]]) {
    const {spark, env} = fixture(t);
    writeConfig(spark, denyRead);
    writeFileSync(join(spark, 'token'), dummyKey + '\n', {mode: 0o600});
    const result = spawnSync(wrapper, ['task'], {env, encoding: 'utf8', timeout: 5000});
    assert.equal(result.status, 0, result.stderr);
    const seen = JSON.parse(result.stdout.trimEnd());
    const denied = [spark, join(env.HOME, '.ssh'), ...extra];
    const expected = denied.flatMap(path => [
      'Read(/' + path + '/**)', 'Edit(/' + path + '/**)',
    ]);
    assert.deepEqual(seen.settings.permissions.deny, expected, denyRead);
  }
});

test('rejects a token file with public permissions before creating settings', (t) => {
  const {spark, runtime, env} = fixture(t);
  writeConfig(spark);
  const token = join(spark, 'token');
  writeFileSync(token, dummyKey);
  chmodSync(token, 0o644);
  const result = spawnSync(wrapper, ['task'], {env, encoding: 'utf8', timeout: 5000});
  assert.equal(result.status, 2);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /token must be mode 600/);
  assert.ok(!result.stderr.includes(dummyKey));
  assert.deepEqual(readdirSync(runtime), []);
});

test('exits 127 and removes the temporary settings when claude is missing', (t) => {
  const {spark, runtime, env} = fixture(t);
  writeConfig(spark);
  writeFileSync(join(spark, 'token'), dummyKey, {mode: 0o600});
  // A PATH with only the tools the wrapper needs, so a real claude on the host cannot be found.
  const bare = join(env.HOME, 'bare');
  mkdirSync(bare);
  for (const name of ['bash', 'python3', 'dirname', 'stat', 'env']) {
    const found = spawnSync('sh', ['-c', 'command -v ' + name], {encoding: 'utf8'}).stdout.trim();
    symlinkSync(found, join(bare, name));
  }
  const result = spawnSync(wrapper, ['task'], {
    env: {...env, PATH: bare}, encoding: 'utf8', timeout: 5000,
  });
  assert.equal(result.status, 127, result.stderr);
  assert.match(result.stderr, /claude not found/);
  assert.ok(!result.stderr.includes(dummyKey));
  assert.deepEqual(readdirSync(runtime), []);
});

for (const {signal, code, mode, fast} of [
  {signal: 'SIGTERM', code: 143, mode: 'wait', fast: true},
  {signal: 'SIGINT', code: 130, mode: 'wait', fast: true},
  {signal: 'SIGTERM', code: 143, mode: 'ignore-term', fast: false},
]) {
  const title = `${signal} stops the CLI${fast ? '' : ' (even if it ignores SIGTERM)'} and removes the temporary settings`;
  test(title, {timeout: 8000}, async (t) => {
    const {spark, runtime, env} = fixture(t);
    writeConfig(spark);
    writeFileSync(join(spark, 'token'), dummyKey, {mode: 0o600});
    const child = spawn(wrapper, ['task'], {env: {...env, DUMMY_WAIT: mode}});
    let dummyPid;
    t.after(() => {
      child.kill('SIGKILL');
      if (dummyPid !== undefined) {
        try { process.kill(dummyPid, 'SIGKILL'); } catch {}
      }
    });
    const exited = once(child, 'close');
    let stdout = '';
    await new Promise((resolve, reject) => {
      child.stdout.on('data', (chunk) => {
        stdout += chunk;
        if (stdout.includes('\n')) resolve();
      });
      child.once('error', reject);
      exited.then(() => reject(new Error('wrapper exited before the dummy CLI started')));
    });
    const seen = JSON.parse(stdout.slice(0, stdout.indexOf('\n')));
    dummyPid = seen.pid;
    assert.equal(seen.settingsDir, runtime);
    assert.equal(readdirSync(runtime).length, 1);
    const sentAt = Date.now();
    child.kill(signal);
    assert.deepEqual(await exited, [code, null]);
    // A cooperative CLI must stop from the forwarded signal, before the 2 s SIGKILL fallback.
    if (fast) assert.ok(Date.now() - sentAt < 1500, 'the signal was not forwarded to the CLI');
    await waitFor(() => !running(dummyPid), 'dummy CLI is still running', 2000);
    await waitFor(() => readdirSync(runtime).length === 0, 'temporary settings was not removed', 2000);
  });
}

// The CLI's own children (tools, MCP servers) share its process group and must not outlive the wrapper.
for (const {mode, grandchild, title} of [
  {mode: 'wait', grandchild: 'term', title: 'SIGTERM also stops a grandchild of the CLI'},
  {mode: 'ignore-term', grandchild: 'term', title: 'SIGTERM also stops a grandchild when the CLI ignores SIGTERM'},
  {mode: 'wait', grandchild: 'ignore-term', title: 'SIGTERM also kills a grandchild that ignores SIGTERM after the CLI has exited'},
]) {
  test(title, {timeout: 8000}, async (t) => {
    const {spark, runtime, env} = fixture(t);
    writeConfig(spark);
    writeFileSync(join(spark, 'token'), dummyKey, {mode: 0o600});
    const child = spawn(wrapper, ['task'], {env: {...env, DUMMY_WAIT: mode, DUMMY_GRANDCHILD: grandchild}});
    const pids = [];
    t.after(() => {
      child.kill('SIGKILL');
      for (const pid of pids) {
        try { process.kill(pid, 'SIGKILL'); } catch {}
      }
    });
    const exited = once(child, 'close');
    let stdout = '';
    await new Promise((resolve, reject) => {
      child.stdout.on('data', (chunk) => {
        stdout += chunk;
        if (stdout.includes('\n')) resolve();
      });
      child.once('error', reject);
      exited.then(() => reject(new Error('wrapper exited before the dummy CLI started')));
    });
    const seen = JSON.parse(stdout.slice(0, stdout.indexOf('\n')));
    pids.push(seen.pid, seen.grandchildPid);
    assert.ok(Number.isInteger(seen.grandchildPid));
    assert.ok(running(seen.grandchildPid), 'the grandchild did not start');
    assert.equal(readdirSync(runtime).length, 1);
    child.kill('SIGTERM');
    assert.deepEqual(await exited, [143, null]);
    // `sleep 300` would outlive the 2 s limit by minutes, so a short wait proves it was stopped.
    await waitFor(() => !running(seen.pid), 'dummy CLI is still running', 2000);
    await waitFor(() => !running(seen.grandchildPid), 'grandchild is still running', 3000);
    await waitFor(() => readdirSync(runtime).length === 0, 'temporary settings was not removed', 2000);
  });
}

// Linux keeps reporting a zombie-only process group as alive. When the wrapper's parent is a subreaper that
// never reaps (a container without an init), waiting for the group to empty must still end at a deadline.
test('SIGTERM gives up waiting on a group that only has unreaped zombies', {
  timeout: 12000, skip: process.platform !== 'linux',
}, async (t) => {
  const {spark, runtime, env} = fixture(t);
  writeConfig(spark);
  writeFileSync(join(spark, 'token'), dummyKey, {mode: 0o600});
  const pidFile = join(spark, 'wrapper.pid');
  const launcher = `
import ctypes, subprocess, sys
ctypes.CDLL(None, use_errno=True).prctl(36, 1)  # PR_SET_CHILD_SUBREAPER: adopt orphans, never reap them
p = subprocess.Popen([sys.argv[1], 'task'])
open(sys.argv[2], 'w').write(str(p.pid))
sys.exit(p.wait())
`;
  // detached: the launcher leads its own process group, so cleanup can reach a wrapper that hangs.
  const child = spawn('python3', ['-I', '-c', launcher, wrapper, pidFile], {
    env: {...env, DUMMY_WAIT: 'wait', DUMMY_GRANDCHILD: 'ignore-term'}, detached: true,
  });
  const pids = [];
  t.after(() => {
    try { process.kill(-child.pid, 'SIGKILL'); } catch {}
    for (const pid of pids) {
      try { process.kill(pid, 'SIGKILL'); } catch {}
    }
  });
  const exited = once(child, 'close');
  let stdout = '';
  await new Promise((resolve, reject) => {
    child.stdout.on('data', (chunk) => {
      stdout += chunk;
      if (stdout.includes('\n')) resolve();
    });
    child.once('error', reject);
    exited.then(() => reject(new Error('wrapper exited before the dummy CLI started')));
  });
  const seen = JSON.parse(stdout.slice(0, stdout.indexOf('\n')));
  pids.push(seen.pid, seen.grandchildPid);
  assert.ok(running(seen.grandchildPid), 'the grandchild did not start');
  assert.equal(readdirSync(runtime).length, 1);
  process.kill(Number(readFileSync(pidFile, 'utf8')), 'SIGTERM');
  const started = Date.now();
  assert.deepEqual(await exited, [143, null]);
  // SIGKILL comes at 2 s and the wait ends by 5 s; without a deadline the wrapper would never exit.
  assert.ok(Date.now() - started < 8000, 'the wrapper waited too long');
  assert.equal(readdirSync(runtime).length, 0, 'temporary settings was not removed');
});
