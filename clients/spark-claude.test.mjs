// Offline tests for clients/bin/spark-claude.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {chmodSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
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
console.log(JSON.stringify({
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
  helperYieldsKey: execSync(settings.apiKeyHelper, {encoding: 'utf8'}).trim() === key,
}));
process.stderr.write('dummy stderr\\n');
process.exitCode = Number(env.DUMMY_STATUS || 0);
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

function writeConfig(spark) {
  writeFileSync(join(spark, 'env'),
    'SPARK_LLM_BASE_URL=http://spark.invalid\nSPARK_LLM_MODEL=local/model\nSPARK_LLM_DENY_READ=/private/example\n',
    {mode: 0o600});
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
