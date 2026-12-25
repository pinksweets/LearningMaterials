# AGENTS.md

This file provides guidance to Codex (Codex.ai/code) when working with code in this repository.

## プロジェクト概要

「学習クエスト」— 高校生向けのゲーミフィケーション・クイズ教材（歴史総合・数学Ⅰ・総合英語 Harmony・生物基礎 visual・電気回路１・数学A・LEAP Basic 必携英単語の7教科カード）。**GitHub Pages（https://pinksweets.github.io/LearningMaterials/）での公開が前提**の静的なフロントエンド ESM アプリ。アプリ本体と Service Worker は Node 24 上で TypeScript から JavaScript に変換し、`_site/` を公開する。配信先にサーバー処理や npm パッケージは不要。PWA 化されており、一度開けばオフラインでも学習できる。

## 実行・検証コマンド

Node.js 24 を使う。CI のパッチバージョンは `.node-version` を参照する。

```bash
npm ci
npm run typecheck
npm test          # 公開用ファイルを生成してからテスト
npm run preview   # http://127.0.0.1:8012/LearningMaterials/

# data/ 改修時の突合検証（既存問題の無改変・追加は末尾のみ、を git の ref と実データで突合。恒久スクリプト）
node tools/verify-data-append-only.mjs
node tools/verify-data-append-only.mjs <ベースgit ref>   # 省略時は origin/main。HEAD~1 なども可
```

機能テストは `tests/`（`node:test`）に集約されている。DOM込みの検証は jsdom か Codex Preview（http 配信でも壊れない設計）を使う。

## 絶対に壊してはいけない制約

1. **静的配信・相対パスのみ**：TypeScript は開発時と CI のみで使い、公開時は `_site/` 内の静的ファイルを配信する。実行時 npm 依存・外部CDN・外部フォントは使用禁止。**全参照は相対パス**にすること（GitHub Pages はサブパス `/LearningMaterials/` 配信のため、絶対パス `/js/...` 等は本番で壊れる。Service Worker のスコープや `manifest.webmanifest` の `start_url`/アイコンパスも同様に相対で書く）。TypeScript 側でも相対 import の拡張子は配信時に解決される `.js` を指定する。
2. **セーブデータ互換**：`SAVE_KEY = 'rekishi-quest-v1'`（`js/state.ts`）は改名しない。`state` に新フィールドを足すときは `load()` で旧データ（フィールド欠落）をデフォルト値でマージする。
3. **qStats キーは位置ベース**：学習履歴は `"単元ID-配列インデックス"`（例 `"m1s1-0"`）で保存される。**既存問題の並び替え・途中挿入は禁止、追加は必ず配列末尾**。単元IDにはハイフンを使わない。単元ID変更時は `cleanupStaleQStats()`（load 時に現存キーでフィルタ）が残留キーを掃除する。
4. **既存の問題データ（問題文・選択肢・正解・解説）は改変しない**。移植・リファクタ時は元データとの全件突合で無改変を検証するのが慣行（`tools/verify-data-append-only.mjs`：ベース ref と突合し、改変・途中挿入・並べ替えを最初の差分パス付きで報告する。`tests/fixtures/question-digests.json` のハッシュ検証が失敗したときの診断にも使う）。
5. **モジュール層規約**：依存は一方向 `data/*` → `js/content.ts` → `js/state.ts` → `js/audio.ts` → `js/views/*` → `js/main.ts`。`js/utils.ts` / `js/answers.ts` / `js/timer.ts` / `js/fever.ts` / `js/stars.ts` / `js/keypad.ts` / `js/carry.ts` は他モジュールを import しない葉（leaf）モジュール。`js/views/*.ts` は「import と `export function` 宣言のみ」で構成し、トップレベルの実行文・`const` は書かない（view 同士が循環 import し合う構造を、関数宣言の巻き上げで安全に成立させるための規約）。モジュール横断で共有する可変状態（`state`／`TIMER`／`AUDIO`／`BGM` など）は必ずコンテナオブジェクトの**プロパティ**を書き換える形にする（`import` した束縛そのものへの再代入はESM仕様上 `TypeError` になる）。

## アーキテクチャ

### データ自己登録（registry パターン、ESM版）

各 `data/*.js` は先頭2行で `data/_registry.js` の `createRegistry()` を呼び、自分専用の `HQ`（`{units:[], cards:[]}`）を生成する。本体（`HQ.registerUnit({id, subject, group, title, desc, order, questions, cards})` の呼び出し）は classic-script 時代からバイト単位で無改変。末尾2行で `export const units = HQ.units; export const cards = HQ.cards;` として自分の登録内容を公開する。`data/index.js` が旧 `index.html` の `<script>` 読み込み順のまま12ファイルを `import * as ...` で集約し、`units`（全単元の結合）と `sharedCards`（`HQ.registerCards` による共有カード）をエクスポートする。`js/content.ts` がこれを読み込み、起動時に `QUESTIONS` / `STAGE_ORDER`（order 昇順のフラット配列）/ `CARDS` を組み立てる。単元・教科を追加してもこの下のロジックは無変更で自動追従する（教科カード・称号閾値・図鑑総数・「全◯問」表示はすべて動的算出）。新しい data ファイルを追加したら `data/index.js` に import を1行足す（`js/main.ts` 側の変更は不要）。

### 画面遷移（2階層ナビゲーション）

`renderHome()`（`js/views/home.ts`）＝ホーム（最上部＝「今日の3問」の1問目をそのまま出す／いまの教材の迷宮の続きへ1タップ／途中の問題の続きと「復習を5問だけ」／閉じた欄に、教材ごとの迷宮のカード（「ふだんの学習の世界」と「テスト対策の世界」に分ける）と設定。学習の記録・図鑑は `#/sky` の「星の記録」。おすすめの選び方は `js/views/start.ts` の `startCandidates` と `dungeon-study.ts` の `suggestedHall`。**学習する単元を先に指定させない**こと。「学習中にする／完了にする」は任意の整理機能で、開いたときだけ描画する）→ `renderSubjectHome(subject)`（`js/views/subject.ts`）＝教科ホーム（その教科のステージのみ、`group` 変化点に `.groupHead`）→ `renderQuestion()`（`js/views/quiz.ts`）→ `renderResult()`（`js/views/results.ts`）。戻り先の教科は専用のモジュール変数では保持せず、その場で `QUESTIONS[c.sid].subject`（`c` は現在のプレイセッション `state.cur`）から都度導出する：stage/boss の結果・中断は直前の教科ホームへ、review・daily・図鑑はホームへ戻る。stage の結果画面には「次のステージへ」（`nextStageAfter`）を出す。

### 問題タイプ（8種）と採点

`yon`(4択) / `maru`(○×・スワイプ対応) / `ana`(穴埋め・記述モード設定で入力式化) / `kumi`(組み合わせ) / `nenpyo`(年表・year昇順) / `suji`(数値入力・常時入力式) / `fill`(複数穴埋め) / `junban`(手順並べ替え・`a`の順序基準)。書式例は README.md 参照。採点は各 `check*` 関数（`js/views/quiz.ts`）→ 共通 `finishQuestion(isCorrect, q, opts)`（同ファイル）。文字列比較は `normalizeAnswer`／`isAnswerMatch`／`isAnyAnswerMatch`（`js/answers.ts`。全角半角・記号ゆらぎ吸収）＋ suji/fill は `parseFloat` 数値フォールバック。

### 守るべきガード機構（バグ修正の歴史・すべて js/views/quiz.ts）

- **`c._locked`**（`finishQuestion` 冒頭）：スワイプ＋クリック等の二重発火による二重採点を防ぐ。`renderQuestion` 冒頭で解除＋`c.i` 範囲外なら `renderResult()` へ逃がす。
- **「次へ」ボタン**：`nextWrap.innerHTML=''` でクリアしてから生成要素に直接バインド（`getElementById` は同 id 重複時に最初の要素しか返さないため）。次問へ進む際に `delete c._nenpyoOrder` / `delete c._forceChoice`（前問の一時状態を持ち越さない）。
- **タイマー**：単一ハンドルの `TIMER`（`js/timer.ts`）を `stopTimer()` で管理。回答確定・次へ・中断・ボス勝敗・再描画のすべての離脱経路で停止する。新しい画面遷移を足すときは stopTimer 漏れに注意。
- **日付**：`toISOString()` は UTC ずれするため使わない。`todayStr()`/`addDays()`（`js/utils.ts`。ローカル日付の "YYYY-MM-DD"）を使う。

### 進捗・モチベーション系（主に js/state.ts・js/fever.ts）

SRS は Leitner 方式（`box` 0–5、間隔 `[0,1,3,7,14,30]` 日、`box>=3` でマスター）。`dueList()` が教科横断で復習の日が来た問題を集め、`reviewSet()` が1回 `REVIEW_SIZE`（5）問にする。勉強した日は `starCount()`（星の数。休んでも減らない）で数える。`touchStreak()` の連続日数は、前の版と行き来できるように記録だけ残し、画面には出さない。前の日までにまちがえた問題に正解すると `updateQStat()` が `state.wins` に残す。称号（`TITLES`/`evalTitle`）・図鑑（`card` タグ→ `unlockCard`）・ボス戦（stage クリアで解放、lives=3・タイムアタック強制ON。時間切れを不正解にするのはボス戦だけ）・連続正解フィーバー（`js/fever.ts`）。

### 今日の3問・星の記録（続けるための仕組み）

量をこなすことより、開くまで・始めるまで・終わるまでの軽さと、休んだあとの戻りやすさを優先する。画面や文言を足すときは、次を守る。

- **急かさない**：連続日数、休んだ日数、たまった復習の数、「残り◯問」、「ノルマ」を出さない（テストまでの日数は出してよい）。1問で終わっても、その日は「できた」日として扱う。終わった人に「もっと」とすすめない。
- **責めない・おだてない**：まちがいには「考え方は、こうだよ」のように事実で返す。幼い言い方や大げさなほめ方をしない。
- **増えるものだけを見せる**：星・できるようになった問題・解けたことのある問題の数は、減らない数え方にする。
- **選ばせない・設定させない**：開いた時点で1問目が出ていること。取りかえ・しぼりこみは、したい人だけが開く場所に置く。

`js/daily.ts`（選び方の規則。DOM・state に依存しない）／`js/views/daily.ts`（候補集めと画面）。いまの単元が続けてむずかしいときは、`groundOf()` が選ぶ土台の単元から出す（`why:'base'`。教材の「つづき」の位置は動かさない）。先の単元へとびこして問題を出さない。`state.daily` に1日1セットを保存し、`currentDaily()` / `todaysDaily()` を通して読む（形の検証は `normalizeDaily()`、合わなければ選びなおす）。問題の描画・採点は `quiz.ts` を `mode:'daily'` のセッションで共用し、`save()` はこの間 `resumeSession` を上書きしない。締めの画面の「もう一度」（`c.drill`）は練習なので、成績・星・実績に入れない。いろいろな単元の問題がまざるモードを足すときは `mixesStages()`（`js/session.ts`）に加える。学習実績は `reportDaily()` が `mode:'review'`・`stage:'daily'` で、前に送った分との差だけを送る。

タブレットでは、閉じずに翌日また開くことが多い。日付が変わって戻ってきたら `refreshForNewDay()`（`js/main.ts`）がその日の画面に描きなおし、答えている途中のセットだけはそのまま残す。日付で中身が変わる画面を足したら、ここにも加える。

場面は迷宮の拠点（たき火）と同じ `StageScene` に、`stars`（ともす星の数）を渡して描く。星座の位置は `js/stars.ts` の実際の赤経・赤緯から計算する。星座を足すときは配列の末尾に足す（途中に入れると、できあがった星座が入れかわる）。

### 記録のひっこし（js/carry.ts）

iOS・iPadOS のブラウザは、7日さわらなかったサイトの保存データを消す（ホーム画面版は対象外で、保存場所も別）。`packSave()` / `unpackSave()` / `mergeSaves()` で記録を文字にして移す。`state` に新しいフィールドを足したら、`mergeSaves()` で「両方の端末に記録があるとき」の扱いも決める。

### 学習実績の自動送信（js/reporting.ts）

設定不要・初期状態でON。端末ごとの学習者コードは `autoLearnerCode()` が自動で決めて `learning-quest-report-config-v1`（`v:2`）に保存する。利用者に設定を要求する変更は入れない（設定が必要だと使われなかった経緯がある）。OFFにできるのは、ホーム末尾の「設定」の中だけ。

### 探究の迷宮（ローグライク）

`js/dungeon.ts`（ルール。DOM・state・問題データに依存せず、乱数は引数）／`js/views/dungeon-study.ts`（出題の選択・テスト7日前の範囲切り替え）／`js/views/dungeon.ts`（画面）。場面は `state.dungeon.run.phase` だけで決まり、`renderDungeon()` が振り分ける。問題の描画・採点は `quiz.ts` を `mode:'dungeon'` の1問セッションで共用し、`save()` はこの間 `resumeSession` を上書きしない。採点時に結果と次の `phase` を確定して保存する（表示中に閉じても進行が失われない）。補助（賢者の書庫）は理解するまで続き、ダメージと時間制限を入れない。試験日は単元の `exam:{title,date,endDate,range}` で登録する。

英単語の小テストは `js/word-tests.ts` の `WORD_TESTS` に `{from,to,date}` を1行足すだけでよい（`data/` に専用の単元を作らない）。LEAP の問題の写しを `wq…` という単元IDで `QUESTIONS` / `STAGE_ORDER` に期間中だけ足し、`updateQStat` が `sourceKey` の指す元の問題にも記録する。`wq` で始まる単元IDはこの用途専用（`isWordTestStage`）で、全問題数・称号には数えない。

教材1つが迷宮1つ（`hallList()`）。id は教科が `subject:教科名`、専用のテスト対策が単元 id。`world` で「ふだんの学習」（study）と「テスト対策」（test）を分ける（`unitId` 付き、または `keepSubject` でないテスト対策が test）。`state.dungeon` は `at`（いまの迷宮）と `run`（その途中の冒険）を持ち、ほかの迷宮の途中・最高記録・出発点は `halls[id]` に預ける。移動は必ず `moveToHall()` を通す（途中の冒険を消さないため）。かけら・強化・宝箱は `meta` で全迷宮共通。出題・復習・リベンジは選んだ教材の範囲だけにする。前の版の途中データは `dungeonSave()` で引き継ぐので、保存形式を変えたら古いデータでも開いて続けられることを確かめる。単元の攻略は `honorStage()` で `run.feat` に残し、次の強化の画面（`featHtml()`）で祝う。単元の進み具合は `stageProgress()` を使い、画面ごとに数え直さない。

描画は canvas：`js/dungeon-art.ts`（素材の座標表）／`dungeon-terrain.ts`（地形の焼き込みと水面・溶岩）／`dungeon-scene.ts`（地図・灯り・カメラ）／`dungeon-stage.ts`（戦闘・拠点・書庫などの場面）。拡大は整数倍だけにし、影と光はディザで段階をつける（半透明のぼかしを混ぜるとドット絵が崩れる）。結果は採点時に確定済みで、演出は後追いなので、演出の途中で閉じても進行は失われない。`prefers-reduced-motion` では揺れ・点滅・画面の開閉を止める。

### 迷宮のBGM

`music/*.mp3`（音声）／`js/music-list.ts`（曲名・ファイル・くり返しの時刻。葉モジュール）／`js/bgm.ts`（読み込み・場面の切り替え・音量・画面を離れたときの扱い。`state` と `audio` を import する）。どの場面で何を流すかは `views/dungeon.ts` の `sceneTune`。`playMusic()` は画面のハッシュが `#/dungeon` になってから呼ぶ（迷宮の外だと自分で止まる）。MP3は `end` の前後と `start` の前後が同じ演奏になるように書き出してあり、`loopStart`／`loopEnd` で継ぎ目なくくり返す。曲は大きいので `sw.ts` の `ASSETS` には入れず、流したときに `MUSIC_CACHE` へ残す。MP3を差し替えたら、ファイル名の番号・`js/music-list.ts` の時刻・`sw.ts` の `KEPT_MUSIC` を合わせて直し、`tests/music.test.js` を通す。既存曲の旋律や編曲は写さない。

### 教材の合流（js/stage-merge.ts）

内容が重なる教材は `STAGE_MERGES`（単元の合体）と `STAGE_MOVES`（単元の移動）で1本にする。合体は合流先の末尾に問題をつなぐだけで、`data/` の元データ・単元ID・並びは変えない。`js/content.ts` が表示用に組み立て、`load()` が `migrateMergedSave()` で成績・途中の冒険・学習ログのキーを新しい場所へ移す（何度通しても同じ結果になること）。合流先の `data/` に後から問題を足すと位置がずれるので、対象の単元には足さず新しい単元を作る。

単元を大きく増やした章は、「学習完了」のままだと新しい単元が出ない。`js/state.ts` の `GROWN_UNITS` に加え `CONTENT_REV` を上げると、一度だけ学習中に戻る。

### つまずきの説明（js/feedback.ts）

数学Ⅰ・数学A・総合英語の文法は、まちがえた答えごとに「どこでつまずいたか」（`miss`）と、一行ずつの解き方（`sol`）を見せる。新しい単元は `data/_kit.js` の道具で問題データに書き、今ある問題には `data/stumbles_*.js` から `"単元ID-番号"` をキーにして足す（問題データは変えない）。`feedback.ts` の `noteOf(q)` が両方をまとめるので、画面側は `q.miss` や `q.sol` を直接読まない。文の表示は `js/rich-text.ts`（`richText`。分数・太字）、図は `js/figures.ts`。問題文・選択肢・もとからある解説は、今までどおり `js/math-display.ts` を通す。これらの単元はボス戦のほかは時間を計らない（`isUntimed`）。

点が60%より低いときは、`data/prerequisites.js` の地図から、もどる単元を1つだけすすめる（`js/views/start.ts` の `stepBack`／`stepReturn`）。候補を並べて選ばせない。

一覧から外した単元（`js/content.ts` の `isRetiredStage`。いまは `ma1s1`〜`ma1s46`）は、`STAGE_ORDER` に入れず、`QUESTIONS` には残す。記録・途中だった問題・保存したリンクを壊さないため、`data/` から消さない。

## PWA 運用

### 任意の学習実績収集

ユーザー承認により、実績収集のみGoogle Apps Scriptを利用する。教材本体は静的・依存ゼロを維持する。`js/reporting.ts` はstateをimportしない独立した送信待ち管理、`js/views/reporting.ts` は結果・設定画面との接続、`integrations/google-apps-script/Code.gs` はGoogle側の受信処理。送信先URLは明示設定された外部接続先なので、静的アセットの相対パス規約の対象外。保存成功と実績ID一致の応答を受け取るまで送信待ちを消さない。Google側は実績IDによる重複排除を必須とする。受信スクリプトのローカル検証と、公開済みGoogle環境での実受信確認を区別して報告する。

`sw.ts` は network-first（オンライン時は常に最新を取得し、オフライン時はキャッシュへフォールバック）。**`js`/`data`/`css`/`icons` 配下のアセットを追加・削除したら、`sw.ts` の `ASSETS` 一覧を更新し、`CACHE_NAME` を必ずバンプする**こと（バンプを忘れると古いキャッシュが残り続ける）。`tests/` の sw-assets 系テストが、この更新漏れ（`ASSETS` に存在しないファイル／存在するのに載っていないファイル）を検出する。

## コンテンツ運用ルール

- UI 文言・解説は生徒への優しい語りかけ調（既存の `exp`/トーストのトーンに合わせる）。急かす数字を出さない決まりは「今日の3問・星の記録」を参照。数式は Unicode テキスト（x², √, ＋−）で表現し、数式ライブラリは入れない。
- 数学Ⅰは「小カテゴリ＝1ステージ＝ちょうど10問」の運用（技術的制約ではなく運用ルール）。新規の数学問題は正答を機械検証（乱数代入・境界値チェック等）してから追加するのが慣行。
- 数学Ⅰ・数学A・総合英語の新しい単元は、`miss` と `sol` を付け、10問をやさしい順に並べる（迷宮ははじめて解く問題をこの順に出し、つまずくと `easierKey` がすぐ手前の問題で確かめる）。使っている土台を `data/prerequisites.js` に足す。説明は1〜2文・95字までで、合っている所を先に認める。英語の説明の正しさは自動で確かめられないので、書いたあとに必ず全文を読み直す。書き方の詳細は README「つまずきの説明と解き方」。
- 単元ファイルを新規追加する手順：① `data/xxx.js` を新設（先頭2行のシム＋本体の `HQ.registerUnit` 呼び出し＋末尾2行の export、書式は既存ファイル参照）→ ② `data/index.js` に import を1行追加 → ③ `sw.ts` の `ASSETS` に追加し `CACHE_NAME` をバンプ → ④ `tests/fixtures/question-digests.json` に**末尾追加のみ**で反映（既存エントリの並び替え・削除はしない）→ ⑤ `npm test` が緑になることを確認。
- 進捗リセット：ブラウザコンソールで `localStorage.removeItem('rekishi-quest-v1')`。
