import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeAnswer, answerNumber, isAnswerMatch, isAnyAnswerMatch, showMinus } from "../_site/js/answers.js";

/* 以下は実装の実挙動を node -e で確認したうえで固定した assert 群。
   直感と異なる箇所には注記を付けてある。 */

test("normalizeAnswer: 全角/半角空白を除去する", () => {
  assert.equal(normalizeAnswer("　　hello　"), "hello");
  assert.equal(normalizeAnswer(" a b "), "ab");
});

test("normalizeAnswer: 全角数字/全角英字を半角化し、小文字化する", () => {
  assert.equal(normalizeAnswer("５"), "5");
  assert.equal(normalizeAnswer("ＡＢＣ"), "abc");
  assert.equal(normalizeAnswer("ａｂｃ"), "abc");
  assert.equal(normalizeAnswer("ABC"), "abc");
});

test("normalizeAnswer: 等号・括弧・中黒のゆらぎを統一する", () => {
  assert.equal(normalizeAnswer("＝"), "=");
  assert.equal(normalizeAnswer("（a）"), "(a)");
  assert.equal(normalizeAnswer("a･b"), "a・b");
  assert.equal(normalizeAnswer("a・b"), "a・b");
});

test("normalizeAnswer: 長音・各種マイナス記号は半角ハイフンに統一される", () => {
  assert.equal(normalizeAnswer("－５"), "-5");
  assert.equal(normalizeAnswer("−5"), "-5");
  assert.equal(normalizeAnswer("-5"), "-5");
});

test("normalizeAnswer: 実挙動の注記 — ASCII/全角ピリオドは句点(。)に変換される（小数点として温存されない）", () => {
  // normalizeAnswer は句点ゆらぎ吸収 (x.replace(/[。.]/g,'。')) を
  // 全角数字→半角変換より先に行うため、"." を含む小数表記は
  // 小数点として残らず全角句点相当の文字に化ける。文章の比較ではこのままでよく、
  // 数としての比較は answerNumber が小数点に戻してから行う。
  assert.equal(normalizeAnswer("3.14"), "3。14");
  assert.equal(normalizeAnswer("5.0"), "5。0");
  assert.equal(normalizeAnswer(".5"), "。5");
});

test("isAnswerMatch: 空入力は常に不正解 (false)", () => {
  assert.equal(isAnswerMatch("", "5"), false);
  assert.equal(isAnswerMatch("   ", ""), false);
});

test("isAnswerMatch: 正規化後の文字列一致で正解になる", () => {
  assert.equal(isAnswerMatch("ABC", "abc"), true);
  assert.equal(isAnswerMatch("３", "3"), true);
  assert.equal(isAnswerMatch("あ", "い"), false);
});

test("isAnswerMatch: 書き方がちがっても、数として等しければ正解", () => {
  for (const [input, correct] of [
    ["5", "5.0"], ["2/8", "1/4"], ["0.25", "1/4"], ["１／４", "1/4"], ["−2", "-2.0"], ["–2", "-2"], [".5", "0.5"], ["0。5", "1/2"], ["０．５", "1/2"],
    ["5本", "5"], ["12cm", "12"], ["12cm2", "12"], ["x＝3", "3"], ["AB＝5", "5"], ["1,000", "1000"], ["＋3", "3"],
  ]) assert.equal(isAnswerMatch(input, correct), true, `${input} は ${correct} と同じ`);
  assert.equal(isAnswerMatch("7", "9"), false);
});

test("isAnswerMatch: 小数点や分数の線から先がちがえば、不正解", () => {
  // 以前は先頭の整数だけを比べていたため、「3」が正解の問題に 3.14 を、「1/4」が正解の問題に 1 を入れても正解になった。
  for (const [input, correct] of [["3.14", "3"], ["0.7", "0.6"], ["1", "1/4"], ["1/3", "1/4"], ["2", "2.5"], ["-1.5", "-1"], ["3/2", "3"]])
    assert.equal(isAnswerMatch(input, correct), false, `${input} は ${correct} ではない`);
});

test("answerNumber: 数の途中までしか読めない答えは、数とみなさない", () => {
  for (const text of ["", "あ", "5か6", "3×4", "2√3", "√2", "5²", "1/0", "x<3", "3x+1", "3:2", "1.2.3"]) assert.equal(answerNumber(text), null, text);
  assert.equal(answerNumber("−3/4"), -0.75);
  assert.equal(answerNumber("2.50"), 2.5);
});

test("isAnyAnswerMatch: 配列内のいずれかに一致すれば true", () => {
  assert.equal(isAnyAnswerMatch("5", ["1", "5", "9"]), true);
  assert.equal(isAnyAnswerMatch("7", ["1", "5", "9"]), false);
});

test("isAnyAnswerMatch: 単一値（非配列）にも対応する", () => {
  assert.equal(isAnyAnswerMatch("5", "5"), true);
  assert.equal(isAnyAnswerMatch("7", "5"), false);
});

test("showMinus: 答えを見せるときの「-8」は、問題文と同じ「−8」にそろえる", () => {
  assert.equal(showMinus("-8"), "−8");
  assert.equal(showMinus("5 / -1/2 / 3"), "5 / −1/2 / 3");
  assert.equal(showMinus("twenty-one、2026-12-25、non-stop"), "twenty-one、2026-12-25、non-stop");
  assert.equal(showMinus(12), "12");
});
