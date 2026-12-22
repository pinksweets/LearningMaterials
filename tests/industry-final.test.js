import { test } from 'node:test';
import assert from 'node:assert/strict';
import { units as practice } from '../_site/data/it_final_practice.js';
import { units as papers } from '../_site/data/it_final_mock.js';
import { studyUnitById } from '../_site/js/content.js';
import { lessonCardsHtml } from '../_site/js/lesson.js';
import { examBreakdown, examTotal, isMockExam } from '../_site/js/mock-exam.js';
import { renderTestPrepPanel } from '../_site/js/views/home.js';
import { examResultHtml } from '../_site/js/views/results.js';
import { hallList } from '../_site/js/views/dungeon-study.js';
import { studyUnitHash } from '../_site/js/utils.js';

test('工業技術基礎の期末対策をホームから開けて、8つの練習と模試を選べる', () => {
  const date = '2026-11-30';
  const unitId = 'group:itfs1';
  const href = studyUnitHash(unitId);
  const unit = studyUnitById(unitId);
  assert.equal(unit.subject, '🛠️ 工業技術基礎');
  assert.ok(renderTestPrepPanel(date).includes(`href="${href}"`));
  assert.equal(hallList(date).filter(item => item.kind === 'main' && item.href === href).length, 1);
  assert.deepEqual(unit.sids, [...practice, ...papers].map(stage => stage.id));
  assert.equal(practice.length, 8);
  assert.ok(practice.every(stage => stage.lesson.length === 3 && stage.questions.length === 10));
  assert.ok(practice.every(stage => stage.questions.every(q => q.examPractice)));
});

test('コード例は字下げを保ち、HTMLとして解釈せずに表示する', () => {
  const loop = lessonCardsHtml(practice[5].lesson);
  assert.match(loop, /<pre class="lessonCode"><code>cnt = 3\nwhile cnt &gt; 0:\n    led\.value\(1\)/);
  const branch = lessonCardsHtml(practice[6].lesson);
  assert.match(branch, /if sw_state == 0:\n    led\.value\(1\)\nelse:\n    led\.value\(0\)<\/code><\/pre>/);
});

test('工業技術基礎の模試は34問100点で、結果から全8分野を復習できる', () => {
  assert.equal(papers.length, 1);
  const [paper] = papers;
  const list = paper.questions.map((q, i) => ({...q, _key:`${paper.id}-${i}`}));
  const session = {mode:'stage', list, wrongThisRun:list};
  assert.equal(list.length, 34);
  assert.equal(new Set(list.map(q => q.q)).size, 34);
  assert.ok(list.every(q => q.examPractice && (q.type !== 'suji' || (q.strictNumeric && q.plainText))));
  assert.ok(isMockExam(session));
  assert.equal(examTotal(session), 100);
  assert.deepEqual([2, 3, 4].map(points => list.filter(q => q.points === points).length), [10, 16, 8]);

  const sections = examBreakdown(session);
  assert.deepEqual(sections.map(section => section.total), [11, 10, 11, 11, 12, 17, 16, 12]);
  assert.deepEqual(sections.map(section => section.sourceStage), practice.map(stage => stage.id));
  const results = examResultHtml(session);
  for (const stage of practice) assert.ok(results.includes(`#/stage/${stage.id}/1`));
});
