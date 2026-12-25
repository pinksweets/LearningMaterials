/* tests/carry.test.js — 記録のひっこし（ブラウザ ⇄ ホーム画面版・べつの端末）の検証 */
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { hasStudied, mergeSaves, packSave, unpackSave } from '../_site/js/carry.js';
import { DEFAULT_SETTINGS, SAVE_KEY, load, readSave, save, starCount, state } from '../_site/js/state.js';
import { NAV, todayStr } from '../_site/js/utils.js';
import { REPORTING, configureReporting, reportConfig } from '../_site/js/reporting.js';
import { carrySettingsHtml, carryTipHtml, carryWelcomeHtml, takeCarry } from '../_site/js/views/carry.js';
import { renderHome } from '../_site/js/views/home.js';
import { installScreen } from './helpers/screen.js';

const realNavigator=Object.getOwnPropertyDescriptor(globalThis,'navigator');
/* standalone＝iPad・iPhone だけにある値。true はホーム画面から、false はブラウザ、undefined はほかの端末。 */
function device(standalone){Object.defineProperty(globalThis,'navigator',{value:standalone===undefined?{}:{standalone},configurable:true});}
function blank(){
  installScreen();NAV.current='';NAV.restoring=false;NAV.scroll={};
  Object.assign(state,{cur:null,resumeSession:null,title:'',totalScore:0,streak:0,lastStudyDate:'',qStats:{},studyLog:{},leapDailySessions:{},lessonSeen:{},stageLastAt:{},
    stageCleared:{},stageBest:{},bossCleared:{},badges:new Set(),cards:new Set(),studyMaterials:{},subjectGroupCollapsed:{},testDates:{},wordTests:[],dungeon:null,daily:null,wins:[],
    settings:{...DEFAULT_SETTINGS,sound:false,music:0,englishSpeech:false}});
}
const stat=(seen,correct=seen,box=1)=>({seen,correct,box,due:'2026-12-26'});
const day=(answered,correct=answered)=>({answered,correct,subjects:{},modes:{}});

beforeEach(()=>{blank();REPORTING.busy=true;REPORTING.error='';});
afterEach(()=>{Object.defineProperty(globalThis,'navigator',realNavigator);});

test('記録を文字にして、そのまま元にもどせる。前後の文字や改行が入っても読める',()=>{
  const data={qStats:{'m1s1-0':stat(3)},studyLog:{'2026-12-25':{answered:3,correct:2,subjects:{'📐 数学Ⅰ':3}}},title:'学びの見習い',note:'あ'.repeat(20000)};
  const text=packSave(data,{learner:'S001',enabled:true});
  assert.match(text,/^gakushu-quest-1:[A-Za-z0-9+/]+=*$/,'コピーしても形がくずれない文字だけにする');
  assert.deepEqual(unpackSave(text),{save:data,report:{learner:'S001',enabled:true}});
  const mail='これが記録です。\n'+text.match(/.{1,76}/g).join('\r\n')+'\n';
  assert.deepEqual(unpackSave(mail).save,data);
  assert.equal(unpackSave(packSave(data)).report,null);
});

test('記録ではない文字・途中で切れた文字は受け取らず、いまの記録を変えない',()=>{
  state.studyLog={[todayStr()]:day(2)};save();
  const before=localStorage.getItem(SAVE_KEY), text=packSave({qStats:{},studyLog:{}});
  for(const bad of ['','こんにちは','gakushu-quest-1:','gakushu-quest-1:!!!!',text.slice(0,30),packSave({studyLog:{}}),packSave({qStats:[],studyLog:{}}),'https://example.com/'])
    assert.equal(takeCarry(bad),false,bad);
  assert.equal(localStorage.getItem(SAVE_KEY),before);
  assert.equal(starCount(),1);
});

test('まだ何もしていない端末には、持ってきた記録がそのまま入る',()=>{
  state.studyLog={'2026-12-20':day(3),'2026-12-22':day(3,1)};
  state.qStats={'m1s1-0':stat(2),'e1s1-3':stat(1,0,0)};
  state.wins=[{key:'m1s1-0',at:'2026-12-22',from:'2026-12-20'}];
  state.badges=new Set(['7日ぶんの星']);state.settings={...state.settings,dailyGoal:5};state.totalScore=70;
  configureReporting('QUEST-01',true);
  const {learner,enabled}=reportConfig(), text=packSave(readSave(),{learner,enabled});
  blank();
  assert.equal(starCount(),0);
  assert.equal(takeCarry(text),true);
  assert.equal(starCount(),2);
  assert.deepEqual(Object.keys(state.qStats),['m1s1-0','e1s1-3']);
  assert.equal(state.wins.length,1);assert.ok(state.badges.has('7日ぶんの星'));
  assert.deepEqual([state.totalScore,state.settings.dailyGoal],[70,5]);
  assert.deepEqual([reportConfig().learner,reportConfig().enabled],['QUEST-01',true],'学習者コードも引きつぐ');
  // 開きなおしても残っている。
  Object.assign(state,{qStats:{},studyLog:{},wins:[]});load();
  assert.equal(starCount(),2);
  renderHome();
});

test('両方の端末で勉強していたら、どちらの記録も消えない',()=>{
  const mine={qStats:{'m1s1-0':stat(5),'m1s1-1':stat(1)},studyLog:{'2026-12-24':day(3),'2026-12-25':day(1)},stageCleared:{m1s1:true},stageBest:{m1s1:70},stageLastAt:{m1s1:5},
    badges:['a'],cards:['c1'],wins:[{key:'m1s1-0',at:'2026-12-24',from:''}],settings:{sound:false},testDates:{x:'2027-01-10'},totalScore:50,lastStudyDate:'2026-12-25',streak:2,
    daily:{date:'2026-12-25'},dungeon:{meta:{runs:1}},contentRev:1,settingsRev:1,wordTests:[{from:1,to:5,date:'2027-01-08'}]};
  const other={qStats:{'m1s1-0':stat(2),'e1s1-0':stat(4)},studyLog:{'2026-12-10':day(3),'2026-12-25':day(6)},stageCleared:{m1s1:false,e1s1:true},stageBest:{m1s1:90},stageLastAt:{m1s1:9},
    badges:['b','a'],cards:[],wins:[{key:'e1s1-0',at:'2026-12-12',from:''},{key:'m1s1-0',at:'2026-12-11',from:'2026-12-10'}],settings:{sound:true},testDates:{x:'2027-02-01',y:'2027-01-20'},totalScore:80,lastStudyDate:'2026-12-20',streak:9,
    daily:{date:'2026-12-20'},dungeon:{meta:{runs:7}},wordTests:[{from:1,to:5,date:'2027-01-08'},{from:6,to:9,date:'2027-01-15'}]};
  const all=mergeSaves(mine,other);
  assert.deepEqual(Object.fromEntries(Object.entries(all.qStats).map(([key,value])=>[key,value.seen])),{'m1s1-0':5,'m1s1-1':1,'e1s1-0':4},'多く解いたほう');
  assert.deepEqual(Object.fromEntries(Object.entries(all.studyLog).map(([key,value])=>[key,value.answered])),{'2026-12-24':3,'2026-12-25':6,'2026-12-10':3});
  assert.deepEqual([all.stageCleared,all.stageBest,all.stageLastAt],[{m1s1:true,e1s1:true},{m1s1:90},{m1s1:9}]);
  assert.deepEqual(all.wins.map(win=>[win.key,win.at]),[['m1s1-0','2026-12-11'],['e1s1-0','2026-12-12']]);
  assert.deepEqual([all.badges,all.cards,all.totalScore],[['a','b'],['c1'],80]);
  assert.deepEqual([all.settings,all.testDates,all.wordTests.length],[{sound:false},{x:'2027-01-10',y:'2027-01-20'},2],'設定と日付は、いま使っている端末のまま');
  assert.deepEqual([all.daily.date,all.dungeon.meta.runs,all.lastStudyDate,all.streak],['2026-12-25',7,'2026-12-25',2]);
  assert.deepEqual([all.contentRev,all.settingsRev],[0,1],'前の版の記録がまざったら、単元の引きつぎだけをもう一度通す。設定は、いまの端末のまま');
  // 同じ記録を2回貼りつけても、増えない。
  assert.deepEqual(mergeSaves(all,other),{...all,title:''});
  assert.equal(hasStudied({}),false);assert.equal(hasStudied({leapDailySessions:{'2026-12-25':1}}),true);
});

test('もう勉強している端末に貼りつけても、その端末の学習者コードは変わらない',()=>{
  state.studyLog={'2026-12-01':day(3)};configureReporting('OLD-1',true);
  const text=packSave(readSave(),{learner:'OLD-1',enabled:true});
  blank();configureReporting('NEW-1',false);state.studyLog={'2026-12-25':day(1)};
  assert.equal(takeCarry(text),true);
  assert.equal(starCount(),2);
  assert.deepEqual([reportConfig().learner,reportConfig().enabled],['NEW-1',false]);
});

test('案内は、記録が消されることのある iPad・iPhone のブラウザで、星が1つ以上あるときだけ出す',()=>{
  const stars=n=>{state.studyLog=Object.fromEntries(Array.from({length:n},(_,i)=>['2026-12-'+String(i+1).padStart(2,'0'),day(1)]));};
  device(undefined);stars(3);
  assert.equal(carryTipHtml()+carryWelcomeHtml(),'');
  device(false);
  assert.match(carryTipHtml(),/<details class="carryTip" open>[\s\S]*ホーム画面に追加/,'最初の星座ができた日だけ、開いて見せる');
  stars(4);assert.match(carryTipHtml(),/<details class="carryTip">/);
  stars(0);assert.equal(carryTipHtml(),'');
  device(true);
  assert.match(carryWelcomeHtml(),/コピーした記録を貼りつける/);
  stars(1);assert.equal(carryTipHtml()+carryWelcomeHtml(),'','ホーム画面版で始めていれば、何も出さない');
  assert.match(carrySettingsHtml(),/いまの記録をコピー[\s\S]*コピーした記録を貼りつける/);
});
