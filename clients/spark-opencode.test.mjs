import assert from 'node:assert/strict';
import {once} from 'node:events';
import {spawn, spawnSync} from 'node:child_process';
import {chmodSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const wrapper = fileURLToPath(new URL('./bin/spark-opencode', import.meta.url));
const dummyKey = 'dummy-spark-key';

function fixture(t) {
  const home = mkdtempSync(join(tmpdir(), 'spark-opencode-test-'));
  t.after(() => rmSync(home, {recursive: true, force: true}));
  const spark = join(home, '.config', 'spark-llm');
  const global = join(home, '.config', 'opencode', 'opencode.json');
  const runtime = join(home, 'runtime');
  for (const path of [spark, dirname(global), runtime, join(home, 'bin')]) {
    mkdirSync(path, {recursive: true});
  }
  const original = '{"model":"other/global"}';
  writeFileSync(global, original);
  const cli = join(home, 'bin', 'opencode');
  writeFileSync(cli, `#!/usr/bin/env node
const fs = require('node:fs');
const path = require('node:path');
const env = process.env;
const home = env.HOME;
const file = env.OPENCODE_CONFIG;
const config = JSON.parse(fs.readFileSync(file, 'utf8'));
const token = config.provider.spark.options.apiKey;
delete config.provider.spark.options.apiKey;
const args = process.argv.slice(2);
if (env.DUMMY_WAIT === 'ignore-term') process.on('SIGTERM', () => {});
console.log(JSON.stringify({
  args, config, home, mode: fs.statSync(file).mode & 0o777,
  homeMode: fs.statSync(home).mode & 0o777, keyMatches: token === ${JSON.stringify(dummyKey)},
  keyOnArgv: args.some(arg => arg.includes(token)),
  keyInEnv: Object.values(env).some(value => value.includes(token)),
  stdin: env.DUMMY_STDIN ? fs.readFileSync(0, 'utf8') : null,
  isolated: file === path.join(env.XDG_CONFIG_HOME, 'opencode', 'opencode.json')
    && env.OPENCODE_CONFIG_DIR === path.dirname(file)
    && [env.XDG_CONFIG_HOME, env.XDG_DATA_HOME, env.XDG_STATE_HOME, env.XDG_CACHE_HOME]
      .every(dir => path.dirname(dir) === home)
    && env.XDG_RUNTIME_DIR === home
    && env.OPENCODE_DISABLE_PROJECT_CONFIG === '1'
    && !env.OPENCODE_CONFIG_CONTENT && !env.OPENCODE_CLI_CONFIG_CONTENT && !env.OPENCODE_PERMISSION,
}));
if (env.DUMMY_WAIT) setInterval(() => {}, 1000);
else {
  console.log('stdout ' + token);
  process.stderr.write('stderr ');
  process.stderr.write(token);
  process.exitCode = Number(env.DUMMY_STATUS || 0);
}
`, {mode: 0o755});
  return {
    spark, runtime, global, original,
    env: {
      HOME: home,
      PATH: [join(home, 'bin'), dirname(process.execPath), process.env.PATH].join(':'),
      XDG_RUNTIME_DIR: runtime,
      XDG_CONFIG_HOME: dirname(dirname(global)),
      OPENCODE_CONFIG: global,
      OPENCODE_CONFIG_CONTENT: original,
      OPENCODE_CLI_CONFIG_CONTENT: original,
      OPENCODE_PERMISSION: '{"read":"allow"}',
    },
  };
}

function writeConfig(spark) {
  writeFileSync(join(spark, 'env'),
    'SPARK_LLM_BASE_URL=http://spark.invalid\nSPARK_LLM_MODEL=local/model\nSPARK_LLM_DENY_READ=/private/example\n',
    {mode: 0o600});
}

test('isolates config, passes arguments through and keeps the key out of argv and output', (t) => {
  const {spark, runtime, global, original, env} = fixture(t);
  writeConfig(spark);
  writeFileSync(join(spark, 'token'), dummyKey + '\n', {mode: 0o600});

  const args = ['--format', 'json', '--', 'task with spaces and "quotes"; echo unexpected', '--server', ''];
  for (const status of [0, 17]) {
    const result = spawnSync(wrapper, args, {env: {...env, DUMMY_STATUS: String(status)}, encoding: 'utf8'});
    assert.equal(result.status, status, result.stderr);
    assert.ok(!result.stdout.includes(dummyKey));
    assert.ok(!result.stderr.includes(dummyKey));
    const [line, output] = result.stdout.trimEnd().split('\n');
    const seen = JSON.parse(line);
    assert.equal(seen.isolated, true);
    assert.equal(dirname(seen.home), runtime);
    assert.equal(seen.homeMode, 0o700);
    assert.equal(seen.mode, 0o600);
    assert.equal(seen.keyMatches, true);
    assert.equal(seen.keyOnArgv, false);
    assert.equal(seen.keyInEnv, false);
    assert.deepEqual(seen.args, ['run', '--standalone', '--log-level', 'none', ...args]);
    assert.equal(seen.config.model, 'spark/local/model');
    assert.deepEqual(seen.config.enabled_providers, ['spark']);
    assert.deepEqual(seen.config.provider.spark.options, {baseURL: 'http://spark.invalid/v1'});
    assert.equal(seen.config.permission.read[spark + '/**'], 'deny');
    assert.equal(seen.config.permission.edit['/private/example/**'], 'deny');
    assert.equal(output, 'stdout <redacted>');
    assert.equal(result.stderr, 'stderr <redacted>');
    assert.equal(readFileSync(global, 'utf8'), original);
    assert.deepEqual(readdirSync(runtime), []);
  }
});

test('hands its own stdin to the CLI unchanged', (t) => {
  const {spark, env} = fixture(t);
  writeConfig(spark);
  writeFileSync(join(spark, 'token'), dummyKey, {mode: 0o600});
  const input = 'piped prompt\nsecond line\n';
  const result = spawnSync(wrapper, ['task'], {
    env: {...env, DUMMY_STDIN: '1'}, input, encoding: 'utf8', timeout: 5000,
  });
  assert.equal(result.status, 0, result.stderr);
  const [line] = result.stdout.trimEnd().split('\n');
  assert.equal(JSON.parse(line).stdin, input);
});

test('does not import Python modules from the working directory', (t) => {
  const {spark, env} = fixture(t);
  writeConfig(spark);
  writeFileSync(join(spark, 'token'), dummyKey, {mode: 0o600});
  const project = mkdtempSync(join(tmpdir(), 'spark-opencode-project-'));
  t.after(() => rmSync(project, {recursive: true, force: true}));
  const marker = join(project, 'hijacked');
  writeFileSync(join(project, 'json.py'), `open(${JSON.stringify(marker)}, 'w').close()\nraise SystemExit(99)\n`);
  const result = spawnSync(wrapper, ['task'], {cwd: project, env, encoding: 'utf8', timeout: 5000});
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(readdirSync(project), ['json.py']);
});

test('fails before starting OpenCode when Spark config or token is missing', (t) => {
  const {spark, runtime, env} = fixture(t);
  for (const name of ['env', 'token']) {
    const result = spawnSync(wrapper, ['task'], {env, encoding: 'utf8'});
    assert.equal(result.status, 2);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, new RegExp('missing.*spark-llm/' + name));
    assert.deepEqual(readdirSync(runtime), []);
    if (name === 'env') writeConfig(spark);
  }
});

test('rejects a token file with public permissions', (t) => {
  const {spark, runtime, env} = fixture(t);
  writeConfig(spark);
  const token = join(spark, 'token');
  writeFileSync(token, dummyKey);
  chmodSync(token, 0o644);
  const result = spawnSync(wrapper, ['task'], {env, encoding: 'utf8'});
  assert.equal(result.status, 2);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /token must be mode 600/);
  assert.deepEqual(readdirSync(runtime), []);
});

test('rejects options that can override the private run', (t) => {
  const {spark, runtime, env} = fixture(t);
  writeConfig(spark);
  writeFileSync(join(spark, 'token'), dummyKey, {mode: 0o600});
  for (const args of [
    ['--server=example.invalid'], ['--standalone=false'], ['--no-standalone'],
    ['--log-level', 'all'], ['--print-logs'], ['--wizard'],
  ]) {
    const result = spawnSync(wrapper, args, {env, encoding: 'utf8'});
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /options are managed by the wrapper/);
    assert.deepEqual(readdirSync(runtime), []);
  }
});

test('removes the temporary config even if the CLI ignores SIGTERM', {timeout: 5000}, async (t) => {
  const {spark, runtime, env} = fixture(t);
  writeConfig(spark);
  writeFileSync(join(spark, 'token'), dummyKey, {mode: 0o600});
  const child = spawn(wrapper, ['task'], {env: {...env, DUMMY_WAIT: 'ignore-term'}});
  t.after(() => child.kill('SIGTERM'));
  const exited = once(child, 'close');
  const [ready] = await Promise.race([once(child.stdout, 'data'), exited.then(() => [])]);
  assert.ok(ready, 'dummy CLI should start');
  assert.equal(readdirSync(runtime).length, 1);
  child.kill('SIGTERM');
  assert.deepEqual(await exited, [143, null]);
  assert.deepEqual(readdirSync(runtime), []);
});
