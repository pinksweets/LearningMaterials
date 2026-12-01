import { test } from 'node:test';
import assert from 'node:assert/strict';
import { units as practice } from '../_site/data/b_final_practice.js';
import { units as papers } from '../_site/data/b_final_mock.js';
import { bioDiagram } from '../_site/js/bio-display.js';
import { studyUnitById } from '../_site/js/content.js';
import { examTotal, isMockExam } from '../_site/js/mock-exam.js';
import { renderTestPrepPanel, testPrepCategories } from '../_site/js/views/home.js';
import { subjectShelfHtml } from '../_site/js/views/start.js';

test('生物基礎の期末対策は専用の入口から練習6ステージと模試を開ける', () => {
  const today = '2026-12-01';
  const entry = testPrepCategories(today).find(item => item.unitId === 'group:bfs1');
  assert.equal(entry.past, false);
  assert.equal(entry.date, undefined);
  assert.deepEqual(studyUnitById(entry.unitId).sids, [...practice, ...papers].map(unit => unit.id));
  assert.ok(renderTestPrepPanel(today).includes(`href="${entry.href}"`));
  assert.ok(subjectShelfHtml(today).includes(`href="${entry.href}"`));
});

test('6分野各10問と固定の34問100点があり、分野ごとに復習先がある', () => {
  assert.equal(practice.length, 6);
  assert.ok(practice.every(unit => unit.questions.length === 10 && unit.lesson.length === 3));
  assert.equal(papers.length, 1);
  const list = papers[0].questions;
  assert.equal(list.length, 34);
  assert.ok(isMockExam({mode:'stage', list}));
  assert.equal(examTotal({list}), 100);
  assert.equal(new Set(list.map(q => q.examSection)).size, 6);
  assert.deepEqual(practice.map(unit => list.filter(q => q.sourceStage === unit.id)
    .reduce((sum, q) => sum + q.points, 0)), [15, 17, 18, 17, 15, 18]);
  for (const { points, examSection, sourceStage, ...question } of list) {
    assert.ok(Number.isInteger(points) && points >= 2 && points <= 4);
    const unit = practice.find(unit => unit.id === sourceStage);
    assert.deepEqual(question, unit.questions.find(q => q.q === question.q));
    assert.equal(question.examPractice, true);
  }
});

test('食後の模式図は色と線種で区別でき、図の説明は病型や正解を示さない', () => {
  const stage = practice.find(unit => unit.id === 'bfs4');
  const [question] = stage.questions.filter(q => q.diagram);
  const chart = bioDiagram(question.diagram);
  assert.equal(stage.lesson[1].diagram, question.diagram);
  assert.match(chart, /role="img" aria-label="[^"]+Aは[^"]+Bは[^"]+Cは/);
  assert.match(chart, /stroke-dasharray="9 6"/);
  assert.match(chart, /<figcaption>.*実線は血糖値、破線はインスリン濃度/);
  assert.doesNotMatch(chart, /健康|糖尿病|正解/);
});
