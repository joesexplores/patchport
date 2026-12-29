import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isSensitive, redact } from '../src/privacy.js';

test('excludes credentials and generated artifacts before reading', () => {
  for (const path of ['.env', 'app/.env.local', 'web/.npmrc', 'config/credentials.json',
    'release.PEM', 'a\\node_modules\\foo.js', '.ssh/config', 'dist/app.js',
    'app/package-lock.json', 'id_ed25519', 'service-account.json']) {
    assert.equal(isSensitive(path), true, path);
  }
  for (const path of ['src/envelope.js', 'README.md', 'test/privacy.test.js', 'lib/build.js']) {
    assert.equal(isSensitive(path), false, path);
  }
});

test('masks assignments, headers, credentials and tokens in patches', () => {
  for (const sample of ['+export MY_API_KEY="hidden value"', '-  "password": "hidden value",',
    'Bearer hidden123', 'Authorization: Basic hidden123', 'https://user:hidden@host.com',
    'sk-proj-hidden1234567890', 'ghp_hidden1234567890', '?access_token=hidden']) {
    const clean = redact(sample);
    assert.ok(clean.includes('[REDACTED]') && !clean.includes('hidden'), sample);
  }
  assert.equal(redact('+const size = 2;\n-foo()'), '+const size = 2;\n-foo()');
});

test('masks private keys across diff lines and at end of input', () => {
  const key = '+-----BEGIN RSA PRIVATE KEY-----\n+hidden\n -----END RSA PRIVATE KEY-----';
  assert.equal(redact(key + '\n+safe'), '+[REDACTED]\n+[REDACTED]\n [REDACTED]\n+safe');
  assert.ok(!redact(key.slice(0, key.indexOf('END'))).includes('hidden'));
});
