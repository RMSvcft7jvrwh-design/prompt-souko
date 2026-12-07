# SQLite WASM・OPFS 検証ページ

独立した静的ページで、合成レコードの書き込み、読み出し、トランザクションの取消を試す。SQLite 3.54.1 の `opfs-sahpool` を専用Workerで使用する。保存先はこのオリジンの `prompt-souko-phase02-opfs-probe` ディレクトリ内の検証専用DB。

## 実行方法

Node.js 22以上とPython 3を使用する。

```sh
cd spikes/opfs
npm ci
npx playwright install chromium webkit
npm test
```

Linuxで実行ライブラリが不足している場合はブラウザーインストール時に `--with-deps` を使う。テストは一時プロファイルとループバックの空きポートを使う。WebKitではOPFSを扱うため通常の永続プロファイルを起動する。

画面を開いて操作する場合は `npm run prepare:assets` を実行し、`python3 -m http.server 8182 --bind 127.0.0.1 --directory public` で配信する。ブラウザーで `http://127.0.0.1:8182/` を開く。別端末で試す場合は `public/` をHTTPSで静的配信する。

## 実機で確認する手順

1. 通常のSafariで開いて「保存する」を押す。表示される `rows` と `revisions` を記録する。
2. ページの再読込とSafariの終了・再起動を行い、同じURLで同じ値を確認する。
3. 保存後に別タブで同じURLを開き、操作が無効になることを確認する。先行タブを閉じ、後続タブが操作可能になったら保存済みの値を確認する。
4. 読み込み完了後に機内モードに切り替え、保存と読取を試す。
5. ホーム画面で独立起動できる配信が用意できた段階で、そのモード内で手順1〜4を再実施する。

実測と移行判断は [第2工程の検証記録](../../docs/PHASE_02_OPFS.md) を参照。
