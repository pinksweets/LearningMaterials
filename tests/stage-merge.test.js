import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { units } from '../_site/data/index.js';
import { QUESTIONS, STAGE_ORDER, canonicalSubject, studyUnitForStage } from '../_site/js/content.js';
import { STAGE_MERGES, STAGE_MOVES, ELECTRIC_SUBJECT, ELECTRIC_ZERO_SUBJECT, migrateMergedSave } from '../_site/js/stage-merge.js';
import { state, load, SAVE_KEY, subjectList, stagesOfSubject } from '../_site/js/state.js';
import { hallList } from '../_site/js/views/dungeon-study.js';
import { createLocalStorage } from './helpers/env.js';

beforeEach(()=>{globalThis.localStorage=createLocalStorage();state.qStats={};state.dungeon=null;state.cur=null;});
const unit=id=>units.find(item=>item.id===id);

test('電気回路１は1つの教科・1つの迷宮で、もとの問題を1問も落とさない',()=>{
  assert.deepEqual(subjectList().filter(subject=>subject.includes('電気回路１')),[ELECTRIC_SUBJECT]);
  assert.deepEqual(hallList('2027-01-05').filter(hall=>hall.title.includes('電気回路１')).map(hall=>hall.id),['subject:'+ELECTRIC_SUBJECT]);
  assert.equal(canonicalSubject(ELECTRIC_ZERO_SUBJECT),ELECTRIC_SUBJECT);
  const sids=stagesOfSubject(ELECTRIC_SUBJECT), before=units.filter(item=>[ELECTRIC_SUBJECT,ELECTRIC_ZERO_SUBJECT].includes(item.subject));
  assert.equal(sids.length,92);
  assert.equal(sids.reduce((sum,sid)=>sum+QUESTIONS[sid].data.length,0),before.reduce((sum,item)=>sum+item.questions.length,0));
  assert.deepEqual(sids.slice(sids.indexOf('ec1s15'),sids.indexOf('ec1s20')),['ec1s15','ec1s16','ecz7','ec1s17','ec1s18','ec1s19','ecz8']);
  assert.equal(studyUnitForStage('ecz7').id,studyUnitForStage('ec1s15').id);
});

test('まとめた単元は、もとの問題番号のうしろに、ゼロからの問題と解説をつなぐ',()=>{
  for(const {from,into,offset} of STAGE_MERGES){
    assert.equal(unit(into).questions.length,offset,into+' に問題を足すと、つないだ問題の番号がずれる。足すときは別の単元にする');
    assert.deepEqual(QUESTIONS[into].data,[...unit(into).questions,...unit(from).questions]);
    assert.equal(QUESTIONS[into].lesson,unit(from).lesson);
    assert.equal(QUESTIONS[from],undefined);assert.equal(STAGE_ORDER.includes(from),false);
  }
  assert.deepEqual(Object.keys(STAGE_MOVES).map(sid=>QUESTIONS[sid].subject),[ELECTRIC_SUBJECT,ELECTRIC_SUBJECT]);
});

test('まとめる前の回答履歴・途中の問題・冒険を引き継ぐ',()=>{
  const zero='subject:'+ELECTRIC_ZERO_SUBJECT, main='subject:'+ELECTRIC_SUBJECT;
  const stat=box=>({seen:2,correct:1,box,due:'2099-01-01'});
  const saved={
    qStats:{'ecz2-3':stat(2),'ec1s15-0':stat(1),'ecz7-1':stat(3)},
    stageCleared:{ecz2:true,ec1s15:false,ecz7:true},stageBest:{ecz2:90},lessonSeen:{ecz2:true},
    studyLog:{'2026-12-20':{answered:5,correct:4,subjects:{[ELECTRIC_ZERO_SUBJECT]:3,[ELECTRIC_SUBJECT]:2},modes:{stage:5}}},
    dungeon:{at:zero,run:{marker:1,theme:{sid:'ecz2',subject:ELECTRIC_ZERO_SUBJECT,hall:zero},miss:{'ecz2-3':1},mob:{key:'ecz2-3'}},halls:{[zero]:{best:4,checkpoint:3,sid:'ecz2',run:null},[main]:{best:2,checkpoint:1,sid:'ec1s1',run:{marker:2}}}}
  };
  const next=migrateMergedSave(structuredClone(saved));
  assert.deepEqual(next.qStats,{'ec1s15-0':stat(1),'ec1s15-10':stat(2),'ecz7-1':stat(3)});
  assert.deepEqual(next.stageCleared,{ec1s15:false,ecz7:true},'残りの問題があるので、まとめた単元はまだ攻略にしない');
  assert.deepEqual(next.studyLog['2026-12-20'].subjects,{[ELECTRIC_SUBJECT]:5});
  assert.equal(next.dungeon.at,main);assert.equal(next.dungeon.run.marker,1);
  assert.deepEqual(next.dungeon.run.theme,{sid:'ec1s15',subject:ELECTRIC_SUBJECT,hall:main});
  assert.deepEqual(next.dungeon.run.miss,{'ec1s15-10':1});assert.equal(next.dungeon.run.mob.key,'ec1s15-10');
  assert.equal(next.dungeon.halls[main].best,4);assert.equal(next.dungeon.halls[main].checkpoint,3);assert.equal(next.dungeon.halls[main].run,null);
  assert.deepEqual(migrateMergedSave(structuredClone(next)),next,'2回読んでも同じ');
  localStorage.setItem(SAVE_KEY,JSON.stringify(saved));load();
  assert.equal(state.qStats['ec1s15-10'].box,2);assert.equal(state.qStats['ecz2-3'],undefined);
});
