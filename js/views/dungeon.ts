/* js/views/dungeon.ts — 探究の迷宮（ローグライク）の画面。
   ルールは js/dungeon.ts、出題の選び方は js/views/dungeon-study.ts。問題の描画と採点は js/views/quiz.ts を共用する。 */
import {
  DUNGEON_UI, BOONS, ITEMS, UPGRADES, UPGRADE_MAX, BIOMES, normalizeDungeon, createRun, enterFloor, floorName, biomeIndex, isBossFloor,
  tileAt, isSeen, mobAt, objectAt, currentMob, findPath, step, leaveBattle, stairsOpen, sealLeft, useObject, finishTablet, useItem,
  comboRate, resolveBattle, askSage, finishReading, resolveAid, clearFloor, takeBoon, upgradeCost, buyUpgrade
} from '../dungeon.js';
import { pickTheme, themeIsStale, floorOptions, pickQuestionKey, easierKey, relatedKeys, syncStageClear, activeExams } from './dungeon-study.js';
import { state, save, getStudyDay, normalizeDailyGoal, updateQStat, recordStudyAnswer, markStageStudied, markLessonSeen, evalTitle } from '../state.js';
import { QUESTIONS } from '../content.js';
import { questionFromKey, restoreSession } from '../session.js';
import { el, app, toast, escapeHtml, escapeAttr, shuffle, syncScreenHash, todayStr, addDays } from '../utils.js';
import { stopTimer } from '../timer.js';
import { stopSpeech, stopBossTension, playBossResultSound } from '../audio.js';
import { hasLesson, lessonCardsHtml } from '../lesson.js';
import { mountLessonActivities } from '../quadratic-study.js';
import { isVisualMath, mathText, mathVisual, graphSvg } from '../math-display.js';
import { bioDiagram } from '../bio-display.js';
import { mathADiagram } from '../ma26-display.js';
import { trigDiagram } from '../trig-display.js';
import { queueReport } from '../reporting.js';
import { testPrepCategories, testDateId } from './home.js';
import { renderQuestion } from './quiz.js';
import type { DungeonSave, FloorMap, Run } from '../dungeon.js';
import type { ActiveQuestion, Session } from '../types.js';

/* ---------- 共通 ---------- */
export function dungeonSave(): DungeonSave {
  if(!state.dungeon || DUNGEON_UI.save!==state.dungeon){state.dungeon=normalizeDungeon(state.dungeon);DUNGEON_UI.save=state.dungeon;}
  return state.dungeon as DungeonSave;
}
export function stopWalk(){if(DUNGEON_UI.walk)clearTimeout(DUNGEON_UI.walk);DUNGEON_UI.walk=null;}
/* 迷宮の問題を離れるとき、保存してある通常学習の途中経過に戻す。 */
export function leaveDungeonQuestion(){
  stopWalk();
  if(state.cur?.mode==='dungeon')state.cur=restoreSession(state.resumeSession);
}
export function openScreen(html: string,hash='#/dungeon'){
  leaveDungeonQuestion();
  stopTimer();stopBossTension();stopSpeech();
  syncScreenHash(hash,window.location?.hash?.startsWith('#/dungeon'));
  app().innerHTML='';
  app().appendChild(el(html));
}
export function meterHtml(kind: string,icon: string,label: string,value: number,max: number){
  return `<div class="dgMeter ${kind}${value<=max*.25?' low':''}"><span>${icon} ${label}</span><b>${value}<small>/${max}</small></b><i><em style="transform:scaleX(${Math.max(0,Math.min(1,value/max))})"></em></i></div>`;
}
export function examNoticeHtml(today=todayStr()){
  const exams=activeExams(today);
  if(!exams.length)return '';
  return `<p class="dgExam"><b>🎯 テスト特訓中</b>${exams.map(item=>`<span>${escapeHtml(item.title)}　${item.days?'あと'+item.days+'日':'テスト期間中'}</span>`).join('')}</p>`;
}

/* ---------- ホームの入口 ---------- */
export function dungeonBannerHtml(today=todayStr()){
  const {meta,run}=dungeonSave(), exams=activeExams(today);
  const live=run && run.phase!=='dead';
  const title=live?floorName(run.floor)+'のつづきから':meta.checkpoint?floorName(meta.checkpoint+1)+'から冒険に出る':'冒険に出る';
  const detail=exams.length?`🎯 ${exams[0].title}（${exams[0].days?'あと'+exams[0].days+'日':'期間中'}）の特訓中`
    :live?run.map.theme.subject+'　'+run.map.theme.title:'問題を解いて敵をたおし、地下深くをめざそう';
  return `<section class="dgBanner" aria-label="探究の迷宮">
    <button class="dgEnter" id="dungeonEnter" type="button"><span class="dgEnterIcon" aria-hidden="true">🗝️</span>
      <span><small>探究の迷宮</small><strong>${escapeHtml(title)}</strong><span>${escapeHtml(detail)}</span></span></button>
    <a class="dgCampLink" href="#/dungeon/camp">🏕️ 拠点<small>かけら ${meta.shards}${chestReady()?'・宝箱あり':''}</small></a>
  </section>`;
}
export function bindDungeonBanner(){
  document.getElementById('dungeonEnter')?.addEventListener('click',()=>enterDungeon());
}
/* 選ばせずに始める：途中の冒険があれば続き、なければすぐ新しい冒険へ。 */
export function enterDungeon(){
  const {run}=dungeonSave();
  if(!run || run.phase==='dead')startRun();else renderDungeon();
}
export function startRun(from?: number){
  const save_=dungeonSave(), floor=from ?? save_.meta.checkpoint+1, theme=pickTheme(Math.random);
  save_.meta.runs++;
  save_.run=createRun(save_.meta,floor,state.streak,theme,Math.random,floorOptions(null,theme,floor));
  save();
  renderDungeon();
}

/* ---------- 画面の振り分け（run.phase が唯一の正） ---------- */
export function renderDungeon(){
  const {run}=dungeonSave();
  if(!run){renderDungeonCamp();return;}
  if(run.phase!=='dead' && themeIsStale(run.map.theme)){
    const before=run.map.theme.exam;
    run.map.theme=pickTheme(Math.random,run.map.theme.sid);
    run.map.mobs.forEach(mob=>{if(mob.id!==run.mobId){mob.key=null;delete mob.fixedKey;}});
    if(run.map.theme.exam && !before)run.log='🎯 テストが近い！ ここからはテスト範囲の敵だけが出るよ。';
    save();
  }
  if(run.phase==='battle')renderBattle(run);
  else if(run.phase==='aid')renderAid(run);
  else if(run.phase==='read')renderTablet(run);
  else if(run.phase==='boon')renderBoons(run);
  else if(run.phase==='dead')renderFallen(run);
  else renderMap(run);
}

/* ---------- 地図 ---------- */
export function tileIcon(map: FloorMap,x: number,y: number,open: boolean){
  const mob=mobAt(map,x,y);
  if(mob)return `<span class="dgMob ${mob.role}${mob.awake?' awake':''}">${mob.icon}${mob.hp<mob.maxHp?`<i><em style="transform:scaleX(${mob.hp/mob.maxHp})"></em></i>`:''}</span>`;
  const obj=objectAt(map,x,y);
  if(obj)return `<span class="dgObj">${{chest:'🎁',spring:'⛲',tablet:'📜'}[obj.type]}</span>`;
  if(map.stairs.x===x && map.stairs.y===y)return `<span class="dgObj dgStairs${open?' open':''}">${open?'🪜':'🔒'}</span>`;
  return '';
}
export function mapHtml(run: Run){
  const {map}=run, open=stairsOpen(run);
  let cells='';
  for(let y=0;y<map.h;y++)for(let x=0;x<map.w;x++){
    const seen=isSeen(map,x,y), wall=tileAt(map,x,y)==='#';
    const face=wall && tileAt(map,x,y+1)==='.' && y+1<map.h;
    const near=Math.max(Math.abs(x-run.x),Math.abs(y-run.y))<=2;
    cells+=`<div class="dgTile ${!seen?'fog':wall?'wall'+(face?' face':''):'floor'}${seen&&near?' near':''}">${seen&&!wall?tileIcon(map,x,y,open):''}</div>`;
  }
  return cells+`<div class="dgHero" style="transform:translate(${run.x*100}%,${run.y*100}%)"><span>🧙</span></div>`;
}
export function mapPanelHtml(run: Run){
  const {meta}=dungeonSave(), {map}=run, left=sealLeft(run), onStairs=map.stairs.x===run.x&&map.stairs.y===run.y;
  const boons=Object.entries(run.boons);
  return `<p class="dgSeal${left?'':' open'}">${map.boss?(left?'👑 ボスをたおすと階段がひらく':'🪜 階段がひらいた！'):left?`🔒 階段の封印　<b>${map.kills}/${map.need}</b>`:'🪜 階段がひらいた！'}</p>
    ${onStairs?`<button class="btn dgDescend" id="dgDescend" type="button"${left?' disabled':''}>${left?'まだ封印されている':floorName(run.floor+1)+'へおりる →'}</button>`:''}
    <p class="dgLog" role="status">${escapeHtml(run.log)}</p>
    <div class="dgItems">${Object.entries(ITEMS).map(([id,item])=>`<button type="button" class="dgItem" data-item="${id}" title="${escapeAttr(item.desc)}"${run.items[id]>0?'':' disabled'}><span>${item.icon}</span><b>${run.items[id]||0}</b><small>${item.name}</small></button>`).join('')}</div>
    <dl class="dgStats"><div><dt>こうげき</dt><dd>${run.atk}</dd></div><div><dt>ぼうぎょ</dt><dd>${run.def}</dd></div><div><dt>かけら</dt><dd>${meta.shards+run.floorStats.shards}</dd></div></dl>
    ${boons.length?`<p class="dgBoonRow" aria-label="この冒険の強化">${boons.map(([id,n])=>`<span title="${escapeAttr(BOONS[id].name+'：'+BOONS[id].desc)}">${BOONS[id].icon}${n>1?'×'+n:''}</span>`).join('')}</p>`:''}`;
}
export function metersHtml(run: Run){
  return meterHtml('hp','❤️','HP',run.hp,run.maxHp)+meterHtml('light','🏮','灯り',run.light,run.maxLight);
}
export function renderMap(run: Run){
  const {map}=run;
  openScreen(`<div class="dungeonScreen dgBiome${biomeIndex(run.floor)}">
    <header class="dgHead"><div><h1>${floorName(run.floor)}</h1><span>${BIOMES[biomeIndex(run.floor)]}${map.boss?'・ボスの間':''}</span></div>
      <p class="dgTheme${map.theme.exam?' isExam':''}">${map.theme.exam?`<b>🎯 ${escapeHtml(map.theme.exam.title)}　${map.theme.exam.days?'あと'+map.theme.exam.days+'日':'期間中'}</b>`:''}<span>${escapeHtml(map.theme.subject)}</span>${escapeHtml(map.theme.title)}</p></header>
    <div class="dgLayout">
      <div class="dgBoard"><div class="dgMap" id="dgMap" tabindex="0" role="application" aria-label="迷宮の地図。行きたい場所をタップ、または矢印キーで移動" style="--n:${map.w}">${mapHtml(run)}</div></div>
      <aside class="dgSide"><div class="dgMeters" id="dgMeters">${metersHtml(run)}</div><div id="dgPanel">${mapPanelHtml(run)}</div>
        <details class="dgHelp"><summary>あそび方</summary>${helpHtml()}</details>
        <div class="dgLinks"><a href="#home">← ホームへ（つづきは保存）</a><button type="button" id="dgRetire">冒険を終えて拠点へ</button></div></aside>
    </div></div>`);
  const board=document.getElementById('dgMap');
  board?.addEventListener('click',event=>{
    const rect=board.getBoundingClientRect();
    walkTo(run,Math.floor((event.clientX-rect.left)/rect.width*map.w),Math.floor((event.clientY-rect.top)/rect.height*map.h));
  });
  board?.addEventListener('keydown',event=>{
    if(event.ctrlKey||event.altKey||event.metaKey||event.shiftKey)return;
    const move={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowDown:[0,1],ArrowUp:[0,-1]}[event.key];
    if(event.key==='Enter'){document.getElementById('dgDescend')?.click();return;}
    // 進めない向きでは、ふつうのスクロールをじゃましない。
    if(!move || tileAt(map,run.x+move[0],run.y+move[1])==='#')return;
    event.preventDefault();
    walkTo(run,run.x+move[0],run.y+move[1]);
  });
  const retire=document.getElementById('dgRetire');
  retire?.addEventListener('click',()=>{
    // 押しまちがいを防ぐため、2回目のタップで終える。
    if(retire.dataset.ready){finishRun(run,'normal');return;}
    retire.dataset.ready='1';
    retire.textContent='もう一度押すと終了（かけらは持ち帰り、次は出発点の階から）';
  });
  bindPanel(run);
  window.scrollTo?.(0,0);
  board?.focus?.({preventScroll:true});
}
export function bindPanel(run: Run){
  document.getElementById('dgDescend')?.addEventListener('click',()=>descend(run));
  document.querySelectorAll<HTMLElement>('[data-item]').forEach(button=>button.addEventListener('click',()=>{
    stopWalk();
    if(!useItem(run,button.dataset.item))toast('いまは使わなくても大丈夫だよ。');
    save();refreshMap(run);
  }));
}
export function refreshMap(run: Run){
  const board=document.getElementById('dgMap');if(!board)return;
  // 主人公の要素は残し、位置だけ動かしてなめらかに見せる。
  const hero=board.querySelector<HTMLElement>('.dgHero'), next=document.createElement('div');
  next.innerHTML=mapHtml(run);
  const moved=next.querySelector<HTMLElement>('.dgHero');
  board.querySelectorAll('.dgTile').forEach((tile,index)=>{
    const fresh=next.children[index] as HTMLElement;
    if(tile.className!==fresh.className)tile.className=fresh.className;
    if(tile.innerHTML!==fresh.innerHTML)tile.innerHTML=fresh.innerHTML;
  });
  if(hero&&moved)hero.style.transform=moved.style.transform;
  document.getElementById('dgMeters').innerHTML=metersHtml(run);
  document.getElementById('dgPanel').innerHTML=mapPanelHtml(run);
  bindPanel(run);
}
export function walkTo(run: Run,x: number,y: number){
  stopWalk();
  if(run.phase!=='map')return;
  const path=findPath(run,x,y);
  if(!path.length)return;
  const next=()=>{
    DUNGEON_UI.walk=null;
    if(!document.getElementById('dgMap') || run.phase!=='map')return;
    const cell=path.shift(), stop=step(run,cell.x,cell.y,Math.random);
    if(stop==='object'){
      useObject(run,Math.random);save();
      if(run.phase!=='map'){renderDungeon();return;}
    }
    if(stop==='battle'||stop==='dead'){save();renderDungeon();return;}
    if(stop||!path.length){save();refreshMap(run);return;}
    refreshMap(run);
    DUNGEON_UI.walk=setTimeout(next,110);
  };
  next();
}
export function descend(run: Run){
  if(run.phase!=='map' || !stairsOpen(run))return;
  stopWalk();
  const {meta}=dungeonSave(), boss=run.map.boss;
  reportFloor(run,boss?'victory':'normal');
  bankShards(run);
  const checkpoint=clearFloor(run,meta,Math.random);
  if(boss)playBossResultSound(true);
  if(checkpoint)toast('🏕️ 次からは'+floorName(run.floor+1)+'から出発できるよ！');
  save();
  renderDungeon();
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
export function openQuestion(key: string,title: string,choices=0){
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
export function dungeonHudHtml(c: Session){
  const {run}=dungeonSave(), mob=currentMob(run), key=c.list[0]._key;
  if(run.phase==='aid')return `<div class="dgAidHead"><span aria-hidden="true">🦉</span><div><b>賢者の書庫</b><small>${run.aid.step==='easy'?'ステップ2：まず似た問題で確かめよう':'ステップ3：もとの問題に、もう一度挑戦'}　（ここではダメージなし）</small></div></div>`;
  if(!mob)return '';
  const hits=Math.ceil(mob.hp/Math.round(run.atk*comboRate(run)));
  return `<div class="dgBattle ${mob.role}" id="dgBattle">
    <div class="dgFoe"><span class="dgFoeIcon" aria-hidden="true">${mob.icon}</span><div><b>${escapeHtml(mob.name)}</b>
      <i><em style="transform:scaleX(${mob.hp/mob.maxHp})"></em></i><small>あと${hits}問正解でたおせる　｜　こうげき ${Math.max(1,mob.dmg-run.def)}</small></div></div>
    <div class="dgMeters">${metersHtml(run)}</div>
    <p>${mob.fixedKey===key?'😈 前につまずいた問題だ。ここで乗りこえよう！':mob.role==='review'?'👻 忘れかけたころの復習問題だよ。':run.combo?`🔥 ${run.combo}連続正解中${run.combo>=3?'（ダメージアップ！）':''}`:'正解するとこうげき、まちがえると反撃をうけるよ。'}</p></div>`;
}
/* 採点直後に呼ばれる。ここで結果と次の場面を確定し、保存する（表示中に閉じても進行は失われない）。 */
export function answerDungeon(correct: boolean,q: ActiveQuestion){
  const {meta,run}=dungeonSave();
  if(correct)state.totalScore+=q.lv==='標準'?15:10;
  if(run.phase==='aid'){
    const step_=run.aid.step, next=step_==='easy'?easierKey(run.aid.key,[run.aid.easyKey,...relatedKeys(run.aid.key)]) || easierKey(run.aid.key,[run.aid.easyKey]):null, enemy=currentMob(run)?.name;
    const out=resolveAid(run,correct,meta.sage,next,Math.random);
    if(out.done)return `<p class="dgResult good">🦉 <b>理解の証を手に入れた！</b>　${out.revive?'もう一度立ち上がった！ ':''}HP+${out.heal}${enemy?'　'+escapeHtml(enemy)+'に'+out.damage+'ダメージ！'+(out.killed?' たおした！':''):''}</p>`;
    if(correct)return '<p class="dgResult good">🦉 いい調子。その考え方で、もとの問題に戻ろう。</p>';
    return step_==='easy'?'<p class="dgResult">🦉 だいじょうぶ。下の解説を読んでから、もう一度やってみよう。</p>':'<p class="dgResult">🦉 あせらなくていいよ。もう一度ポイントを読み直そう。</p>';
  }
  const out=resolveBattle(run,q._key,correct,Math.random);
  if(correct)return `<p class="dgResult good">⚔️ ${escapeHtml(out.mobName)}に<b>${out.damage}</b>ダメージ！${out.combo>=3?'　🔥'+out.combo+'連続':''}${out.killed?'　<b>たおした！</b>':''}　💎+${out.shards}　🏮+8</p>`;
  if(out.dead)return `<p class="dgResult">💥 ${out.taken}ダメージ。力つきてしまった…。</p>`;
  const hit=out.guarded?'🧿 お守りがダメージを防いだ！':'💥 '+out.taken+'ダメージをうけた。';
  if(run.aid?.revive)return `<p class="dgResult">${hit} 倒れそう…！ でも賢者が助けに来た。この問題を理解できれば、立ち上がれるよ。</p>`;
  return `<p class="dgResult">${hit}${out.aid?' 少しむずかしいみたい。賢者の書庫で、いっしょに整理しよう。':' この問題は、あとの階で「リベンジの影」になって出てくるよ。'}</p>`;
}
export function bindDungeonNext(wrap: HTMLElement,q: ActiveQuestion){
  const {run}=dungeonSave();
  const old=document.getElementById('dgBattle');
  if(old && run.phase==='battle')old.outerHTML=dungeonHudHtml(state.cur);
  else if(old){
    old.querySelector('.dgMeters').innerHTML=metersHtml(run);
    if(!currentMob(run))old.querySelector<HTMLElement>('.dgFoe em').style.transform='scaleX(0)';
  }
  const label=run.phase==='dead'?'冒険の記録を見る':run.phase==='aid'?(run.aid.step==='read'?'🦉 賢者の書庫へ →':run.aid.step==='retry'?'もとの問題へ →':'もう一度やってみる →'):run.phase==='map'?'地図へ戻る →':'次の問題へ →';
  const next=el(`<button class="btn" id="nextBtn" type="button">${label}</button>`);
  wrap.appendChild(next);
  next.addEventListener('click',()=>renderDungeon());
  // 1回のまちがいでも、自分から補助に入れる。
  if(run.phase==='battle' && !state.cur.answer.correct){
    const help=el('<button class="btn secondary" id="dgLearn" type="button">🦉 この問題をくわしく教わる</button>');
    wrap.appendChild(help);
    help.addEventListener('click',()=>{
      const mob=currentMob(run);mob.key=q._key;
      run.aid={key:q._key,step:'read',easyKey:null,misses:0,reads:0,revive:false};run.phase='aid';
      save();renderDungeon();
    });
  }
  // 正誤の集計（updateQStat）が済んだあとなので、ここでクリアと称号を判定できる。
  const sid=q._key.split('-')[0];
  if(state.cur.answer.correct && syncStageClear(sid))toast('🎉「'+QUESTIONS[sid].title+'」の問題を全部突破！ ステージクリア！');
  evalTitle();save();
}
export function dungeonQuestionLabels(){
  const aid=dungeonSave().run?.phase==='aid';
  return aid?{back:'ホームで休む（続きは保存）',sage:'🦉 もう一度、考え方を読む'}:{back:'迷宮の地図へ',sage:'🦉 わからない・賢者に教わる（ダメージなし）'};
}
export function askDungeonSage(q: ActiveQuestion){
  const {run}=dungeonSave(), sid=q._key.split('-')[0];
  if(run.phase==='aid'){run.aid.step='read';run.aid.reads=0;save();renderDungeon();return;}
  updateQStat(q._key,false);markStageStudied(sid);recordStudyAnswer(false,QUESTIONS[sid].subject,'dungeon');
  askSage(run,q._key);
  save();renderDungeon();
}
export function retreatDungeon(){
  const {run}=dungeonSave();
  if(run.phase==='battle')leaveBattle(run);
  // 賢者の書庫は理解できるまで続く。休むときはホームへ（続きは保存されている）。
  else if(run.phase==='aid'){save();window.location.hash='#home';return;}
  save();renderDungeon();
}

/* ---------- 賢者の書庫（学習の補助） ---------- */
export function answerText(q: ActiveQuestion){
  if(q.type==='maru')return q.a?'○':'×';
  if(q.type==='yon'||q.type==='ana')return q.choices[q.a];
  if(q.type==='suji')return q.a.join(' または ');
  if(q.type==='fill')return q.blanks.map((label,index)=>label+'＝'+q.a[index]).join('、');
  if(q.type==='kumi')return q.pairs.map(pair=>pair.l+' → '+pair.r).join('、');
  if(q.type==='junban')return q.a.map(index=>q.steps[index]).join(' → ');
  return q.items.slice().sort((a,b)=>a.year-b.year).map(item=>item.t+'（'+item.year+'年）').join(' → ');
}
/* 問題文・解説は教材データの表記に従う（数式は MathML、図は通常の問題画面と同じもの）。 */
export function questionText(q: ActiveQuestion,value: string){
  return q.plainText?escapeHtml(value):isVisualMath(q._key)||q.strictNumeric?mathText(value):value;
}
export function pointsHtml(q: ActiveQuestion){
  return q.exp.split('。').map(line=>line.trim()).filter(Boolean).map(line=>`<li>${questionText(q,line)}。</li>`).join('');
}
export function renderAid(run: Run){
  const aid=run.aid, q=questionFromKey(aid.key);
  if(!q){run.aid=null;run.phase=currentMob(run)?'battle':'map';if(run.hp<=0)run.hp=Math.ceil(run.maxHp/2);save();renderDungeon();return;}
  if(aid.step==='easy' && questionFromKey(aid.easyKey)){openQuestion(aid.easyKey,'賢者の書庫',aid.misses?2:3);return;}
  if(aid.step!=='read'){openQuestion(aid.key,'賢者の書庫',aid.reads>1?2:0);return;}
  const stage=QUESTIONS[aid.key.split('-')[0]], lesson=hasLesson(stage);
  const related=lesson?[]:relatedKeys(aid.key).map(questionFromKey);
  openScreen(`<div class="dungeonScreen dgAid"><div class="card">
    <div class="dgAidHead"><span aria-hidden="true">🦉</span><div><b>賢者の書庫</b><small>ステップ1：考え方を整理しよう　（ここではダメージなし）</small></div></div>
    <p class="dgSage">${aid.revive?'倒れてもだいじょうぶ。この問題がわかれば、また立ち上がれるよ。':aid.reads?'一度で覚えなくていいよ。どこで迷ったかを思い出しながら、もう一度読んでみよう。':'つまずいたところは、のびるところ。順番に見ていこう。'}</p>
    <section class="dgPoint"><h2>つまずいた問題</h2><div class="qtext">${questionText(q,q.q)}</div>${mathVisual(q._key)}${bioDiagram(q.diagram)}${mathADiagram(q.maDiagram)}${trigDiagram(q.trig)}
      <h2>考え方</h2>${q.hint?`<p>💡 ${escapeHtml(q.hint)}</p>`:''}<ol>${pointsHtml(q)}</ol>${mathVisual(q._key,true)}${q.studyDiagram?bioDiagram(q.studyDiagram):''}${q.supportGraph?graphSvg(q.supportGraph):''}
      <p class="dgAnswer">こたえ：<b>${questionText(q,answerText(q))}</b></p></section>
    ${lesson?`<section class="dgPoint"><h2>この単元のきほん</h2>${lessonCardsHtml(stage.lesson,{math:!!stage.lessonMath})}</section>`:''}
    ${related.length?`<section class="dgPoint"><h2>いっしょに押さえると分かりやすいこと</h2>${related.map(item=>`<details open><summary>${questionText(item,item.q)}</summary><p><b>${questionText(item,answerText(item))}</b></p><p>${questionText(item,item.exp)}</p></details>`).join('')}</section>`:''}
    <button class="btn" id="aidNext" type="button">${aid.reads?'もとの問題に挑戦する →':'読んだ！ 似た問題で確かめる →'}</button>
  </div></div>`);
  if(lesson)mountLessonActivities(app(),stage.lesson);
  document.getElementById('aidNext')?.addEventListener('click',()=>{finishReading(run,easierKey(aid.key,related.map(item=>item._key)) || easierKey(aid.key));save();renderDungeon();});
  window.scrollTo?.(0,0);
}
export function renderTablet(run: Run){
  const theme=run.map.theme, stage=QUESTIONS[theme.sid];
  if(!hasLesson(stage)){finishTablet(run);save();renderMap(run);return;}
  openScreen(`<div class="dungeonScreen dgAid"><div class="card">
    <div class="dgAidHead"><span aria-hidden="true">📜</span><div><b>古い石板</b><small>この階の敵を知るための手がかりだ</small></div></div>
    <h1>${escapeHtml(theme.title)}</h1>${lessonCardsHtml(stage.lesson,{math:!!stage.lessonMath})}
    <button class="btn" id="tabletDone" type="button">読んだ！ 冒険に戻る（灯り+30・かけら+3）</button></div></div>`);
  mountLessonActivities(app(),stage.lesson);
  document.getElementById('tabletDone')?.addEventListener('click',()=>{markLessonSeen(theme.sid);finishTablet(run);save();renderDungeon();});
  window.scrollTo?.(0,0);
}

/* ---------- 強化の3択 ---------- */
export function renderBoons(run: Run){
  openScreen(`<div class="dungeonScreen dgCenter"><div class="dgBoonHead"><h1>${run.map.kills?floorName(run.floor)+'を突破！':'出発の準備'}</h1>
    <p>強化を1つ選ぼう${run.boonQueue>1?`（あと${run.boonQueue}回）`:''}。この冒険のあいだ続くよ。</p></div>
    <div class="dgBoons">${run.boonChoices.map(id=>`<button type="button" data-boon="${id}"><span aria-hidden="true">${BOONS[id].icon}</span><b>${BOONS[id].name}</b><small>${BOONS[id].desc}</small></button>`).join('')}</div>
    <div class="dgMeters">${metersHtml(run)}</div></div>`);
  document.querySelectorAll<HTMLElement>('[data-boon]').forEach(button=>button.addEventListener('click',()=>{
    const ready=takeBoon(run,button.dataset.boon,Math.random);
    if(ready){
      // 出発前の強化なら同じ階へ、階段を降りたあとなら次の階へ。
      if(run.map.kills){
        const floor=run.floor+1, theme=pickTheme(Math.random,run.map.theme.sid);
        enterFloor(run,floor,theme,Math.random,floorOptions(run,theme,floor));
      }else run.phase='map';
    }
    save();renderDungeon();
  }));
  window.scrollTo?.(0,0);
}

/* ---------- 力つきたとき ---------- */
export function renderFallen(run: Run){
  const stats=run.stats;
  const missed=Object.keys(run.miss).map(questionFromKey).filter(Boolean).slice(-5);
  openScreen(`<div class="dungeonScreen dgCenter"><div class="card center">
    <div class="bossResult">🌙</div><h1>${floorName(run.floor)}で力つきた…</h1>
    <p>でも、学んだことは消えない。集めたかけらは全部持ち帰れるよ。</p>
    <dl class="dgStats big"><div><dt>解いた問題</dt><dd>${stats.answered}</dd></div><div><dt>正解</dt><dd>${stats.correct}</dd></div><div><dt>理解の証</dt><dd>${stats.understood}</dd></div><div><dt>かけら</dt><dd>+${stats.shards}</dd></div></dl>
    ${missed.length?`<section class="dgPoint"><h2>次に勝つための見直し</h2>${missed.map(q=>`<details><summary>${questionText(q,q.q)}</summary><p>こたえ：<b>${questionText(q,answerText(q))}</b></p><p>${questionText(q,q.exp)}</p></details>`).join('')}</section>`:''}
    <button class="btn" id="fallenCamp" type="button">🏕️ 拠点に戻って強くなる</button></div></div>`);
  document.getElementById('fallenCamp')?.addEventListener('click',()=>finishRun(run,'defeat'));
  window.scrollTo?.(0,0);
}

/* ---------- 拠点 ---------- */
export function chestReady(today=todayStr()){
  return dungeonSave().meta.chestDate!==today && getStudyDay(today).answered>=normalizeDailyGoal(state.settings?.dailyGoal);
}
export function chestReward(){return 10+Math.min(10,state.streak)*2;}
export function helpHtml(){
  return `<ul><li>行きたい場所をタップすると歩くよ。敵にふれると戦闘だ。</li><li><b>正解がこうげき</b>。3問続けて正解するとダメージアップ。</li>
    <li>歩くと🏮灯りがへる。<b>正解すると灯りがともる</b>よ。0になると体力がへる。</li><li>敵をたおして🔒封印をとくと、次の階へ進める。</li>
    <li>わからない時は🦉賢者へ。ダメージなしで教わって、理解できたら先へ進めるよ。</li><li>5階ごとのボスをたおすと、次からその先を出発点にできる。</li></ul>`;
}
export function renderDungeonCamp(){
  const {meta,run}=dungeonSave(), today=todayStr(), live=run && run.phase!=='dead';
  if(run?.phase==='dead'){renderFallen(run);return;}
  const goal=normalizeDailyGoal(state.settings?.dailyGoal), answered=getStudyDay(today).answered, opened=meta.chestDate===today;
  const next=meta.checkpoint+1, nextBoss=(Math.floor(meta.checkpoint/5)+1)*5;
  openScreen(`<div class="dungeonScreen dgCamp">
    <nav class="quizBreadcrumb" aria-label="現在地"><a href="#home">ホーム</a><span>› 🏕️ 拠点</span></nav>
    <header class="dgHead"><div><h1>探究の迷宮</h1><span>最高記録 ${meta.best?floorName(meta.best)+'突破':'これから'}　｜　次のボス ${floorName(nextBoss)}</span></div><p class="dgPurse">💎 <b>${meta.shards}</b> かけら</p></header>
    ${examNoticeHtml(today)}
    <button class="btn dgGo" id="campGo" type="button">${live?floorName(run.floor)+'のつづきへ':floorName(next)+'から冒険に出る'}</button>
    ${!live&&meta.checkpoint?'<button class="fallbackLink" id="campFirst" type="button">地下1階から始める</button>':''}
    <section class="card dgChest"><span aria-hidden="true">${opened?'📭':'🎁'}</span><div><b>今日の宝箱</b><small>${opened?'今日はもう開けたよ。また明日！':`今日 ${Math.min(answered,goal)}/${goal}問　${chestReady(today)?'開けられるよ！':'どの教材でも、解いた分がたまるよ。'}`}　｜　🔥 ${state.streak}日連続</small></div>
      <button class="btn small" id="campChest" type="button"${chestReady(today)?'':' disabled'}>開ける（💎${chestReward()}）</button></section>
    <section class="card"><h2>ずっと残る強化</h2><p class="muted">かけらは、問題に正解すると手に入るよ。</p><div class="dgUpgrades">${(Object.keys(UPGRADES) as (keyof typeof UPGRADES)[]).map(id=>{
      const item=UPGRADES[id], max=meta[id]>=UPGRADE_MAX, cost=upgradeCost(meta,id);
      return `<button type="button" data-upgrade="${id}"${max||meta.shards<cost?' disabled':''}><span aria-hidden="true">${item.icon}</span><b>${item.name}<small>Lv.${meta[id]}</small></b><small>${item.desc}</small><em>${max?'最大':'💎 '+cost}</em></button>`;
    }).join('')}</div></section>
    <details class="card dgHelp"><summary>あそび方</summary>${helpHtml()}</details>
    ${testDateHtml(today)}
  </div>`,'#/dungeon/camp');
  document.getElementById('campGo')?.addEventListener('click',()=>enterDungeon());
  document.getElementById('campFirst')?.addEventListener('click',()=>startRun(1));
  document.getElementById('campChest')?.addEventListener('click',()=>{
    if(!chestReady())return;
    const reward=chestReward();meta.shards+=reward;meta.chestDate=todayStr();save();
    toast('🎁 かけらを'+reward+'こ手に入れた！');renderDungeonCamp();
  });
  document.querySelectorAll<HTMLElement>('[data-upgrade]').forEach(button=>button.addEventListener('click',()=>{
    if(buyUpgrade(meta,button.dataset.upgrade as keyof typeof UPGRADES)){save();toast('強くなった！ 次の冒険から効くよ。');renderDungeonCamp();}
  }));
  bindTestDates();
}
/* 試験日の入力（任意）。日付なしで登録されたテスト対策に使う。入れなくても迷宮は遊べる。 */
export function testDateHtml(today=todayStr()){
  const items=testPrepCategories(today).filter(item=>item.evergreen || state.testDates?.[testDateId(item)]>=today);
  if(!items.length)return '';
  const set=items.filter(item=>!item.evergreen);
  return `<details class="card dgDates"${set.length?' open':''}><summary>📅 テストの日を入れる（入れなくてもOK）</summary>
    <p class="muted">テストの7日前になると、迷宮の問題が自動でその範囲だけになるよ。</p>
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
