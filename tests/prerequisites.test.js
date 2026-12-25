/* tests/prerequisites.test.js — 点が低かったときに、前にもどる単元を1つだけすすめるしくみ。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { isStruggling, state } from '../_site/js/state.js';
import { BASES, NEEDS, QUESTIONS, STAGE_ORDER, displaySubjectForStage } from '../_site/js/content.js';
import { currentStage, hallById } from '../_site/js/views/dungeon-study.js';
import { stepBack, stepReturn } from '../_site/js/views/start.js';

const TODAY='2026-12-26';

/* その単元を1回通して解いた記録。right＝正解した数。 */
function played(sid,right,at=Date.now()){
  QUESTIONS[sid].data.forEach((_,index)=>{const ok=index<right;state.qStats[sid+'-'+index]={seen:1,correct:Number(ok),box:Number(ok),due:'2026-12-25'};});
  state.stageCleared[sid]=true;state.stageLastAt[sid]=at;
}
function fresh(){state.qStats={};state.stageLastAt={};state.lessonSeen={};STAGE_ORDER.forEach(sid=>{state.stageCleared[sid]=false;});}

test('土台の地図：どの単元も実在し、ぐるぐる回らず、土台には「身につくこと」が書いてある',()=>{
  const used=new Set(Object.values(NEEDS).flat());
  for(const sid of [...Object.keys(NEEDS),...used,...Object.keys(BASES)])assert.ok(STAGE_ORDER.includes(sid),`${sid} は一覧にない単元`);
  assert.deepEqual([...used].filter(sid=>!BASES[sid]),[],'身につくことが書いていない土台');
  assert.deepEqual(Object.keys(BASES).filter(sid=>!used.has(sid)),[],'どこからも使われていない土台');
  const walk=(sid,path)=>{assert.ok(!path.includes(sid),[...path,sid].join(' → '));(NEEDS[sid]||[]).forEach(base=>walk(base,[...path,sid]));};
  Object.keys(NEEDS).forEach(sid=>walk(sid,[]));
  for(const [sid,list] of Object.entries(NEEDS))assert.equal(new Set(list).size,list.length,sid);
  // 土台には「まなぶ」があり、読んでから始められる
  for(const sid of used)assert.ok(QUESTIONS[sid].lesson?.length,`${sid} に「まなぶ」がない`);
});

test('数学Ⅰ・数学A・英語の単元は、最初の単元と、前の内容を使わない単元をのぞいて、土台がある',()=>{
  const free=['mz1','m2s1','md1','mak2','mak23','mak24','ew1','e26s7','e26s8','e26s9','e26s10'];
  const subjects=/数学Ⅰ|数学A|総合英語|中間テスト英語|英語 期末/;
  const lost=STAGE_ORDER.filter(sid=>subjects.test(displaySubjectForStage(sid)) && !QUESTIONS[sid].data.some(q=>q.points) && !NEEDS[sid]);
  assert.deepEqual(lost.sort(),free.sort());
});

test('点が低いと、まだ固まっていない土台を1つだけすすめる。やってみてむずかしければ、さらに前へもどる',()=>{
  fresh();
  played('mr10',3,1000);
  assert.equal(stepBack('mr10').sid,'m1s3');
  assert.match(stepBack('mr10').href,/^#\/lesson\/m1s3$/);
  played('m1s3',2,2000);
  assert.equal(stepBack('mr10').sid,'m1s2','因数分解もむずかしかったので、展開へ');
  played('m1s2',9,3000);
  assert.equal(stepBack('m1s3'),null,'展開が固まったら、因数分解をもう一度');
  assert.equal(stepBack('mr10').sid,'m1s3');
});

test('土台ができたら、前にむずかしかった単元へ、いちばん最近のものから帰る',()=>{
  fresh();
  played('mr10',3,1000);played('m1s3',2,2000);played('m1s2',9,3000);
  assert.equal(stepReturn('m1s2').sid,'m1s3');
  played('m1s3',8,4000);
  assert.equal(stepReturn('m1s3').sid,'mr10');
  assert.equal(stepBack('mr10').sid,'m1s5','因数分解は固まったので、もう1つの土台へ');
  played('mr10',8,5000);
  assert.equal(stepReturn('m1s3'),null,'できるようになった単元へは、もどらない');
});

test('土台がもう固まっている単元と、地図にない単元では、何もすすめない',()=>{
  fresh();
  played('eg5',2);played('e2s3',7);
  assert.equal(stepBack('eg5'),null);
  assert.equal(stepBack('ew1'),null);
  assert.equal(stepBack('s1'),null);
});

test('迷宮で、賢者に教わりながら進んでいる単元も「むずかしい」とみて、土台から進めるようにする',()=>{
  fresh();
  const learned=(sid,count,missed)=>{for(let index=0;index<count;index++)state.qStats[sid+'-'+index]={seen:index<missed?2:1,correct:1,box:1,due:'2026-12-26'};};
  learned('mr10',5,2);
  assert.equal(isStruggling('mr10'),false,'5問のうち2問なら、ふつうに進んでいる');
  learned('mr10',5,3);
  assert.equal(isStruggling('mr10'),true);
  const hall=hallById('subject:📐 数学Ⅰ',TODAY);
  assert.equal(currentStage(hall,'mr10'),'mr10');
  played('m1s3',10);
  assert.equal(currentStage(hall,'m1s3'),'mr10','土台を攻略したら、前にむずかしかった単元へ帰る');
  state.stageCleared.mr10=true;
  assert.equal(isStruggling('mr10'),false,'攻略したら、もうすすめない');
  assert.notEqual(currentStage(hall,'m1s3'),'mr10');
});
