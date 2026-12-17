// Offline tests for clients/bin/spark-env.sh, the shared config loader.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {chmodSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const loader = fileURLToPath(new URL('./bin/spark-env.sh', import.meta.url));
const dummyKey = 'dummy-spark-key';

function fixture(t) {
  const home = mkdtempSync(join(tmpdir(), 'spark-env-test-'));
  t.after(() => rmSync(home, {recursive: true, force: true}));
  const spark = join(home, '.config', 'spark-llm');
  mkdirSync(spark, {recursive: true});
  return {home, spark};
}

function writeConfig(spark, envText, {
  token = dummyKey, envMode = 0o600, tokenMode = 0o600,
} = {}) {
  const envFile = join(spark, 'env');
  writeFileSync(envFile, envText, {mode: envMode});
  chmodSync(envFile, envMode);
  if (token !== null) {
    const tokenFile = join(spark, 'token');
    writeFileSync(tokenFile, token, {mode: tokenMode});
    chmodSync(tokenFile, tokenMode);
  }
}

function runLoader(home, extraEnv = {}) {
  const script = 'source "$1"; spark_load_env; ' +
    'printf "%s\\n" "$SPARK_CONFIG_DIR" "$SPARK_TOKEN_FILE" "$SPARK_BASE_URL" "$SPARK_MODEL" "$SPARK_DENY_READ"';
  const result = spawnSync('bash', ['-c', script, 'bash', loader], {
    env: {HOME: home, PATH: process.env.PATH, ...extraEnv},
    encoding: 'utf8',
    timeout: 5000,
  });
  if (result.status !== 0) return result;
  const lines = result.stdout.replace(/\n$/, '').split('\n');
  return {
    ...result,
    configDir: lines[0],
    tokenFile: lines[1],
    baseUrl: lines[2],
    model: lines[3],
    denyRead: lines[4],
  };
}

test('loads config, applies defaults and honours SPARK_LLM_CONFIG_DIR', (t) => {
  const {home, spark} = fixture(t);
  writeConfig(spark, '# comment\n\nSPARK_LLM_BASE_URL=https://spark.invalid\nUNKNOWN_KEY=ignored\n');
  const defaults = runLoader(home);
  assert.equal(defaults.status, 0, defaults.stderr);
  assert.equal(defaults.configDir, spark);
  assert.equal(defaults.tokenFile, join(spark, 'token'));
  assert.equal(defaults.baseUrl, 'https://spark.invalid');
  assert.equal(defaults.model, 'ornith-1.5-35b-a3b-nvfp4');
  assert.equal(defaults.denyRead, '');

  const custom = join(home, 'custom-config');
  mkdirSync(custom, {recursive: true});
  writeConfig(custom,
    'SPARK_LLM_BASE_URL=http://spark.invalid:18888\nSPARK_LLM_MODEL=local/model\n' +
    'SPARK_LLM_DENY_READ=/private/one:/private/two\n');
  const loaded = runLoader(home, {SPARK_LLM_CONFIG_DIR: custom});
  assert.equal(loaded.status, 0, loaded.stderr);
  assert.equal(loaded.configDir, custom);
  assert.equal(loaded.tokenFile, join(custom, 'token'));
  assert.equal(loaded.baseUrl, 'http://spark.invalid:18888');
  assert.equal(loaded.model, 'local/model');
  assert.equal(loaded.denyRead, '/private/one:/private/two');
});

test('fails when env or token is missing or empty', (t) => {
  const {home, spark} = fixture(t);
  let result = runLoader(home);
  assert.equal(result.status, 2);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, new RegExp('missing ' + spark + '/env'));
  assert.ok(!result.stderr.includes(dummyKey));

  writeConfig(spark, 'SPARK_LLM_BASE_URL=http://spark.invalid\n', {token: null});
  result = runLoader(home);
  assert.equal(result.status, 2);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, new RegExp('missing or empty ' + spark + '/token'));

  writeConfig(spark, 'SPARK_LLM_BASE_URL=http://spark.invalid\n', {token: ''});
  result = runLoader(home);
  assert.equal(result.status, 2);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /missing or empty .*token/);
});

test('rejects env and token files with public permissions', (t) => {
  const {home, spark} = fixture(t);
  writeConfig(spark, 'SPARK_LLM_BASE_URL=http://spark.invalid\n', {envMode: 0o644});
  let result = runLoader(home);
  assert.equal(result.status, 2);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /env must be mode 600/);

  writeConfig(spark, 'SPARK_LLM_BASE_URL=http://spark.invalid\n', {tokenMode: 0o644});
  result = runLoader(home);
  assert.equal(result.status, 2);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /token must be mode 600/);
  assert.ok(!result.stderr.includes(dummyKey));
});

test('rejects invalid base URL, model and deny list', (t) => {
  const cases = [
    ['SPARK_LLM_BASE_URL=ftp://spark.invalid\n', /invalid SPARK_LLM_BASE_URL/],
    ['SPARK_LLM_BASE_URL=http://spark.invalid/path\n', /invalid SPARK_LLM_BASE_URL/],
    ['SPARK_LLM_BASE_URL=http://spark.invalid\nSPARK_LLM_MODEL=bad model\n', /invalid SPARK_LLM_MODEL/],
    ['SPARK_LLM_BASE_URL=http://spark.invalid\nSPARK_LLM_MODEL=ok-model\nSPARK_LLM_DENY_READ=relative/path\n',
      /invalid SPARK_LLM_DENY_READ/],
  ];
  for (const [envText, error] of cases) {
    const {home, spark} = fixture(t);
    writeConfig(spark, envText);
    const result = runLoader(home);
    assert.equal(result.status, 2, envText);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, error);
  }
});

test('reads values without evaluating them', (t) => {
  const {home, spark} = fixture(t);
  const marker = join(home, 'not-created');
  writeConfig(spark,
    'SPARK_LLM_BASE_URL=http://spark.invalid\nSPARK_LLM_MODEL=local/model\n' +
    `UNKNOWN_KEY=$(touch ${marker})\n`);
  let result = runLoader(home);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.model, 'local/model');
  assert.equal(existsSync(marker), false);

  writeConfig(spark, `SPARK_LLM_BASE_URL=http://spark.invalid\nSPARK_LLM_MODEL=$(touch ${marker})\n`);
  result = runLoader(home);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /invalid SPARK_LLM_MODEL/);
  assert.equal(existsSync(marker), false);
});
