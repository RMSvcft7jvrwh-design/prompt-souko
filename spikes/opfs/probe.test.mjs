import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { after, before, test } from 'node:test';
import { chromium, devices, webkit } from 'playwright';

let server;
let url;

before(async () => {
  server = spawn('python3', ['-u', '-m', 'http.server', '0', '--bind', '127.0.0.1'], {
    cwd: fileURLToPath(new URL('./public/', import.meta.url))
  });
  const port = await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.once('exit', code => reject(new Error(`HTTP server exited: ${code}`)));
    server.stdout.once('data', chunk => {
      const match = chunk.toString().match(/port (\d+)/);
      if (match) resolve(match[1]);
      else reject(new Error(chunk.toString()));
    });
  });
  url = `http://127.0.0.1:${port}/`;
});

after(() => server?.kill());

const fixture = { id: 1, body: '合成データ🌱\n2行目', revisions: 1 };

async function outcome(page, expectedState) {
  await page.waitForFunction(expected => {
    const state = document.querySelector('#status').dataset.state;
    return !['starting', 'busy'].includes(state) && (expected !== 'ready' || state !== 'contention');
  }, expectedState);
  const state = await page.locator('#status').getAttribute('data-state');
  const result = await page.locator('#result').textContent();
  assert.equal(state, expectedState, result);
  return result ? JSON.parse(result) : null;
}

async function open(page, expectedState = 'ready') {
  const response = await page.goto(url);
  assert.equal(response.headers()['cross-origin-opener-policy'], undefined);
  assert.equal(response.headers()['cross-origin-embedder-policy'], undefined);
  return outcome(page, expectedState);
}

async function command(page, name) {
  await page.locator(`[data-command="${name}"]`).click();
  const result = await outcome(page, 'ready');
  assert.equal(result.command, name);
  assert.equal(result.integrity, 'ok');
  return result.rows;
}

for (const [name, engine, options] of [
  ['Chromium', chromium, {}],
  ['iPhone 14相当 WebKit', webkit, devices['iPhone 14']]
]) {
  const launchProfile = profile => engine.launchPersistentContext(profile, options);
  const withProfile = async callback => {
    const profile = await mkdtemp(join(tmpdir(), 'prompt-opfs-'));
    let context;
    try {
      context = await launchProfile(profile);
      await callback(context);
    } finally {
      await context?.close();
      await rm(profile, { recursive: true, force: true });
    }
  };

  test(`${name} 保存・取消・リロード・ブラウザー再起動`, { timeout: 45000 }, async () => {
    const profile = await mkdtemp(join(tmpdir(), 'prompt-opfs-'));
    let context;
    try {
      context = await launchProfile(profile);
      const page = context.pages()[0] ?? await context.newPage();
      const initial = await open(page);
      assert.equal(initial.sqliteVersion, '3.54.1');
      assert.equal(initial.vfs, 'opfs-sahpool');
      assert.equal(initial.crossOriginIsolated, false);
      assert.deepEqual(initial.rows, []);
      assert.deepEqual(await command(page, 'write'), [fixture]);
      assert.deepEqual(await command(page, 'rollback'), [fixture]);
      await page.reload();
      assert.deepEqual((await outcome(page, 'ready')).rows, [fixture]);
      await context.close();
      context = await launchProfile(profile);
      assert.deepEqual((await open(context.pages()[0] ?? await context.newPage())).rows, [fixture]);
    } finally {
      await context?.close();
      await rm(profile, { recursive: true, force: true });
    }
  });

  test(`${name} 2タブ目を停止し、先行タブ終了後に復帰`, { timeout: 30000 }, async () => {
    await withProfile(async context => {
      const first = await context.newPage();
      await open(first);
      const second = await context.newPage();
      await open(second, 'contention');
      assert.equal(await second.locator('[data-command=write]').isDisabled(), true);
      assert.deepEqual(await command(first, 'write'), [fixture]);
      await first.close();
      assert.deepEqual((await outcome(second, 'ready')).rows, [fixture]);
    });
  });

  test(`${name} 読み込み済みのタブは通信断でも保存と読取が可能`, { timeout: 30000 }, async () => {
    await withProfile(async context => {
      const page = await context.newPage();
      await open(page);
      await context.setOffline(true);
      assert.equal(await page.evaluate(() => navigator.onLine), false);
      assert.deepEqual(await command(page, 'write'), [fixture]);
      assert.deepEqual(await command(page, 'read'), [fixture]);
    });
  });

  test(`${name} SQLite WASMが取得できない場合は操作を停止`, { timeout: 30000 }, async () => {
    await withProfile(async context => {
      const page = await context.newPage();
      let intercepted = false;
      await context.route('**/vendor/sqlite3.wasm', route => {
        intercepted = true;
        return route.abort();
      });
      await open(page, 'error');
      assert.equal(intercepted, true);
      assert.equal(await page.locator('[data-command=write]').isDisabled(), true);
    });
  });
}
