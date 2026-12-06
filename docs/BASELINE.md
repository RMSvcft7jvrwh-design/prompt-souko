# 第1工程の比較基準

基準は `main` の `fa159b268e375a6fe3b47ff3023e374a90344f79`。作業用に新規クローンし、未コミット変更がなく、リモートに指定作業ブランチがないことを確認した。

| パス | 行数 | 役割 |
| --- | ---: | --- |
| `index.html` | 108 | ヘッダー、検索、一覧、追加シート、モーダルと通知の置き場、スクリプト読込 |
| `css/style.css` | 594 | 配色、フォント、カード、シート、モーダル、横幅別スタイル、動きの抑制 |
| `js/app.js` | 917 | 下表の全処理 |
| `assets/.gitkeep` | 0 | 空ディレクトリの保持 |
| `README.md` | 17 | 構成と起動方法 |

指示書との差は `js/app.js` の行数のみ（記載918行、`wc -l` 実測917行）。基準の画面は上記コミットを `git archive` で展開して再現できる。画像比較には空一覧、合成データを展開したカード、登録シートを使用した。

## 関数の責務と依存

| 関数 | 責務と主な参照先 |
| --- | --- |
| `loadItems`, `normalizeItem` | localStorageから配列を読み、レコードを規定の7フィールドへ補正。ID生成、既定色、現在時刻を参照 |
| `loadSort`, `saveSort`, `saveItems` | 並び順の検証と永続化、一覧の配列JSONの永続化。設定、state、localStorageを参照 |
| `cryptoRandomId`, `escapeHtml` | UUIDまたは時刻と乱数からIDを生成。入力文字列をマークアップで使えるようにエスケープ |
| `highlight`, `getSnippet`, `getVisibleItems` | 一致箇所の強調、抜粋、4フィールドの検索と4順序のソート。文字列、state、エスケープ処理を参照 |
| `render`, `renderEmptyState`, `renderNoResults`, `renderCard` | 件数・順序・一覧、空と検索結果なし、カード外枠と開閉状態の描画。stateと検索・描画関数を参照 |
| `renderDetails`, `renderDetailRow`, `renderBodyRow`, `renderEditForm` | 各フィールド、長文リンク、編集フォームを描画。stateの検索語、レコード、色とアイコンを参照 |
| `getTextColor`, `copyIcon`, `editIcon`, `deleteIcon` | 色定義から文字色を取得、操作アイコンのマークアップを返す |
| `bindContentEvents`, `handleContentAction`, `selectEditColor` | 描画後にクリックと入力欄の高さ調整を登録。カードIDからレコードを特定し、各操作へ振り分け |
| `saveEdit`, `saveNewItem`, `openDeleteDialog` | 入力検証または確認後、stateを更新して保存し再描画 |
| `renderColorOptions`, `openAddSheet`, `formHasData`, `requestCloseAdd`, `closeAddSheet`, `resetAddForm` | 色選択、シートの表示、未入力・破棄判定、フォーム初期化とフォーカス復帰 |
| `clearSearch` | stateと検索欄を空にして再描画しフォーカス |
| `openConfirmDialog`, `openFullModal`, `trapFocus` | 確認・全文モーダルの構築とイベント、Tabによるフォーカス移動の制御 |
| `copyText`, `showToast` | Clipboard APIとtextareaを使うコピー、ボタン表示と通知タイマー |
| `openSortMenu`, `outsideSortClick`, `closeSortMenu` | 並び順のメニュー、選択時の保存と描画、外側クリックとリサイズで閉じる |
| `openAppMenu`, `outsideAppMenuClick`, `closeAppMenu` | JSON操作メニュー、ファイル選択、外側クリックとリサイズで閉じる |
| `exportItems`, `handleImportFile` | JSONのダウンロード、FileReaderで読み込み、追加・置き換えを選択して保存 |
| `autoGrow` | textareaの高さを内容に合わせ最大360pxまで調整 |

## 起動・状態・データ

HTMLの末尾から通常スクリプトを起動。定数設定、アイテムと並び順の取得、state作成、DOM参照の取得、固定イベントの登録、色選択と一覧の初回描画の順に進む。永続化するのは一覧と並び順。検索語、展開中IDの集合、編集中ID、新規フォームの選択色、直前スクロール位置、フォーカス復帰先、通知タイマーはメモリ上に保持する。

一覧キーは `puronputo-souko-items`、並び順キーは `puronputo-souko-sort`。一覧はJSON配列で、要素は `id`、`title`、`purpose`、`description`、`body`、`labelColor`、`createdAt`、`updatedAt`。日時はエポックミリ秒。エクスポートは `{ app: "puronputo-souko", version: 1, exportedAt, items }`（exportedAtはISO文字列）。インポートは配列または `items` 付きオブジェクトを受ける。UIはタイトルを必須とし、用途、説明、本文は空でも登録できる。

本番の外部ライブラリ、ビルド、ネットワーク取得はない。見出しフォントは端末に入っている候補を参照する。静的HTTPと `file:` 起動をREADMEに記載している。後者のストレージとコピーはブラウザに依存する。

既存の異常系処理はタイトル空欄、空本文のコピー、ファイルなし・形式違い・JSON構文エラー・ファイル読み取りエラー、保存例外の通知、コピーの代替手段。問題は通知の後に成功処理が続く書き込みエラー、空一覧へのフォールバックと並び順読み込みの未捕捉例外、代替コピー結果の未確認、インポート内または生成時のID重複、混在する不正行の部分取り込み。

## 修正前の実測

Playwright 1.58.2。Chromium 145のデスクトップとWebKit 26.0のiPhone 14エミュレーションを使用。

| 区分 | 合計 | 成功 | 失敗 |
| --- | ---: | ---: | ---: |
| 既存動作（画面比較を含む） | 16 | 16 | 0 |
| BUG-001〜004の受入条件 | 30 | 0 | 30 |

既存動作と分けて不具合の受入条件を実行し、両ブラウザーで30件の失敗を再現した。基準版の画面比較では空一覧、展開カード、登録シートがそれぞれ一致した。
