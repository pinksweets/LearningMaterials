/* tests/daily.test.js — 「今日の3問」（開いてすぐ始められて、1問でも終われて、休んでも戻れる）の検証 */
import { test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { DAILY_COUNT, DAILY_LANES, arrangeDaily, canAskDaily, dayNumber, effort, isTapQuestion, needsGentle, normalizeDaily, takeKey, whyOrder } from '../_site/js/daily.js';
import { DEFAULT_SETTINGS, REVIEW_SIZE, SAVE_KEY, isStruggling, load, normalizeWins, save, stageLastStudied, starCount, state, updateQStat } from '../_site/js/state.js';
import { QUESTIONS } from '../_site/js/content.js';
import { questionFromKey, restoreSession, snapshotSession } from '../_site/js/session.js';
import { NAV, addDays, parseRoute, todayStr } from '../_site/js/utils.js';
import { REPORTING, configureReporting, pendingReports } from '../_site/js/reporting.js';
import { stopTimer } from '../_site/js/timer.js';
import { buildDaily, checkDay, closeDaily, currentDaily, dailyCardHtml, dailyGreeting, drillDaily, groundOf, moreDaily, openDaily, renderDaily, reportDaily, restDaily, restDays, swapDaily, todaysDaily } from '../_site/js/views/daily.js';
import { finishQuestion, renderQuestion, reviewSet, startReview, startStage } from '../_site/js/views/quiz.js';
import { renderHome } from '../_site/js/views/home.js';
import { renderSky } from '../_site/js/views/sky.js';
import { installScreen } from './helpers/screen.js';

let view;
/* 今日の日付を決める。時刻は、日本の夕方。 */
function on(date){const [y,m,d]=date.split('-').map(Number);mock.timers.setTime(new Date(y,m-1,d,18).getTime());}
function answer(correct){const c=state.cur;finishQuestion(correct,c.list[c.i]);}
/* 今日の3問を、答え（正誤の配列）のとおりに解いて、そこで終える。 */
function solve(...answers){
  openDaily();
  answers.forEach((correct,index)=>{
    if(index)view.click('nextBtn');
    answer(correct);
  });
  closeDaily();
}
function studied(date,answered=3,correct=2){state.studyLog[date]={answered,correct,subjects:{},modes:{}};}

beforeEach(()=>{
  mock.timers.enable({apis:['Date','setTimeout','setInterval'],now:new Date(2026,11,25,18).getTime()});
  view=installScreen();NAV.current='';NAV.restoring=false;NAV.scroll={};
  Object.assign(state,{cur:null,resumeSession:null,title:'学びの見習い',totalScore:0,qStats:{},studyLog:{},leapDailySessions:{},lessonSeen:{},stageLastAt:{},
    stageCleared:{},stageBest:{},bossCleared:{},badges:new Set(),cards:new Set(),studyMaterials:{},testDates:{},dungeon:null,daily:null,wins:[],
    settings:{...DEFAULT_SETTINGS,sound:false,music:0,englishSpeech:false}});
  REPORTING.busy=true;REPORTING.error='';
  globalThis.fetch=()=>{throw Error('テストから通信しない');};
});
afterEach(()=>{stopTimer();mock.timers.reset();});

/* ---------- 選び方 ---------- */
test('はじめての日は、数学Ⅰ・数学A・英語が1問ずつ。1問目は選ぶだけで答えられる',()=>{
  const {items,round,closed}=buildDaily('2026-12-25');
  assert.equal(items.length,DAILY_COUNT);
  assert.deepEqual(items.map(item=>item.lane).sort(),DAILY_LANES.map(lane=>lane.id).sort());
  assert.ok(items.every(item=>item.why==='next' && canAskDaily(questionFromKey(item.key))));
  assert.ok(isTapQuestion(questionFromKey(items[0].key)));
  assert.deepEqual([round,closed],[0,false]);
});

test('どの教科・どの単元から始めても3問そろい、文章を打つ問題や配点つきの模試は出ない',()=>{
  // 1年ぶん。日によって、ときどき休み、まちがえながら進む。
  let missed=0;
  for(let day=0;day<365;day++){
    const today=addDays('2026-04-01',day);
    if(day%7===5)continue;
    on(today);
    const {items}=buildDaily(today), keys=items.map(item=>item.key);
    assert.equal(new Set(keys).size,DAILY_COUNT,today);
    assert.ok(isTapQuestion(questionFromKey(keys[0])),today+' の1問目');
    items.forEach((item,index)=>{
      const q=questionFromKey(item.key), wrong=(day*3+index)%5===0, before=state.qStats[item.key];
      assert.ok(canAskDaily(q),item.key);
      // その日にまちがえた問題を、同じ日や、復習の日より前に出さない。
      if(item.why==='again')assert.ok(before.box===0 && before.due<today,item.key);
      if(item.why==='review')assert.ok(before.box>0 && before.due<=today,item.key);
      if(item.why==='next')assert.ok(!before?.seen,item.key);
      if(item.why==='base')assert.ok(!before?.seen || (before.box===0 && before.due<today),item.key);
      if(item.why==='again')missed++;
      updateQStat(item.key,!wrong);
    });
    studied(today);
  }
  assert.ok(missed>30,'まちがえた問題に、もう一度会っている');
  assert.ok(state.wins.length>30,'あとでできるようになった問題が、記録に残っている');
});

test('まちがえた問題は、次の日から3日のうちにもう一度出る',()=>{
  for(const lane of DAILY_LANES){
    state.qStats={};state.studyLog={};
    const today='2026-12-25', first=buildDaily(today).items.find(item=>item.lane===lane.id).key;
    updateQStat(first,false);studied(today,3,3);
    const back=[1,2,3].filter(days=>{
      const date=addDays(today,days);on(date);
      studied(addDays(date,-1),3,3);
      return buildDaily(date).items.some(item=>item.key===first);
    });
    assert.ok(back.length>=1,lane.name);
    on(today);
  }
});

test('復習ばかりにならず、毎日でも、休みがちでも、4割より多くは新しい問題で先へ進む',()=>{
  // 毎日の人・1日おきの人・週に1〜2日の人。3問に1問まちがえるとして、20日ぶん。
  for(const gap of [1,2,5]){
    state.qStats={};state.studyLog={};state.wins=[];
    let fresh=0,total=0;
    for(let day=0;day<20;day++){
      const today=addDays('2026-05-01',day*gap);on(today);
      buildDaily(today).items.forEach((item,index)=>{total++;if(item.why==='next')fresh++;updateQStat(item.key,(day+index)%3!==0);});
      studied(today);
    }
    assert.equal(total,60);
    assert.ok(fresh>=24 && fresh<=42,`${gap}日おき：新しい問題 ${fresh}/60`);
    assert.ok(state.wins.length>=3,`${gap}日おき：できるようになった問題 ${state.wins.length}`);
  }
});

test('一度もまちがえていない問題は、1週間たってから戻す。まちがえたことがある問題は、復習の日に戻す',()=>{
  assert.equal(checkDay({seen:1,correct:1,box:1,due:'2026-12-02'}),'2026-12-08','12月1日にできた');
  assert.equal(checkDay({seen:2,correct:2,box:2,due:'2026-12-04'}),'2026-12-08');
  assert.equal(checkDay({seen:4,correct:4,box:4,due:'2026-12-15'}),'2026-12-15','1週間より長ければ、そのまま');
  assert.equal(checkDay({seen:2,correct:1,box:1,due:'2026-12-02'}),'2026-12-02');
  assert.equal(checkDay({seen:1,correct:1,box:1}),undefined,'日付のない記録でも止まらない');
});

test('3日以上休んだあとと、うまくいっていないときは、前にできた問題から始める。選べる問題があれば、それを先にする',()=>{
  const day=(date,answered,correct)=>({date,answered,correct}), today='2026-12-25';
  assert.equal(needsGentle(today,[]),true,'はじめて');
  assert.equal(needsGentle(today,[day('2026-12-24',3,3)]),false);
  assert.equal(needsGentle(today,[day('2026-12-22',3,3)]),false,'2日休んだだけ');
  assert.equal(needsGentle(today,[day('2026-12-21',3,3)]),true,'3日休んだ');
  assert.equal(needsGentle(today,[day('2026-12-23',3,0),day('2026-12-24',3,1)]),true,'正解が半分に届かない');
  assert.equal(needsGentle(today,[day('2026-12-23',3,3),day('2026-12-24',3,1),day('2026-12-01',9,0)]),false,'見るのは最近の2日');
  // base は、いまの単元が続けてむずかしいときだけ中身がある。
  const usual=picked=>whyOrder(5,true,picked).find(why=>why!=='base');
  assert.equal(whyOrder(5,true)[0],'review');
  assert.equal(usual(['review']),'again','2問目は、前にまちがえた問題');
  assert.equal(usual(['review','again']),'next','3問目は、新しい問題');
  // 10日休んで、数学Ⅰに「前にできた問題」と「まちがえた問題」が両方ある。
  studied('2026-12-14');
  state.qStats['m1s1-0']={seen:1,correct:1,box:1,due:'2026-12-15'};
  state.qStats['m1s1-1']={seen:1,correct:0,box:0,due:'2026-12-14'};
  const items=buildDaily(today).items;
  assert.equal(items.find(item=>item.lane==='math1').key,'m1s1-0');
  assert.ok(items.every(item=>isTapQuestion(questionFromKey(item.key))));
  // 3教科に両方ある人は、前にできた・まちがえた・新しい、が1問ずつ。教科の組み合わせは日によって変わる。
  const seen=new Set();
  state.qStats={};
  DAILY_LANES.map(lane=>buildDaily(today,0,lane.id).items.map(item=>item.key)).forEach(([done,missed])=>{
    state.qStats[done]={seen:1,correct:1,box:1,due:'2026-12-15'};state.qStats[missed]={seen:1,correct:0,box:0,due:'2026-12-14'};
  });
  for(let day=0;day<3;day++){
    const set=buildDaily(addDays(today,day)).items;
    assert.deepEqual(set.map(item=>item.why).sort(),['again','next','review']);
    assert.equal(set[0].why,'review','できる問題から始まる');
    seen.add(set[0].lane);
  }
  assert.equal(seen.size,3);
});

test('並びは「やさしい → いちばん重い → 2番めにやさしい」。1問目は、選ぶだけの問題',()=>{
  const item=(effort,tap)=>({effort,tap});
  assert.deepEqual(arrangeDaily([item(3,true),item(1,true),item(2,true)]).map(one=>one.effort),[1,3,2]);
  assert.deepEqual(arrangeDaily([item(3,true),item(1,false),item(2,true)]).map(one=>one.effort),[2,3,1]);
  assert.deepEqual(arrangeDaily([item(2,false),item(1,false)]).map(one=>one.effort),[1,2],'選ぶだけの問題がなくても止まらない');
  assert.deepEqual(arrangeDaily([]),[]);
  const q=questionFromKey('m1s1-0');
  assert.ok(effort(q,{seen:2,correct:2,box:2,due:''},0)<effort(q,undefined,0),'前にできた問題のほうが軽い');
  assert.ok(effort(q,{seen:2,correct:0,box:0,due:''},0)>effort(q,undefined,0),'まちがえた問題のほうが重い');
});

test('候補は、使った問題を飛ばし、外した問題は最後の手段にする',()=>{
  const pool={again:['a-1'],review:['a-2'],next:['a-3','a-4'],spare:[]}, order=['again','review','next','spare'];
  assert.deepEqual(takeKey(pool,order,new Set()),{key:'a-1',why:'again'});
  assert.deepEqual(takeKey(pool,order,new Set(['a-1']),['a-2']),{key:'a-3',why:'next'});
  assert.deepEqual(takeKey(pool,order,new Set(['a-1','a-3','a-4']),['a-2']),{key:'a-2',why:'review'});
  assert.equal(takeKey(pool,order,new Set(['a-1','a-2','a-3','a-4'])),null);
});

test('1つの教科やテストの範囲だけから出すときも、1問目は選ぶだけの問題になる',()=>{
  // 数字で答える問題ばかりが先に並ぶようにして、選ぶだけの問題を探しに行くことを確かめる。
  for(const [id,scope] of [['math1',[]],['mathA',[]],['test',['group:mafs1','2026-12-28']]]){
    state.testDates=scope.length?Object.fromEntries([scope]):{};state.qStats={};state.studyLog={'2026-12-24':{answered:3,correct:3,subjects:{},modes:{}}};
    for(let round=0;round<12;round++){
      const save_=buildDaily('2026-12-25',round,scope.length?'':id), keys=save_.items.map(item=>item.key);
      assert.ok(save_.items.every(item=>item.lane===id),id);
      assert.ok(isTapQuestion(questionFromKey(keys[0])),id+' '+round+' '+keys);
      keys.forEach(key=>{state.qStats[key]={seen:1,correct:1,box:1,due:'2027-01-09'};});
    }
  }
});

test('テストの7日前からは、その範囲だけから3問とも出す。教科を自分でしぼったら、そちらを優先する',()=>{
  const today='2026-12-25';
  state.testDates={'group:mafs1':addDays(today,7)};
  const items=buildDaily(today).items;
  assert.equal(items.length,3);
  assert.ok(items.every(item=>item.lane==='test' && item.key.startsWith('mafs')),JSON.stringify(items));
  assert.match(dailyCardHtml(today),/テストの範囲から/);
  assert.ok(buildDaily(today,0,'english').items.every(item=>item.lane==='english'));
  state.testDates={'group:mafs1':addDays(today,8)};
  assert.ok(buildDaily(today).items.every(item=>item.lane!=='test'),'8日前は、いつもの3教科');
});

/* ---------- 続けてむずかしいとき ---------- */
/* その日に、単元のまだの問題へ順に答える（正誤の配列）。 */
function tried(date,sid,...answers){
  on(date);
  const left=QUESTIONS[sid].data.map((_,index)=>sid+'-'+index).filter(key=>!state.qStats[key]);
  answers.forEach((correct,index)=>updateQStat(left[index],correct));
}
test('続けてむずかしい単元があると、土台の単元から出す。土台が3つできたら元の単元にもどり、またまちがえたら土台のつづき',()=>{
  tried('2026-12-10','mak8',false,true,false,false);
  state.stageLastAt.mak8=Date.now();state.qStats['mak1-0']={seen:1,correct:1,box:1,due:'2026-12-02'};
  assert.ok(isStruggling('mak8'));
  const mathA=date=>{on(date);studied(addDays(date,-1),3,3);return buildDaily(date).items.find(item=>item.lane==='mathA');};
  const days=['2026-12-11','2026-12-12','2026-12-13'];
  assert.equal(groundOf('mak8'),'mak2');
  assert.deepEqual(days.map(date=>mathA(date).why).sort(),['base','base','review'],'3日に1日は、前にできた問題');
  assert.ok(days.map(mathA).filter(item=>item.why==='base').every(item=>item.key.startsWith('mak2-')));
  tried('2026-12-11','mak2',true);tried('2026-12-12','mak2',false);tried('2026-12-13','mak2',true);
  assert.equal(groundOf('mak8'),'mak2','まだ2つ');
  tried('2026-12-14','mak2',true);
  assert.equal(groundOf('mak8'),'','3つできたので、元の単元にもどる');
  assert.ok(['2026-12-15','2026-12-16','2026-12-17'].map(mathA).every(item=>item.why!=='base'));
  tried('2026-12-17','mak8',false);
  assert.equal(groundOf('mak8'),'mak2','またまちがえたら、同じ土台のつづき');
  // その土台が固まったら、つぎの土台。ほかの教材の単元でも出せる（数学Aの土台が、数学Ⅰの「中学のあなうめ」にある）。
  tried('2026-12-18','mak2',true,true,true);tried('2026-12-19','mak8',false);
  assert.equal(groundOf('mak8'),'mz3');
  const next=['2026-12-20','2026-12-21','2026-12-22'].map(mathA).filter(item=>item.why==='base');
  assert.ok(next.length===2 && next.every(item=>item.key.startsWith('mz3-') && item.lane==='mathA'));
  // 低い点のままステージを終えて、迷宮の「つづき」が次の単元に進んでいても、土台は出す。
  state.stageCleared.mak8=true;
  assert.ok(['2026-12-20','2026-12-21','2026-12-22'].map(mathA).some(item=>item.why==='base'));
  // できるようになった単元には、土台を出さない。
  on('2026-12-23');QUESTIONS.mak8.data.forEach((_,index)=>updateQStat('mak8-'+index,true));
  assert.equal(groundOf('mak8'),'');
});

test('土台もむずかしければ、さらに手前の土台へ。出せる問題が全部できた土台は、終わったものとして次へ進む',()=>{
  tried('2026-12-10','njz7',false,false,false,true);
  assert.equal(groundOf('njz7'),'njz6');
  tried('2026-12-11','njz6',false,true,false,false);
  assert.equal(groundOf('njz7'),'njz5');
  tried('2026-12-12','njz5',true,true,true);
  assert.equal(groundOf('njz7'),'njz6','手前ができたら、1つずつ帰ってくる');
  // 英語の「動詞の形」は、10問のうち半分が英文を打つ問題。出せる5問が全部できたら、つぎの土台を見る。
  tried('2026-12-10','eh1',false,false,false,true);
  assert.equal(groundOf('eh1'),'eg8');
  QUESTIONS.eg8.data.forEach((q,index)=>{if(canAskDaily(q))state.qStats['eg8-'+index]={seen:1,correct:1,box:1,due:'2026-12-06'};});
  assert.equal(groundOf('eh1'),'ew2');
  assert.equal(groundOf(''),'');
});

test('土台の問題には理由をそえ、答えても「つづき」の位置は動かない。続けてむずかしい単元の問題は、1問目にしない',()=>{
  const today='2026-12-25';
  tried('2026-12-24','mak8',false,false,false,false);
  state.stageLastAt.mak8=Date.now();on(today);studied('2026-12-24',4,4);
  moreDaily('mathA');
  const base=currentDaily().items.find(item=>item.why==='base');
  assert.ok(base.key.startsWith('mak2-'));
  assert.notEqual(currentDaily().items[0].key.split('-')[0],'mak8');
  openDaily();
  while(state.cur.list[state.cur.i]._key!==base.key){answer(true);view.click('nextBtn');}
  assert.match(view.screen.innerHTML,/土台をたしかめる問題/);
  answer(true);
  assert.equal(stageLastStudied('mak2'),0);
  assert.ok(stageLastStudied('mak8')>0);
  closeDaily();
  assert.match(view.screen.innerHTML,/土台の問題が、1つできた。/);
  // テストの前は、その範囲だけ。
  state.testDates={'group:mafs1':addDays(today,3)};
  tried(today,'mafs1',false,false,false,false);
  assert.ok(buildDaily(addDays(today,1)).items.every(item=>item.lane==='test' && item.key.startsWith('mafs')));
});

/* ---------- 画面の流れ ---------- */
test('ホームを開くと、選ばなくても1問目がもう見えている',()=>{
  renderHome();
  const save_=currentDaily(), q=questionFromKey(save_.items[0].key), html=view.screen.innerHTML;
  const card=/<section class="daily dailyCard"[\s\S]*?<\/section>/.exec(html)[0];
  assert.match(card,/data-daily-(?:pick|mx)=/,'選択肢がそのまま押せる');
  assert.match(card,/id="dailyUnknown"/);
  assert.equal((card.match(/data-daily-pick=/g)||[]).length,q.type==='maru'?0:q.choices.length);
  assert.equal(starCount(),0);
  // もう一度描いても、同じ問題・同じ選択肢の並びのまま。
  const order=save_.session.choiceOrder;
  renderHome();
  assert.equal(currentDaily().items[0].key,save_.items[0].key);
  assert.deepEqual(currentDaily().session.choiceOrder,order);
});

test('1問答えただけで星がともる。まちがえても、わからなくても、ともる。同じ日の2問目では増えない',()=>{
  for(const correct of [true,false]){
    Object.assign(state,{cur:null,daily:null,qStats:{},studyLog:{}});
    openDaily();answer(correct);
    assert.equal(starCount(),1);
    assert.match(view.html('fb'),/今日の星が、ともった。/);
    assert.equal(view.has('dailyStop'),true,'1問で終わってもいい');
    view.click('nextBtn');answer(true);
    assert.equal(starCount(),1);
    assert.doesNotMatch(view.html('fb'),/今日の星が、ともった。/);
  }
});

test('1問で終えた日も「今日は、ここまででOK」。つづきは、2問目から解ける',()=>{
  openDaily();const keys=currentDaily().items.map(item=>item.key);
  answer(true);view.click('dailyStop');
  assert.match(view.screen.innerHTML,/今日は、ここまででOK/);
  assert.match(view.screen.innerHTML,/id="dailyRest"[^>]*>つづきの2問/);
  renderHome();
  assert.match(view.screen.innerHTML,/今日のぶんは、できた/);
  assert.doesNotMatch(view.screen.innerHTML,/data-daily-pick|data-daily-mx/,'終えた日は、つぎの問題を見せない');
  restDaily();
  assert.equal(state.cur.list[state.cur.i]._key,keys[1]);
  answer(true);view.click('nextBtn');answer(false);view.click('nextBtn');
  assert.match(view.screen.innerHTML,/今日は、ここまででOK/);
  assert.doesNotMatch(view.screen.innerHTML,/id="dailyRest"/);
  assert.equal(state.studyLog[todayStr()].answered,3);
  assert.equal(starCount(),1);
});

test('同じ日に開きなおすと、途中の問題・答えた結果・締めの画面に、そのまま戻る',()=>{
  openDaily();answer(false);
  const key=state.cur.list[0]._key;
  const reopen=()=>{Object.assign(state,{cur:null,daily:null,resumeSession:null});load();renderDaily();};
  reopen();
  assert.equal(state.cur.list[state.cur.i]._key,key);
  assert.equal(state.cur.answer.correct,false,'答えた直後に閉じても、解説から続けられる');
  assert.equal(state.qStats[key].seen,1,'二重に採点しない');
  view.click('nextBtn');
  reopen();
  assert.equal(state.cur.i,1);assert.ok(!state.cur.answer);
  closeDaily();
  reopen();
  assert.match(view.screen.innerHTML,/今日は、ここまででOK/);
});

test('日付が変わると新しい3問になる。前の日の問題は、解いている途中なら最後まで続けられる',()=>{
  openDaily();const old=currentDaily().items.map(item=>item.key);
  answer(true);
  on('2026-12-26');
  view.click('nextBtn');
  assert.equal(state.cur.list[1]._key,old[1]);
  answer(true);
  assert.equal(starCount(),2,'日付が変わってから答えた分は、その日の星になる');
  renderHome();
  assert.equal(currentDaily().date,'2026-12-26');
  assert.ok(!currentDaily().items.some(item=>item.key===old[1]),'その日に答えた問題は、もう一度出さない');
});

test('開いたまま次の日になったら、戻ってきたときに新しい1問目を出す。途中の問題は、そのまま続けられる',async()=>{
  const {refreshForNewDay}=await import('../_site/js/main.js');
  renderHome();refreshForNewDay();
  on('2026-12-26');
  refreshForNewDay();
  assert.equal(currentDaily().date,'2026-12-26');
  assert.match(view.screen.innerHTML,/data-daily-(?:pick|mx)=/);
  // 1問は答えて、つづきの途中。
  openDaily();answer(true);view.click('nextBtn');
  on('2026-12-27');refreshForNewDay();
  assert.deepEqual([window.location.hash,currentDaily().date,state.cur.i],['#/today','2026-12-26',1]);
  // 締めの画面なら、ホームの新しい1問目へ。
  closeDaily();
  on('2026-12-28');refreshForNewDay();
  assert.equal(window.location.hash,'#home');
});

test('ホームを出したまま日付が変わったときに押しても、見ていない問題に答えたことにはしない',()=>{
  renderHome();
  on('2026-12-26');
  view.click('dailyUnknown');
  assert.deepEqual(state.qStats,{});
  assert.equal(starCount(),0);
  assert.equal(currentDaily().date,'2026-12-26');
  view.click('dailyUnknown');
  assert.equal(state.cur.mode,'daily','もう一度押せば、いま見えている問題が始まる');
});

test('休んでも星は減らない。何日休んだか・いくつたまったかは、どの画面にも出さない',()=>{
  solve(true,false,true);
  on('2026-12-26');solve(true);
  assert.equal(starCount(),2);
  // 復習がたまったまま、20日休む。
  for(let i=0;i<40;i++)state.qStats['e1s'+(1+i%4)+'-'+i%10]={seen:1,correct:1,box:1,due:'2026-12-27'};
  save();
  const today='2027-01-15';on(today);load();
  assert.equal(starCount(),2);
  assert.equal(restDays(today),19);
  assert.match(dailyGreeting(today)[0],/^おかえり/);
  const pressure=/\d+日(?:連続|ぶり|休)|連続\d|サボ|さぼ|たまって|あと\d+問|残り\d|ノルマ|途切れ|復習[^<]{0,6}[（(]\d+問/;
  renderHome();assert.doesNotMatch(view.screen.innerHTML,pressure);
  assert.match(view.screen.innerHTML,/復習を5問だけ/);
  renderDaily();assert.doesNotMatch(view.screen.innerHTML,pressure);
  answer(false);assert.doesNotMatch(view.html('fb'),pressure);
  closeDaily();assert.doesNotMatch(view.screen.innerHTML,pressure);
  renderSky();assert.doesNotMatch(view.screen.innerHTML,pressure);
  assert.equal(starCount(),3);
});

test('「この1問をかえる」は何度でも別の問題になり、教科をしぼることも戻すこともできる',()=>{
  renderHome();
  const shown=[currentDaily().items[0]], unit=item=>item.key.split('-')[0], isTap=item=>isTapQuestion(questionFromKey(item.key));
  for(let i=0;i<12;i++){assert.equal(swapDaily(),true);shown.push(currentDaily().items[0]);}
  assert.equal(new Set(shown.map(item=>item.key)).size,13,'同じ問題の行ったり来たりにならない');
  assert.ok(shown.every(item=>item.lane===shown[0].lane));
  // 同じ単元の選ぶだけの問題 → 同じ単元の数字で答える問題 → 次の単元、の順。先の単元へとびこさない。
  const first=shown.filter(item=>unit(item)===unit(shown[0]));
  assert.ok(first.length>=5 && shown.slice(0,first.length).every((item,index)=>item===first[index]));
  assert.ok(isTap(shown[0]) && first.every((item,index)=>!index || isTap(first[index-1]) || !isTap(item)));
  moreDaily('mathA');
  assert.ok(currentDaily().items.every(item=>item.lane==='mathA'));
  assert.equal(currentDaily().round,0,'まだ答えていなければ、入れかえるだけ');
  moreDaily('');
  assert.equal(new Set(currentDaily().items.map(item=>item.lane)).size,3);
  openDaily();answer(true);
  assert.equal(swapDaily(),false,'答えたあとの問題は、かえられない');
});

test('「もう3問だけ」は、その日にもう出した問題とは別の3問になる',()=>{
  solve(true,false,true);
  const first=currentDaily().items.map(item=>item.key);
  moreDaily();
  const next=currentDaily();
  assert.deepEqual([next.round,next.closed,next.items.length],[1,false,3]);
  assert.ok(next.items.every(item=>!first.includes(item.key)));
});

/* ---------- できるようになった問題 ---------- */
test('前の日までにまちがえた問題を解けたら「できるようになった」に残る。同じ日の解きなおしは数えない',()=>{
  const key='m1s1-0';
  updateQStat(key,false);
  assert.equal(updateQStat(key,true),null,'その日のうちの正解は、まだ数えない');
  assert.deepEqual(state.wins,[]);
  updateQStat(key,false);
  on('2026-12-28');
  assert.deepEqual(updateQStat(key,true),{key,at:'2026-12-28',from:'2026-12-25'});
  assert.equal(state.wins.length,1);
  // まちがえて、またできたら、もう一度ほめる。ただし記録は1つのまま。
  updateQStat(key,false);on('2026-12-30');
  assert.equal(updateQStat(key,true).from,'2026-12-28');
  assert.equal(state.wins.length,1);
  assert.equal(updateQStat('m1s1-1',true),null,'はじめから解けた問題は入れない');
  renderSky();
  assert.match(view.screen.innerHTML,/12月25日にまちがえて、12月28日にできた/);
});

test('解いた画面と締めの画面に、いつまちがえた問題ができるようになったかが出る',()=>{
  const key=todaysDaily().items[0].key;
  updateQStat(key,false);studied('2026-12-25',3,3);
  on('2026-12-27');
  const today=buildDaily('2026-12-27');
  state.daily={...today,items:[{key,lane:today.items[0].lane,why:'again'},...today.items.slice(1).filter(item=>item.key!==key)].slice(0,3),session:null};
  state.daily.session=snapshotSession({...restoreSession(today.session),list:state.daily.items.map(item=>questionFromKey(item.key))});
  openDaily();answer(true);
  assert.match(view.html('fb'),/できるようになった[\s\S]*12月25日にまちがえた問題。今日はできた。/);
  closeDaily();
  assert.match(view.screen.innerHTML,/12月25日にまちがえた問題。今日はできた。/);
});

test('できるようになった問題の記録は、壊れたものと重なりを取りのぞく',()=>{
  const win={key:'m1s1-0',at:'2026-12-25',from:'2026-12-20'};
  assert.deepEqual(normalizeWins([win,{...win,at:'2026-12-26'},{key:'x'},{key:'m1s1-1',at:'きのう'},null,{key:'m1s1-2',at:'2026-12-25',from:7}]),
    [win,{key:'m1s1-2',at:'2026-12-25',from:''}]);
  assert.deepEqual(normalizeWins('x'),[]);
});

/* ---------- もう一度・実績 ---------- */
test('締めの画面の「もう一度」は2択の練習。成績・星・記録には入らず、できたことだけが残る',()=>{
  openDaily();answer(false);view.click('dailyStop');
  const key=currentDaily().items[0].key, before=structuredClone({qStats:state.qStats,studyLog:state.studyLog,totalScore:state.totalScore});
  assert.match(view.screen.innerHTML,/いま、もう一度やってみる/);
  drillDaily(key);
  const q=questionFromKey(key);
  if(q.choices)assert.equal(state.cur.choiceOrder.length,2);
  answer(true);view.click('nextBtn');
  assert.deepEqual({qStats:state.qStats,studyLog:state.studyLog,totalScore:state.totalScore},before);
  assert.deepEqual(currentDaily().redone,[key]);
  assert.match(view.screen.innerHTML,/もう一度やって、できた。/);
});

test('学習実績は、1問で終えた日も送る。つづきを解いたら、増えた分だけを送る',()=>{
  configureReporting('S001',true);
  openDaily();answer(true);
  assert.equal(pendingReports().length,0,'1問ごとには送らない');
  view.click('dailyStop');
  closeDaily();reportDaily();
  let sent=pendingReports().map(item=>item.payload);
  assert.deepEqual(sent.map(item=>[item.mode,item.stage,item.answered,item.correct,item.partial]),[['review','daily',1,1,true]]);
  restDaily();answer(false);view.click('nextBtn');answer(true);view.click('nextBtn');
  sent=pendingReports().map(item=>item.payload);
  assert.equal(sent.length,2);
  assert.deepEqual(sent.reduce((sum,item)=>[sum[0]+item.answered,sum[1]+item.correct],[0,0]),[3,2]);
  reportDaily();renderDaily();
  assert.equal(pendingReports().length,2,'同じ分を二重に送らない');
});

test('途中で閉じた日の実績は、次に開いた日に送る',()=>{
  configureReporting('S001',true);
  openDaily();answer(true);
  on('2026-12-29');
  renderHome();
  assert.deepEqual(pendingReports().map(item=>item.payload.answered),[1]);
});

/* ---------- 復習・時間・設定 ---------- */
test('復習は、たまっていても1回5問。前にできた問題から始まる',()=>{
  for(let i=0;i<30;i++)state.qStats['m1s'+(1+i%3)+'-'+i%10]={seen:1,correct:i%2,box:i%2,due:'2026-12-01'};
  startReview();
  assert.equal(state.cur.list.length,REVIEW_SIZE);
  assert.equal(state.qStats[state.cur.list[0]._key].box,1);
  const due=['m1s1-1','m1s1-2'].map(questionFromKey);
  assert.equal(reviewSet(due).length,2,'5問に足りなければ、ある分だけ');
});

test('前の版で始めた長い復習は、いまの問題から5問で終われる',()=>{
  const keys=[...QUESTIONS.m1s1.data.keys()].map(i=>'m1s1-'+i).concat([...QUESTIONS.m1s2.data.keys()].map(i=>'m1s2-'+i));
  const old={version:1,sid:'review',mode:'review',title:'今日の復習',keys,i:3,correct:2,combo:0,maxCombo:2,score:20,feverGauge:0,feverLeft:0,feverCount:0,weakHits:0,wrongKeys:['m1s1-0'],draft:[]};
  localStorage.setItem(SAVE_KEY,JSON.stringify({currentSession:old}));
  load();
  assert.equal(state.cur.i,3);
  assert.equal(state.cur.list.length,3+REVIEW_SIZE);
  assert.equal(state.cur.list[3]._key,keys[3]);
  assert.equal(state.cur.correct,2);
});

test('時間切れで不正解になるのはボス戦だけ。ふだんの問題は、最後まで考えていい',()=>{
  state.settings.timeAttack=true;
  startStage('m1s1');
  state.cur._timeLeft=0;renderQuestion();
  assert.equal(state.cur.answer,undefined);
  assert.deepEqual(state.qStats,{});
  answer(true);
  assert.equal(state.cur.answer.correct,true);
  state.cur={...state.cur,mode:'boss',i:1,lives:3,bossHp:10,bossMaxHp:10,bossName:'ボス',answer:undefined,_locked:false,_timeLeft:0,choiceOrder:null};
  renderQuestion();
  assert.equal(state.cur.answer.correct,false);
  assert.equal(state.cur.answer.timeUp,true);
});

test('前の版の初期値のままだった設定は、1回だけ新しい初期値にする。自分で選んだものは変えない',()=>{
  const after=data=>{localStorage.setItem(SAVE_KEY,JSON.stringify(data));load();const {dailyGoal,timeAttack,sound}=state.settings;return [dailyGoal,timeAttack,sound];};
  assert.deepEqual(after({settings:{dailyGoal:10,timeAttack:true,sound:false}}),[3,false,false]);
  assert.deepEqual(after({settings:{dailyGoal:20,timeAttack:true,sound:true}}),[20,false,true]);
  assert.deepEqual(after({settings:{dailyGoal:10,timeAttack:true,sound:true},settingsRev:1}),[10,true,true],'新しい版で選んだものは、そのまま');
  // 一度そろえたら、次に開いたときには変えない。
  after({settings:{dailyGoal:10,timeAttack:true}});
  state.settings.timeAttack=true;save();load();
  assert.equal(state.settings.timeAttack,true);
});

/* ---------- 保存データ ---------- */
test('今日の3問の保存データは、形が合わなければ選びなおす。前の版のデータでも止まらない',()=>{
  const good=buildDaily('2026-12-25');
  assert.deepEqual(normalizeDaily(JSON.parse(JSON.stringify(good))).items,good.items);
  for(const bad of [null,undefined,'x',{},{...good,date:'きょう'},{...good,items:[]},{...good,items:[...good.items,...good.items]},{...good,items:[{key:1}]},{...good,items:[{key:'m1s1-0',why:'その他'}]}])
    assert.equal(normalizeDaily(bad),null);
  const loose=normalizeDaily({...good,round:-3,lane:'理科',sent:null,asked:'x',skipped:[1,'m1s1-0'],redone:undefined,session:7,closed:'yes'});
  assert.deepEqual([loose.round,loose.lane,loose.sent,loose.asked,loose.skipped,loose.redone,loose.session,loose.closed],[0,'',{answered:0,correct:0},[],['m1s1-0'],[],null,false]);
  // なくなった単元の問題が入っていても、選びなおして開ける。
  state.daily={...good,items:good.items.map(item=>({...item,key:'gone-1'})),session:{...good.session,keys:['gone-1','gone-1','gone-1']}};
  renderHome();
  assert.match(view.screen.innerHTML,/data-daily-(?:pick|mx)=/);
  localStorage.setItem(SAVE_KEY,JSON.stringify({qStats:{'m1s1-0':{seen:3,correct:2,box:2,due:'2026-12-20'}},studyLog:{'2026-12-10':{answered:3,correct:2}}}));
  load();
  assert.equal(state.daily,null);
  assert.deepEqual(state.wins.map(win=>[win.key,win.from]),[['m1s1-0','']],'まちがえたことがあって、いまできている問題を引きつぐ');
  renderHome();
  assert.equal(starCount(),1);
});

test('今日の3問と星の記録は、URLで直接開ける',()=>{
  assert.deepEqual([parseRoute('#/today'),parseRoute('#/sky')],[{type:'today'},{type:'sky'}]);
  assert.equal(parseRoute('#/today/1').type,'invalid');
  assert.equal(dayNumber('2027-01-01')-dayNumber('2026-12-31'),1);
});
