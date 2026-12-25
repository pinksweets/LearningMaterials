/* js/views/dungeon.ts — 探究の迷宮（ローグライク）の画面。
   ルールは js/dungeon.ts、出題の選び方は js/views/dungeon-study.ts。問題の描画と採点は js/views/quiz.ts を共用する。 */
import {
  DUNGEON_UI, BOONS, ITEMS, UPGRADES, UPGRADE_MAX, BIOMES, normalizeDungeon, honorStage, hallState, moveToHall, createRun, enterFloor, floorName, biomeIndex, isBossFloor,
  tileAt, isSeen, objectAt, walkable, currentMob, approach, nextGoal, step, leaveBattle, stairsOpen, sealLeft, useObject, finishTablet, useItem,
  LIGHT_PER_CORRECT, hitsLeft, resolveBattle, askSage, finishReading, resolveAid, clearFloor, takeBoon, upgradeCost, buyUpgrade
} from '../dungeon.js';
import { icon, emblem } from '../dungeon-art.js';
import { MapScene, mountScene } from '../dungeon-scene.js';
import { StageScene } from '../dungeon-stage.js';
import { pickTheme, themeIsStale, floorOptions, pickQuestionKey, easierKey, relatedKeys, syncStageClear, activeExams, hallList, hallById, hallOf, hallExam, hallProgress, hallIsClosed, stageProgress, currentStage, suggestedHall } from './dungeon-study.js';
import { daysAgoLabel, stepBack } from './start.js';
import { state, save, isStruggling, stageLastStudied, starCount, getStudyDay, normalizeDailyGoal, updateQStat, recordStudyAnswer, markStageStudied, isLessonSeen, markLessonSeen, evalTitle, setWordTests } from '../state.js';
import { QUESTIONS } from '../content.js';
import { questionFromKey, restoreSession } from '../session.js';
import { el, app, toast, escapeHtml, escapeAttr, shuffle, syncScreenHash, todayStr, addDays } from '../utils.js';
import { showMinus } from '../answers.js';
import { WORD_NUMBER_MAX, wordTestError } from '../word-tests.js';
import { stopTimer } from '../timer.js';
import { stopSpeech, stopBossTension, playBossResultSound, playDungeonSound } from '../audio.js';
import { playMusic, heatMusic, cycleMusic, musicLevel, sampleMusic, warmMusic, MUSIC_LABELS } from '../bgm.js';
import { TUNES } from '../music-list.js';
import { hasLesson, lessonCardHtml, lessonCardsHtml } from '../lesson.js';
import { mountLessonActivities } from '../quadratic-study.js';
import { isVisualMath, mathText, mathVisual, graphSvg } from '../math-display.js';
import { bioDiagram } from '../bio-display.js';
import { mathADiagram } from '../ma26-display.js';
import { trigDiagram } from '../trig-display.js';
import { queueReport } from '../reporting.js';
import { afterFigureHtml, fillAnswer, hintLineHtml, isRich, noteOf, pitfallsHtml, solutionHtml, stepsHtml } from '../feedback.js';
import { richText } from '../rich-text.js';
import { testPrepCategories, testDateId, renderHome } from './home.js';
import { renderQuestion } from './quiz.js';
import { announceStar, isLitToday } from './daily.js';
import type { StageOptions } from '../dungeon-stage.js';
import type { DungeonSave, Run } from '../dungeon.js';
import type { HallInfo } from './dungeon-study.js';
import type { ActiveQuestion, LessonCard, Session } from '../types.js';

/* ---------- 共通 ---------- */
export function dungeonSave(): DungeonSave {
  if(!state.dungeon || DUNGEON_UI.save!==state.dungeon){
    const save_=normalizeDungeon(state.dungeon), {run,meta}=save_;
    state.dungeon=save_;DUNGEON_UI.save=save_;
    // 教材で分かれる前の冒険は、いまの単元が入っている教材の迷宮の続きにする。
    if(run && !hallById(save_.at)){
      const hall=hallOf(run.map.theme.sid);
      if(hall){save_.at=hall.id;run.map.theme.hall=hall.id;Object.assign(hallState(save_,hall.id),{best:meta.best,checkpoint:meta.checkpoint,sid:run.map.theme.sid});}
      else save_.run=null;
    }
  }
  return state.dungeon as DungeonSave;
}
export function stopWalk(){DUNGEON_UI.walk=[];}
/* 横から見た場面を、画面の canvas に出す。描けない環境では文字だけで進められる。 */
export function showStage(options: StageOptions){
  // 場面は飾り。描けないことがあっても、問題は解けるようにする。
  DUNGEON_UI.scene=null;
  try{
    const canvas=document.getElementById('dgStage') as HTMLCanvasElement | null, panel=options.kind==='battle'?document.getElementById('dgFoe'):null;
    const headroom=canvas&&panel?.getBoundingClientRect?Math.max(0,panel.getBoundingClientRect().bottom-canvas.getBoundingClientRect().top):0;
    const words=options.stars===undefined?null:canvas?.parentElement?.querySelector('.dailyHello')?.getBoundingClientRect(), frame=canvas?.getBoundingClientRect?.();
    const scene=new StageScene({...options,headroom,...(words&&frame?{words:{right:words.right-frame.left,bottom:words.bottom-frame.top}}:{})});
    if(mountScene(canvas,scene))DUNGEON_UI.scene=scene;
  }catch(error){console.error(error);}
}
export function stageHtml(kind: string,inner=''){return `<div class="dgStageBox ${kind}"><canvas id="dgStage" aria-hidden="true"></canvas>${inner}</div>`;}
/* 場面の幕を閉じてから次へ進む。 */
export function leaveStage(next: ()=>void){
  const scene=DUNGEON_UI.scene as StageScene | MapScene | null;
  DUNGEON_UI.iris=true;
  if(!scene || !document.getElementById('dgStage') || document.visibilityState==='hidden'){next();return;}
  // 幕の動きが止まってしまっても、必ず次へ進む。
  let left=false;
  const go=()=>{if(left)return;left=true;clearTimeout(guard);next();}, guard=setTimeout(go,1200);
  scene.close(go);
}
/* 迷宮や今日の3問を離れるとき、保存してある通常学習の途中経過に戻す。 */
export function leaveDungeonQuestion(){
  stopWalk();
  if(['dungeon','daily'].includes(state.cur?.mode))state.cur=restoreSession(state.resumeSession);
}
export function openScreen(html: string,hash='#/dungeon'){
  leaveDungeonQuestion();
  stopTimer();stopBossTension();stopSpeech();
  syncScreenHash(hash,window.location?.hash?.startsWith('#/dungeon'));
  app().innerHTML='';
  app().appendChild(el(html));
}
export function meterHtml(kind: string,symbol: string,label: string,value: number,max: number){
  return `<div class="dgMeter ${kind}${value<=max*.25?' low':''}"><span>${icon(symbol)}${label}</span><b>${value}<small>/${max}</small></b><i><em style="transform:scaleX(${Math.max(0,Math.min(1,value/max))})"></em></i></div>`;
}
export function examNoticeHtml(today=todayStr()){
  const exams=activeExams(today);
  if(!exams.length)return '';
  return `<p class="dgExam"><b>${icon('target')}テスト特訓中</b>${exams.map(item=>`<span>${escapeHtml(item.title)}　${item.days?'あと'+item.days+'日':'テスト期間中'}</span>`).join('')}</p>`;
}

/* ---------- ホームの入口 ---------- */
/* 「期末テスト対策｜歴史」は、迷宮の名前として読めるように「歴史（期末テスト対策）」にする。 */
export function hallTitle(hall: HallInfo){return plainSubject(hall.title).replace(/^([^｜]*テスト対策)｜(.+)$/,'$2（$1）');}
/* 迷宮は、ふだんの学習とテスト対策の2つの世界に分ける。 */
export function worldTitle(world: HallInfo['world']){return world==='test'?'テスト対策の世界':'ふだんの学習の世界';}
export function worldTagHtml(world: HallInfo['world']){return `<span class="worldTag ${world}">${icon(world==='test'?'target':'book')}${worldTitle(world)}</span>`;}
/* いま攻略している単元。攻略した直後と、一覧から外れた単元の途中だったときは、次に進む単元を指す。 */
export function hallStage(hall: HallInfo){
  const sid=hallRun(hall.id)?.map.theme.sid;
  return sid && hall.sids.includes(sid) && !state.stageCleared[sid]?sid:currentStage(hall,dungeonSave().halls[hall.id]?.sid);
}
/* 迷宮の途中の冒険。いま入っている迷宮なら save.run、ほかは預かっている分。 */
export function hallRun(id: string){
  const save_=dungeonSave(), run=save_.at===id?save_.run:save_.halls[id]?.run;
  return run && run.phase!=='dead'?run:null;
}
export function hallStepLabel(id: string){
  const run=hallRun(id), checkpoint=dungeonSave().halls[id]?.checkpoint||0;
  return run?floorName(run.floor)+'のつづきから':checkpoint?floorName(checkpoint+1)+'から':'';
}
export function dungeonBannerHtml(today=todayStr()){
  const {meta,at}=dungeonSave(), hall=suggestedHall(at,today,!!hallRun(at)), exam=hallExam(hall,today), sid=hallStage(hall);
  const detail=exam?`${exam.title}（${exam.days?'あと'+exam.days+'日':'期間中'}）の特訓中`:sid?'つぎは「'+QUESTIONS[sid].title+'」':'全単元を踏破！ 苦手を見直そう';
  return `<section class="dgBanner" aria-label="いまの迷宮">
    <button class="dgEnter" id="dungeonEnter" type="button" data-hall="${escapeAttr(hall.id)}"><span class="hallGuard">${emblem(hallGuard(hall))}</span>
      <span class="dgEnterText"><small>${exam?icon('target'):''}${escapeHtml(hallTitle(hall))}の迷宮</small><strong>${hallStepLabel(hall.id) || '冒険に出る'}</strong><span>${escapeHtml(detail)}</span></span></button>
    <a class="dgCampLink" href="#/dungeon/camp">${icon('camp',2)}<b>拠点</b><small>かけら ${meta.shards}${chestReady()?'<br>宝箱あり':''}</small></a>
  </section>`;
}
export function hallGuard(hall: HallInfo){return ['ogre','jelly','golem','demon','guardian'][hall.base];}
/* 教材の一覧。どのカードも、押せばその教材の迷宮の続きに入る。
   カードに出すのは、できたことだけ。残りの単元や、たまった復習の数は、開く前に気が重くなるので出さない。 */
export function hallCardHtml(hall: HallInfo,today=todayStr()){
  const {cleared,total}=hallProgress(hall), exam=hallExam(hall,today), done=cleared===total, last=hall.sids.reduce((at,sid)=>Math.max(at,stageLastStudied(sid)),0);
  const step_=hallStepLabel(hall.id), done_=[cleared?'攻略 '+cleared+'単元':'',last?'前回 '+daysAgoLabel(last,today):''].filter(Boolean).join('　｜　');
  const badge=exam?(exam.days?'テストまであと'+exam.days+'日':'テスト期間中'):hall.kind==='test'?hall.test.status:done?'踏破':'';
  return `<article class="hallCard${done?' isDone':''}${exam?' isTest':''}${hall.kind==='past'?' isPast':''}">
    <button class="hallEnter" type="button" data-hall="${escapeAttr(hall.id)}"><span class="hallGuard">${emblem(hallGuard(hall))}</span>
      <span class="hallText">${badge?`<small class="hallBadge">${escapeHtml(badge)}</small>`:''}<strong>${escapeHtml(hallTitle(hall))}</strong>
        ${hall.range?`<span class="hallRange">${escapeHtml(hall.range)}</span>`:''}
        ${cleared?`<span class="hallBar"><em style="transform:scaleX(${cleared/total})"></em></span>`:''}
        ${done_?`<span class="hallSum">${done_}</span>`:''}<b>${step_ || '迷宮に入る'}</b></span></button>
    <a class="hallList" href="${escapeAttr(hall.href)}" aria-label="${escapeAttr(hallTitle(hall)+'の問題一覧')}">問題一覧・まなぶ・模試</a>${hallDateHtml(hall,today)}</article>`;
}
/* テスト対策のカードに置く試験日の欄。設定画面を探さなくても、その場で入れられるようにする。 */
export function hallDateHtml(hall: HallInfo,today=todayStr()){
  if(hall.world!=='test' || !hall.test)return '';
  const id=testDateId(hall.test), date=state.testDates?.[id]>=today?state.testDates[id]:'';
  if(!date && !hall.test.evergreen)return '';
  return `<label class="hallDate">${icon('calendar')}試験日<input type="date" data-test-date="${escapeAttr(id)}" value="${date}" min="${today}" max="${addDays(today,366)}" aria-label="${escapeAttr(hallTitle(hall)+'の試験日')}"></label>`;
}
/* 端末の日付選びは、選んでいる途中にも値が変わる。保存だけ先にして、並べ直しは欄を離れてから行う。 */
export function bindHallDates(){
  document.querySelectorAll<HTMLInputElement>('[data-test-date]').forEach(input=>{
    const id=input.dataset.testDate, before=input.value;
    input.addEventListener('change',()=>{
      const date=input.value;
      if(date && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date<todayStr() || date>addDays(todayStr(),366)))return;
      state.testDates={...state.testDates};
      if(date)state.testDates[id]=date;else delete state.testDates[id];
      save();
    });
    input.addEventListener('blur',()=>{
      if(!input.isConnected || (state.testDates?.[id]||'')===before)return;
      const date=state.testDates[id];
      renderHome();toast(date?date.slice(5).replace('-','/')+' のテストだね。7日前から、この範囲の特訓になるよ。':'試験日を取り消したよ。');
    });
  });
}
/* 英単語の小テスト。番号と日付を入れるだけで、その範囲だけの迷宮をつくる。 */
export function wordTestFormHtml(today=todayStr()){
  const day=(date: string)=>date.slice(5).split('-').map(Number).join('/');
  return `<details class="wordTest"><summary>${icon('calendar')}英単語の小テストの番号を入れる</summary>
    <form id="wordTestForm" novalidate><p>LEAP Basicの番号とテストの日を入れると、その範囲だけの迷宮ができるよ。</p>
      <div class="wordTestFields"><label>最初の番号<input type="number" name="from" inputmode="numeric" min="1" max="${WORD_NUMBER_MAX}" placeholder="例 266"></label>
        <label>最後の番号<input type="number" name="to" inputmode="numeric" min="1" max="${WORD_NUMBER_MAX}" placeholder="例 286"></label>
        <label>テストの日<input type="date" name="date" min="${today}" max="${addDays(today,366)}"></label></div>
      <p class="wordTestError" id="wordTestError" role="alert"></p><button class="dgKey gold" type="submit">迷宮をつくる</button></form>
    ${state.wordTests.length?`<ul>${state.wordTests.map((test,index)=>`<li>${day(test.date)}　No.${test.from}〜${test.to}<button type="button" class="dgKey plain" data-word-test-remove="${index}" aria-label="${day(test.date)} No.${test.from}〜${test.to}を取り消す">取り消す</button></li>`).join('')}</ul>`:''}</details>`;
}
export function bindWordTestForm(){
  const form=document.getElementById('wordTestForm') as HTMLFormElement | null;
  const apply=(tests: typeof state.wordTests,message: string)=>{
    setWordTests(tests);
    // 取り消した範囲の冒険が残らないように、迷宮の保存データを確かめ直す。
    DUNGEON_UI.save=null;
    renderHome();toast(message);
  };
  form?.addEventListener('submit',event=>{
    event.preventDefault();
    const value=(name: string)=>(form.elements.namedItem(name) as HTMLInputElement).value.trim();
    const number=(name: string)=>value(name)?Number(value(name)):NaN;
    const test={from:number('from'),to:number('to'),date:value('date')}, error=wordTestError(test);
    if(error){document.getElementById('wordTestError').textContent=error;return;}
    apply([...state.wordTests,test],`No.${test.from}〜${test.to}の迷宮ができたよ。`);
    document.getElementById('world-test')?.scrollIntoView?.();
  });
  document.querySelectorAll<HTMLElement>('[data-word-test-remove]').forEach(button=>button.addEventListener('click',()=>
    apply(state.wordTests.filter((_,index)=>index!==Number(button.dataset.wordTestRemove)),'小テストの範囲を取り消したよ。')));
}
/* 世界ごとの棚。テストが7日以内にあるときだけ、テスト対策の世界を先に出す。 */
export function hallShelfHtml(today=todayStr()){
  const recent=(hall: HallInfo)=>hall.sids.reduce((last,sid)=>Math.max(last,stageLastStudied(sid)),0);
  // テストが近い教材、最近取り組んだ教材の順。どちらでもなければ登録順。
  const halls=hallList(today).filter(hall=>!hallIsClosed(hall)).map((hall,index)=>({hall,index,exam:hallExam(hall,today)?.days ?? 99,last:recent(hall),test:hall.kind==='test'?0:1}))
    .sort((a,b)=>a.exam-b.exam || a.test-b.test || b.last-a.last || a.index-b.index).map(item=>item.hall);
  const cards=(list: HallInfo[])=>list.map(hall=>hallCardHtml(hall,today)).join(''), past=halls.filter(hall=>hall.kind==='past');
  const now=halls.filter(hall=>hall.kind!=='past'), near=now.some(hall=>hall.world==='test' && hallExam(hall,today));
  const about={study:'教科ごとの迷宮。学校の授業に合わせて、こつこつ進めよう。',test:'テストの範囲だけを集めた迷宮。テスト前はここで仕上げよう。'};
  const worlds=(near?['test','study']:['study','test']) as HallInfo['world'][];
  const worldHtml=(world: HallInfo['world'])=>{
    const list=now.filter(hall=>hall.world===world), old=world==='test'?past:[];
    if(!list.length && !old.length && world==='study')return '';
    return `<section class="hallWorld ${world}" id="world-${world}" aria-labelledby="worldTitle-${world}">
      <header><h3 id="worldTitle-${world}">${icon(world==='test'?'target':'book',1.5)}${worldTitle(world)}</h3><p>${about[world]}</p></header>
      ${world==='test'?wordTestFormHtml(today):''}<div class="hallGrid">${cards(list)}</div>
      ${old.length?`<details class="hallPast"><summary>過去のテスト対策の迷宮<span>${old.length}件</span></summary><div class="hallGrid">${cards(old)}</div></details>`:''}
    </section>`;
  };
  return `<section class="hallShelf" id="hallShelf" aria-label="教材の迷宮をえらぶ">
    <h2>迷宮をえらぶ</h2><p>教材ごとに1つの迷宮になっているよ。どれも途中から続けられる。</p>
    <div class="worldJump">${worlds.map(world=>`<button type="button" class="${world}" data-world="${world}">${icon(world==='test'?'target':'book')}${worldTitle(world)}<small>${now.filter(hall=>hall.world===world).length}</small></button>`).join('')}</div>
    ${worlds.map(worldHtml).join('')}
  </section>`;
}
export function bindDungeonBanner(){
  document.querySelectorAll<HTMLElement>('[data-hall]').forEach(button=>button.addEventListener('click',()=>leaveStage(()=>enterHall(button.dataset.hall))));
  bindHallDates();
  bindWordTestForm();
  document.querySelectorAll<HTMLElement>('[data-world]').forEach(button=>button.addEventListener('click',()=>document.getElementById('world-'+button.dataset.world)?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})));
}
/* 教材のページから、その教材の迷宮へ入るボタン。 */
export function hallLinkHtml(sids: string[]){
  const hall=hallOf(sids.find(sid=>hallOf(sid)) || '');
  return hall?`<button class="btn hallLink" type="button" data-hall="${escapeAttr(hall.id)}">「${escapeHtml(hallTitle(hall))}」の迷宮に入る${hallStepLabel(hall.id)?'（'+hallStepLabel(hall.id)+'）':''} →</button>`:'';
}
export function bindHallLink(){
  document.querySelector<HTMLElement>('.hallLink')?.addEventListener('click',event=>enterHall((event.currentTarget as HTMLElement).dataset.hall));
}
/* 教材を選んで入る：途中の冒険があれば続き、なければすぐ新しい冒険へ。 */
export function enterHall(id: string){
  const save_=dungeonSave(), hall=hallById(id) || suggestedHall(save_.at);
  moveToHall(save_,hall.id);
  save();enterDungeon();
}
/* 選ばせずに始める。まだどこにも入っていなければ、おすすめの教材の迷宮にする。 */
export function enterDungeon(){
  const save_=dungeonSave();
  if(!hallById(save_.at))moveToHall(save_,suggestedHall().id);
  if(!save_.run || save_.run.phase==='dead')startRun();else renderDungeon();
}
export function currentHall(){
  const save_=dungeonSave(), hall=hallById(save_.at);
  return hall || suggestedHall();
}
export function startRun(from?: number){
  const save_=dungeonSave(), hall=currentHall();
  moveToHall(save_,hall.id);
  const place=hallState(save_,hall.id), floor=from ?? place.checkpoint+1, theme=pickTheme(hall,place);
  save_.meta.runs++;
  save_.run=createRun(save_.meta,floor,starCount(),theme,Math.random,{...floorOptions(null,theme,floor),base:hall.base});
  save();
  renderDungeon();
}
/* 地図の途中で単元を変える。戦っている敵の問題は、そのまま最後まで解く。 */
export function retheme(run: Run,previousSid=''){
  const save_=dungeonSave();
  run.map.theme=pickTheme(currentHall(),hallState(save_,save_.at),previousSid);
  run.map.mobs.forEach(mob=>{if(mob.id!==run.mobId){mob.key=null;delete mob.fixedKey;}});
}

/* ---------- BGM ---------- */
/* 景色ごとの探索の曲。並びは BIOMES と同じ。 */
export function mapTune(biome: number){return ['trail','cavern','trail','forge','cavern'][biome] || 'trail';}
/* いまの場面に合う曲。 */
export function sceneTune(run: Run){
  const role=currentMob(run)?.role;
  if(run.phase==='battle')return role==='boss'?'boss':role==='elite' || run.floor%2===0?'clash':'battle';
  if(run.phase==='aid' || run.phase==='read' || run.phase==='dead')return 'sage';
  return mapTune(biomeIndex(run.floor,run.base));
}
export function musicButtonHtml(){return `<button class="dgMusicKey" data-music type="button" aria-label="BGMの音量　いまは${MUSIC_LABELS[musicLevel()]}">♪ BGM <b>${MUSIC_LABELS[musicLevel()]}</b></button>`;}
export function showMusicLevel(){
  const label=MUSIC_LABELS[musicLevel()];
  document.querySelectorAll<HTMLElement>('[data-music]').forEach(item=>{item.setAttribute('aria-label','BGMの音量　いまは'+label);item.querySelector('b').textContent=label;});
}
export function bindMusicButtons(){
  document.querySelectorAll<HTMLElement>('[data-music]').forEach(button=>button.addEventListener('click',()=>{cycleMusic();showMusicLevel();}));
}
export function jukeboxHtml(){
  return `<details class="card dgJukebox"><summary>BGMを聴く</summary><div>${Object.entries(TUNES).map(([id,tune])=>`<button type="button" data-tune="${id}" aria-pressed="false">♪ ${escapeHtml(tune.title)}<small>${escapeHtml(tune.place)}</small></button>`).join('')}</div></details>`;
}
export function bindJukebox(){
  const buttons=document.querySelectorAll<HTMLElement>('[data-tune]');
  buttons.forEach(button=>button.addEventListener('click',()=>{
    const started=sampleMusic(button.dataset.tune);showMusicLevel();
    buttons.forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
    started.then(ok=>{
      if(ok || button.getAttribute('aria-pressed')!=='true' || !button.isConnected)return;
      button.setAttribute('aria-pressed','false');toast('曲を読み込めなかったよ。電波のよい所で、もう一度ためしてね。');
    });
  }));
}

/* ---------- 画面の振り分け（run.phase が唯一の正） ---------- */
export function renderDungeon(){
  const {run}=dungeonSave();
  if(!run){renderDungeonCamp();return;}
  if(run.phase!=='dead' && themeIsStale(run.map.theme)){
    const before=run.map.theme.exam;
    retheme(run,run.map.theme.sid);
    if(run.map.theme.exam && !before)run.log='テストが近い！ ここからはテスト範囲の敵だけが出るよ。';
    save();
  }
  if(run.phase==='battle')renderBattle(run);
  else if(run.phase==='aid')renderAid(run);
  else if(run.phase==='read')renderTablet(run);
  else if(run.phase==='boon')renderBoons(run);
  else if(run.phase==='dead')renderFallen(run);
  else renderMap(run);
  // 画面が切り替わってから流す（迷宮の外では、曲は自分で止まる）。
  void playMusic(sceneTune(run));heatMusic(run.phase==='battle'&&run.combo>=3);
  // 探索のあいだに、この階の戦いの曲を読み込んでおく。
  if(run.phase==='map')warmMusic([run.floor%2===0?'clash':'battle',...run.map.mobs.some(mob=>mob.role==='boss')?['boss']:[]]);
}

/* ---------- 地図 ---------- */
/* 教科名の先頭の絵文字は、ドット絵の画面では外して表示する。 */
export function plainSubject(subject: string){return subject.replace(/^[^\p{L}\p{N}]+/u,'');}
export function metersHtml(run: Run){
  return meterHtml('hp','heart','HP',run.hp,run.maxHp)+meterHtml('light','lamp','灯り',run.light,run.maxLight);
}
export function sealHtml(run: Run){
  const {map}=run, left=sealLeft(run);
  if(!left)return `<p class="dgSeal open">${icon('stairsicon')}階段がひらいた</p>`;
  if(map.boss)return `<p class="dgSeal">${icon('skull')}ボスをたおそう</p>`;
  return `<p class="dgSeal" aria-label="階段の封印　${map.kills}/${map.need}">${icon('lock')}封印<span aria-hidden="true">${Array.from({length:map.need},(_,i)=>`<i class="${i<map.kills?'done':''}"></i>`).join('')}</span></p>`;
}
export function mapActionsHtml(run: Run){
  const {map}=run, onStairs=map.stairs.x===run.x&&map.stairs.y===run.y, open=!sealLeft(run);
  return `<div class="dgItems">${Object.entries(ITEMS).map(([id,item])=>`<button type="button" class="dgItem" data-item="${id}" aria-label="${escapeAttr(item.name+'（'+item.desc+'）残り'+(run.items[id]||0))}" title="${escapeAttr(item.name+'：'+item.desc)}"${run.items[id]>0?'':' disabled'}>${icon(item.icon,2)}<b>${run.items[id]||0}</b></button>`).join('')}</div>
    ${onStairs&&open?`<button class="dgKey gold" id="dgDescend" type="button">${icon('stairsicon')}${floorName(run.floor+1)}へ</button>`:`<button class="dgKey" id="dgAuto" type="button">${icon('map')}おまかせで進む</button>`}`;
}
export function menuHtml(run: Run){
  const {meta}=dungeonSave(), boons=Object.entries(run.boons);
  return `<dialog class="dgMenu" id="dgMenu" aria-labelledby="dgMenuTitle"><h2 id="dgMenuTitle">冒険の手帳</h2>
    <dl class="dgStats"><div><dt>こうげき</dt><dd>${run.atk}</dd></div><div><dt>ぼうぎょ</dt><dd>${run.def}</dd></div><div><dt>かけら</dt><dd>${meta.shards+run.floorStats.shards}</dd></div><div><dt>理解の証</dt><dd>${run.stats.understood}</dd></div></dl>
    <h3>この冒険の強化</h3>${boons.length?`<ul class="dgBoonRow">${boons.map(([id,n])=>`<li>${icon(BOONS[id].icon,2)}<span><b>${BOONS[id].name}${n>1?' ×'+n:''}</b><small>${BOONS[id].desc}</small></span></li>`).join('')}</ul>`:'<p class="muted">階段をおりるたびに、1つ選べるよ。</p>'}
    <details class="dgHelp"><summary>あそび方</summary>${helpHtml()}</details>
    ${musicButtonHtml()}<div class="dgLinks"><button class="dgKey gold" type="button" id="dgMenuClose">迷宮に戻る</button><a class="dgKey" href="#home">${icon('home')}ほかの迷宮へ（つづきは保存）</a><button class="dgKey plain" type="button" id="dgRetire">冒険を終えて拠点へ</button></div></dialog>`;
}
export function renderMap(run: Run){
  const {map}=run, {theme}=map, hall=currentHall(), progress=hallProgress(hall), unit=stageProgress(theme.sid);
  openScreen(`<div class="dungeonScreen dgPlay">
    <canvas id="dgMap" tabindex="0" role="application" aria-label="迷宮の地図。行きたい場所をタップ、または矢印キーで移動。スペースキーでおまかせ"></canvas>
    <header class="dgTop"><div class="dgVitals dgPanel" id="dgMeters">${metersHtml(run)}</div>
      <div class="dgPlace dgPanel"><h1>${floorName(run.floor)}<small>${BIOMES[biomeIndex(run.floor,run.base)]}${map.boss?'・ボスの間':''}</small></h1>
        <p class="${theme.exam?'isExam':''}">${theme.exam?`${icon('target')}<b>${escapeHtml(theme.exam.title)}　${theme.exam.days?'あと'+theme.exam.days+'日':'期間中'}</b><br>`:''}${icon('book')}${escapeHtml(theme.title)}<b class="dgUnitNow">${unit.right}/${unit.total}問</b></p><p class="dgRouteNow ${hall.world}">${hall.world==='test'?icon('target'):''}${escapeHtml(hallTitle(hall))}の迷宮${progress.cleared?'　攻略 '+progress.cleared+'単元':''}</p></div>
      <div class="dgCorner"><button class="dgKey square" id="dgMenuOpen" type="button" aria-label="手帳をひらく">${icon('menu')}</button><canvas id="dgMini" width="${map.w*4}" height="${map.h*4}" aria-hidden="true"></canvas><div id="dgSealBox">${sealHtml(run)}</div></div></header>
    <footer class="dgBottom"><p class="dgLog dgPanel" id="dgLog" role="status">${escapeHtml(run.log)}</p><div class="dgActions" id="dgActions">${mapActionsHtml(run)}</div></footer>
    ${menuHtml(run)}</div>`);
  const board=document.getElementById('dgMap') as HTMLCanvasElement | null, scene=new MapScene(run);
  DUNGEON_UI.scene=mountScene(board,scene)?scene:null;
  board?.addEventListener('pointerdown',event=>{
    if(!event.isPrimary || event.button)return;
    const cell=scene.cellAt(event.clientX,event.clientY,board);
    walkTo(run,cell.x,cell.y);
  });
  board?.addEventListener('pointermove',event=>{if(event.pointerType==='mouse')scene.hover=scene.cellAt(event.clientX,event.clientY,board);});
  board?.addEventListener('pointerleave',()=>{scene.hover=null;});
  board?.addEventListener('keydown',event=>{
    if(event.ctrlKey||event.altKey||event.metaKey||event.shiftKey)return;
    const move={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowDown:[0,1],ArrowUp:[0,-1]}[event.key];
    if(event.key==='Enter'){document.getElementById('dgDescend')?.click();return;}
    if(event.key===' '){event.preventDefault();if(!event.repeat)autoWalk(run);return;}
    if(!move || !walkable(map,run.x+move[0],run.y+move[1]))return;
    event.preventDefault();
    // 歩いている途中の入力は、次の1歩として受け取る。
    if(DUNGEON_UI.walk.length||scene.onArrive){DUNGEON_UI.walk=[{x:-1,y:-1,...{dx:move[0],dy:move[1]}} as { x: number; y: number }];return;}
    walkTo(run,run.x+move[0],run.y+move[1]);
  });
  const menu=document.getElementById('dgMenu') as HTMLDialogElement | null;
  document.getElementById('dgMenuOpen')?.addEventListener('click',()=>{stopWalk();menu?.showModal?.();});
  document.getElementById('dgMenuClose')?.addEventListener('click',()=>menu?.close?.());
  menu?.addEventListener('click',event=>{if(event.target===menu)menu.close();});
  const retire=document.getElementById('dgRetire');
  retire?.addEventListener('click',()=>{
    // 押しまちがいを防ぐため、2回目のタップで終える。
    if(retire.dataset.ready){finishRun(run,'normal');return;}
    retire.dataset.ready='1';
    retire.textContent='もう一度押すと終了（かけらは持ち帰り、次は出発点の階から）';
  });
  bindPanel(run);drawMini(run);bindMusicButtons();
  window.scrollTo?.(0,0);
  board?.focus?.({preventScroll:true});
}
export function bindPanel(run: Run){
  document.getElementById('dgDescend')?.addEventListener('click',()=>descend(run));
  document.getElementById('dgAuto')?.addEventListener('click',()=>autoWalk(run));
  document.querySelectorAll<HTMLElement>('[data-item]').forEach(button=>button.addEventListener('click',()=>{
    stopWalk();
    if(!useItem(run,button.dataset.item))toast('いまは使わなくても大丈夫だよ。');else playDungeonSound('heal');
    save();refreshMap(run);
  }));
}
/* 右上の小さな地図。歩いた場所と、見つけたものを色で示す。 */
export function drawMini(run: Run){
  const canvas=document.getElementById('dgMini') as HTMLCanvasElement | null, context=canvas?.getContext?.('2d'), {map}=run;
  if(!context)return;
  const dot=(x: number,y: number,color: string,size=4)=>{context.fillStyle=color;context.fillRect(x*4+(4-size)/2,y*4+(4-size)/2,size,size);};
  context.clearRect(0,0,canvas.width,canvas.height);
  const pool=['#2f5b7e','#2f7e9c','#3d8062','#d2452a','#2b2360'][biomeIndex(run.floor,run.base)];
  for(let y=0;y<map.h;y++)for(let x=0;x<map.w;x++)if(isSeen(map,x,y)){
    const tile=tileAt(map,x,y);
    if(tile!=='#')dot(x,y,tile==='~'?pool:'#8a83a8');
  }
  map.objs.forEach(obj=>{if(isSeen(map,obj.x,obj.y))dot(obj.x,obj.y,obj.type==='chest'?'#ffc94a':'#6fe3e8');});
  if(isSeen(map,map.stairs.x,map.stairs.y))dot(map.stairs.x,map.stairs.y,stairsOpen(run)?'#fff3b0':'#b58cff');
  map.mobs.forEach(mob=>{if(isSeen(map,mob.x,mob.y))dot(mob.x,mob.y,'#ff6a55');});
  dot(run.x,run.y,'#141020',6);dot(run.x,run.y,'#ffffff');
}
export function refreshMap(run: Run){
  if(!document.getElementById('dgMap'))return;
  // 歩くたびに押しやすさが変わらないよう、中身が変わった部分だけを入れかえる。
  const put=(id: string,html: string)=>{const node=document.getElementById(id);if(node&&node.dataset.html!==html){node.dataset.html=html;node.innerHTML=html;return true;}return false;};
  put('dgMeters',metersHtml(run));put('dgSealBox',sealHtml(run));
  if(put('dgActions',mapActionsHtml(run)))bindPanel(run);
  const log=document.getElementById('dgLog');
  if(log&&log.textContent!==run.log)log.textContent=run.log;
  (DUNGEON_UI.scene as MapScene | null)?.sync?.();
  drawMini(run);
}
export function autoWalk(run: Run){
  const goal=nextGoal(run);
  if(goal)walkTo(run,goal.x,goal.y);
}
export function walkTo(run: Run,x: number,y: number){
  const scene=DUNGEON_UI.scene as MapScene | null;
  if(run.phase!=='map' || scene?.closing)return;
  const path=approach(run,x,y);
  if(!path.length)return;
  if(scene)scene.target={...path[path.length-1],at:scene.now};
  const walking=!!scene?.onArrive;
  DUNGEON_UI.walk=path;
  // 歩いている途中なら、いまの1歩が終わってから新しい道へ移る。
  if(walking)DUNGEON_UI.walk=[{x,y,again:true} as { x: number; y: number }];
  else takeStep(run);
}
export function takeStep(run: Run){
  const scene=DUNGEON_UI.scene as MapScene | null, walk=DUNGEON_UI.walk as ({ x: number; y: number; again?: boolean; dx?: number; dy?: number })[];
  const halt=()=>{DUNGEON_UI.walk=[];if(scene)scene.target=null;};
  if(!document.getElementById('dgMap') || run.phase!=='map' || !walk.length){halt();return;}
  if(walk[0].again)DUNGEON_UI.walk=approach(run,walk[0].x,walk[0].y);
  else if(walk[0].dx!==undefined)DUNGEON_UI.walk=[{x:run.x+walk[0].dx,y:run.y+walk[0].dy}];
  const cell=DUNGEON_UI.walk.shift();
  if(!cell){halt();return;}
  const stop=step(run,cell.x,cell.y,Math.random);
  if(stop==='wall'){halt();return;}
  if(stop==='battle'){
    const mob=currentMob(run);
    halt();save();playDungeonSound('meet');refreshMap(run);DUNGEON_UI.iris=true;
    if(scene)scene.strike(mob.x,mob.y,()=>renderDungeon());else renderDungeon();
    return;
  }
  playDungeonSound('step');
  if(stop==='object'){
    const type=objectAt(run.map,run.x,run.y)?.type;
    useObject(run,Math.random);
    if(type!=='tablet'){playDungeonSound(type==='chest'?'chest':'heal');scene?.celebrate(type);}
  }
  if(run.phase!=='map'||stop==='dead'){
    halt();save();refreshMap(run);DUNGEON_UI.iris=true;
    if(scene)scene.close(()=>renderDungeon());else renderDungeon();
    return;
  }
  refreshMap(run);
  if(stop||!DUNGEON_UI.walk.length){halt();save();}
  // 描画が使えない環境では、待たずに歩き切る。
  if(scene)scene.onArrive=()=>takeStep(run);else if(DUNGEON_UI.walk.length)takeStep(run);
}
export function descend(run: Run){
  if(run.phase!=='map' || !stairsOpen(run))return;
  stopWalk();
  const save_=dungeonSave(), {meta}=save_, boss=run.map.boss, scene=DUNGEON_UI.scene as MapScene | null;
  if(scene?.closing)return;
  reportFloor(run,boss?'victory':'normal');
  bankShards(run);
  const checkpoint=clearFloor(run,meta,Math.random,hallState(save_,save_.at));
  if(boss)playBossResultSound(true);else playDungeonSound('down');
  if(checkpoint)toast('次からは'+floorName(run.floor+1)+'から出発できるよ！');
  save();
  DUNGEON_UI.iris=true;
  if(scene)scene.close(()=>renderDungeon());else renderDungeon();
}
/* 階を終えるごとにかけらを拠点へ送る。力つきても失わない。 */
export function bankShards(run: Run){
  const {meta}=dungeonSave();
  meta.shards+=run.floorStats.shards;run.floorStats.shards=0;
}
/* 学習実績の送信。受信側が受け付ける「review」として、階ごとに1件送る。 */
export function reportFloor(run: Run,outcome: 'normal' | 'victory' | 'defeat'){
  const {answered,correct,shards}=run.floorStats, theme=run.map.theme;
  if(!answered)return false;
  return queueReport({},{mode:'review',stage:theme.sid,title:'探究の迷宮 '+floorName(run.floor)+'｜'+theme.title,subject:theme.subject,outcome,partial:false,
    answered,correct,score:shards,learned:null,elapsedSeconds:null});
}
export function finishRun(run: Run,outcome: 'normal' | 'defeat'){
  const save_=dungeonSave();
  reportFloor(run,outcome);bankShards(run);
  save_.meta.understood+=run.stats.understood;
  save_.run=null;
  save();
  renderDungeonCamp();
}

/* ---------- 戦闘 ---------- */
/* パソコンでは、数字キーで選び、Enterで次へ進める。 */
export function bindDungeonKeys(){
  if(DUNGEON_UI.keys)return;
  DUNGEON_UI.keys=true;
  document.addEventListener?.('keydown',event=>{
    if(event.repeat || event.ctrlKey || event.altKey || event.metaKey || event.isComposing || !document.querySelector('.dungeonScreen'))return;
    const at=event.target as HTMLElement;
    if(at.closest?.('input,select,textarea,dialog'))return;
    if(event.key==='Enter'){
      if(at.closest?.('button,a,summary'))return;
      const next=document.querySelector<HTMLButtonElement>('#nextBtn,#aidNext,#tabletDone');
      if(next && !next.disabled){event.preventDefault();next.click();}
    }else if(/^[1-9]$/.test(event.key) && !document.querySelector('.dgAsk .mxwrap'))document.querySelectorAll<HTMLButtonElement>('.dgAsk .opt')[Number(event.key)-1]?.click();
  });
}
export function openQuestion(key: string,title: string,choices=0){
  bindDungeonKeys();
  const q=questionFromKey(key);
  const cur: Session={sid:key.split('-')[0],mode:'dungeon',title,list:[q],i:0,correct:0,combo:0,maxCombo:0,score:0,wrongThisRun:[],feverGauge:0,feverLeft:0,feverCount:0,weakHits:0};
  // 補助では、選択肢をしぼって考えるポイントを減らす。
  if(choices && (q.type==='yon'||q.type==='ana') && !q.forceInput){
    const others=shuffle(q.choices.map((_,index)=>index).filter(index=>index!==q.a)).slice(0,choices-1);
    cur.choiceOrder=shuffle([q.a,...others]);cur._forceChoice=true;
  }
  stopWalk();stopBossTension();
  state.cur=cur;
  renderQuestion();
  window.scrollTo?.(0,0);
}
export function renderBattle(run: Run){
  const mob=currentMob(run);
  if(!mob){run.phase='map';run.mobId=null;renderMap(run);return;}
  mob.key=pickQuestionKey(run,mob,Math.random);
  save();
  openQuestion(mob.key,mob.name);
}
/* 「あと何問」を、数字と小さな目もりの両方で見せる。 */
export function hitsHtml(hits: number){return `<b>あと<strong>${hits}</strong>問正解でたおせる</b>${hits<=12?`<i class="dgPips" aria-hidden="true">${'<u></u>'.repeat(hits)}</i>`:''}`;}
export function foeHtml(run: Run){
  const mob=currentMob(run);
  if(!mob)return '';
  const hits=hitsLeft(run);
  return `<b>${escapeHtml(mob.name)}</b><i><em style="transform:scaleX(${mob.hp/mob.maxHp})"></em></i><small>${hitsHtml(hits)}<span>　こうげき${Math.max(1,mob.dmg-run.def)}</span></small>`;
}
export function battleHint(run: Run,key: string){
  const mob=currentMob(run);
  if(!mob)return '';
  if(mob.fixedKey===key)return '前につまずいた問題だ。ここで乗りこえよう！';
  if(mob.role==='review')return '忘れかけたころの復習問題だよ。';
  if(run.combo)return `${icon('flame')}${run.combo}連続正解中${run.combo>=3?'　ダメージアップ！':''}`;
  return '正解するとこうげき、まちがえると反撃をうけるよ。';
}
export function dungeonHudHtml(c: Session){
  const {run}=dungeonSave(), mob=currentMob(run), key=c.list[0]._key;
  if(run.phase==='aid')return stageHtml('aid',`<div class="dgAidHead dgPanel"><b>賢者の書庫</b><small>${run.aid.step==='easy'?'ステップ2　まず似た問題で確かめよう':'ステップ3　もとの問題に、もう一度挑戦'}</small><small>ここではダメージなし</small></div>`);
  if(!mob)return '';
  return stageHtml('battle '+mob.role,`<div class="dgFoe dgPanel" id="dgFoe">${foeHtml(run)}</div>
    <div class="dgBattleFoot"><p class="dgHint" id="dgHint">${battleHint(run,key)}</p><div class="dgMeters dgPanel" id="dgMeters">${metersHtml(run)}</div></div>`);
}
/* 問題の画面ができたあとに、横の場面を動かしはじめる。 */
export function bindDungeonStage(){
  const {run}=dungeonSave(), mob=currentMob(run), biome=biomeIndex(run.floor,run.base), quiet=!DUNGEON_UI.iris;
  DUNGEON_UI.iris=false;
  showStage(run.phase==='aid'?{kind:'aid',biome:0,quiet}:{kind:'battle',biome,quiet,foe:mob?{sprite:mob.sprite,role:mob.role,pack:hitsLeft(run)-1}:null});
}
/* 採点直後に呼ばれる。ここで結果と次の場面を確定し、保存する（表示中に閉じても進行は失われない）。 */
export function answerDungeon(correct: boolean,q: ActiveQuestion){
  const {meta,run}=dungeonSave(), scene=DUNGEON_UI.scene as StageScene | null;
  if(correct)state.totalScore+=q.lv==='標準'?15:10;
  if(run.phase==='aid'){
    const step_=run.aid.step, next=step_==='easy'?easierKey(run.aid.key,[run.aid.easyKey,...relatedKeys(run.aid.key)]) || easierKey(run.aid.key,[run.aid.easyKey]):null, enemy=currentMob(run)?.name;
    const out=resolveAid(run,correct,meta.sage,next,Math.random);
    if(correct){scene?.bless?.();if(out.done)playDungeonSound('boon');}
    if(out.done)return `<p class="dgResult good">${icon('book')}<b>理解の証を手に入れた！</b>　${out.revive?'もう一度立ち上がった！ ':''}HP+${out.heal}${enemy?'　'+escapeHtml(enemy)+'に'+out.damage+'ダメージ！'+(out.killed?' たおした！':''):''}</p>`;
    if(correct)return '<p class="dgResult good">いい調子。その考え方で、もとの問題に戻ろう。</p>';
    return step_==='easy'?'<p class="dgResult">だいじょうぶ。下の解説を読んでから、もう一度やってみよう。</p>':'<p class="dgResult">あせらなくていいよ。もう一度ポイントを読み直そう。</p>';
  }
  const out=resolveBattle(run,q._key,correct,Math.random);
  scene?.play?.({...out,down:run.hp<=0,pack:Math.max(0,hitsLeft(run)-1)},playDungeonSound);
  if(correct)return `<p class="dgResult good">${icon('pen')}${escapeHtml(out.mobName)}に<b>${out.damage}</b>ダメージ！${out.combo>=3?'　'+out.combo+'連続！':''}${out.killed?'　<b>たおした！</b>':''}<span>${out.rest?`${icon('heart')}+${out.rest}　`:''}${icon('gem')}+${out.shards}　${icon('lamp')}+${LIGHT_PER_CORRECT}</span></p>`;
  if(out.dead)return `<p class="dgResult">${out.taken}ダメージ。力つきてしまった…。</p>`;
  const hit=out.guarded?'お守りがダメージを防いだ！':out.taken+'ダメージをうけた。';
  if(run.aid?.revive)return `<p class="dgResult">${hit} 倒れそう…！ でも賢者が助けに来た。この問題を理解できれば、立ち上がれるよ。</p>`;
  return `<p class="dgResult">${hit}${out.aid?' 少しむずかしいみたい。賢者の書庫で、いっしょに整理しよう。':' この問題は、あとの階で「リベンジの影」になって出てくるよ。'}</p>`;
}
/* 解説が画面の下に隠れたままだと、押しても反応がないように見える。見える位置まで送る。wrap＝「次へ」のボタンの入れ物。 */
export function revealAnswer(wrap: HTMLElement){
  const over=document.getElementById('fb')?.getBoundingClientRect?.();
  if(!over)return;
  const top=innerWidth<720||innerHeight>innerWidth?document.querySelector('.dgStageBox')?.getBoundingClientRect().bottom||0:0;
  const room=window.innerHeight-wrap.getBoundingClientRect().height-12, shift=Math.min(over.bottom-room,over.top-top-12);
  if(shift>0)window.scrollBy?.({top:shift,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
}
export function bindDungeonNext(wrap: HTMLElement,q: ActiveQuestion){
  const {run}=dungeonSave(), mob=currentMob(run), foe=document.getElementById('dgFoe'), meters=document.getElementById('dgMeters');
  // 数値は、場面の「当たった瞬間」に合わせて変える。
  const settle=()=>{
    if(!wrap.isConnected)return;
    if(meters)meters.innerHTML=metersHtml(run);
    const bar=foe?.querySelector<HTMLElement>('em');
    if(bar)bar.style.transform=`scaleX(${mob?mob.hp/mob.maxHp:0})`;
    const note=foe?.querySelector('small');
    if(note&&state.cur?.answer?.correct)note.innerHTML=mob?hitsHtml(hitsLeft(run)):'<b>たおした！</b>';
  };
  if(DUNGEON_UI.scene&&run.phase!=='aid'||run.aid?.step==='read')setTimeout(settle,430);else settle();
  const hint=document.getElementById('dgHint');
  if(hint)hint.innerHTML=state.cur.answer.correct?(run.combo>=2?`${icon('flame')}${run.combo}連続正解！`:'いいぞ、その調子！'):'だいじょうぶ。解説を読めば、次は勝てる。';
  const label=run.phase==='dead'?'冒険の記録を見る':run.phase==='aid'?(run.aid.step==='read'?'賢者の書庫へ →':run.aid.step==='retry'?'もとの問題へ →':'もう一度やってみる →'):run.phase==='map'?'地図へ戻る →':'次の問題へ →';
  const next=el(`<button class="btn" id="nextBtn" type="button">${label}</button>`);
  wrap.appendChild(next);
  next.addEventListener('click',()=>{
    next.setAttribute('disabled','');
    // 戦いが続くあいだは幕を閉じず、そのまま次の問題へ。
    if(run.phase==='battle')renderDungeon();else leaveStage(renderDungeon);
  });
  // 1回のまちがいでも、自分から補助に入れる。
  if(run.phase==='battle' && !state.cur.answer.correct){
    const help=el('<button class="btn secondary" id="dgLearn" type="button">この問題を、賢者にくわしく教わる</button>');
    wrap.appendChild(help);
    help.addEventListener('click',()=>{
      const mob=currentMob(run);mob.key=q._key;
      run.aid={key:q._key,step:'read',easyKey:null,misses:0,reads:0,revive:false};run.phase='aid';
      save();leaveStage(renderDungeon);
    });
  }
  // 正誤の集計（updateQStat）が済んだあとなので、ここでクリアと称号を判定できる。
  const sid=q._key.split('-')[0];
  const won=state.cur.answer.correct && syncStageClear(sid), result=state.cur.answer.correct?document.querySelector?.('.dungeonScreen .dgResult'):null;
  const hall=currentHall(), progress=hallProgress(hall), whole=progress.cleared===progress.total;
  const news=whole?'「'+hallTitle(hall)+'」の迷宮を全部攻略！ 踏破おめでとう！':'「'+QUESTIONS[sid].title+'」を攻略！ 次の階から新しい単元だよ。';
  if(result){
    const {right,total}=stageProgress(sid);
    result.insertAdjacentHTML('beforeend',`<small class="dgUnit${won?' won':''}"><span>${won?escapeHtml(news):right===total?'この単元は全問に正解ずみ':'この単元　正解 '+right+'/'+total+'問　あと'+(total-right)+'問で攻略'}</span><i><em style="transform:scaleX(${right/total})"></em></i></small>`);
  }
  if(won){honorStage(run,sid,whole);playDungeonSound('open');if(!result)toast(news);}
  revealAnswer(wrap);
  evalTitle();save();
}
export function dungeonQuestionLabels(){
  const aid=dungeonSave().run?.phase==='aid';
  return aid?{back:'ホームで休む（続きは保存）',sage:icon('book')+'もう一度、考え方を読む'}:{back:'迷宮の地図へ',sage:icon('book')+'わからない。賢者に教わる'};
}
export function askDungeonSage(q: ActiveQuestion){
  const {run}=dungeonSave(), sid=q._key.split('-')[0];
  if(run.phase==='aid'){run.aid.step='read';run.aid.reads=0;save();renderDungeon();return;}
  const lit=isLitToday();
  updateQStat(q._key,false);markStageStudied(sid);recordStudyAnswer(false,QUESTIONS[sid].subject,'dungeon');
  announceStar(lit);
  askSage(run,q._key);
  save();leaveStage(renderDungeon);
}
export function retreatDungeon(){
  const {run}=dungeonSave();
  if(run.phase==='battle')leaveBattle(run);
  // 賢者の書庫は理解できるまで続く。休むときはホームへ（続きは保存されている）。
  else if(run.phase==='aid'){save();window.location.hash='#home';return;}
  save();leaveStage(renderDungeon);
}

/* ---------- 賢者の書庫（学習の補助） ---------- */
export function answerText(q: ActiveQuestion){
  if(q.type==='maru')return q.a?'○':'×';
  if(q.type==='yon'||q.type==='ana')return q.choices[q.a];
  if(q.type==='suji')return showMinus(q.a.join(' または '));
  if(q.type==='fill')return showMinus(fillAnswer(q));
  if(q.type==='kumi')return q.pairs.map(pair=>pair.l+' → '+pair.r).join('、');
  if(q.type==='junban')return q.a.map(index=>q.steps[index]).join(' → ');
  return q.items.slice().sort((a,b)=>a.year-b.year).map(item=>item.t+'（'+item.year+'年）').join(' → ');
}
/* 問題文・解説は教材データの表記に従う（数式は MathML、図は通常の問題画面と同じもの）。 */
export function questionText(q: ActiveQuestion,value: string){
  return q.plainText?escapeHtml(value):isRich(q)?richText(value):isVisualMath(q._key)||q.strictNumeric?mathText(value):value;
}
export function pointsHtml(q: ActiveQuestion){
  // 一行ずつの解き方があれば、それを先に見せる。
  if(solutionHtml(q))return stepsHtml(q)+afterFigureHtml(q);
  // ○×の「正しいです」だけの文は、答えの欄と重なるので省く。
  const lines=q.exp.split('。').map(line=>line.trim()).filter(Boolean), rest=lines.filter(line=>!/^(正しい|誤り|間違い)(です)?$/.test(line));
  return `<ol>${(rest.length?rest:lines).map(line=>`<li>${questionText(q,line)}。</li>`).join('')}</ol>`;
}
/* この単元の「きほん」。もう読んだ単元は、たたんでおく（一行ずつの解き方だけで進めるように）。読み直しに来たときは、開いて見せる。 */
export function aidLessonHtml(q: ActiveQuestion,reads=0){
  const sid=q._key.split('-')[0], stage=QUESTIONS[sid];
  if(!hasLesson(stage))return '';
  const cards=lessonCardsHtml(stage.lesson,{math:!!stage.lessonMath});
  return isLessonSeen(sid) && !reads && solutionHtml(q)
    ? `<details class="dgPoint"><summary>この単元のきほんを、もう一度読む</summary>${cards}</details>`
    : `<section class="dgPoint"><h2>この単元のきほん</h2>${cards}</section>`;
}
export function renderAid(run: Run){
  const aid=run.aid, q=questionFromKey(aid.key);
  if(!q){run.aid=null;run.phase=currentMob(run)?'battle':'map';if(run.hp<=0)run.hp=Math.ceil(run.maxHp/2);save();renderDungeon();return;}
  if(aid.step==='easy' && questionFromKey(aid.easyKey)){openQuestion(aid.easyKey,'賢者の書庫',aid.misses?2:3);return;}
  if(aid.step!=='read'){openQuestion(aid.key,'賢者の書庫',aid.reads>1?2:0);return;}
  const sid=aid.key.split('-')[0], stage=QUESTIONS[sid], lesson=hasLesson(stage);
  // 読み直しに来たときと、この単元が続けてむずかしいときは、土台の単元のきほんも読めるようにする。
  const base=aid.reads || isStruggling(sid)?stepBack(sid):null, baseLesson=base && QUESTIONS[base.sid].lesson?.map(card=>({...card,guidedExample:undefined,explorer:undefined}));
  const related=lesson?[]:relatedKeys(aid.key).map(questionFromKey), {hint,lead}=noteOf(q), pitfalls=pitfallsHtml(q);
  openScreen(`<div class="dungeonScreen dgAid">${stageHtml('aid',`<div class="dgAidHead dgPanel"><b>賢者の書庫</b><small>ステップ1　考え方を整理しよう</small><small>ここではダメージなし</small></div>`)}<div class="card">
    <p class="dgSage"><b>賢者</b>${aid.revive?'倒れてもだいじょうぶ。この問題がわかれば、また立ち上がれるよ。':aid.reads?'一度で覚えなくていいよ。どこで迷ったかを思い出しながら、もう一度読んでみよう。':'つまずいたところは、のびるところ。順番に見ていこう。'}</p>
    <section class="dgPoint"><h2>つまずいた問題</h2><div class="qtext">${lead?`<span class="qlead">${escapeHtml(lead)}</span>`:''}${questionText(q,q.q)}</div>${mathVisual(q._key)}${bioDiagram(q.diagram)}${mathADiagram(q.maDiagram)}${trigDiagram(q.trig)}
      <h2>考え方</h2>${hint?`<p class="dgTip">${icon('spark')}${hintLineHtml(q)}</p>`:''}${pointsHtml(q)}${mathVisual(q._key,true)}${q.studyDiagram?bioDiagram(q.studyDiagram):''}${q.supportGraph && !noteOf(q).after?graphSvg(q.supportGraph):''}
      <p class="dgAnswer">こたえ：<b>${questionText(q,answerText(q))}</b></p>${pitfalls?`<h2>まちがえやすいところ</h2>${pitfalls}`:''}</section>
    ${aidLessonHtml(q,aid.reads)}
    ${related.length?`<section class="dgPoint"><h2>いっしょに押さえると分かりやすいこと</h2>${related.map(item=>`<details open><summary>${questionText(item,item.q)}</summary><p><b>${questionText(item,answerText(item))}</b></p><p>${questionText(item,item.exp)}</p></details>`).join('')}</section>`:''}
    ${baseLesson?`<details class="dgPoint dgBase"><summary>もっと手前から見る：「${escapeHtml(base.title)}」のきほん</summary><p>土台になるのは、${escapeHtml(base.gives)}。</p>${lessonCardsHtml(baseLesson,{math:!!QUESTIONS[base.sid].lessonMath})}</details>`:''}
    <button class="btn" id="aidNext" type="button">${aid.reads?'もとの問題に挑戦する →':'読んだ！ 似た問題で確かめる →'}</button>
  </div></div>`);
  if(lesson)mountLessonActivities(app(),stage.lesson);
  showStage({kind:'aid',biome:0,quiet:!DUNGEON_UI.iris});DUNGEON_UI.iris=false;
  document.getElementById('aidNext')?.addEventListener('click',()=>{finishReading(run,easierKey(aid.key,related.map(item=>item._key)) || easierKey(aid.key));save();renderDungeon();});
  window.scrollTo?.(0,0);
}
/* 石板は、1枚目だけを開いておく。一度に全部見せると、長くて読む前に閉じたくなる。 */
export function foldedLessonHtml(lesson: LessonCard[],options: { math?: boolean }={}){
  return lesson.map((card,index)=>index?`<details class="dgFold"><summary>${escapeHtml(card.title || card.kind || 'つづき')}</summary>${lessonCardHtml(card,index,options)}</details>`:lessonCardHtml(card,index,options)).join('');
}
export function renderTablet(run: Run){
  const theme=run.map.theme, stage=QUESTIONS[theme.sid];
  if(!hasLesson(stage)){finishTablet(run);save();renderMap(run);return;}
  openScreen(`<div class="dungeonScreen dgAid">${stageHtml('tablet',`<div class="dgAidHead dgPanel"><b>古い石板</b><small>この階の敵を知るための手がかりだ</small></div>`)}<div class="card">
    <h1>${escapeHtml(theme.title)}</h1>${foldedLessonHtml(stage.lesson,{math:!!stage.lessonMath})}
    <button class="btn" id="tabletDone" type="button">読んだ！ 冒険に戻る（灯り+30・かけら+3）</button></div></div>`);
  mountLessonActivities(app(),stage.lesson);
  showStage({kind:'tablet',biome:biomeIndex(run.floor,run.base),quiet:!DUNGEON_UI.iris});DUNGEON_UI.iris=false;
  document.getElementById('tabletDone')?.addEventListener('click',()=>{markLessonSeen(theme.sid);finishTablet(run);save();playDungeonSound('heal');leaveStage(renderDungeon);});
  window.scrollTo?.(0,0);
}

/* ---------- 迷宮の道のり ---------- */
/* 階を抜けるたびに、教材のどこまで進んだかを見せる。 */
export function routeLineHtml(run: Run){
  const hall=currentHall(), {cleared,total}=hallProgress(hall), save_=dungeonSave(), next=run.map.theme.exam?'':currentStage(hall,hallState(save_,save_.at).sid);
  return `<p class="dgRouteLine"><b>${escapeHtml(hallTitle(hall))}${cleared?'　攻略 '+cleared+'単元':''}</b><i><em style="transform:scaleX(${cleared/total})"></em></i>${next?`<span>次の階：${escapeHtml(QUESTIONS[next].title)}（正解 ${stageProgress(next).right}/${stageProgress(next).total}問）</span>`:''}</p>`;
}
/* 単元の一覧。学校の進み方に合わせて、途中の単元から進めることもできる。 */
export function routeHtml(hall: HallInfo){
  const now=hallStage(hall), {cleared}=hallProgress(hall);
  return `<section class="card dgRoute"><h2>この迷宮の道のり${cleared?`<small>攻略 ${cleared}単元</small>`:''}</h2><p class="muted">全問に1回ずつ正解すると、その単元は攻略。学校の進み方に合わせて、好きな単元から進めてもいいよ。</p>
    <ol id="dgRouteList">${hall.sids.map((sid,index)=>{
      const group=QUESTIONS[sid].group || '', heading=group && group!==QUESTIONS[hall.sids[index-1]]?.group?`<li class="dgRouteGroup">${escapeHtml(group)}</li>`:'';
      const {right,total}=stageProgress(sid), done=!!state.stageCleared[sid];
      return heading+`<li><button type="button" data-route="${escapeAttr(sid)}" class="${done?'done':sid===now?'now':''}"${sid===now?' aria-current="step"':''}>${icon(done?'trophy':sid===now?'flame':'book')}<span>${escapeHtml(QUESTIONS[sid].title)}</span><small>${sid===now?'いまここ　':''}${done?'攻略ずみ':right+'/'+total+'問'}</small></button></li>`;
    }).join('')}</ol></section>`;
}
/* いまの単元が続けてむずかしいときに、先に確かめるとよい単元を1つだけ見せる。同じ迷宮の単元なら、押すとそこから進む。 */
export function baseTipHtml(hall: HallInfo){
  const now=hallExam(hall)?'':hallStage(hall), base=now && isStruggling(now)?stepBack(now):null;
  if(!base)return '';
  const label='「'+escapeHtml(base.title)+'」から進む';
  return `<section class="card stepCard dgBaseTip"><small>「${escapeHtml(QUESTIONS[now].title)}」がむずかしいときは</small><b>${escapeHtml(base.title)}</b><p>土台になるのは、${escapeHtml(base.gives)}。先に確かめると、ぐっと楽になるよ。</p>
    ${hall.sids.includes(base.sid) && !state.stageCleared[base.sid]?`<button class="btn secondary" type="button" data-route="${escapeAttr(base.sid)}">${label}</button>`:`<a class="btn secondary" href="${escapeAttr(base.href)}">「${escapeHtml(base.title)}」を見る →</a>`}</section>`;
}
export function bindRoute(hall: HallInfo){
  const list=document.getElementById('dgRouteList'), now=list?.querySelector<HTMLElement>('.now');
  if(now)list.scrollTop=now.offsetTop-list.offsetTop-60;
  document.querySelectorAll<HTMLElement>('[data-route]').forEach(button=>button.addEventListener('click',()=>{
    const sid=button.dataset.route, save_=dungeonSave();
    if(hallExam(hall)){toast('いまはテスト前の特訓中。テスト範囲から順に出るよ。');return;}
    if(state.stageCleared[sid]){toast('ここは攻略ずみ。復習の日が来ると「わすれんぼう」が出してくれるよ。');return;}
    moveToHall(save_,hall.id);hallState(save_,hall.id).sid=sid;
    if(save_.run)retheme(save_.run);
    save();toast('「'+QUESTIONS[sid].title+'」から進むよ。');renderDungeonCamp();
  }));
}

/* 単元を攻略して階を抜けたときの、お祝い。 */
export function featHtml(run: Run){
  if(!run.feat || !QUESTIONS[run.feat.sid])return '';
  const {sid,shards,whole}=run.feat;
  return `<section class="dgFeat" role="status">${icon('trophy',3)}<div><small>${whole?'迷宮を踏破！':'単元を攻略！'}</small><b>${escapeHtml(whole?hallTitle(currentHall()):QUESTIONS[sid].title)}</b><span>${icon('gem')}ごほうびのかけら +${shards}</span></div></section>`;
}

/* ---------- 強化の3択 ---------- */
export function renderBoons(run: Run){
  openScreen(`<div class="dungeonScreen dgCenter">${stageHtml('boon')}${featHtml(run)}<div class="dgBoonHead"><h1>${run.map.kills?floorName(run.floor)+'を突破！':'出発の準備'}</h1>
    <p>強化を1つ選ぼう${run.boonQueue>1?`（あと${run.boonQueue}回）`:''}。この冒険のあいだ続くよ。${run.given && !run.map.kills?`<br>ここまでの階の強化${run.given}個は、もう受け取ってあるよ。`:''}</p>${routeLineHtml(run)}</div>
    <div class="dgBoons">${run.boonChoices.map(id=>`<button type="button" data-boon="${id}">${icon(BOONS[id].icon,4)}<b>${BOONS[id].name}</b><small>${BOONS[id].desc}</small></button>`).join('')}</div>
    <div class="dgMeters dgPanel">${metersHtml(run)}</div><a class="fallbackLink dgPause" href="#home">今日はここまで（つづきは保存）</a></div>`);
  showStage({kind:'boon',biome:biomeIndex(run.floor,run.base),quiet:!DUNGEON_UI.iris});DUNGEON_UI.iris=false;
  document.querySelectorAll<HTMLButtonElement>('[data-boon]').forEach(button=>button.addEventListener('click',()=>{
    if(document.querySelector('.dgBoons.picked'))return;
    document.querySelector('.dgBoons')?.classList.add('picked');button.classList.add('chosen');playDungeonSound('boon');(DUNGEON_UI.scene as StageScene | null)?.bless?.();
    const ready=takeBoon(run,button.dataset.boon,Math.random);
    if(ready){
      run.feat=null;
      // 出発前の強化なら同じ階へ、階段を降りたあとなら次の階へ。
      if(run.map.kills){
        const save_=dungeonSave(), floor=run.floor+1, theme=pickTheme(currentHall(),hallState(save_,save_.at),run.map.theme.sid);
        enterFloor(run,floor,theme,Math.random,floorOptions(run,theme,floor));
      }else run.phase='map';
    }
    save();
    if(!DUNGEON_UI.scene){renderDungeon();return;}
    setTimeout(()=>{if(!button.isConnected)return;if(ready)leaveStage(renderDungeon);else renderDungeon();},520);
  }));
  window.scrollTo?.(0,0);
}

/* ---------- 力つきたとき ---------- */
export function renderFallen(run: Run){
  const stats=run.stats;
  const missed=Object.keys(run.miss).map(questionFromKey).filter(Boolean).slice(-5);
  openScreen(`<div class="dungeonScreen dgCenter">${stageHtml('fallen')}<div class="card center"><h1>${floorName(run.floor)}で力つきた…</h1>
    <p>でも、学んだことは消えない。集めたかけらは全部持ち帰れるよ。</p>
    <dl class="dgStats big"><div><dt>解いた問題</dt><dd>${stats.answered}</dd></div><div><dt>正解</dt><dd>${stats.correct}</dd></div><div><dt>理解の証</dt><dd>${stats.understood}</dd></div><div><dt>かけら</dt><dd>+${stats.shards}</dd></div></dl>
    ${missed.length?`<section class="dgPoint"><h2>次に勝つための見直し</h2>${missed.map(q=>`<details><summary>${questionText(q,q.q)}</summary><p>こたえ：<b>${questionText(q,answerText(q))}</b></p><p>${questionText(q,q.exp)}</p></details>`).join('')}</section>`:''}
    <button class="btn" id="fallenCamp" type="button">拠点に戻って強くなる</button></div></div>`);
  showStage({kind:'fallen',biome:biomeIndex(run.floor,run.base),quiet:!DUNGEON_UI.iris});DUNGEON_UI.iris=false;
  document.getElementById('fallenCamp')?.addEventListener('click',()=>leaveStage(()=>finishRun(run,'defeat')));
  window.scrollTo?.(0,0);
}

/* ---------- 拠点 ---------- */
export function chestReady(today=todayStr()){
  return dungeonSave().meta.chestDate!==today && getStudyDay(today).answered>=normalizeDailyGoal(state.settings?.dailyGoal);
}
/* 勉強した日が増えるほど、中身も増える（10日ぶんまで）。休んでも減らない。 */
export function chestReward(){return 10+Math.min(10,starCount())*2;}
/* 今日の宝箱を開ける。受け取ったかけらの数を返す（まだ開けられなければ 0）。 */
export function claimChest(){
  if(!chestReady())return 0;
  const {meta}=dungeonSave(), reward=chestReward();
  meta.shards+=reward;meta.chestDate=todayStr();save();
  return reward;
}
export function helpHtml(){
  return `<ul><li>行きたい場所をタップすると歩くよ。敵にふれると戦闘だ。</li><li>パソコンなら、数字キーで答えを選んで、Enterキーで次へ進めるよ。</li><li>迷ったら「おまかせで進む」。次に行く場所まで歩いてくれるよ。</li><li><b>正解がこうげき</b>。3問続けて正解するとダメージアップ。</li><li>敵をたおすには、2問か3問の正解がいるよ。「まよいのよろい」やボスはもっと手ごわい。力が余った時は、HPが1回復するよ。</li>
    <li>歩くと灯りがへる。<b>正解すると灯りがともる</b>よ。0になると体力がへる。</li><li>敵をたおして封印をとくと、次の階へ進める。</li>
    <li>わからない時は賢者へ。ダメージなしで教わって、理解できたら先へ進めるよ。</li><li>教材ごとに1つの迷宮。教科の「ふだんの学習の世界」と、範囲をしぼった「テスト対策の世界」に分かれているよ。単元の問題を全部正解すると、次の単元の階へ進めるよ。</li><li>5階ごとのボスをたおすと、次からその先を出発点にできる。</li></ul>`;
}
export function renderDungeonCamp(){
  const save_=dungeonSave(), {meta,run}=save_, today=todayStr(), live=run && run.phase!=='dead';
  if(run?.phase==='dead'){renderFallen(run);return;}
  const hall=currentHall(), place=hallState(save_,hall.id);
  const goal=normalizeDailyGoal(state.settings?.dailyGoal), opened=meta.chestDate===today;
  const next=place.checkpoint+1, nextBoss=(Math.floor(place.checkpoint/5)+1)*5;
  openScreen(`<div class="dungeonScreen dgCamp">
    <nav class="quizBreadcrumb" aria-label="現在地"><a href="#home">ホーム</a><span>› 拠点</span>${musicButtonHtml()}</nav>
    ${stageHtml('camp',`<header class="dgCampHead">${worldTagHtml(hall.world)}<h1>${escapeHtml(hallTitle(hall))}の迷宮</h1><p>${icon('trophy')}最高記録 ${place.best?floorName(place.best)+'突破':'これから'}<br>${icon('skull')}次のボス ${floorName(nextBoss)}</p></header><p class="dgPurse dgPanel">${icon('gem')}<b>${meta.shards}</b><small>かけら</small></p>`)}
    ${examNoticeHtml(today)}
    <button class="btn dgGo" id="campGo" type="button">${live?floorName(run.floor)+'のつづきへ':floorName(next)+'から冒険に出る'}</button>
    <div class="dgCampSub">${!live&&place.checkpoint?'<button class="fallbackLink" id="campFirst" type="button">地下1階から始める</button>':''}<a class="fallbackLink" href="#home">ほかの教材の迷宮をえらぶ</a></div>
    ${baseTipHtml(hall)}${routeHtml(hall)}
    <section class="card dgChest"><span class="dgChestIcon${opened?' open':''}" aria-hidden="true"></span><div><b>今日の宝箱</b><small>${opened?'今日は、もう開けたよ。':chestReady(today)?'開けられるよ！':`どの教材でも、あわせて${goal}問解くと開くよ。`}　｜　${icon('star')}星 ${starCount()}こ</small></div>
      <button class="btn small" id="campChest" type="button"${chestReady(today)?'':' disabled'}>開ける　${icon('gem')}${chestReward()}</button></section>
    <section class="card"><h2>ずっと残る強化</h2><p class="muted">かけらは、問題に正解すると手に入るよ。強化は、どの教材の迷宮でも効く。</p><div class="dgUpgrades">${(Object.keys(UPGRADES) as (keyof typeof UPGRADES)[]).map(id=>{
      const item=UPGRADES[id], max=meta[id]>=UPGRADE_MAX, cost=upgradeCost(meta,id);
      return `<button type="button" data-upgrade="${id}"${max||meta.shards<cost?' disabled':''}>${icon(item.icon,2)}<b>${item.name}<small>Lv.${meta[id]}</small></b><small>${item.desc}</small><em>${max?'最大':icon('gem')+cost}</em></button>`;
    }).join('')}</div></section>
    <details class="card dgHelp"><summary>あそび方</summary>${helpHtml()}</details>
    ${jukeboxHtml()}
    ${testDateHtml(today)}
  </div>`,'#/dungeon/camp');
  void playMusic('camp');bindMusicButtons();bindJukebox();
  showStage({kind:'camp',biome:0,quiet:!DUNGEON_UI.iris,chest:opened?'open':chestReady(today)?'ready':'closed'});DUNGEON_UI.iris=false;
  document.getElementById('campGo')?.addEventListener('click',()=>leaveStage(enterDungeon));
  document.getElementById('campFirst')?.addEventListener('click',()=>leaveStage(()=>startRun(1)));
  document.getElementById('campChest')?.addEventListener('click',()=>{
    const reward=claimChest();
    if(!reward)return;
    playDungeonSound('chest');toast('かけらを'+reward+'こ手に入れた！');
    (document.getElementById('campChest') as HTMLButtonElement).disabled=true;
    (DUNGEON_UI.scene as StageScene | null)?.openChest();
    setTimeout(()=>{if(document.getElementById('campChest'))renderDungeonCamp();},DUNGEON_UI.scene?1500:0);
  });
  document.querySelectorAll<HTMLElement>('[data-upgrade]').forEach(button=>button.addEventListener('click',()=>{
    if(buyUpgrade(meta,button.dataset.upgrade as keyof typeof UPGRADES)){save();playDungeonSound('boon');toast('強くなった！ 次の冒険から効くよ。');renderDungeonCamp();}
  }));
  bindRoute(hall);bindTestDates();
}
/* 試験日の入力（任意）。日付なしで登録されたテスト対策に使う。入れなくても迷宮は遊べる。 */
export function testDateHtml(today=todayStr()){
  const items=testPrepCategories(today).filter(item=>item.evergreen || state.testDates?.[testDateId(item)]>=today);
  if(!items.length)return '';
  const set=items.filter(item=>!item.evergreen);
  return `<details class="card dgDates"${set.length?' open':''}><summary>${icon('calendar')}テストの日を入れる（入れなくてもOK）</summary>
    <p class="muted">テストの7日前になると、その教材の迷宮がいちばん上に出て、問題が自動でテスト範囲だけになるよ。</p>
    ${set.map(item=>`<p class="dgDateRow"><span>${escapeHtml(item.title)}<b>${escapeHtml(item.date.replaceAll('-','/'))}</b></span><button class="btn secondary small" type="button" data-date-remove="${escapeAttr(testDateId(item))}">取り消す</button></p>`).join('')}
    <form id="testDateForm"><label>テスト<select name="test">${items.map(item=>`<option value="${escapeAttr(testDateId(item))}">${escapeHtml(item.title)}</option>`).join('')}</select></label>
      <label>試験日<input name="date" type="date" min="${today}" max="${addDays(today,366)}" required></label><button class="btn small" type="submit">保存</button></form></details>`;
}
export function bindTestDates(){
  document.getElementById('testDateForm')?.addEventListener('submit',event=>{
    event.preventDefault();
    const data=new FormData(event.target as HTMLFormElement), date=String(data.get('date')||'');
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return;
    state.testDates={...state.testDates,[String(data.get('test'))]:date};
    save();toast('試験日を保存したよ。');renderDungeonCamp();
  });
  document.querySelectorAll<HTMLElement>('[data-date-remove]').forEach(button=>button.addEventListener('click',()=>{
    delete state.testDates[button.dataset.dateRemove];save();renderDungeonCamp();
  }));
}
