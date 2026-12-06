# ぷろんぷと倉庫

ブラウザー上でプロンプトを保存・検索・コピーするWebアプリです。HTML・CSS・JavaScriptで動作し、データはlocalStorageに保存されます。

## 利用方法

`index.html` をブラウザーで開くか、静的HTTPサーバーで配信してください。GitHub Pagesでも公開できます。file URLでの保存・コピーの挙動はブラウザーに依存します。

既存データを利用するには、同じオリジンとブラウザープロファイルを使用してください。公開先を変える場合は、移動前にメニューからJSONを書き出し、新しい公開先で読み込んでください。

保存領域へのアクセスを拒否された場合は、ブラウザーのサイトデータ設定を確認してページを再読み込みしてください。保存データの異常が表示された場合は、ブラウザーの開発者ツールから対象サイトのlocalStorageにある `puronputo-souko-items` の値をコピーし、端末上のファイルへ退避できます。正常なJSONバックアップがあれば、別のブラウザープロファイルでサイトを開いて復元できます。

## ファイル構成

- `index.html` は画面の骨組み、`css/style.css` はスタイルです。
- `js/` 内の各ファイルの担当は [設計判断](docs/DECISIONS.md) に記録しています。
- `assets/` は素材置き場、`tests/` はブラウザーテスト、`docs/` は開発記録です。

## テスト

Node.js 18以上、npm、Python 3が必要です。Linuxでブラウザーのシステム依存関係が足りない場合は、Playwrightのインストールに `--with-deps` を付けてください。

```sh
npm ci
npx playwright install chromium webkit
baseline_dir=$(mktemp -d)
git archive fa159b268e375a6fe3b47ff3023e374a90344f79 | tar -x -C "$baseline_dir"
PROMPT_SOUKO_BASELINE="$baseline_dir" npm test
```

環境変数なしの `npm test` では、基準版の画像比較だけをスキップします。テストはローカルのループバックを使用します。片方のブラウザーだけで実行するには、`npm test -- --project desktop-chromium` または `npm test -- --project iphone14-webkit` を使えます。

画像比較の基準画像と現行画像は `test-results/` にPNGで保存されます。
