/* tests/word-tests.test.js — 英単語の小テスト対策（番号と日付だけで範囲の迷宮をつくる）と、LEAP の例文 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createLocalStorage, installDom } from "./helpers/env.js";

globalThis.localStorage = createLocalStorage();
installDom();

const { QUESTIONS, STAGE_ORDER, isWordTestStage, totalQuestionCount } = await import("../_site/js/content.js");
const { state, load, setWordTests, refreshWordTests, updateQStat, dueList, masteredCount, SAVE_KEY } = await import("../_site/js/state.js");
const { normalizeWordTests, wordTestError, WORD_NUMBER_MAX } = await import("../_site/js/word-tests.js");
const { testPrepCategories } = await import("../_site/js/views/home.js");
const { hallList, activeExams, suggestedHall } = await import("../_site/js/views/dungeon-study.js");
const { addDays, todayStr } = await import("../_site/js/utils.js");

const today = todayStr();
const quizStages = () => STAGE_ORDER.filter(isWordTestStage);
const numberOf = (q) => {
  const [sid, index] = q.sourceKey.split("-");
  return Number(/見出番号 (\d+)/.exec(QUESTIONS[sid.replace(/c\dw/, "c1w")].data[index].q)[1]);
};

test("番号と日付だけで、範囲の語を3つの練習で過不足なく出す", () => {
  const before = totalQuestionCount();
  setWordTests([{ from: 266, to: 286, date: addDays(today, 6) }]);
  const stages = quizStages();
  assert.equal(stages.length, 6);
  for (const mark of ["a", "b", "c"]) {
    const numbers = stages.filter((sid) => sid.includes("x286" + mark)).flatMap((sid) => QUESTIONS[sid].data.map(numberOf));
    assert.deepEqual(numbers, Array.from({ length: 21 }, (_, i) => 266 + i));
  }
  stages.forEach((sid) => {
    assert.ok(!sid.includes("-"));
    QUESTIONS[sid].data.forEach((q) => {
      const [source, index] = q.sourceKey.split("-");
      const { sourceKey, ...copy } = q;
      assert.deepEqual(copy, QUESTIONS[source].data[index]);
    });
  });
  assert.equal(totalQuestionCount(), before, "写しは全体の問題数に数えない");
});

test("Part や Week の境目をまたぐ範囲も作れる", () => {
  setWordTests([{ from: 395, to: 405, date: today }, { from: 1600, to: 1600, date: today }]);
  assert.deepEqual(QUESTIONS.wq395x405a1.data.map(numberOf), Array.from({ length: 11 }, (_, i) => 395 + i));
  assert.equal(QUESTIONS.wq1600x1600c1.data.length, 1);
});

test("テスト対策の一覧と迷宮に自動で載り、7日前からその範囲だけの特訓になる", () => {
  setWordTests([{ from: 266, to: 286, date: addDays(today, 7) }]);
  const item = testPrepCategories(today).find((entry) => entry.title.includes("英単語の小テスト"));
  assert.equal(item.status, "これからのテスト");
  const hall = hallList(today).find((entry) => entry.sids.includes("wq266x286a1"));
  assert.equal(hall.world, "test");
  assert.equal(hall.sids.length, 6);
  assert.ok(activeExams(today).some((exam) => exam.title === item.title));
  assert.equal(suggestedHall("", today).id, hall.id);
  setWordTests([{ from: 266, to: 286, date: addDays(today, 8) }]);
  assert.ok(!activeExams(today).some((exam) => exam.title.includes("英単語の小テスト")));
});

test("正誤は元の LEAP にも残り、称号と復習では二重に数えない", () => {
  state.qStats = {};
  setWordTests([{ from: 266, to: 286, date: today }]);
  const { sourceKey } = QUESTIONS.wq266x286a1.data[0];
  updateQStat("wq266x286a1-0", false);
  assert.equal(state.qStats[sourceKey].seen, 1);
  assert.deepEqual(dueList().map((q) => q._key), ["wq266x286a1-0"]);
  for (let i = 0; i < 3; i++) updateQStat("wq266x286a1-0", true);
  assert.equal(masteredCount(), 1);
});

test("保存して開き直しても続き、テストの日を過ぎると写しだけが消える", () => {
  state.qStats = {};
  setWordTests([{ from: 266, to: 286, date: addDays(today, 1) }]);
  const { sourceKey } = QUESTIONS.wq266x286a1.data[0];
  updateQStat("wq266x286a1-0", false);
  state.stageCleared.wq266x286a1 = true;
  setWordTests(state.wordTests);
  load();
  assert.equal(state.stageCleared.wq266x286a1, true);
  assert.equal(state.qStats["wq266x286a1-0"].seen, 1);

  const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
  saved.wordTests[0].date = addDays(today, -1);
  saved.currentSession = { version: 1, sid: "wq266x286a1", mode: "stage", title: "", keys: ["wq266x286a1-0"], wrongKeys: [], i: 0,
    correct: 0, combo: 0, maxCombo: 0, score: 0, feverGauge: 0, feverLeft: 0, feverCount: 0, weakHits: 0 };
  localStorage.setItem(SAVE_KEY, JSON.stringify(saved));
  load();
  assert.deepEqual(quizStages(), []);
  assert.ok(!Object.keys(state.stageCleared).some(isWordTestStage));
  assert.ok(!Object.keys(state.qStats).some(isWordTestStage));
  assert.equal(state.cur, null);
  assert.equal(state.qStats[sourceKey].seen, 1, "元の LEAP の記録は残る");
});

test("開いたまま日付が変わっても、終わった小テストを片づける", () => {
  setWordTests([{ from: 266, to: 286, date: today }]);
  refreshWordTests(today);
  assert.equal(quizStages().length, 6);
  QUESTIONS[quizStages()[0]].exam.date = addDays(today, -1);
  state.wordTests = [{ from: 266, to: 286, date: addDays(today, -1) }];
  refreshWordTests(today);
  assert.deepEqual(quizStages(), []);
});

test("入れまちがいは理由を返し、壊れた保存データは捨てる", () => {
  assert.equal(WORD_NUMBER_MAX, 1600);
  const ok = { from: 266, to: 286, date: today };
  assert.equal(wordTestError(ok, today), "");
  for (const wrong of [{ from: NaN }, { from: 0 }, { to: 1601 }, { from: 290 }, { from: 100, to: 200 }, { from: 266.5 }, { date: "" }, { date: "2099-02-31" }, { date: addDays(today, -1) }, { date: addDays(today, 400) }]) {
    assert.notEqual(wordTestError({ ...ok, ...wrong }, today), "", JSON.stringify(wrong));
  }
  assert.deepEqual(normalizeWordTests([null, 1, "x", {}, { from: "266", to: 286, date: today }], today), []);
  assert.deepEqual(normalizeWordTests({ from: 1 }, today), []);
  assert.equal(normalizeWordTests([ok, { ...ok, date: addDays(today, 3) }], today)[0].date, addDays(today, 3));
});

test("例文：1〜1600番の全部にあり、空所が見出語と合い、旧ひな形の文が残っていない", () => {
  const lines = readFileSync(path.join(import.meta.dirname, "..", "tools", "leap-examples.txt"), "utf8").trim().split("\n");
  assert.deepEqual(lines.map((line) => Number(line.split("|")[0])), Array.from({ length: 1600 }, (_, i) => i + 1));
  // 見出語に A・S V・one's などの型が入っていて、空所の語とそのまま一致しないもの。
  const patterns = new Set([292, 391, 393, 400]);
  const letters = (text) => text.toLowerCase().replace(/[^a-z]/g, "");
  let checked = 0;
  STAGE_ORDER.filter((sid) => /^lbp\dc2w/.test(sid)).forEach((sid) => QUESTIONS[sid].data.forEach((q, index) => {
    const number = numberOf({ sourceKey: sid + "-" + index });
    const [, sentence, translation] = lines[number - 1].split("|");
    assert.ok(q.q.includes(sentence.replace(/\[[^\]]+\]/g, "（　）")), `No.${number} の問題文`);
    assert.ok(q.q.endsWith(`（${translation}）`), `No.${number} の日本語訳`);
    assert.ok(!/[「」<>]/.test(sentence + translation), `No.${number} の記号`);
    if (!patterns.has(number)) {
      const blank = letters([...sentence.matchAll(/\[([^\]]+)\]/g)].map((match) => match[1]).join(""));
      const head = letters(q.choices[q.a].replace(/（(?!that)[^）]*[^\x00-\x7f）][^）]*）|（for A）|［are］/g, "").replace(/\bS V\b|\b[ABS]\b|\bdo(ing)?$/g, ""));
      assert.equal(blank, head, `No.${number}：${q.choices[q.a]} / ${sentence}`);
    }
    checked += 1;
  }));
  assert.equal(checked, 1600);
});

test("意味の問題のヒントは、答えの意味をそのまま見せない", () => {
  STAGE_ORDER.filter((sid) => /^lb[pq]\dc1/.test(sid)).forEach((sid) => QUESTIONS[sid].data.forEach((q, index) => {
    assert.ok(!q.hint.replace(/^[^。]*。/, "").includes(q.choices[q.a]), `${sid}-${index}`);
  }));
});
