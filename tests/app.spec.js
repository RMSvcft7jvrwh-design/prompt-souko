const { test, expect } = require('@playwright/test');
const { readFile } = require('node:fs/promises');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');

const itemsKey = 'puronputo-souko-items';
const sortKey = 'puronputo-souko-sort';
const sample = {
  id: 'sample-"<&', title: '検索タイトル', purpose: '分類🌿', description: '説明「記号」',
  body: '本文🐈 <b>タグ</b> & "引用"\n' + '長文'.repeat(1000),
  labelColor: '#74aaa0', createdAt: 1700000000000, updatedAt: 1710000000000
};

async function start(page, { raw, sort, deny = false } = {}) {
  await page.addInitScript(({ raw, sort, deny, itemsKey, sortKey }) => {
    if (location.protocol === 'file:') return;
    if (!sessionStorage.getItem('test-seeded')) {
      if (raw !== undefined) localStorage.setItem(itemsKey, raw);
      if (sort !== undefined) localStorage.setItem(sortKey, sort);
      sessionStorage.setItem('test-seeded', '1');
    }
    if (deny) Object.defineProperty(window, 'localStorage', {
      get() { throw new DOMException('denied', 'SecurityError'); }
    });
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (window.failWrites && this === localStorage) {
        throw new DOMException('full', 'QuotaExceededError');
      }
      return setItem.call(this, key, value);
    };
  }, { raw, sort, deny, itemsKey, sortKey });
  await page.goto('/');
}

const seed = (page, items = [sample], sort) => start(page, { raw: JSON.stringify(items), sort });
const card = page => page.locator('.prompt-card').first();
const toast = page => page.locator('#toast');
const data = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), itemsKey);
const click = (page, selector) => page.locator(selector).click();
const expand = page => click(page, '.prompt-card:first-child [data-action=toggle]');
const upload = (page, body) => page.locator('#importFileInput').setInputFiles({
  name: 'synthetic.json', mimeType: 'application/json', buffer: Buffer.from(body)
});

async function clipboard(page, { primary = true, fallback = true } = {}) {
  await page.evaluate(({ primary, fallback }) => {
    window.copied = null;
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      async writeText(text) {
        if (!primary) throw new Error('clipboard unavailable');
        window.copied = text;
      }
    } });
    document.execCommand = () => {
      if (fallback === 'throws') throw new Error('fallback unavailable');
      if (fallback) window.copied = document.querySelector('body > textarea').value;
      return fallback;
    };
  }, { primary, fallback });
}

test('初期表示・タイトル必須・登録・色と再読み込み', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await start(page);
  await expect(page.getByText('まだプロンプトがありません')).toBeVisible();
  await click(page, '#addButton');
  await page.locator('#newTitle').fill('  ');
  await click(page, '#saveAdd');
  await expect(page.locator('#titleError')).toBeVisible();
  await page.locator('#newTitle').fill('  日本語🌱  ');
  await page.locator('#newPurpose').fill('用途');
  await click(page, '#newColorOptions [data-color="#74aaa0"]');
  await click(page, '#saveAdd');
  await expect(toast(page)).toHaveText('追加しました');
  await expect(card(page)).toContainText('日本語🌱');
  await expect(card(page)).toContainText('未入力');
  const saved = await data(page);
  expect(saved).toEqual([expect.objectContaining({
    title: '日本語🌱', purpose: '用途', description: '', body: '', labelColor: '#74aaa0'
  })]);
  await page.reload();
  await expect(card(page).locator('.purpose-chip')).toHaveCSS('background-color', 'rgb(116, 170, 160)');
  expect(await data(page)).toEqual(saved);
  expect(errors).toEqual([]);
});

test('編集・削除キャンセル・削除', async ({ page }) => {
  await seed(page);
  await expand(page);
  await click(page, '[data-action=edit]');
  await page.locator('.edit-form [name=title]').fill('');
  await click(page, '[data-action=save-edit]');
  await expect(page.locator('[data-edit-error]')).toBeVisible();
  await page.locator('.edit-form [name=title]').fill('更新済み');
  await click(page, '[data-action=save-edit]');
  await expect(toast(page)).toHaveText('更新しました');
  expect(await data(page)).toEqual([{ ...sample, title: '更新済み', updatedAt: expect.any(Number) }]);
  await click(page, '[data-action=delete]');
  await click(page, '[data-dialog-cancel]');
  await expect(card(page)).toBeVisible();
  await click(page, '[data-action=delete]');
  await click(page, '[data-dialog-confirm]');
  await expect(toast(page)).toHaveText('削除しました');
  expect(await data(page)).toEqual([]);
});

test('4項目検索と4種類の並び替え', async ({ page }) => {
  const records = [
    { ...sample, title: 'Bravo検索タイトル', purpose: 'Z分類🌿', createdAt: 3, updatedAt: 1 },
    { ...sample, id: 'second', title: 'Charlie', purpose: 'A', description: '', body: '', createdAt: 2, updatedAt: 3 },
    { ...sample, id: 'third', title: 'Alpha', purpose: 'M', description: '', body: '', createdAt: 1, updatedAt: 2 }
  ];
  await seed(page, records);
  const search = page.locator('#searchInput');
  for (const term of ['検索タイトル', '分類🌿', '説明「記号」', '<b>タグ</b>']) {
    await search.fill(term);
    await expect(page.locator('.prompt-card')).toHaveCount(1);
    await expect(card(page).locator('mark').first()).toHaveText(term);
  }
  await search.fill('存在しない語');
  await expect(page.locator('.no-results')).toBeVisible();
  await click(page, '#searchClear');
  const cases = [
    ['created-desc', ['Bravo検索タイトル', 'Charlie', 'Alpha']],
    ['updated-desc', ['Charlie', 'Alpha', 'Bravo検索タイトル']],
    ['title-asc', ['Alpha', 'Bravo検索タイトル', 'Charlie']],
    ['purpose-asc', ['Charlie', 'Alpha', 'Bravo検索タイトル']]
  ];
  for (const [mode, titles] of cases) {
    await click(page, '#sortButton');
    await click(page, `[data-sort="${mode}"]`);
    await expect(page.locator('.card-title')).toHaveText(titles);
  }
  await page.reload();
  await expect(page.locator('#sortLabel')).toHaveText('用途順');
});

test('全文とコピー・長文・日本語・絵文字・HTML文字の表示', async ({ page }) => {
  await seed(page);
  await clipboard(page);
  await expand(page);
  await click(page, '[data-action=view-full]');
  await expect(page.locator('.full-body-text')).toHaveJSProperty('textContent', sample.body);
  await expect(page.locator('.full-body-text b')).toHaveCount(0);
  await click(page, '[data-copy-full]');
  await expect(toast(page)).toHaveText('コピーしました');
  expect(await page.evaluate(() => window.copied)).toBe(sample.body);
  await click(page, '[data-close-full]');
  await clipboard(page, { primary: false });
  await click(page, '[data-action=copy-field][data-field=title]');
  await expect.poll(() => page.evaluate(() => window.copied)).toBe(sample.title);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);
});

test('空の本文はコピーしない', async ({ page }) => {
  await seed(page, [{ ...sample, body: '' }]);
  await expand(page);
  await click(page, '[data-action=copy-body]');
  await expect(toast(page)).toHaveText('コピーする内容がありません');
});

test('旧形式とJSON出力・追加・置き換え・復元後の完全一致', async ({ page }) => {
  await seed(page, [sample], 'title-asc');
  await expect(page.locator('#sortLabel')).toHaveText('タイトル順');
  await click(page, '#menuButton');
  const downloadPromise = page.waitForEvent('download');
  await click(page, '[data-action=export]');
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^puronputo-souko-\d{4}-\d\d-\d\d\.json$/);
  const json = await readFile(await download.path(), 'utf8');
  expect(JSON.parse(json)).toEqual({
    app: 'puronputo-souko', version: 1, exportedAt: expect.any(String), items: [sample]
  });

  const legacy = { ...sample, id: 'legacy', title: '旧形式' };
  await upload(page, JSON.stringify([legacy]));
  await click(page, '[data-dialog-confirm]');
  expect(await data(page)).toEqual([legacy, sample]);
  await upload(page, json);
  await click(page, '[data-dialog-extra]');
  expect(await data(page)).toEqual([sample]);
  await page.reload();
  await expect(card(page)).toContainText(sample.title);
  expect(await data(page)).toEqual([sample]);
});

test('file URLで設定なしに起動できる', async ({ page }) => {
  await page.goto(pathToFileURL(resolve(__dirname, '../index.html')).href);
  await expect(page.getByRole('heading', { name: 'ぷろんぷと倉庫' })).toBeVisible();
  await expect(page.getByText('まだプロンプトがありません')).toBeVisible();
  await click(page, '#addButton');
  await expect(page.locator('#sheetOverlay')).toBeVisible();
});

test('基準版と空画面・カード・登録画面の画像が一致する', async ({ page }) => {
  test.skip(!process.env.PROMPT_SOUKO_BASELINE, '比較には基準版のディレクトリを指定する');
  const baselineUrl = 'http://127.0.0.1:8171/';
  await start(page);
  const snapshot = filename => page.screenshot({
    animations: 'disabled', caret: 'hide', path: test.info().outputPath(filename)
  });
  const compare = async (prepare, name) => {
    await page.goto(baselineUrl);
    await prepare();
    const reference = await snapshot(`${name}-baseline.png`);
    await page.goto('/');
    await prepare();
    const current = await snapshot(`${name}-current.png`);
    expect(current.equals(reference), name).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);
  };
  await compare(async () => expect(page.locator('.empty-state')).toBeVisible(), 'empty');
  const prepareCard = async () => {
    await page.evaluate(({ itemsKey, sample }) => localStorage.setItem(itemsKey, JSON.stringify([sample])), { itemsKey, sample });
    await page.reload();
    await expand(page);
  };
  await compare(prepareCard, 'card');
  await compare(async () => {
    await click(page, '#addButton');
    await expect(page.locator('#newTitle')).toBeFocused();
  }, 'add');
});

const writeCases = [
  ['登録', async page => {
    await click(page, '#addButton');
    await page.locator('#newTitle').fill('下書き');
    return ['#saveAdd', '#newTitle', '下書き', '追加しました'];
  }],
  ['編集', async page => {
    await expand(page);
    await click(page, '[data-action=edit]');
    await page.locator('.edit-form [name=title]').fill('編集の下書き');
    return ['[data-action=save-edit]', '.edit-form [name=title]', '編集の下書き', '更新しました'];
  }],
  ['削除', async page => {
    await expand(page);
    await click(page, '[data-action=delete]');
    return ['[data-dialog-confirm]', '[data-dialog-confirm]', null, '削除しました'];
  }],
  ...[['追加', 'confirm', '1件追加しました'], ['置き換え', 'extra', '1件で置き換えました']]
    .map(([name, action, success]) => [`JSON${name}`, async page => {
      await upload(page, JSON.stringify([{ ...sample, id: 'incoming', title: '取り込み' }]));
      const button = `[data-dialog-${action}]`;
      return [button, button, null, success];
    }])
];

for (const [name, prepare] of writeCases) {
  test(`@bug BUG-001 ${name}の保存が失敗しても内容を保持し再試行できる`, async ({ page }) => {
    await seed(page);
    const [button, retained, value, success] = await prepare(page);
    await page.evaluate(() => { window.failWrites = true; });
    await click(page, button);
    await expect(toast(page)).toHaveText('保存に失敗しました');
    await expect(page.locator('.prompt-card')).toHaveCount(1);
    expect(await data(page)).toEqual([sample]);
    await expect(page.locator(retained)).toBeVisible();
    if (value !== null) await expect(page.locator(retained)).toHaveValue(value);
    await page.evaluate(() => { window.failWrites = false; });
    await click(page, button);
    await expect(toast(page)).toHaveText(success);
    expect(await data(page)).not.toEqual([sample]);
  });
}

test('@bug BUG-002 ストレージのアクセス拒否を報告して書き込まない', async ({ page }) => {
  await start(page, { deny: true, raw: JSON.stringify([sample]) });
  await expect(page.getByRole('alert')).toContainText('アクセス');
  await expect(page.getByRole('alert')).toContainText('再読み込み');
  await expect(page.locator('#addButton')).toBeDisabled();
  await expect(page.locator('#sortButton')).toBeDisabled();
  await upload(page, JSON.stringify([sample]));
  await expect(page.locator('[data-dialog-extra]')).toHaveCount(0);
  await page.goto('/index.html?recover');
  await expect(page.getByRole('alert')).toBeVisible();
});

for (const raw of ['{', '', '{}', JSON.stringify([sample, { title: ['不正'] }])]) {
  test(`@bug BUG-002 保存データを保全する ${JSON.stringify(raw.slice(-35))}`, async ({ page }) => {
    await start(page, { raw });
    await expect(page.getByRole('alert')).toContainText('保存データ');
    await expect(page.locator('#addButton')).toBeDisabled();
    await expect(page.locator('#sortButton')).toBeDisabled();
    await upload(page, JSON.stringify([sample]));
    await expect(page.locator('[data-dialog-extra]')).toHaveCount(0);
    expect(await page.evaluate(key => localStorage.getItem(key), itemsKey)).toBe(raw);
  });
}

for (const fallback of [false, 'throws']) {
  test(`@bug BUG-003 代替コピー失敗 ${fallback}`, async ({ page }) => {
    await seed(page);
    await clipboard(page, { primary: false, fallback });
    await expand(page);
    const copy = page.locator('[data-action=copy-body]');
    await copy.click();
    await expect(toast(page)).toHaveText('コピーできませんでした');
    await expect(copy).toHaveText('コピー');
    await expect(page.locator('body > textarea')).toHaveCount(0);
  });
}

for (const [action, expectedCount] of [['confirm', 4], ['extra', 3]]) {
  test(`@bug BUG-004 ID重複を解消する ${action}`, async ({ page }) => {
    await seed(page);
    const incoming = [
      { ...sample, title: '重複1' },
      { ...sample, title: '重複2' },
      { ...sample, id: 'keep', title: '維持' }
    ];
    await page.evaluate(() => {
      const ids = ['keep', 'fresh-one', 'fresh-one', 'fresh-two'];
      Object.defineProperty(crypto, 'randomUUID', { value: () => ids.shift() });
    });
    await upload(page, JSON.stringify({ items: incoming }));
    await click(page, `[data-dialog-${action}]`);
    const result = await data(page);
    expect(result).toHaveLength(expectedCount);
    expect(new Set(result.map(item => item.id)).size).toBe(expectedCount);
    expect(result[2]).toEqual(incoming[2]);
    expect(result.slice(0, 3).map(({ id, ...item }) => item))
      .toEqual(incoming.map(({ id, ...item }) => item));
    if (action === 'confirm') expect(result[3]).toEqual(sample);
    else expect(result[0]).toEqual(incoming[0]);
  });
}

test('@bug BUG-004 不正なインポートで既存データを維持する', async ({ page }) => {
  await seed(page);
  await upload(page, '{');
  await expect(toast(page)).toHaveText('読み込みに失敗しました（不正なファイル）');
  for (const invalid of [
    { items: {} }, [sample, null], [sample, []], [sample, { ...sample, title: {} }],
    [sample, { ...sample, title: '  ' }], [sample, { ...sample, createdAt: false }]
  ]) {
    await upload(page, JSON.stringify(invalid));
    await expect(toast(page)).toHaveText('読み込みに失敗しました（形式が不正です）');
    await expect(page.locator('[data-dialog-extra]')).toHaveCount(0);
    expect(await data(page)).toEqual([sample]);
  }
  await upload(page, '[]');
  await expect(toast(page)).toHaveText('読み込める内容がありませんでした');
  expect(await data(page)).toEqual([sample]);
});

test('@bug BUG-002 保存済みの重複IDは自動変更せず退避を案内する', async ({ page }) => {
  const raw = JSON.stringify([sample, { ...sample, title: '別のレコード' }]);
  await start(page, { raw });
  await expect(page.getByRole('alert')).toContainText('保存済みのIDが重複しています');
  await expect(page.getByRole('alert')).toContainText('退避');
  await expect(page.locator('#addButton')).toBeDisabled();
  expect(await page.evaluate(key => localStorage.getItem(key), itemsKey)).toBe(raw);
});

test('JSONで任意項目が省略された旧データと日時0を保持する', async ({ page }) => {
  const dated = { ...sample, id: 'dated', createdAt: 0, updatedAt: 0 };
  await seed(page, [dated]);
  await upload(page, JSON.stringify([{ title: '旧形式・任意項目なし' }]));
  await click(page, '[data-dialog-confirm]');
  const [legacy, original] = await data(page);
  expect(legacy).toEqual({
    id: expect.any(String), title: '旧形式・任意項目なし', purpose: '', description: '',
    body: '', labelColor: '#a69d92', createdAt: expect.any(Number), updatedAt: expect.any(Number)
  });
  expect(legacy.id).not.toBe(original.id);
  expect(legacy.updatedAt).toBe(legacy.createdAt);
  expect(original).toEqual(dated);
  await page.reload();
  await expect(page.locator('.prompt-card')).toHaveCount(2);
  expect(await data(page)).toEqual([legacy, dated]);
});

test('既存の先頭改行とCRLFを全文表示と別項目の編集で保持する', async ({ page }) => {
  const item = { ...sample, description: '\n説明\r\n2行目', body: '\n本文\r\n' + sample.body };
  await seed(page, [item]);
  await expand(page);
  await click(page, '[data-action=view-full]');
  await expect(page.locator('.full-body-text')).toHaveJSProperty('textContent', item.body);
  await click(page, '[data-close-full]');
  await click(page, '[data-action=edit]');
  await expect(page.locator('.edit-form [name=body]')).toHaveValue(item.body.replaceAll('\r\n', '\n'));
  await page.locator('.edit-form [name=title]').fill('タイトルのみ変更');
  await click(page, '[data-action=save-edit]');
  expect(await data(page)).toEqual([{ ...item, title: 'タイトルのみ変更', updatedAt: expect.any(Number) }]);
});

test('Repositoryの保存待ちに二重操作を止め、失敗時は入力を保持して再試行できる', async ({ page }) => {
  const source = await readFile(resolve(__dirname, '../js/storage.js'), 'utf8');
  await page.route('**/js/storage.js', route => route.fulfill({
    contentType: 'application/javascript',
    body: source + `
      const originalFactory = PromptSouko.createLocalStorageRepository;
      PromptSouko.createLocalStorageRepository = () => {
        const repository = originalFactory();
        return {
          readAll: repository.readAll,
          async replaceAll(items) {
            window.writeCalls = (window.writeCalls || 0) + 1;
            const choice = await new Promise(resolve => { window.finishWrite = resolve; });
            if (choice === 'reject') throw new Error('synthetic failure');
            return repository.replaceAll(items);
          }
        };
      };
    `
  }));
  await seed(page);
  await click(page, '#addButton');
  await page.locator('#newTitle').fill('非同期の下書き');
  await click(page, '#saveAdd');
  await expect(page.locator('#sheetOverlay')).toHaveJSProperty('inert', true);
  await expect(page.locator('#newTitle')).toHaveValue('非同期の下書き');
  await page.locator('#saveAdd').dispatchEvent('click');
  expect(await page.evaluate(() => window.writeCalls)).toBe(1);
  expect(await data(page)).toEqual([sample]);
  await page.evaluate(() => window.finishWrite('reject'));
  await expect(toast(page)).toHaveText('保存に失敗しました');
  await expect(page.locator('#sheetOverlay')).toHaveJSProperty('inert', false);
  await expect(page.locator('#newTitle')).toHaveValue('非同期の下書き');
  await click(page, '#saveAdd');
  await page.evaluate(() => window.finishWrite('resolve'));
  await expect(toast(page)).toHaveText('追加しました');
  await expect(page.locator('#sheetOverlay')).toBeHidden();
  expect((await data(page)).map(item => item.title)).toEqual([sample.title, '非同期の下書き']);
});

test('読み込みから変更された別タブの保存を上書きしない', async ({ page, context }) => {
  await seed(page);
  const other = await context.newPage();
  await other.goto('/');
  await expect(card(other)).toContainText(sample.title);
  await click(page, '#addButton');
  await page.locator('#newTitle').fill('先行タブ');
  await click(page, '#saveAdd');
  await expect(toast(page)).toHaveText('追加しました');
  const committed = await data(page);

  await click(other, '#addButton');
  await other.locator('#newTitle').fill('後続タブの下書き');
  await click(other, '#saveAdd');
  await expect(toast(other)).toHaveText('別タブで更新されました。入力を控えて再読み込みしてください');
  await expect(other.locator('#newTitle')).toHaveValue('後続タブの下書き');
  expect(await data(other)).toEqual(committed);
  await other.reload();
  await expect(other.locator('.prompt-card')).toHaveCount(2);
});

test('Repositoryは読み込み前・破損読み込み後・無効な一覧の書き込みを拒否する', async ({ page }) => {
  await start(page);
  const result = await page.evaluate(async key => {
    let raw = '{';
    let writes = 0;
    const repository = PromptSouko.createLocalStorageRepository(() => ({
      getItem: () => raw,
      setItem(k, value) {
        if (k !== key) throw new Error('wrong key');
        raw = value;
        writes++;
      }
    }));
    const beforeRead = await repository.replaceAll([]);
    const damaged = await repository.readAll();
    const afterFailure = await repository.replaceAll([]);
    const preserved = raw;
    raw = null;
    const missing = await repository.readAll();
    const invalid = await repository.replaceAll([{ title: '不完全なデータ' }]);
    const saved = await repository.replaceAll([]);
    return { beforeRead, damaged, afterFailure, preserved, missing, invalid, saved, writes };
  }, itemsKey);
  expect(result.beforeRead.error.kind).toBe('not-ready');
  expect(result.damaged.error.kind).toBe('invalid-data');
  expect(result.afterFailure.error.kind).toBe('not-ready');
  expect(result.preserved).toBe('{');
  expect(result.missing).toEqual({ ok: true, items: [] });
  expect(result.invalid.error.kind).toBe('invalid-data');
  expect(result.saved).toEqual({ ok: true });
  expect(result.writes).toBe(1);
});
