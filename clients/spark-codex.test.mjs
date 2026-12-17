// Offline tests for clients/bin/spark-codex.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const wrapper = fileURLToPath(new URL('./bin/spark-codex', import.meta.url));
const dummyKey = 'dummy-spark-key';

function fixture(t) {
  const home = mkdtempSync(join(tmpdir(), 'spark-codex-test-'));
  t.after(() => rmSync(home, {recursive: true, force: true}));
  const spark = join(home, '.config', 'spark-llm');
  const codexDir = join(home, '.codex');
  const bin = join(home, 'bin');
  for (const path of [spark, codexDir, bin]) {
    mkdirSync(path, {recursive: true});
  }
  const globalConfig = join(codexDir, 'config.toml');
  const original = 'model = "other/global"\n';
  writeFileSync(globalConfig, original);
  const cli = join(bin, 'codex');
  writeFileSync(cli, `#!/usr/bin/env node
const env = process.env;
const args = process.argv.slice(2);
const key = ${JSON.stringify(dummyKey)};
let stdin = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', chunk => { stdin += chunk; });
process.stdin.on('end', () => {
  console.log(JSON.stringify({
    args,
    stdin,
    home: env.HOME,
    tokenMatches: env.SPARK_LLM_TOKEN === key,
    keyOnArgv: args.some(arg => arg.includes(key)),
    keyInOtherEnv: Object.entries(env)
      .some(([name, value]) => name !== 'SPARK_LLM_TOKEN' && String(value).includes(key)),
  }));
  process.stderr.write('dummy stderr\\n');
  process.exitCode = Number(env.DUMMY_STATUS || 0);
});
`, {mode: 0o755});
  chmodSync(cli, 0o755);
  return {
    spark, globalConfig, original,
    env: {
      HOME: home,
      PATH: [bin, dirname(process.execPath), process.env.PATH].join(':'),
    },
  };
}

function writeConfig(spark) {
  writeFileSync(join(spark, 'env'),
    'SPARK_LLM_BASE_URL=http://spark.invalid\nSPARK_LLM_MODEL=local/model\nSPARK_LLM_DENY_READ=/private/example\n',
    {mode: 0o600});
}

test('isolates config, passes arguments through and keeps the key out of argv and output', (t) => {
  const {spark, globalConfig, original, env} = fixture(t);
  writeConfig(spark);
  writeFileSync(join(spark, 'token'), dummyKey + '\n', {mode: 0o600});

  const args = ['-C', 'dir with spaces', '-s', 'workspace-write', '--', 'task with "quotes"; echo unexpected', ''];
  const prefix = [
    'exec',
    '--ignore-user-config',
    '--ephemeral',
    '--skip-git-repo-check',
    '-c', 'model_providers.spark={name="Spark vLLM",base_url="http://spark.invalid/v1",' +
      'env_key="SPARK_LLM_TOKEN",wire_api="responses",stream_idle_timeout_ms=600000}',
    '-c', 'model_provider="spark"',
    '-m', 'local/model',
    '-c', 'model_context_window=262144',
    '-c', 'web_search="disabled"',
    '-c', 'model_reasoning_summary="none"',
    '-c', 'features.multi_agent=false',
  ];
  for (const status of [0, 17]) {
    const result = spawnSync(wrapper, args, {
      env: {...env, DUMMY_STATUS: String(status)},
      input: 'stdin must be ignored',
      encoding: 'utf8',
      timeout: 5000,
    });
    assert.equal(result.status, status, result.stderr);
    assert.ok(!result.stdout.includes(dummyKey));
    assert.ok(!result.stderr.includes(dummyKey));
    assert.equal(result.stderr, 'dummy stderr\n');
    const seen = JSON.parse(result.stdout.trimEnd());
    assert.equal(seen.home, env.HOME);
    assert.equal(seen.stdin, '');
    assert.equal(seen.tokenMatches, true);
    assert.equal(seen.keyOnArgv, false);
    assert.equal(seen.keyInOtherEnv, false);
    assert.deepEqual(seen.args, [...prefix, ...args]);
    assert.equal(readFileSync(globalConfig, 'utf8'), original);
  }
});

test('fails before starting Codex when Spark config or token is missing', (t) => {
  const {spark, globalConfig, original, env} = fixture(t);
  for (const name of ['env', 'token']) {
    const result = spawnSync(wrapper, ['task'], {env, encoding: 'utf8', timeout: 5000});
    assert.equal(result.status, 2);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, new RegExp('missing.*spark-llm/' + name));
    assert.equal(readFileSync(globalConfig, 'utf8'), original);
    if (name === 'env') writeConfig(spark);
  }
});

test('rejects a token file with public permissions before starting Codex', (t) => {
  const {spark, env} = fixture(t);
  writeConfig(spark);
  const token = join(spark, 'token');
  writeFileSync(token, dummyKey);
  chmodSync(token, 0o644);
  const result = spawnSync(wrapper, ['task'], {env, encoding: 'utf8', timeout: 5000});
  assert.equal(result.status, 2);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /token must be mode 600/);
  assert.ok(!result.stderr.includes(dummyKey));
});
