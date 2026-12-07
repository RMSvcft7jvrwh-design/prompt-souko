# 第2工程 SQLite WASM・OPFSの独立技術検証

基準は第1工程のGitHubブランチ先端 `5f833ad919361d9956838624daaac504b574948d`。リポジトリの `main` は作業開始時点で `fa159b268e375a6fe3b47ff3023e374a90344f79`。検証ページ、依存関係、テストは `spikes/opfs/` に置いた。固定した開発依存は SQLite WASM `3.54.1-build1` と Playwright `1.65.2`。

## 採用候補と制約

- `opfs-sahpool` を第一候補とする。専用WorkerからSQLiteを開き、通常の静的配信を想定してCOOP・COEPなし、`crossOriginIsolated === false` で検証する。
- 同じオリジンの同じ検証DBには一つのタブだけが接続する。ページ側のWeb Locksを取得したタブだけ専用Workerを起動する。後から開いたタブは操作を無効にしてロック解放を待ち、取得できた時点で保存済みデータを開く。同時書き込みや同期は対象外。
- VFSに `preserveOnInitFailure: true` を明示し、初期化に失敗した際は操作を停止する。初期化の一部に失敗したOPFSの復旧と保持は、今回の障害注入の対象外。
- 公式の `opfs` VFSはCOOP・COEPヘッダーを前提とする。複数タブ同時接続が要件になった場合は `opfs`／`opfs-wl` を含めて再評価する。

[SQLite WASM 永続化オプション](https://sqlite.org/wasm/doc/trunk/persistence.md) · [WebKitのブラウザー保存ポリシー](https://webkit.org/blog/14403/updates-to-storage-policy/) · [PlaywrightのOPFSに関する制約](https://playwright.dev/docs/api/class-browsercontext#browser-context-storage-state)

## テスト範囲

静的なローカルHTTPサーバーと合成データのみを使用。各エンジンで通常プロファイルを使い、永続性を確認するときは同じオリジンとプロファイルでブラウザーを起動し直す。WASMの取得失敗は対象のリクエストを遮断し、それが実際に発生したことと操作の停止を検査する。

Playwright 1.58.2のLinux WPE WebKit 26.0では、永続プロファイルでもWorkerに `navigator.storage.getDirectory` が公開されず、成功系の入口で停止した。Playwright 1.65.2のWebKit 27.2で条件を再検証した。Linux上でiPhone 14のデバイス設定を適用した結果であり、Safari実機の挙動は未確認。

## 実測結果

| 検証 | Chromium 159 | Linux WebKit 27.2・iPhone 14相当 |
| --- | --- | --- |
| 書き込み・取消・整合性検査・再読込・ブラウザー再起動 | 成功 | 成功 |
| 2タブ目の操作停止と先行タブを閉じた後の引き継ぎ | 成功 | 成功 |
| ページの読み込み完了後、通信断状態で書き込み・読取 | 成功 | 成功 |
| WASM取得失敗時のエラー表示と書き込み停止 | 成功 | 成功 |

検証ページは8件成功、失敗・スキップは0件。第1工程の回帰テストも52件成功。先行タブを閉じてもWebKitではロック解放がすぐ反映されない場合があったため、後続タブはWeb Locksの待ち行列を使って取得し、完了後に操作を再開する。

## 次工程の条件

設計段階では、保存の利用可否、初期化失敗、タブ競合を呼び出し元に返せるRepository境界を設計できる。本番でOPFSへ切り替える前に、iPhoneの通常Safariとホーム画面起動で保存・アプリ終了・再起動を確認する。GitHub Pages実配信の応答・MIME、通信断からの再起動、OSによるストレージ回収、容量不足、異常終了、バックアップ／復元は今回未検証。
