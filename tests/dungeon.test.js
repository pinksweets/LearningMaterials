/* tests/dungeon.test.js — 探究の迷宮（ローグライク）のルールと出題の検証 */
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../_site/js/dungeon.js';
import { ART } from '../_site/js/dungeon-art.js';
import { state, save, load, SAVE_KEY } from '../_site/js/state.js';
import { QUESTIONS } from '../_site/js/content.js';
import { addDays } from '../_site/js/utils.js';
import { testPrepCategories, examUnitCategories } from '../_site/js/views/home.js';
import { activeExams, pickTheme, pickQuestionKey, floorOptions, themeIsStale, easierKey, syncStageClear, isPlayableStage, themeOf } from '../_site/js/views/dungeon-study.js';
import { createLocalStorage } from './helpers/env.js';

const TODAY='2026-12-22';
function random(seed){return ()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};}
const theme=()=>themeOf('m1s1');
const newRun=(seed=1,floor=1,options)=>D.createRun(D.emptyMeta(),floor,1,theme(),random(seed),options);
function fight(run,role='theme'){
  const mob=run.map.mobs.find(item=>item.role===role) || run.map.mobs[0];
  D.startBattle(run,mob);return mob;
}
beforeEach(()=>{
  globalThis.localStorage=createLocalStorage();globalThis.sessionStorage=createLocalStorage();
  Object.assign(state,{cur:null,resumeSession:null,studyMaterials:{},stageCleared:{},qStats:{},lessonSeen:{},stageLastAt:{},testDates:{},dungeon:null});
});

test('どの階も、階段・敵・宝のすべてに歩いて行ける',()=>{
  for(let seed=1;seed<=400;seed++){
    const run=newRun(seed,1+seed%12,{tablet:seed%2===0,review:true,revenge:['m1s1-0','m1s1-1']}), {map}=run;
    if(run.phase==='boon')run.phase='map';
    D.revealAll(run);
    const reached=new Set([run.x+','+run.y]), queue=[[run.x,run.y]];
    while(queue.length){const [x,y]=queue.pop();for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const key=(x+dx)+','+(y+dy);if(D.tileAt(map,x+dx,y+dy)==='.'&&!reached.has(key)){reached.add(key);queue.push([x+dx,y+dy]);}}}
    const things=[...map.mobs,...map.objs,map.stairs];
    things.forEach(item=>assert.ok(reached.has(item.x+','+item.y),`seed ${seed}`));
    assert.equal(new Set(things.map(item=>item.x+','+item.y)).size,things.length,'重ならない');
    assert.ok(map.mobs.length>=map.need);
    assert.equal(map.mobs.some(mob=>mob.role==='boss'),map.boss);
  }
});

test('学習しないと階段はひらかず、敵を必要数たおすと次の階へ進める',()=>{
  const run=newRun(3), rng=random(9), meta=D.emptyMeta();
  assert.equal(D.stairsOpen(run),false);
  let answers=0;
  while(!D.stairsOpen(run)){fight(run);while(run.phase==='battle'){D.resolveBattle(run,'m1s1-'+answers%10,true,rng);answers++;}}
  assert.ok(answers>=3);
  assert.equal(D.clearFloor(run,meta,rng),false);
  assert.equal(run.phase,'boon');assert.equal(run.boonChoices.length,3);
  assert.equal(D.takeBoon(run,run.boonChoices[0],rng),true);
  D.enterFloor(run,2,theme(),rng);
  assert.equal(run.floor,2);assert.equal(run.map.kills,0);
});

test('歩くと灯りが減り、正解で補充される。灯りが尽きると体力が減る',()=>{
  const run=newRun(5);run.map.mobs.forEach(mob=>{mob.x=-9;mob.y=-9;});
  const cell=[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>[run.x+dx,run.y+dy]).find(([x,y])=>D.tileAt(run.map,x,y)==='.');
  const light=run.light, home=[run.x,run.y];
  D.step(run,...cell,random(1));assert.equal(run.light,light-1);
  run.light=0;const hp=run.hp;D.step(run,...home,random(1));assert.equal(run.hp,hp-1);
  fight(run);D.resolveBattle(run,'m1s1-0',true,random(1));assert.equal(run.light,D.LIGHT_PER_CORRECT);
});

test('1回目のまちがいは反撃とリベンジ予約、2問続くと学習の補助に入る',()=>{
  const run=newRun(2), rng=random(4);fight(run);
  const first=D.resolveBattle(run,'m1s1-0',false,rng);
  assert.ok(first.taken>0);assert.equal(first.aid,false);assert.equal(run.phase,'battle');
  assert.deepEqual(run.revenge,[{key:'m1s1-0',floor:2}]);
  const second=D.resolveBattle(run,'m1s1-1',false,rng);
  assert.equal(second.aid,true);assert.equal(run.phase,'aid');assert.equal(run.aid.key,'m1s1-1');assert.equal(run.aid.step,'read');
});

test('補助は「読む→似た問題→もとの問題」の順で、理解するまで先へ進まず、ダメージもない',()=>{
  const run=newRun(2), rng=random(4), mob=fight(run);mob.hp=mob.maxHp=99;
  D.askSage(run,'m1s1-1');
  const hp=run.hp=10;
  D.finishReading(run,'m1s1-2');assert.equal(run.aid.step,'easy');
  D.resolveAid(run,false,0,'m1s1-3',rng);assert.equal(run.aid.step,'easy');assert.equal(run.aid.easyKey,'m1s1-3');
  D.resolveAid(run,false,0,'m1s1-4',rng);assert.equal(run.aid.easyKey,'m1s1-3','2回目からは解説を読んだ同じ問題');
  D.resolveAid(run,true,0,null,rng);assert.equal(run.aid.step,'retry');
  D.resolveAid(run,false,0,null,rng);assert.equal(run.aid.step,'read');assert.equal(run.phase,'aid');
  assert.equal(run.hp,hp);
  D.finishReading(run,'m1s1-2');assert.equal(run.aid.step,'retry');
  const done=D.resolveAid(run,true,0,null,rng);
  assert.equal(done.done,true);assert.ok(run.hp>hp);assert.equal(run.phase,'battle');assert.equal(run.stats.understood,1);assert.equal(run.aid,null);
  assert.ok(run.revenge.some(item=>item.key==='m1s1-1'),'あとの階でもう一度確かめる');
});

test('倒れても一度だけ、理解し直せば復活できる。二度目は冒険が終わり、成長は残る',()=>{
  const run=newRun(2), rng=random(4);fight(run);run.hp=1;
  assert.equal(D.resolveBattle(run,'m1s1-0',false,rng).dead,false);assert.equal(run.aid.revive,true);
  D.finishReading(run,null);D.resolveAid(run,true,0,null,rng);assert.ok(run.hp>=run.maxHp/2);
  if(run.phase==='map')fight(run);
  run.hp=1;assert.equal(D.resolveBattle(run,'m1s1-1',false,rng).dead,true);assert.equal(run.phase,'dead');
});

test('ボスをたおすと新しい出発点になり、強化を2つ選べる',()=>{
  const run=newRun(8,5), rng=random(4), meta=D.emptyMeta();
  assert.equal(run.phase,'boon');
  while(!D.takeBoon(run,run.boonChoices[0],rng));
  run.phase='map';fight(run,'boss');
  let n=0;while(run.phase==='battle'){D.resolveBattle(run,'m1s1-'+n%10,true,rng);n++;}
  assert.ok(D.stairsOpen(run));assert.ok(n<=8);
  assert.equal(D.clearFloor(run,meta,rng),true);assert.equal(meta.checkpoint,5);assert.equal(run.boonQueue,2);
});

test('かけらで永続強化を買え、足りなければ買えない',()=>{
  const meta=D.emptyMeta();assert.equal(D.buyUpgrade(meta,'hp'),false);
  meta.shards=25;assert.equal(D.buyUpgrade(meta,'hp'),true);assert.deepEqual([meta.shards,meta.hp],[5,1]);
});

test('セーブは往復し、旧セーブ・壊れた途中経過でも成長と学習履歴を失わない',()=>{
  const run=newRun(6);state.dungeon={meta:{...D.emptyMeta(),shards:12},run};
  save();state.dungeon=null;load();
  assert.deepEqual(D.normalizeDungeon(state.dungeon).run,JSON.parse(JSON.stringify(run)));
  assert.equal(D.normalizeDungeon({meta:{shards:12,hp:'x'},run:{floor:3}}).run,null);
  assert.equal(D.normalizeDungeon({meta:{shards:12,hp:'x'},run:{floor:3}}).meta.shards,12);
  localStorage.setItem(SAVE_KEY,JSON.stringify({totalScore:50,qStats:{'m1s1-0':{seen:1,correct:1,box:1,due:TODAY}}}));
  load();assert.equal(D.normalizeDungeon(state.dungeon).run,null);assert.equal(state.qStats['m1s1-0'].seen,1);
});

test('絵の名前がない以前の版の途中経過も、敵の姿を補って続きから遊べる',()=>{
  for(const floor of [1,5,8,25]){
    const run=newRun(4,floor,{review:true,revenge:['m1s1-1']}), old=JSON.parse(JSON.stringify(run));
    old.map.mobs.forEach(mob=>{delete mob.sprite;mob.icon='👻';mob.name='やみコウモリ';});
    D.startBattle(old,old.map.mobs[0]);
    const {run:next}=D.normalizeDungeon({meta:D.emptyMeta(),run:old});
    assert.equal(next.phase,'battle');
    next.map.mobs.forEach((mob,i)=>{
      assert.ok(ART[mob.sprite],mob.role);
      assert.equal(mob.icon,undefined);
      assert.equal(mob.hp,run.map.mobs[i].hp);
      if(mob.role!=='theme')assert.equal(mob.sprite,run.map.mobs[i].sprite);
    });
  }
});

test('迷宮の問題を開いていても、通常学習の途中経過を上書きしない',()=>{
  state.resumeSession={version:1,keys:['m1s1-0'],wrongKeys:[]};
  state.cur={sid:'m1s1',mode:'dungeon',title:'',list:[{...QUESTIONS.m1s1.data[1],_key:'m1s1-1'}],i:0};
  save();
  assert.deepEqual(JSON.parse(localStorage.getItem(SAVE_KEY)).currentSession.keys,['m1s1-0']);
});

test('テストの7日前から期間中まで、出題は範囲内だけになる。8日前と終了後は通常',()=>{
  const id='group:mafs1', exam='2027-01-20';state.testDates={[id]:exam};
  assert.equal(activeExams(addDays(exam,-8)).length,0);
  assert.equal(activeExams(addDays(exam,1)).length,0);
  for(const before of [7,3,0]){
    const today=addDays(exam,-before), active=activeExams(today);
    assert.equal(active.length,1);assert.equal(active[0].days,before);
    const scope=new Set(active[0].sids);assert.ok(scope.size && ![...scope].some(sid=>!isPlayableStage(sid)));
    state.qStats={'s1-0':{seen:1,correct:0,box:0,due:'2026-01-01'}};
    for(let seed=1;seed<40;seed++){
      const rng=random(seed), picked=pickTheme(rng,'',today);
      assert.ok(scope.has(picked.sid));assert.equal(picked.exam.days,before);
      const run=D.createRun(D.emptyMeta(),5,1,picked,rng,floorOptions(null,picked,5,today));
      run.revenge=[{key:'s1-0',floor:1}];
      run.map.mobs.forEach(mob=>assert.ok(scope.has(pickQuestionKey(run,mob,rng,today).split('-')[0])));
      assert.deepEqual(floorOptions(run,picked,6,today).revenge,[],'範囲外のリベンジはテスト後まで待つ');
    }
  }
});

test('冒険の途中でテスト1週間前になったら切り替わり、終わったら戻る',()=>{
  const normal=themeOf('m1s1');
  assert.equal(themeIsStale(normal,TODAY),false);
  state.testDates={'group:mafs1':addDays(TODAY,7)};
  assert.equal(themeIsStale(normal,TODAY),true);
  const picked=pickTheme(random(1),'',TODAY);
  assert.equal(themeIsStale(picked,TODAY),false);assert.equal(themeIsStale(picked,addDays(TODAY,8)),true);
});

test('単元データに exam（試験日）を書くだけで、テスト対策と迷宮に自動で載る',()=>{
  QUESTIONS.m1s1.exam={title:'確認テスト｜数と式',date:'2027-02-10'};
  try{
    assert.equal(examUnitCategories([]).length,1);
    assert.ok(testPrepCategories('2027-02-05').some(item=>item.title==='確認テスト｜数と式'));
    assert.deepEqual(activeExams('2027-02-05').map(item=>item.title),['確認テスト｜数と式']);
  }finally{delete QUESTIONS.m1s1.exam;}
});

test('引き返しても同じ敵の問題は変わらない。直前に出た問題はくり返さない',()=>{
  const run=newRun(4), rng=random(4), mob=run.map.mobs[0];
  mob.key=pickQuestionKey(run,mob,rng,TODAY);
  for(let i=0;i<20;i++)assert.equal(pickQuestionKey(run,mob,rng,TODAY),mob.key);
  const keys=[];mob.role='theme';delete mob.fixedKey;
  for(let i=0;i<8;i++){mob.key=null;const key=pickQuestionKey(run,mob,rng,TODAY);assert.ok(!keys.includes(key));keys.push(key);run.recent.push(key);}
});

test('確かめ問題は同じ単元の別の問題で、全問に正解した単元はステージクリアになる',()=>{
  const easy=easierKey('m1s1-4');assert.match(easy,/^m1s1-/);assert.notEqual(easy,'m1s1-4');
  const total=QUESTIONS.m1s1.data.length;
  for(let i=0;i<total;i++){assert.equal(syncStageClear('m1s1'),false);state.qStats['m1s1-'+i]={seen:1,correct:1,box:1,due:TODAY};}
  assert.equal(syncStageClear('m1s1'),true);assert.equal(state.stageCleared.m1s1,true);
});
test('水面や星空は見通せるが歩けない。奥をタップすると、行ける一番近い場所まで歩く',()=>{
  let pools=0;
  for(let seed=1;seed<=60;seed++){
    const run=newRun(seed), {map}=run;
    run.phase='map';D.revealAll(run);
    const cell=map.tiles.indexOf('~');
    if(cell<0)continue;
    pools++;
    const x=cell%map.w, y=Math.floor(cell/map.w), path=D.approach(run,x,y);
    assert.equal(D.step({...run,x:x-1,y},x,y,random(1)),'wall');
    const end=path.at(-1);
    if(end)assert.equal(D.tileAt(map,end[0]??end.x,end[1]??end.y),'.');
  }
  assert.ok(pools>5,'水面のある階が出る');
});
test('壁の向こうは見えず、灯りが尽きると見える範囲がせまくなる',()=>{
  const run=newRun(3), {map}=run;
  const count=()=>D.visibleCells(run).reduce((sum,value)=>sum+(value?1:0),0);
  const bright=count();
  assert.ok(D.visibleCells(run)[run.y*map.w+run.x],'足もとは見える');
  assert.ok(bright<map.w*map.h/2,'地図全体は見えない');
  run.light=0;
  assert.ok(count()<bright);
});
test('「おまかせで進む」の行き先だけをたどっても、必ず敵か宝か階段に着く',()=>{
  for(let seed=1;seed<=40;seed++){
    const run=newRun(seed,1+seed%9), rng=random(seed+99);
    run.phase='map';
    let moved=0;
    while(run.phase==='map'&&moved<400){
      const goal=D.nextGoal(run);
      assert.ok(goal,`seed ${seed}`);
      const path=D.findPath(run,goal.x,goal.y);
      assert.ok(path.length,`seed ${seed}`);
      const [x,y]=Array.isArray(path[0])?path[0]:[path[0].x,path[0].y];
      run.light=run.maxLight;
      const before=run.x+','+run.y;
      const why=D.step(run,x,y,rng);
      moved++;
      if(why==='object')break;
      assert.ok(run.phase!=='map'||run.x+','+run.y!==before,`seed ${seed} で足ぶみ`);
    }
    assert.ok(moved<400,`seed ${seed}`);
  }
});
