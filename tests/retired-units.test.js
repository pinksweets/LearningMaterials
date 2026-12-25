/* tests/retired-units.test.js — 「きほんから」に置きかえた数学A（ma1s1〜46）が、一覧から消えても記録とリンクは残ることの検証 */
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../_site/js/dungeon.js';
import { state, load, save, dueList, SAVE_KEY } from '../_site/js/state.js';
import { QUESTIONS, STAGE_ORDER, REPLACED_UNITS, isRetiredStage, studyUnitById, studyUnitForStage, studyUnitList } from '../_site/js/content.js';
import { restoreSession, snapshotSession, questionFromKey } from '../_site/js/session.js';
import { dungeonSave, hallStage } from '../_site/js/views/dungeon.js';
import { currentStage, hallById, hallList, pickQuestionKey, pickTheme, themeIsStale, themeOf } from '../_site/js/views/dungeon-study.js';
import { startCandidates } from '../_site/js/views/start.js';
import { createLocalStorage } from './helpers/env.js';

const TODAY='2026-12-25', MATH_A='📐 数学A', HALL='subject:📐 数学A';
const retired=Object.keys(QUESTIONS).filter(isRetiredStage);
const write=data=>localStorage.setItem(SAVE_KEY,JSON.stringify(data));
beforeEach(()=>{
  globalThis.localStorage=createLocalStorage();globalThis.sessionStorage=createLocalStorage();
  Object.assign(state,{cur:null,resumeSession:null,studyMaterials:{},stageCleared:{},stageBest:{},qStats:{},lessonSeen:{},stageLastAt:{},testDates:{},dungeon:null});
});

test('置きかえた46単元は、問題として開けるが、一覧・迷宮・おすすめには出ない',()=>{
  assert.equal(retired.length,46);
  assert.ok(retired.every(sid=>QUESTIONS[sid].data.length===10 && questionFromKey(sid+'-9')));
  assert.ok(!STAGE_ORDER.some(isRetiredStage));
  assert.ok(retired.every(sid=>!studyUnitForStage(sid)));
  assert.ok(!hallList(TODAY).some(hall=>hall.sids.some(isRetiredStage)));
  state.stageLastAt={ma1s15:Date.now()};
  assert.ok(!startCandidates(TODAY,20).some(item=>isRetiredStage(item.sid)));
  assert.deepEqual(studyUnitList(MATH_A).map(unit=>unit.title).slice(0,4),['きほんから｜場合の数','きほんから｜確率','きほんから｜図形の性質','きほんから｜整数の性質']);
});

test('前の版の学習記録は、読みこんでも、もう一度保存しても消えない',()=>{
  const stat={seen:3,correct:2,box:1,due:'2026-01-01'};
  write({qStats:{'ma1s2-0':stat,'ma1s46-9':stat,'nothing-0':stat},stageCleared:{ma1s2:true},stageBest:{ma1s2:90},stageLastAt:{ma1s2:1780000000000},badges:['集合 クリア']});
  load();
  assert.deepEqual(Object.keys(state.qStats),['ma1s2-0','ma1s46-9'],'知らない単元の記録だけを掃除する');
  save();
  const saved=JSON.parse(localStorage.getItem(SAVE_KEY));
  assert.deepEqual(saved.qStats['ma1s46-9'],stat);assert.equal(saved.stageCleared.ma1s2,true);assert.equal(saved.stageBest.ma1s2,90);
  assert.ok(!dueList().some(q=>isRetiredStage(q._key.split('-')[0])),'復習には出さない');
});

test('途中だった問題は、続きから開ける',()=>{
  const list=[0,1,2].map(index=>questionFromKey('ma1s4-'+index));
  const snapshot=snapshotSession({sid:'ma1s4',mode:'stage',title:QUESTIONS.ma1s4.title,list,i:1,correct:1,combo:1,maxCombo:1,score:10,feverGauge:0,feverLeft:0,feverCount:0,weakHits:0,wrongThisRun:[]});
  assert.equal(restoreSession(snapshot).list[1]._key,'ma1s4-1');
  write({currentSession:snapshot});load();
  assert.equal(state.cur.sid,'ma1s4');
});

test('学習中にしていた単元は新しい単元に引きつぎ、完了の指定は引きつがない',()=>{
  Object.entries(REPLACED_UNITS).forEach(([from,to])=>{assert.equal(studyUnitById(from),undefined);assert.ok(studyUnitById(to));});
  write({studyMaterials:{'group:ma1s15':'studying','group:ma1s8':'completed'}});load();
  assert.deepEqual(state.studyMaterials,{'group:mak13':'studying'});
  write({studyMaterials:{'group:ma1s2':'studying','group:mak1':'completed'}});load();
  assert.deepEqual(state.studyMaterials,{'group:mak1':'completed'},'新しい単元で決めたことが優先');
});

test('前の版で数学Aの迷宮を冒険していても、次の問題から新しい単元に切りかわる',()=>{
  const random=()=>.5, run=D.createRun(D.emptyMeta(),3,1,themeOf('ma1s3',null,HALL),random,{revenge:['ma1s3-4']});
  run.revenge=[{key:'ma1s3-4',floor:3}];
  write({dungeon:{meta:{},at:HALL,run,halls:{[HALL]:{best:3,checkpoint:1,sid:'ma1s3',run:null}}}});load();
  const saved=dungeonSave(), hall=hallById(HALL,TODAY);
  assert.equal(saved.run.floor,3,'階と持ち物はそのまま');
  assert.equal(themeIsStale(saved.run.map.theme,TODAY),true);
  assert.equal(currentStage(hall,saved.halls[HALL].sid),'mak1');
  assert.equal(hallStage(hall),'mak1','ホームの「つぎは」も、新しい単元を指す');
  saved.run.map.theme=pickTheme(hall,saved.halls[HALL],'',TODAY);
  assert.equal(saved.run.map.theme.sid,'mak1');
  assert.equal(pickQuestionKey(saved.run,{role:'theme'},random,TODAY),'mak1-0','はじめの問題から順に出る');
});
