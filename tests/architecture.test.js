/* tests/architecture.test.js — CLAUDE.md「モジュール層規約」の静的固定テスト
   依存は一方向 data/* → js/content.js → js/state.js → js/audio.js → js/views/* → js/main.js。
   ソースを文字列として静的解析するだけで、実行は伴わない。 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..", "_site");

function readSrc(relPath) {
  return readFileSync(path.join(ROOT, relPath), "utf8");
}

function extractImports(src) {
  const re = /^import\s.*?from\s*["']([^"']+)["'];?\s*$/gm;
  const out = [];
  let m;
  while ((m = re.exec(src))) out.push(m[1]);
  return out;
}

/* views/*.js のトップレベルが「import と export function 宣言（＋コメント）のみ」であることを検査。
   brace深度0の行に、それ以外の実行文・const/let/var宣言が無いことを確認する。
   （文字列/テンプレートリテラル内の中括弧も素朴にカウントするが、現行ファイルでは
   トップレベルが関数本体の外に出ないため、この単純な方式で十分な検出力がある） */
function findTopLevelOffenders(src) {
  const lines = src.split("\n");
  let depth = 0;
  let inBlockComment = false;
  const offenders = [];
  for (const rawLine of lines) {
    let line = rawLine;
    if (inBlockComment) {
      const end = line.indexOf("*/");
      if (end === -1) continue;
      line = line.slice(end + 2);
      inBlockComment = false;
    }
    const trimmed = line.trim();
    if (depth === 0) {
      if (trimmed === "") {
        // ok: 空行
      } else if (trimmed.startsWith("//")) {
        // ok: 行コメント
      } else if (trimmed.startsWith("/*")) {
        const end = trimmed.indexOf("*/", 2);
        if (end === -1) inBlockComment = true;
      } else if (trimmed.startsWith("import ")) {
        // ok: import宣言
      } else if (trimmed.startsWith("export function")) {
        // ok: 関数宣言（巻き上げにより循環import同士でも安全に成立する）
      } else {
        offenders.push(trimmed.slice(0, 80));
      }
    }
    for (const ch of line) {
      if (ch === "{") depth++;
      else if (ch === "}") depth--;
    }
  }
  return offenders;
}

test("leaf モジュール（utils/answers/timer/fever/stars/keypad/carry）は他モジュールを import しない", () => {
  for (const f of ["js/utils.js", "js/stage-merge.js", "js/answers.js", "js/timer.js", "js/fever.js", "js/stars.js", "js/keypad.js", "js/carry.js"]) {
    const imports = extractImports(readSrc(f));
    assert.deepEqual(imports, [], `${f} は import 0件のはずが: ${JSON.stringify(imports)}`);
  }
});

test("js/content.js は ../data/index.js と、まとめ方の表（stage-merge）のみを import する", () => {
  const imports = extractImports(readSrc("js/content.js"));
  assert.deepEqual(imports, ["../data/index.js", "./stage-merge.js"]);
});

test("js/state.js は content/utils とセッション復元・教材のまとめ方・小テスト対策のモジュールのみを import する", () => {
  const imports = new Set(extractImports(readSrc("js/state.js")));
  assert.deepEqual(imports, new Set(["./content.js", "./utils.js", "./session.js", "./stage-merge.js", "./word-tests.js"]));
});

test("js/daily.js（今日の3問の規則）は ./keypad.js のみを import し、画面にも保存にも触れない", () => {
  assert.deepEqual(extractImports(readSrc("js/daily.js")), ["./keypad.js"]);
});

test("js/audio.js は ./state.js と ./utils.js のみを import する", () => {
  const imports = new Set(extractImports(readSrc("js/audio.js")));
  assert.deepEqual(imports, new Set(["./state.js", "./utils.js"]));
});

test("js/views/*.js は ../main.js を import しない", () => {
  const viewsDir = path.join(ROOT, "js", "views");
  for (const file of readdirSync(viewsDir)) {
    if (!file.endsWith(".js")) continue;
    const imports = extractImports(readSrc(`js/views/${file}`));
    assert.ok(
      !imports.some((i) => i.endsWith("/main.js") || i === "main.js"),
      `js/views/${file} が main.js を import している: ${JSON.stringify(imports)}`
    );
  }
});

test("js/views/*.js のトップレベルは import・export function宣言・コメントのみで構成される", () => {
  const viewsDir = path.join(ROOT, "js", "views");
  for (const file of readdirSync(viewsDir)) {
    if (!file.endsWith(".js")) continue;
    const src = readSrc(`js/views/${file}`);
    const offenders = findTopLevelOffenders(src);
    assert.deepEqual(
      offenders,
      [],
      `js/views/${file} のトップレベルに import/export function 以外の文がある: ${JSON.stringify(offenders)}`
    );
  }
});

test("views 以外のモジュール（main.js を除く）から js/views/ を import しない", () => {
  const files = [
    "js/utils.js",
    "js/answers.js",
    "js/timer.js",
    "js/fever.js",
    "js/content.js",
    "js/state.js",
    "js/audio.js",
  ];
  for (const f of files) {
    const imports = extractImports(readSrc(f));
    assert.ok(
      !imports.some((i) => i.includes("/views/")),
      `${f} が js/views/ を import している: ${JSON.stringify(imports)}`
    );
  }
});

/* 先頭が _ のファイルは、単元を書くための道具（登録と、つまずき解説つきの問題の書き方）。 */
const isTool = (file) => file.startsWith("_");

/* 単元を持たないファイル（今ある単元の「まなぶ」カードと、もどり先の地図）。 */
const withoutUnits = ["basic_lessons.js", "prerequisites.js"];

test("data/*.js は ./_registry.js と問題づくりの道具（./_kit.js）だけを import する（単元を持たないファイルは import なし）", () => {
  const dataDir = path.join(ROOT, "data");
  for (const file of readdirSync(dataDir)) {
    if (!file.endsWith(".js") || file === "index.js") continue;
    const imports = extractImports(readSrc(`data/${file}`));
    if (isTool(file) || withoutUnits.includes(file)) assert.deepEqual(imports, [], `data/${file}`);
    else if (file.startsWith("stumbles_")) assert.deepEqual(imports.filter((i) => i !== "./_kit.js"), [], `data/${file}`);
    else assert.deepEqual(imports.filter((i) => i !== "./_kit.js"), ["./_registry.js"], `data/${file}`);
  }
});

test("図・文の表示・答えたあとの説明のモジュールは、画面にも保存にも依存しない", () => {
  assert.deepEqual(extractImports(readSrc("js/rich-text.js")), ["./utils.js"]);
  assert.deepEqual(extractImports(readSrc("js/figures.js")), ["./utils.js", "./rich-text.js"]);
  assert.deepEqual(new Set(extractImports(readSrc("js/feedback.js"))), new Set(["./utils.js", "./answers.js", "./content.js", "./figures.js", "./rich-text.js"]));
});

test("data/index.js は data/ 直下の全単元ファイル（道具と index.js 以外）を import している", () => {
  const dataDir = path.join(ROOT, "data");
  const expected = readdirSync(dataDir)
    .filter((f) => f.endsWith(".js") && f !== "index.js" && !isTool(f))
    .map((f) => `./${f}`)
    .sort();
  const imports = extractImports(readSrc("data/index.js")).sort();
  assert.deepEqual(imports, expected);
});
