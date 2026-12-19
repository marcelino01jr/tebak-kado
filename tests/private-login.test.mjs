import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { createGiftApi } from '../server/giftApi.ts';

async function createLogin(t) {
  const dir = mkdtempSync(join(tmpdir(), 'gift-test-'));
  const api = createGiftApi({ GIFT_DATA_DIR: dir, GIFT_BIRTHDAY_MARCEL: '01011988' });
  const server = api.app.listen(0, '127.0.0.1');
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    api.close();
    rmSync(dir, { recursive: true, force: true });
  });
  await once(server, 'listening');
  const login = async (extra, status = 200) => {
    const r = await fetch('http://127.0.0.1:' + server.address().port + '/api/couple/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ player: 'Marcel', code: '01011988', ...extra }),
    });
    assert.equal(r.status, status);
    return r.json();
  };
  return login;
}

test('A single letter works for setup and login, but blank answers do not', async t => {
  const login = await createLogin(t);
  const setup = { mode: 'setup', prompt: 'Apa huruf kesukaanku?' };
  await login({ ...setup, answer: '' }, 400);
  await login({ ...setup, answer: '   ' }, 400);
  assert.ok((await login({ ...setup, answer: 'A' })).token);
  await login({ mode: 'verify', answer: ' ' }, 400);
  assert.ok((await login({ mode: 'verify', answer: 'a' })).token);
});

test('Setup is single use and only private answers grant new sessions', async t => {
  const login = await createLogin(t);
  const setup = { mode: 'setup', prompt: 'Apa jawabannya?', answer: 'Contoh jawaban' };
  assert.deepEqual(await login({}), { challenge: true, setup: true, prompt: null });
  assert.ok((await login(setup)).token);
  assert.deepEqual(await login({}), { challenge: true, setup: false, prompt: setup.prompt });
  await login({ ...setup, answer: 'overwrite' }, 400);
  await login({ mode: 'verify', answer: 'overwrite' }, 400);
  assert.ok((await login({ mode: 'verify', answer: 'CONTOH  jawaban' })).token);
  for (let i = 0; i < 5; i++) {
    await login({ mode: 'verify', answer: 'bad' }, 400);
    if (i < 4) assert.equal((await login({})).setup, false);
  }
  await login({}, 429);
});
