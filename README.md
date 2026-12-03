# HSKZ-general-timer

Minecraft Bedrock 用ビヘイビアパック（Script API / TypeScript）。
repo のルート = パックのルート。

汎用タイマー本体（TimerClass / TimerManager）に、カスタムコマンドと
scriptEvent 経由の外部連携（他パックからの操作）を付けたもの。

## 置き方
- `development_behavior_packs/HSKZ-general-timer` からこの repo フォルダへ
  ジャンクションを張ると、ビルド結果がそのままゲームに読まれる。

## 使い方
```
npm install
npm run watch   # 保存のたびに scripts/main.js を再バンドル
npm run check   # 型チェック（tsc --noEmit）
npm run build   # 一回だけバンドル
```

## ルール
- ソースは `src/` の TypeScript のみ。`scripts/` はビルド成果物なので手で触らない。
- `scripts/main.js` はコミットする（clone しただけでゲームが読める状態にする）。
- manifest.json の script モジュールの entry は `scripts/main.js` を指す。
- CustomCommandManager はパック内に持たず、`@hosikuzu/shared`（git 依存、タグ固定）
  の `core/CustomCommandManager` から import する。名前空間は
  `src/core/Timer/customCommand.ts` の冒頭で
  `setCustomCommandNameSpace("hkgeneraltimer")` で渡す。
- 他パック向けクライアント `other/HSKZ-timer-wrapper.js` は JS のまま配布する
  （利用側パックの scripts フォルダに配置して使うもの。TS 化の対象外）。
- 移行時の判断や注意点は `MIGRATION-NOTES.md` を参照。
