/* tests/dungeon.test.js — 探究の迷宮（ローグライク）のルールと出題の検証 */
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../_site/js/dungeon.js';
import { ART } from '../_site/js/dungeon-art.js';
import { state, save, load, SAVE_KEY } from '../_site/js/state.js';
import { QUESTIONS, isRetiredStage } from '../_site/js/content.js';
import { addDays } from '../_site/js/utils.js';
import { aidLessonHtml, dungeonSave, dungeonBannerHtml, hallShelfHtml, hallCardHtml, featHtml, routeLineHtml } from '../_site/js/views/dungeon.js';
import { testPrepCategories, examUnitCategories } from '../_site/js/views/home.js';
import { isGuided } from '../_site/js/feedback.js';
import { questionFromKey } from '../_site/js/session.js';
import { activeExams, pickTheme, hallList, hallById, hallOf, hallProgress, currentStage, suggestedHall, scopeSids, stageProgress, reviewFoes, pickQuestionKey, floorOptions, themeIsStale, easierKey, syncStageClear, isPlayableStage, themeOf } from '../_site/js/views/dungeon-study.js';
import { createLocalStorage } from './helpers/env.js';

const TODAY='2026-12-22';
function random(seed){return ()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};}
const MATH='subject:📐 数学Ⅰ';
const place=()=>({best:0,checkpoint:0,sid:'',run:null});
const theme=()=>themeOf('m1s1',null,MATH);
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

test('敵は、強化がどれだけ育っても1問ではたおれず、2問か3問の正解がいる',()=>{
  const counts=new Set();
  for(const floor of [1,2,5,7,10,14,20,30])for(const grown of [false,true])for(let seed=1;seed<=12;seed++){
    const run=newRun(seed,floor);run.phase='map';
    if(grown){run.atk=80;run.boons.combo=9;run.combo=10;}
    for(const mob of [...run.map.mobs]){
      if(!grown)run.combo=0;
      D.startBattle(run,mob);
      const said=D.hitsLeft(run);let n=0;
      while(run.phase==='battle'){D.resolveBattle(run,'m1s1-'+n%10,true,random(1));n++;}
      assert.equal(n,said,'「あと何問」の表示どおりにたおせる');
      assert.ok(n>=mob.tough,`${floor}階 ${mob.name} ${n}問`);
      if(grown)assert.equal(n,mob.tough,'育っていれば、決まった数でたおせる');
      if(mob.role==='boss')assert.ok(mob.tough>=6);
      else if(mob.role==='elite')assert.equal(mob.tough,4);
      else counts.add(mob.tough);
    }
  }
  assert.deepEqual([...counts].sort(),[2,3]);
});

test('理解し直した一撃でも1目もりまで。余った力は体力にまわる',()=>{
  const run=newRun(2), mob=fight(run);run.atk=99;run.hp=10;
  const out=D.resolveBattle(run,'m1s1-0',true,random(1));
  assert.equal(out.killed,false);assert.equal(out.rest,1);assert.equal(run.hp,11);
  mob.hp=mob.maxHp;D.askSage(run,'m1s1-1');D.finishReading(run,null);
  assert.equal(D.resolveAid(run,true,0,null,random(1)).killed,false);assert.ok(mob.hp>0);
});

test('戦いの途中で版が変わっても、減らした割合を保って新しい丈夫さで続けられる',()=>{
  const run=JSON.parse(JSON.stringify(newRun(4)));run.phase='map';
  run.map.mobs.forEach(mob=>{delete mob.tough;mob.hp=5;mob.maxHp=10;});
  D.startBattle(run,run.map.mobs[0]);
  const {run:next}=D.normalizeDungeon({meta:D.emptyMeta(),run}), mob=D.currentMob(next);
  assert.equal(next.phase,'battle');assert.ok(mob.tough>=2);assert.equal(mob.hp,Math.round(mob.maxHp/2));
  assert.deepEqual(D.normalizeDungeon({meta:D.emptyMeta(),run:next}).run,next,'2回目からは変えない');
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
      const rng=random(seed), picked=pickTheme(hallById(id,today),place(),'',today);
      assert.ok(scope.has(picked.sid));assert.equal(picked.exam.days,before);
      const run=D.createRun(D.emptyMeta(),5,1,picked,rng,floorOptions(null,picked,5,today));
      run.revenge=[{key:'s1-0',floor:1}];
      run.map.mobs.forEach(mob=>assert.ok(scope.has(pickQuestionKey(run,mob,rng,today).split('-')[0])));
      assert.deepEqual(floorOptions(run,picked,6,today).revenge,[],'範囲外のリベンジはテスト後まで待つ');
    }
  }
});

test('冒険の途中でテスト1週間前になったら切り替わり、終わったら戻る',()=>{
  const id='group:mafs1', hall=hallById(id,TODAY), normal=pickTheme(hall,place(),'',TODAY);
  assert.equal(normal.exam,null);assert.equal(themeIsStale(normal,TODAY),false);
  state.testDates={[id]:addDays(TODAY,7)};
  assert.equal(themeIsStale(normal,TODAY),true);
  assert.equal(themeIsStale(theme(),TODAY),false,'ほかの教材の迷宮はそのまま進める');
  const picked=pickTheme(hallById(id,TODAY),place(),'',TODAY);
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
test('一行ずつの解き方がある単元では、すぐ手前のやさしい問題で確かめる',()=>{
  const at=key=>Number(key.split('-')[1]);
  for(const [sid,unit] of Object.entries(QUESTIONS).filter(([id])=>isGuided(id)))unit.data.forEach((_,index)=>{
    const easy=at(easierKey(sid+'-'+index));
    if(index>=3)assert.ok(easy<index && index-easy<=6,`${sid}-${index} → ${easy}`);
  });
  assert.equal(easierKey('ew1-9'),'ew1-8','並べかえの確かめは、並べかえで');
  assert.equal(easierKey('mak1-1'),'mak1-0');
});
test('賢者のページの「きほん」は、読んだことがあればたたみ、読み直しに来たときは開く',()=>{
  const q=questionFromKey('mak1-1');
  assert.match(aidLessonHtml(q),/^<section/,'はじめてなら、開いて見せる');
  state.lessonSeen={mak1:true};
  assert.match(aidLessonHtml(q),/^<details class="dgPoint"><summary>/);
  assert.match(aidLessonHtml(q,1),/^<section/);
  state.lessonSeen={};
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

test('遊べる単元は、どれも教材の迷宮のどれか1つに入っている。教科と期末対策は別の迷宮になる',()=>{
  const halls=hallList(TODAY), all=halls.flatMap(hall=>hall.sids);
  assert.equal(new Set(all).size,all.length,'二重に入らない');
  assert.equal(new Set(halls.map(hall=>hall.id)).size,halls.length);
  assert.ok(halls.every(hall=>hall.sids.length && hall.sids.every(isPlayableStage)));
  const hidden=new Set(testPrepCategories(TODAY).filter(item=>item.hidden).map(item=>item.subject));
  assert.ok(!all.some(isRetiredStage),'置きかえた単元は、迷宮に出さない');
  const missing=Object.keys(QUESTIONS).filter(sid=>isPlayableStage(sid) && !isRetiredStage(sid) && !all.includes(sid));
  assert.deepEqual(missing.filter(sid=>!hidden.has(QUESTIONS[sid].subject)),[]);
  assert.equal(hallOf('hfs1',TODAY).id,'group:hfs1');assert.equal(hallOf('s1',TODAY).id,'subject:📜 歴史総合');
});

test('迷宮は教材の単元を順に進み、攻略したら次へ、全部終えたら苦手の見直しになる',()=>{
  const hall=hallById('group:hfs1',TODAY), at=place(), seen=[];
  assert.equal(currentStage(hall),hall.sids[0]);
  for(let i=0;i<hall.sids.length;i++){
    const first=pickTheme(hall,at,'',TODAY).sid;
    assert.equal(pickTheme(hall,at,first,TODAY).sid,first,'攻略するまでは同じ単元が続く');
    seen.push(first);state.stageCleared[first]=true;
  }
  assert.deepEqual(seen,hall.sids);assert.deepEqual(hallProgress(hall),{cleared:hall.sids.length,total:hall.sids.length});
  assert.equal(currentStage(hall,at.sid),'');assert.ok(hall.sids.includes(pickTheme(hall,at,'',TODAY).sid));
});

test('問題は、選んだ教材の中からだけ出る。復習もリベンジも混ざらない',()=>{
  const hall=hallById('group:hfs1',TODAY), picked=pickTheme(hall,place(),'',TODAY);
  state.qStats={'m1s1-0':{seen:1,correct:0,box:0,due:'2026-01-01'},'hfs1-0':{seen:1,correct:0,box:0,due:'2026-01-01'}};
  assert.deepEqual([...scopeSids(picked,TODAY)],hall.sids);
  for(let seed=1;seed<40;seed++){
    const rng=random(seed), run=D.createRun(D.emptyMeta(),3,1,picked,rng,floorOptions(null,picked,3,TODAY));
    run.revenge=[{key:'m1s1-0',floor:1}];
    assert.deepEqual(floorOptions(run,picked,4,TODAY).revenge,[]);
    run.map.mobs.forEach(mob=>assert.ok(hall.sids.includes(pickQuestionKey(run,mob,rng,TODAY).split('-')[0])));
  }
});

test('ほかの教材の迷宮へ移っても、前の迷宮の途中と記録はそのまま残る',()=>{
  const save_=D.normalizeDungeon(null), math=newRun(3,4);
  D.moveToHall(save_,MATH);save_.run=math;D.hallState(save_,MATH).checkpoint=5;
  D.moveToHall(save_,'group:hfs1');
  assert.equal(save_.run,null);assert.equal(D.hallState(save_,'group:hfs1').checkpoint,0);
  save_.run=newRun(5,1);
  const again=D.normalizeDungeon(JSON.parse(JSON.stringify(save_)));
  D.moveToHall(again,MATH);
  assert.equal(again.run.floor,4);assert.equal(again.halls[MATH].checkpoint,5);assert.equal(again.halls[MATH].run,null);
  assert.equal(again.halls['group:hfs1'].run.floor,1);
  D.moveToHall(again,MATH);assert.equal(again.run.floor,4,'同じ迷宮を選び直しても消えない');
});

test('教材で分かれる前の途中データは、その単元が入っている教材の迷宮の続きになる',()=>{
  const run=newRun(2,7);delete run.base;delete run.map.theme.hall;run.map.theme.sid='hfs2';
  state.dungeon=JSON.parse(JSON.stringify({meta:{...D.emptyMeta(),shards:40,best:6,checkpoint:5},run}));
  const save_=dungeonSave();
  assert.equal(save_.at,'group:hfs1');assert.equal(save_.run.floor,7);assert.equal(save_.run.map.theme.hall,'group:hfs1');
  assert.equal(save_.halls['group:hfs1'].checkpoint,5);assert.equal(save_.halls['group:hfs1'].best,6);assert.equal(save_.meta.shards,40);
});

test('壊れた迷宮の記録は、その教材だけ最初からにして、ほかは残す',()=>{
  const save_=D.normalizeDungeon({halls:{a:null,b:{best:'x',checkpoint:-3,run:{floor:1}},c:{best:9,checkpoint:5,sid:'m1s1'}}});
  assert.equal(save_.halls.a,undefined);assert.deepEqual(save_.halls.b,{best:0,checkpoint:0,sid:'',run:null});assert.equal(save_.halls.c.checkpoint,5);
});

test('すすめる迷宮は、テスト前はその教材、ふだんは前回の教材、踏破したら次の教材',()=>{
  assert.equal(suggestedHall('group:hfs1',TODAY).id,'group:hfs1');
  state.testDates={'group:mafs1':addDays(TODAY,5)};
  assert.equal(suggestedHall('group:hfs1',TODAY).id,'group:mafs1');
  state.testDates={};
  hallById('group:hfs1',TODAY).sids.forEach(sid=>{state.stageCleared[sid]=true;});
  assert.notEqual(suggestedHall('group:hfs1',TODAY).id,'group:hfs1');
  assert.equal(suggestedHall('group:hfs1',TODAY,true).id,'group:hfs1','冒険の途中なら最後まで');
});

test('教材ごとに景色が変わり、敵と番人もそれに合う',()=>{
  const run=newRun(1,5,{base:2});
  assert.equal(run.base,2);assert.equal(D.biomeIndex(5,run.base),2);
  assert.equal(run.map.mobs.find(mob=>mob.role==='boss').sprite,newRun(1,15).map.mobs.find(mob=>mob.role==='boss').sprite);
  D.enterFloor(run,6,theme(),random(1));assert.equal(D.biomeIndex(run.floor,run.base),3);
});

test('テスト対策は「テスト対策の世界」に、教科は「ふだんの学習の世界」に分かれる',()=>{
  const halls=hallList(TODAY), test=halls.filter(hall=>hall.world==='test'), study=halls.filter(hall=>hall.world==='study');
  assert.ok(study.length && study.every(hall=>hall.id.startsWith('subject:') && !/テスト/.test(hall.title)));
  assert.ok(test.length && test.every(hall=>/テスト/.test(hall.title)));
  const ids=html=>[...html.matchAll(/data-hall="([^"]+)"/g)].map(match=>match[1]), split=today=>{
    const html=hallShelfHtml(today), a=html.indexOf('id="world-study"'), b=html.indexOf('id="world-test"');
    return {first:a<b?'study':'test',study:ids(a<b?html.slice(a,b):html.slice(a)),test:ids(a<b?html.slice(b):html.slice(b,a))};
  };
  const now=split(TODAY);
  assert.equal(now.first,'study');
  assert.deepEqual(now.study.sort(),study.map(hall=>hall.id).sort());assert.deepEqual(now.test.sort(),test.map(hall=>hall.id).sort());
  state.testDates={'group:mafs1':addDays(TODAY,7)};
  assert.equal(split(TODAY).first,'test','テストが近いときは先に出す');
});

test('深い階から始めても、強化を選ぶのは3回まで。残りの分は先に受け取ってある',()=>{
  for(const from of [2,6,21]){
    const run=newRun(from,from);
    assert.equal(run.phase,'boon');assert.equal(run.boonQueue,Math.min(3,from-1));
    let picks=0;while(!D.takeBoon(run,run.boonChoices[0],random(picks+1)))picks++;
    assert.equal(Object.values(run.boons).reduce((sum,n)=>sum+n,0),from-1,'もらえる数は、1階から進んだときと同じ');
  }
});

test('単元の攻略で、かけらのごほうびと、次の強化の画面のお祝いが出る',()=>{
  const run=newRun(1), before=run.floorStats.shards;
  assert.equal(featHtml(run),'');
  D.honorStage(run,'m1s1',false);
  assert.equal(run.floorStats.shards,before+10);
  assert.match(featHtml(run),/単元を攻略！[\s\S]*整式の基本[\s\S]*\+10/);
  state.dungeon={run:JSON.parse(JSON.stringify(run)),at:MATH};
  assert.equal(dungeonSave().run.feat.sid,'m1s1','途中で閉じても、お祝いは残る');
});

test('単元の中での進み具合が、強化の画面に出る。ホームの入口には残りの数を出さない',()=>{
  const hall=hallById('group:hfs1',TODAY);
  state.qStats={'hfs1-0':{seen:1,correct:1,box:1,due:'2099-01-01'},'hfs1-1':{seen:2,correct:0,box:0,due:'2099-01-01'}};
  assert.deepEqual(stageProgress('hfs1'),{right:1,total:10});
  state.dungeon=null;const save_=dungeonSave();D.moveToHall(save_,hall.id);
  assert.ok(dungeonBannerHtml(TODAY).includes('data-hall="'+hall.id+'"'));
  assert.doesNotMatch(dungeonBannerHtml(TODAY),/\d+\/\d+問|あと\d/);
  save_.run=newRun(1);
  assert.match(routeLineHtml(save_.run),/正解 1\/10問/);
});

test('復習の日が来た問題がたまると「わすれんぼう」が増える。たまった数はカードに出さない',()=>{
  const hall=hallById('group:hfs1',TODAY);
  for(let i=0;i<5;i++)state.qStats['hfs1-'+i]={seen:1,correct:1,box:1,due:'2026-01-01'};
  assert.doesNotMatch(hallCardHtml(hall,TODAY),/復習の日が来た/);
  assert.deepEqual([0,1,3,4,9].map(reviewFoes),[0,1,1,2,2]);
  assert.equal(newRun(3,1,{review:2}).map.mobs.filter(mob=>mob.role==='review').length,2);
});

test('試験日の欄は、テスト対策のカードにだけ出る',()=>{
  const card=id=>hallCardHtml(hallById(id,TODAY),TODAY);
  assert.match(card('group:mafs1'),/data-test-date="group:mafs1" value=""/);
  assert.doesNotMatch(card(MATH),/data-test-date/);
  state.testDates={'group:mafs1':addDays(TODAY,20)};
  assert.match(card('group:mafs1'),new RegExp('value="'+addDays(TODAY,20)+'"'),'入れた日付は、あとから直せる');
  assert.equal(testPrepCategories(TODAY).filter(item=>item.past).some(item=>hallShelfHtml(TODAY).includes('data-test-date="'+item.subject)),false);
});
