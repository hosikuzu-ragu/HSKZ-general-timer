// src/main.ts を scripts/main.js へバンドルする。
// ゲーム提供モジュール（@minecraft/server 等）だけ external にし、
// @hosikuzu/shared と @minecraft/vanilla-data はバンドルへ含める。
import * as esbuild from "esbuild";

const watch = process.argv.includes("--watch");

const options = {
  entryPoints: ["src/main.ts"],
  outfile: "scripts/main.js",
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  external: [
    "@minecraft/server",
    "@minecraft/server-*",
    "@minecraft/debug-utilities",
  ],
  sourcemap: false,
  logLevel: "info",
};

if (watch) {
  const ctx = await esbuild.context(options);
  await ctx.watch();
  console.log("[build] watching...");
} else {
  await esbuild.build(options);
}
