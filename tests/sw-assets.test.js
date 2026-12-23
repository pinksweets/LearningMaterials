/* tests/sw-assets.test.js — Service Worker のプリキャッシュ網羅性チェック
   sw.js は js/data/css/icons 配下のアセットを追加・削除したら ASSETS を
   更新する運用ルール（CLAUDE.md）になっている。このテストは ASSETS の集合と
   実ファイル一覧を突き合わせ、更新漏れ（過不足）を検出する。
   契約: sw.js に `const CACHE_NAME = '...';` と
        `const ASSETS = [ './xxx', ... ];`（単純文字列リテラル配列）がある。 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..", "_site");

function listJsRecursive(dir, prefix) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const rel = `${prefix}/${entry.name}`;
    if (entry.isDirectory()) {
      out.push(...listJsRecursive(path.join(dir, entry.name), rel));
    } else if (entry.name.endsWith(".js")) {
      out.push(rel);
    }
  }
  return out;
}

test("sw.js の ASSETS が、キャッシュすべき全アセットと過不足なく一致する", () => {
  const swPath = path.join(ROOT, "sw.js");
  assert.ok(
    existsSync(swPath),
    "公開用の sw.js がありません。npm run build で生成してください"
  );
  const src = readFileSync(swPath, "utf8");

  assert.match(
    src,
    /const\s+CACHE_NAME\s*=\s*['"][^'"]+['"]/,
    "sw.js に `const CACHE_NAME = '...';` が見つからない"
  );

  const assetsMatch = src.match(/const\s+ASSETS\s*=\s*\[([\s\S]*?)\];/);
  assert.ok(assetsMatch, "sw.js に `const ASSETS = [...];` が見つからない");
  const assets = new Set([...assetsMatch[1].matchAll(/['"]([^'"]+)['"]/g)].map((m) => m[1]));

  const expected = new Set(["./", "./index.html", "./manifest.webmanifest", "./css/style.css", "./css/dungeon-dot.woff2"]);

  const iconsDir = path.join(ROOT, "icons");
  if (existsSync(iconsDir)) {
    for (const entry of readdirSync(iconsDir, { withFileTypes: true })) {
      if (entry.isFile()) expected.add(`./icons/${entry.name}`);
    }
  }

  const jsDir = path.join(ROOT, "js");
  for (const rel of listJsRecursive(jsDir, "")) {
    expected.add(`./js${rel}`);
  }

  const dataDir = path.join(ROOT, "data");
  for (const entry of readdirSync(dataDir, { withFileTypes: true })) {
    if (entry.isFile() && entry.name.endsWith(".js")) expected.add(`./data/${entry.name}`);
  }

  const missing = [...expected].filter((a) => !assets.has(a)).sort();
  const extra = [...assets].filter((a) => !expected.has(a)).sort();
  assert.deepEqual({ missing, extra }, { missing: [], extra: [] });
});

test("公開ディレクトリには Service Worker とプリキャッシュ対象のファイルだけがある", () => {
  const source = readFileSync(path.join(ROOT, "sw.js"), "utf8");
  const [, precache] = source.match(/const\s+ASSETS\s*=\s*\[([\s\S]*?)\];/);
  const expected = [...precache.matchAll(/['"]\.\/([^'"]+)['"]/g)].map((match) => match[1]);
  // 迷宮の曲は先に全部は読み込まず、流したときに残す。一覧は KEPT_MUSIC。
  const [, music] = source.match(/const\s+KEPT_MUSIC\s*=\s*\[([\s\S]*?)\];/);
  expected.push(...[...music.matchAll(/['"]\.\/([^'"]+)['"]/g)].map((match) => match[1]));
  expected.push("sw.js");
  const entries = readdirSync(ROOT, { recursive: true, withFileTypes: true });
  assert.ok(entries.every((entry) => entry.isFile() || entry.isDirectory()));
  const files = entries.filter((entry) => entry.isFile()).map((entry) =>
    path.relative(ROOT, path.join(entry.parentPath, entry.name)).split(path.sep).join("/"));
  assert.deepEqual(files.sort(), expected.sort());
});
