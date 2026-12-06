# ぷろんぷと倉庫

ブラウザ上でプロンプトを保存・検索・コピーするWebアプリです。

## 使用技術
HTML / CSS / JavaScript。データは localStorage に保存されます。

## ファイル構成
- index.html: HTML
- css/style.css: スタイル
- js/app.js: アプリの処理
- assets/: 将来の画像等の配置先

## 利用方法
index.html をブラウザで開くか、静的HTTPサーバーで配信してください。GitHub Pagesでも公開できます。file URLでの保存・コピーの挙動はブラウザに依存します。

既存データを維持するには同じオリジン・ブラウザを使用してください。公開先を変更する場合は事前にJSONを書き出し、新しい公開先で読み込んでください。
