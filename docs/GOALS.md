# 最終目標と工程

個人用プロンプト管理を、iPhone Safariとホーム画面で利用できる完全オフラインのPWAへ進化させる。SQLite WASMによるリレーショナルDBをOPFSに保存し、安全な既存データ移行、JSON・SQLiteファイルのバックアップと復元を可能にする。GitHub Pagesで無料配信し、利用にサーバー、Docker、アカウントを要せず、月額運用費0円を目指す。

| 工程 | 対象 |
| --- | --- |
| 1 | 現行版の保全、JavaScriptの責務分離、テスト基盤、既知の4不具合 |
| 2 | SQLite WASM・OPFSの独立技術検証 |
| 3 | Repository層の設計・実装 |
| 4 | DB設計・SQLite接続 |
| 5 | 既存データ移行・バックアップ・復元 |
| 6 | PWA化・完全オフライン対応 |
| 7 | 独立QA・実機検証・公開 |

各工程は個別に着手する。第1工程における基準と合格条件は [BASELINE.md](BASELINE.md) と [TEST_PLAN.md](TEST_PLAN.md) を参照。

第2工程の再現手順と結果は [PHASE_02_OPFS.md](PHASE_02_OPFS.md) を参照。

第3工程の保存契約と引き継ぎは [PHASE_03_REPOSITORY.md](PHASE_03_REPOSITORY.md) を参照。
