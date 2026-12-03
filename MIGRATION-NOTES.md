# HSKZ-general-timer TS 移行ノート

HSKZ-general-timer（scripts 配下 全11ファイル・約1,450行の JS）を TypeScript 化した際の
判断と注意点。元の挙動は変えていない（ロジックの改善・リネームなし、
型付けと CustomCommandManager の shared 化のための最小限の書き換えのみ）。

## 構成の判断
- repo ルート = パックルート。`scripts/` の階層をそのまま `src/` に写した
  （`src/main.ts`、`src/core/Timer/…`、`src/globalConfig/…`、`src/utils/…`）。
  ビルド成果物は従来どおり `scripts/main.js`（esbuild バンドル、manifest の entry と一致）。
- manifest.json は内容を変更していない。repo には既存のものがあるため、
  このステージングには含めていない（push 時にそのまま使われる想定）。
- package.json の version は manifest の 2.1.0 に合わせた。
- `@minecraft/vanilla-data` を参照するコードは存在しないため、
  dependencies には `@hosikuzu/shared` のみを入れた（spectating と同じ判断）。
- import の拡張子は元の混在（`.js` 付き / 拡張子なし）から `.ts` 付きに統一した。
  バンドル時に解決されるため成果物への影響はない。
- 型だけの import（`Player`（forms）、`TimerClass` / `TimerEventData` 等
  （scriptEventHandler / forms））は `import type` に分けた。
  `Player` は customCommand の `instanceof` で使うため通常 import のまま。

## CustomCommandManager は shared から import する形にした（突き合わせ結果）
pack 内コピーと shared v2.10.0-2（`core/CustomCommandManager`）を突き合わせた結果、
**実質同一と判断して shared import 化**した。詳細:

- 系統: pack 内は CustomCommandBuilder **v1.1.0**（last modified 20260131）、
  shared は hosikuzu-utilities-v2 由来の **v1.2.0**（last modified 20261115）。
  バージョン番号と日付の前後が逆転しており、分岐後の並行改訂と見られるが、
  Builder 本体（`#getNamespacedName` / `#addParameter` / パラメータ追加メソッド群 /
  `handler` / `register` の loader 機構）は両者で実質同一だった。
- 実質的な差は **名前空間の出どころだけ**:
  - pack 内: `config.js` に `NameSpace: 'hkgeneraltimer'` を直書きし、
    `#getNamespacedName` が `config.NameSpace` を読む。
  - shared: `CustomCommandConfig.NAME_SPACE` を pack 側が
    `setCustomCommandNameSpace()` で渡す。
  - 移行後は `src/core/Timer/customCommand.ts` の冒頭で
    `setCustomCommandNameSpace("hkgeneraltimer")` を呼ぶ形にした。
    ESM では import がモジュール本体より先に評価されるため、設定は
    「コマンドを組み立てるモジュール自身の本体冒頭」に置く必要がある
    （`src/main.ts` に置くと customCommand.ts の評価が先に終わってしまう）。
  - 元の `scripts/main.js` にあった「CustomCommandManager を先に import する」
    順序指定は、shared 側モジュールが customCommand.ts の import グラフ経由で
    読み込まれることで実質維持される（startup 購読はモジュール読み込み時に登録）。
- その他の差（いずれも本パックの挙動には影響しない）:
  - shared には追加 API（static `success()` / `failure()`、`setName` /
    `setDescription` / `setPermissionLevel` / `setCheatsRequired`）があるが、
    本パックは使っていない。
  - shared の `details()` は `details.cheatsRequired` が渡されれば反映する
    （pack 内 v1.1.0 の `details()` と typedef には無い）。本パックは
    details に cheatsRequired を渡していないため挙動は同じ。
  - pack 内 main.js は `CustomCommandNameSpace` も export していたが、
    パック内のどこからも使われていなかった（grep で確認）。shared には
    この再 export は無いが影響なし。
- 本パックが使う CCM の API は `details` / `string` / `integer` / `boolean` /
  `handler` / `register` のみで、全て shared 側に同一実装があることを確認した。

## logger はパック内移植のまま
- `src/utils/logger.ts` は元のまま（`globalConfig` の `logPrefix` を読む形）。
  globalConfig は logPrefix のみで NAME_SPACE は持たない（CCM の名前空間は
  上記のとおり config.js 側の直書きだった）。shared 化は後日の別バッチ。

## other/HSKZ-timer-wrapper.js と Timer 本体の対応（今回は移植しない）
wrapper は他パックの scripts に配置して使う JS クライアントで、repo にそのまま残す。
本体（`src/core/Timer/scriptEventHandler.ts`）との対応:

- scriptEvent ID:
  - リクエスト: wrapper → 本体 `HSKZTIMER:request`
  - レスポンス: 本体 → wrapper `HSKZTIMER:response`
  - イベント通知: 本体 → wrapper `HSKZTIMER:event`
- wrapper のメソッド → 本体の action の対応:
  `create`（params: `duration`, `autoStart`）/ `start` / `pause` / `resume` /
  `reset` / `delete` / `addTime`（params: `ticks`）/ `getRemainingTime` / `isActive`。
  本体側にだけある action は `getAll` / `getCount`（wrapper に対応メソッドなし）。
- レスポンスの紐づけは requestId。生成は wrapper 側
  （`${caller}_${Date.now()}_${連番}_${乱数}`）。応答待ちタイムアウト
  （既定 100 tick）は wrapper 側だけの仕組みで、本体側には無い。
- イベント通知: 本体は TimerClass の6イベント
  （start / pause / resume / reset / complete / addTime）を、create 時に
  登録された caller へ `HSKZTIMER:event` で転送する。caller の保持は
  scriptEventHandler 内の `timerCallerMap` と attachEventListeners の
  クロージャの二重になっており、complete 時にマップから自動削除される。
- wrapper のヘッダには「for v2.0.0」とあるが、manifest のパックバージョンは
  2.1.0。表記上の世代差異として記録のみ（中身の対応は上記のとおり取れている）。

## 型付けで判断した箇所
- customCommand のハンドラ引数（`id`, `duration`, `callbackcommand`, `start` 等）は、
  shared の `CustomCommandHandler` の設計どおり `...args: any[]` 経由で `any` になる。
  元の JS と同じ緩さで、移行に際して変えていない（spectating と同じ判断）。
- scriptEventHandler の `data?: any`、`params?: Record<string, any>` は
  原典 JSDoc の型そのまま（プロトコル上の任意 JSON を受ける設計）。
- 上記以外で型が合わず逃げた箇所はない（`any` の新規導入なし）。
- tsconfig / build.mjs はテンプレートどおり（target ES2022、逸脱なし）。

## 挙動に関する注意（元のコードの癖・移行でもそのまま保持）
- `TimerManager.create` は同 id が既にあると新規作成せず既存を返す。
  そのため scriptEvent の `create` は「既存だった場合は caller 登録と
  リスナー接続をしない」分岐になっており、イベント通知は最初の作成者の
  caller にだけ届く。customCommand の `createtimer` も既存 id では
  実際には作られていなくても "new timer created" と返す。いずれも元のまま。
- scriptEventHandler の `timerCallerMap` は set / delete されるだけで、
  送信先の決定には読まれていない（実送信は attachEventListeners の
  クロージャが握る caller で行われる）。元のまま保持。
- `TimerClass.addTime` の emit 順序: 実行中・一時停止中に残りが 0 以下になると
  `addTime` を emit してから `_complete()`（`complete` も emit）、
  それ以外は処理の最後に emit する。元のまま。
- `createtimer` の3番目のパラメータ名は、説明文と `\"\"` を含む文字列が
  そのままパラメータ名になっている（元の文字列をそのまま移植）。
- forms の UserBusy リトライは `system.run` 経由の再帰呼び出し（元のまま）。

## 検証結果（ステージングで実施）
- `npm install` 成功（`@hosikuzu/shared` は GitHub のタグ `v2.10.0-2` から取得）。
- `npm run check`（tsc --noEmit）: **エラー 0 件**。
  （devDependencies の解決は `@minecraft/server` ^2.10.0 → 2.11.0、
  `@minecraft/server-ui` ^2.2.0 → 2.3.0。manifest のピンは 2.10.0 / 2.2.0 のまま。）
- `npm run build`（esbuild）: 成功、`scripts/main.js`（36.9kb）生成。
  バンドル内を確認し、`@minecraft/server` / `@minecraft/server-ui` は external の
  import として残ること、shared の CustomCommandManager がバンドルに
  含まれていること（`setCustomCommandNameSpace("hkgeneraltimer")` の呼び出し入り）、
  scriptEvent ハンドラが含まれていることを確認した。`node --check` でも構文 OK。
- 実機（ゲーム内）での動作確認は未実施（今回の対象外）。
