import { migrateMergedSave } from './stage-merge.js';
import { STAGE_ORDER, QUESTIONS, REPLACED_UNITS, totalQuestionCount, isWordTestStage, CARD_BY_ID, MATH1_ZERO_SUBJECT, displaySubjectForStage, displayStagesOfSubject, studyUnitById } from "./content.js";
import { todayStr, addDays, toast } from "./utils.js";
import { snapshotSession, restoreSession } from './session.js';
import { normalizeWordTests, syncWordTests, wordTestSources } from './word-tests.js';
import type { WordTest } from './word-tests.js';
import type { ActiveQuestion, MaterialStatus, QuestionStats, Session, StudyDay, Win } from './types.js';
import type { SessionSnapshot } from './session.js';

const LEAP_BASIC_SUBJECT="📘 LEAP Basic 必携英単語";

/* ============================================================
   ゲーム状態
============================================================ */
export const state = {
  totalScore:0,
  stageCleared:{} as Record<string, boolean>,
  stageBest:{} as Record<string, number>,
  badges:new Set<string>(),
  wrongPool:[],          // （旧・未使用）復習はSRSに一本化
  qStats:{} as Record<string, QuestionStats>, // "s1-0":{seen,correct,box,due}  1問ごとの成績＋間隔反復
  streak:0,              // 連続学習日数（旧・表示には使わない。続けた日は starCount で数える）
  lastStudyDate:"",      // "YYYY-MM-DD"
  studyLog:{} as Record<string, StudyDay>, // "YYYY-MM-DD":{answered,correct,subjects:{},modes:{}}
  leapDailySessions:{} as Record<string, number>, // "YYYY-MM-DD": 完了したLEAP高速周回セッション数
  cards:new Set<string>(), // 解放済み図鑑カードID
  title:"",              // 現在の称号
  settings:{timeAttack:false, inputMode:false, sound:true, music:2, englishSpeech:true, bgmUrl:"", dailyGoal:3}, // 追加機能：眠気対策の設定
  bossCleared:{} as Record<string, boolean>, // "s1":true など、ボス撃破済みステージ
  subjectGroupCollapsed:{} as Record<string, boolean>, // "教科\u001fグループ":true
  studyMaterials:{} as Record<string, Exclude<MaterialStatus, 'available'>>,
  lessonSeen:{} as Record<string, boolean>, // レッスンを最後まで読んだ単元（まなぶ→とく）
  stageLastAt:{} as Record<string, number>, // 最後に回答した時刻（ホームの「つづき」の並び順）
  dungeon:null as unknown, // 探究の迷宮（ローグライク）。形の検証は js/dungeon.ts の normalizeDungeon
  daily:null as unknown, // 今日の3問。形の検証は js/daily.ts の normalizeDaily
  wins:[] as Win[], // 前の日までにまちがえていて、あとでできるようになった問題（古い順）
  testDates:{} as Record<string, string>, // 日付のないテスト対策に、あとから入れた試験日（任意）
  wordTests:[] as WordTest[], // この端末で入れた、英単語の小テストの範囲と日付（任意）
  // 現在のプレイ
  cur:null as Session | null,
  resumeSession:null as SessionSnapshot | null
};
syncWordTests([]);
STAGE_ORDER.forEach(sid=>{ state.stageCleared[sid]=false; state.stageBest[sid]=0; });
export const DAILY_GOAL_OPTIONS=[3,5,10,20];
export const DEFAULT_SETTINGS={timeAttack:false, inputMode:false, sound:true, music:2, englishSpeech:true, bgmUrl:"", dailyGoal:3};

/* 称号（累積マスター数で昇格。下がらない成長指標）
   最上位の「学習マスター」は、全問題数に応じて動的に決まる（定数固定にしない）。
   追加機能（数学統合）：教科中立の名称に変更（歴史・数学どちらでも通用する称号）。 */
export const TITLES = [
  {name:"学びの見習い",   need:0},
  {name:"知の探究者",     need:40},
  {name:"賢者の卵",       need:100},
  {name:"学習マスター",   need:totalQuestionCount()}
];

/* ---------- 保存／読込（localStorage・Setは配列化して往復） ---------- */
export const SAVE_KEY='rekishi-quest-v1';
/* 既存の章に単元を足した版の番号と、足した章。次に足すときは番号を上げ、章を入れかえる。 */
const CONTENT_REV=1, GROWN_UNITS=['math1:expressions','math1:logic','math1:quadratics','math1:trigonometry'];
/* 設定の初期値を変えた版の番号（1日の目安を10問から3問に、タイムアタックをONからOFFに）。 */
const SETTINGS_REV=1, OLD_DEFAULT_GOAL=10;
/* できるようになった問題は、新しいものからこの数まで残す。 */
const WINS_MAX=1000;
export function save(){
  try{
    if(state.cur?.mode==='practice'){
      try{if(typeof sessionStorage!=='undefined')sessionStorage.setItem('learning-quest-shared-practice',JSON.stringify(snapshotSession(state.cur)));}catch{/* Keep saving long-term learning progress when tab storage is full. */}
    }else if(state.cur?.mode==='dungeon'){
      // 迷宮の1問は state.dungeon 側で管理し、通常学習の途中経過を上書きしない。
    }else if(state.cur?.mode==='daily'){
      // 今日の3問は state.daily 側に残す。終わったあとの「もう一度」は練習なので残さない。
      if(state.daily && !state.cur.drill)(state.daily as { session: SessionSnapshot | null }).session=snapshotSession(state.cur);
    }else if(!state.cur || Array.isArray(state.cur.list))state.resumeSession=snapshotSession(state.cur);
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      totalScore:state.totalScore,
      stageCleared:state.stageCleared,
      stageBest:state.stageBest,
      badges:[...state.badges],
      qStats:state.qStats,
      streak:state.streak,
      lastStudyDate:state.lastStudyDate,
      studyLog:state.studyLog,
      leapDailySessions:state.leapDailySessions,
      cards:[...state.cards],
      title:state.title,
      settings:state.settings,
      bossCleared:state.bossCleared,
      subjectGroupCollapsed:state.subjectGroupCollapsed,
      studyMaterials:state.studyMaterials,
      lessonSeen:state.lessonSeen,
      stageLastAt:state.stageLastAt,
      dungeon:state.dungeon,
      daily:state.daily,
      wins:state.wins,
      testDates:state.testDates,
      wordTests:state.wordTests,
      contentRev:CONTENT_REV,
      settingsRev:SETTINGS_REV,
      currentSession:state.resumeSession
    }));
  }catch(e){/* 保存できなくても学習は続けられるので握りつぶす */}
}
export function load(){
  try{
    const raw=localStorage.getItem(SAVE_KEY);
    if(!raw)return;                 // 旧データ無し＝初期stateのまま
    const d=migrateMergedSave(JSON.parse(raw));
    if(!d||typeof d!=='object')return;
    // 途中の問題や記録を読む前に、小テストの範囲を単元として用意する。
    state.wordTests=normalizeWordTests(d.wordTests);
    syncWordTests(state.wordTests);
    state.cur=restoreSession(d.currentSession);
    trimReview(state.cur);
    state.resumeSession=snapshotSession(state.cur);
    if(typeof d.totalScore==='number')state.totalScore=d.totalScore;
    if(d.stageCleared)Object.assign(state.stageCleared,d.stageCleared);
    if(d.stageBest)Object.assign(state.stageBest,d.stageBest);
    state.badges=new Set(d.badges||[]);
    state.qStats=d.qStats||{};
    state.streak=d.streak||0;
    state.lastStudyDate=d.lastStudyDate||"";
    state.studyLog=normalizeStudyLog(d.studyLog);
    state.leapDailySessions=normalizeLeapDailySessions(d.leapDailySessions);
    state.cards=new Set(d.cards||[]);
    state.title=d.title||"";
    // 追加機能：settingsは旧データ（無し）でも壊れないようデフォルトとマージ
    state.settings=Object.assign({},DEFAULT_SETTINGS,(d.settings&&typeof d.settings==='object')?d.settings:{});
    // 迷宮のBGMができる前から音を切っていた人には、BGMも鳴らさない。
    if(d.settings?.sound===false && d.settings.music===undefined)state.settings.music=0;
    state.settings.dailyGoal=normalizeDailyGoal(state.settings.dailyGoal);
    // 前の版の初期値のままだった設定は、新しい初期値にそろえる（1回だけ）。そのあとで選んだものは変えない。
    if(!(d.settingsRev>=SETTINGS_REV)){
      if(state.settings.dailyGoal===OLD_DEFAULT_GOAL)state.settings.dailyGoal=DEFAULT_SETTINGS.dailyGoal;
      state.settings.timeAttack=DEFAULT_SETTINGS.timeAttack;
    }
    state.bossCleared=(d.bossCleared&&typeof d.bossCleared==='object')?d.bossCleared:{};
    state.subjectGroupCollapsed=(d.subjectGroupCollapsed&&typeof d.subjectGroupCollapsed==='object')?d.subjectGroupCollapsed:{};
    // 学習中にしていた数学Aの単元は、置きかえた単元に引きつぐ。中身は新しいので、完了の指定は引きつがない。
    const materials: Record<string, unknown>={...(d.studyMaterials&&typeof d.studyMaterials==='object'?d.studyMaterials:{})};
    Object.entries(REPLACED_UNITS).forEach(([from,to])=>{if(materials[from]==='studying')materials[to]??='studying';});
    state.studyMaterials=normalizeStudyMaterials(materials);
    // 「学習完了」にしたあとで単元を足した章は、新しい単元が隠れないように開き直す（1回だけ）。
    if(!(d.contentRev>=CONTENT_REV))GROWN_UNITS.forEach(id=>{if(state.studyMaterials[id]==='completed')delete state.studyMaterials[id];});
    state.lessonSeen=(d.lessonSeen&&typeof d.lessonSeen==='object')?d.lessonSeen:{}; // 旧データ（フィールド欠落）は未読扱い
    state.dungeon=d.dungeon||null;
    state.daily=d.daily||null;
    // 旧データ（フィールド欠落）は、まちがえたことがあって最後は正解している問題を引き継ぐ。
    state.wins=d.wins===undefined?deriveWins(state.qStats):normalizeWins(d.wins);
    state.testDates=normalizeTestDates(d.testDates);
    // 旧データ（フィールド欠落）は、回答履歴の復習日から「最後に学習した日」を推定して引き継ぐ。
    state.stageLastAt=d.stageLastAt===undefined?deriveStageLastAt(state.qStats):normalizeStageLastAt(d.stageLastAt);
  }catch(e){/* 壊れたデータ・別バージョンは初期stateで開始 */}
  dropEndedWordTests();
  cleanupStaleQStats();  // 追加機能（数学カテゴリ細分化）：存在しない単元IDのqStatsキーが習熟度/称号を汚染しないよう掃除
}

/* 記録のひっこし（js/carry.ts）。保存してある記録をそのまま渡す・受け取った記録に入れかえて読みこむ。 */
export function readSave(): Record<string, unknown> | null {
  save();
  try{return JSON.parse(localStorage.getItem(SAVE_KEY));}catch{return null;}
}
export function adoptSave(data: Record<string, unknown>){
  try{localStorage.setItem(SAVE_KEY,JSON.stringify(data));}catch{return false;}
  load();save();
  return true;
}

/* 終わった（取り消した）小テストの単元の記録を消す。正誤は updateQStat が元の LEAP の問題にも残している。 */
function dropEndedWordTests(){
  const ended=(sid: string)=>isWordTestStage(sid) && !QUESTIONS[sid];
  [state.stageCleared,state.stageBest,state.stageLastAt,state.bossCleared].forEach(map=>Object.keys(map).filter(ended).forEach(sid=>{delete map[sid];}));
  if(state.cur?.list?.some(q=>ended(q._key.split('-')[0])))state.cur=null;
  if(state.resumeSession && !restoreSession(state.resumeSession))state.resumeSession=null;
}
export function setWordTests(tests: WordTest[]){
  state.wordTests=normalizeWordTests(tests);
  syncWordTests(state.wordTests);
  dropEndedWordTests();
  cleanupStaleQStats();
  save();
}
/* アプリを開いたまま日付が変わったとき、終わった小テストを片づける。 */
export function refreshWordTests(today=todayStr()){
  if(STAGE_ORDER.some(sid=>isWordTestStage(sid) && QUESTIONS[sid].exam.date<today))setWordTests(state.wordTests);
}

export function normalizeTestDates(raw: unknown){
  const out: Record<string, string>={};
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return out;
  Object.entries(raw).forEach(([id,date])=>{if(typeof date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(date))out[id]=date;});
  return out;
}

/* ---------- ステージごとの最終学習時刻（ホームの「すぐ始める」「つづき」の並び順） ---------- */
export function normalizeStageLastAt(raw: unknown){
  const out: Record<string, number>={};
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return out;
  Object.entries(raw).forEach(([sid,at])=>{
    if(QUESTIONS[sid]&&typeof at==='number'&&Number.isFinite(at)&&at>0)out[sid]=Math.floor(at);
  });
  return out;
}
/* 旧セーブには時刻が無い。Leitner の due（＝最後に回答した日＋間隔）から、最後に回答した日を逆算する。 */
export function deriveStageLastAt(qStats: Record<string, QuestionStats>){
  const out: Record<string, number>={};
  if(!qStats||typeof qStats!=='object')return out;
  Object.entries(qStats).forEach(([key,st])=>{
    const sid=key.split('-')[0];
    if(!QUESTIONS[sid]||!st||!/^\d{4}-\d{2}-\d{2}$/.test(st.due)||!(st.seen>0))return;
    const box=Number.isInteger(st.box)&&st.box>=0&&st.box<SRS_INTERVAL.length?st.box:0;
    const [y,m,d]=addDays(st.due,-SRS_INTERVAL[box]).split('-').map(Number);
    const at=Math.min(Date.now(),new Date(y,m-1,d,12).getTime());
    if(at>(out[sid]||0))out[sid]=at;
  });
  return out;
}
export function markStageStudied(sid,now=Date.now()){
  if(!QUESTIONS[sid])return;
  if(!state.stageLastAt||typeof state.stageLastAt!=='object')state.stageLastAt={};
  state.stageLastAt[sid]=now;
}
export function stageLastStudied(sid){
  const at=state.stageLastAt&&state.stageLastAt[sid];
  return Number.isFinite(at)&&at>0?at:0;
}

/* ---------- 日別学習ログ（草グラフ・今日の目標・週間ふりかえり） ---------- */
export function normalizeDailyGoal(value){
  const n=Number(value);
  return DAILY_GOAL_OPTIONS.includes(n)?n:DEFAULT_SETTINGS.dailyGoal;
}
export function emptyStudyDay(): StudyDay {
  return {answered:0, correct:0, subjects:{}, modes:{}};
}
function normalizeCount(value){
  const n=Number(value);
  return Number.isFinite(n)&&n>0 ? Math.floor(n) : 0;
}
function normalizeCountMap(raw: Record<string, unknown>){
  const out: Record<string, number>={};
  if(!raw||typeof raw!=='object')return out;
  Object.keys(raw).forEach(key=>{
    const n=normalizeCount(raw[key]);
    if(n>0)out[key]=n;
  });
  return out;
}
function normalizeStudyDay(raw: Partial<Record<keyof StudyDay, unknown>>): StudyDay {
  if(!raw||typeof raw!=='object')return emptyStudyDay();
  const answered=normalizeCount(raw.answered);
  const correct=Math.min(answered,normalizeCount(raw.correct));
  return {
    answered,
    correct,
    subjects:normalizeCountMap(raw.subjects as Record<string, unknown>),
    modes:normalizeCountMap(raw.modes as Record<string, unknown>)
  };
}
export function normalizeStudyLog(raw){
  const out={};
  if(!raw||typeof raw!=='object')return out;
  Object.keys(raw).forEach(date=>{
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return;
    const day=normalizeStudyDay(raw[date]);
    if(day.answered>0)out[date]=day;
  });
  return out;
}

export function normalizeLeapDailySessions(raw){
  const out={};
  if(!raw||typeof raw!=='object')return out;
  Object.keys(raw).forEach(date=>{
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return;
    const n=Number(raw[date]);
    if(Number.isFinite(n)&&n>0)out[date]=Math.min(99,Math.floor(n));
  });
  return out;
}
export function leapSessionsOn(date=todayStr()){
  const n=Number(state.leapDailySessions&&state.leapDailySessions[date]);
  return Number.isFinite(n)&&n>0 ? Math.floor(n) : 0;
}
export function recordLeapSession(date=todayStr()){
  if(!state.leapDailySessions||typeof state.leapDailySessions!=='object')state.leapDailySessions={};
  state.leapDailySessions[date]=Math.min(99,leapSessionsOn(date)+1);
  touchStreak();
  save();
  return state.leapDailySessions[date];
}
function ensureStudyDay(date){
  if(!state.studyLog||typeof state.studyLog!=='object')state.studyLog={};
  state.studyLog[date]=normalizeStudyDay(state.studyLog[date]);
  return state.studyLog[date];
}
export function getStudyDay(date){
  return normalizeStudyDay(state.studyLog&&state.studyLog[date]);
}
export function recordStudyAnswer(isCorrect, subject, mode){
  const day=ensureStudyDay(todayStr());
  day.answered++;
  if(isCorrect)day.correct++;
  const subjectName=subject||"その他";
  const modeName=mode||"stage";
  day.subjects[subjectName]=(day.subjects[subjectName]||0)+1;
  day.modes[modeName]=(day.modes[modeName]||0)+1;
}
export function recentStudyDays(days,endDate){
  const end=endDate||todayStr();
  const out=[];
  for(let i=days-1;i>=0;i--){
    const date=addDays(end,-i);
    out.push({date, ...getStudyDay(date)});
  }
  return out;
}
export function weeklyStudySummary(endDate){
  const days=recentStudyDays(7,endDate);
  const answered=days.reduce((sum,d)=>sum+d.answered,0);
  const correct=days.reduce((sum,d)=>sum+d.correct,0);
  const activeDays=days.filter(d=>d.answered>0).length;
  return {
    answered,
    correct,
    activeDays,
    accuracy:answered?Math.round(correct/answered*100):0
  };
}
export function studyVolumeLevel(answered){
  if(answered>=12)return 4;
  if(answered>=6)return 3;
  if(answered>=3)return 2;
  if(answered>=1)return 1;
  return 0;
}

/* ---------- 教科ホームのグループ折りたたみ状態 ---------- */
export function subjectGroupKey(subject,group){
  return String(subject||"その他")+"\u001f"+String(group||"");
}
export function isSubjectGroupCollapsed(subject,group){
  const key=subjectGroupKey(subject,group);
  if(state.subjectGroupCollapsed&&Object.prototype.hasOwnProperty.call(state.subjectGroupCollapsed,key)){
    return !!state.subjectGroupCollapsed[key];
  }
  return subject===LEAP_BASIC_SUBJECT;
}
export function setSubjectGroupCollapsed(subject,group,collapsed){
  if(!state.subjectGroupCollapsed||typeof state.subjectGroupCollapsed!=='object')state.subjectGroupCollapsed={};
  const key=subjectGroupKey(subject,group);
  if(subject===LEAP_BASIC_SUBJECT)state.subjectGroupCollapsed[key]=!!collapsed;
  else if(collapsed)state.subjectGroupCollapsed[key]=true;
  else delete state.subjectGroupCollapsed[key];
  save();
}
export function setSubjectGroupsCollapsed(subject,groups,collapsed){
  if(!state.subjectGroupCollapsed||typeof state.subjectGroupCollapsed!=='object')state.subjectGroupCollapsed={};
  groups.forEach(group=>{
    const key=subjectGroupKey(subject,group);
    if(subject===LEAP_BASIC_SUBJECT)state.subjectGroupCollapsed[key]=!!collapsed;
    else if(collapsed)state.subjectGroupCollapsed[key]=true;
    else delete state.subjectGroupCollapsed[key];
  });
  save();
}

/* ---------- 追加機能（数学カテゴリ細分化）：qStatsの整合確認 ----------
   単元を大単元(m1/m2/m3)から小カテゴリ(m1s1〜m3s5)に再構成したことで、
   旧保存データには存在しない単元IDのキー（例:"m1-0"）が残留する場合がある。
   これらは現在のSTAGE_ORDER・QUESTIONSに存在しないキーなので、
   masteredCount()等の集計を汚染しないよう、現存する問題キー集合でフィルタして削除する。
   歴史側（s1〜s3）のキーは単元ID・問題数を変更していないため、この処理では一切削除されない。 */
export function cleanupStaleQStats(){
  const validKeys=new Set();
  // 一覧に出さなくなった単元（isRetiredStage）の記録も残すので、STAGE_ORDER ではなく全単元で調べる。
  Object.keys(QUESTIONS).forEach(sid=>{
    QUESTIONS[sid].data.forEach((q,idx)=>{ validKeys.add(sid+'-'+idx); });
  });
  let removed=0;
  Object.keys(state.qStats).forEach(key=>{
    if(!validKeys.has(key)){ delete state.qStats[key]; removed++; }
  });
  if(removed>0) save();  // 掃除結果を保存（次回起動時に再スキャンしなくて済む）
}

/* ---------- 勉強した日 ----------
   1問でも答えた日（LEAPの高速周回をした日もふくむ）を数える。休んでも減らない。 */
export function studyDates(){
  const dates=new Set<string>();
  Object.entries(state.studyLog||{}).forEach(([date,day])=>{if(day?.answered>0)dates.add(date);});
  Object.entries(state.leapDailySessions||{}).forEach(([date,n])=>{if(n>0)dates.add(date);});
  return [...dates].sort();
}
export function starCount(){return studyDates().length;}

/* ---------- ストリーク（連続学習日数） ----------
   途切れると、やる気まで途切れやすいので、画面には出さない。前の版と行き来できるように記録だけ残す。 */
export function touchStreak(){
  const t=todayStr();
  if(state.lastStudyDate===t)return;           // 今日すでに学習済み＝不変
  if(state.lastStudyDate===addDays(t,-1))state.streak++;  // 昨日から連続
  else state.streak=1;                          // それ以外（初回・間が空いた）
  state.lastStudyDate=t;
  save();
}

/* ---------- 1問ごとの成績＋間隔反復（Leitner方式） ---------- */
export const SRS_INTERVAL=[0,1,3,7,14,30];  // box 0〜5 の復習間隔（日）
export function getQStat(key){
  if(!state.qStats[key])state.qStats[key]={seen:0,correct:0,box:0,due:todayStr()};
  return state.qStats[key];
}
/* 前の日までにまちがえていた問題に正解したときだけ、その記録を返す。 */
export function updateQStat(key,isCorrect){
  // 小テスト対策で解いた語は、元の LEAP の記録にも残す。テストが終わっても復習が続く。
  const [sid,index]=key.split('-'), sourceKey=QUESTIONS[sid]?.data[Number(index)]?.sourceKey;
  const win=isCorrect?noteWin([key,sourceKey].filter(Boolean)):null;
  recordQStat(key,isCorrect);
  if(sourceKey)recordQStat(sourceKey,isCorrect);
  return win;
}
/* box 0 の due は、最後にまちがえた日。その日のうちの解きなおしは、まだ「できるようになった」に数えない。 */
function noteWin(keys: string[],today=todayStr()): Win | null {
  const missed=keys.map(key=>state.qStats[key]).filter(st=>st && st.seen>0 && st.box===0 && st.due<today).map(st=>st.due).sort().pop();
  if(!missed)return null;
  const win={key:keys[keys.length-1],at:today,from:missed};
  if(!state.wins.some(item=>item.key===win.key))state.wins=[...state.wins,win].slice(-WINS_MAX);
  return win;
}
export function normalizeWins(raw: unknown): Win[] {
  if(!Array.isArray(raw))return [];
  const day=(value: unknown)=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)?value:'', seen=new Set<string>();
  return raw.map(item=>({key:String(item?.key||''),at:day(item?.at),from:day(item?.from)}))
    .filter(item=>/^[^-]+-\d+$/.test(item.key) && item.at && !seen.has(item.key) && !!seen.add(item.key)).slice(-WINS_MAX);
}
export function deriveWins(qStats: Record<string, QuestionStats>): Win[] {
  return normalizeWins(Object.entries(qStats||{}).filter(([key,st])=>!isWordTestStage(key) && st && st.box>=1 && st.seen>st.correct && /^\d{4}-\d{2}-\d{2}$/.test(st.due))
    .map(([key,st])=>({key,at:addDays(st.due,-(SRS_INTERVAL[st.box]||0)),from:''})).sort((a,b)=>a.at<b.at?-1:a.at>b.at?1:0));
}
function recordQStat(key: string,isCorrect: boolean){
  const st=getQStat(key);
  st.seen++;
  if(isCorrect){
    st.correct++;
    st.box=Math.min(st.box+1,5);
    st.due=addDays(todayStr(),SRS_INTERVAL[st.box]);
  }else{
    st.box=0;
    st.due=todayStr();
  }
}
export function isMastered(key){const st=state.qStats[key];return !!(st&&st.box>=3);}
export function masteredCount(){return Object.keys(state.qStats).filter(key=>!isWordTestStage(key) && isMastered(key)).length;}

/* 復習1回ぶんの問題数。たまっていても、全部を一度には出さない。 */
export const REVIEW_SIZE=5;
/* 前の版で始めた復習は、たまっていた分が全部入っている。いまの問題から REVIEW_SIZE 問で終われるようにする。
   外した問題も、復習の日が来たまま残っているので、またあとで出てくる。 */
function trimReview(c: Session | null){
  if(c?.mode==='review' && !c.september15Review && !c.septemberReview)c.list=c.list.slice(0,c.i+REVIEW_SIZE);
}
/* 全ステージ横断で、今日が復習日（due<=today）の問題を集める */
export function dueList(){
  const t=todayStr(), out: ActiveQuestion[]=[], sources=wordTestSources();
  STAGE_ORDER.forEach(sid=>{
    QUESTIONS[sid].data.forEach((q,idx)=>{
      const key=sid+'-'+idx, st=state.qStats[key];
      if(st && st.due<=t && !sources.has(key))out.push({...q,_key:key,_page:QUESTIONS[sid].page});
    });
  });
  return out;
}

/* ステージ習熟度（マスター済み問題数 / 全問数, %） */
export function stageMastery(sid){
  const data=QUESTIONS[sid].data;
  let m=0;
  data.forEach((q,idx)=>{if(isMastered(sid+'-'+idx))m++;});
  return {pct:Math.round(m/data.length*100), mastered:m, total:data.length};
}
/* 単元の手ごたえ。answered＝一度でも答えた問題、right＝最後に答えたときに正解だった問題、missed＝一度でもまちがえた問題。 */
export const PASS_PCT=60;
export function stageGrip(sid: string){
  const data=QUESTIONS[sid].data, stats=data.map((_,index)=>state.qStats[sid+'-'+index]).filter(st=>st?.seen>0);
  return {answered:stats.length, right:stats.filter(st=>st.box>0).length, missed:stats.filter(st=>st.seen>st.correct).length, total:data.length};
}
/* 全体の6割ができていれば、先の単元の土台として足りている。 */
export function isSolid(sid: string){const {right,total}=stageGrip(sid);return right/total*100>=PASS_PCT;}
/* むずかしそうな単元か。4問以上答えて、いまできるのが6割より少ない。
   迷宮では賢者に教わって正解するまで進まないので、攻略の途中なら、一度でもつまずいた問題が6割以上あるときもふくめる。 */
export function isStruggling(sid: string){
  const {answered,right,missed}=stageGrip(sid);
  return answered>=4 && (right/answered*100<PASS_PCT || (!state.stageCleared[sid] && missed/answered*100>=PASS_PCT));
}
/* 追加機能（教科選択ファースト化）：subjectを指定すると、その教科の単元だけに限定して最弱ステージを探す（省略時は全教科横断） */
export function weakestStage(subject){
  let worst=null;
  (subject?stagesOfSubject(subject):STAGE_ORDER).forEach(sid=>{
    const p=stageMastery(sid).pct;
    if(!worst||p<worst.pct)worst={sid,pct:p};
  });
  return worst;
}

/* 追加機能（教科選択ファースト化）：登録済みsubjectの一覧をorder順・重複除去で返す（見出しの無い単元は"その他"に集約） */
export function subjectList(){
  const seen=new Set(), out=[];
  STAGE_ORDER.forEach(sid=>{
    // 統合前の数学Ⅰの位置を使い、ほかの教科の表示順を保つ。
    if(QUESTIONS[sid].subject===MATH1_ZERO_SUBJECT)return;
    const subject=displaySubjectForStage(sid);
    if(!seen.has(subject)){ seen.add(subject); out.push(subject); }
  });
  return out;
}
/* 表示上の教科ごとのステージID一覧。数学Ⅰは章の学習順、ほかはorder順。 */
export function stagesOfSubject(subject){
  return displayStagesOfSubject(subject);
}
/* 教材メニューの指定。章・Weekなど、学習単元ごとに状態を持つ。 */
export function normalizeStudyMaterials(raw: unknown){
  const out: Record<string, Exclude<MaterialStatus, 'available'>>={};
  if(!raw || typeof raw!=='object' || Array.isArray(raw))return out;
  Object.entries(raw).forEach(([id,status])=>{
    if(studyUnitById(id) && (status==='studying'||status==='completed'))out[id]=status;
  });
  return out;
}
export function studyMaterialProgress(id){
  const sids=studyUnitById(id)?.sids || [];
  let mastered=0, questions=0;
  sids.forEach(sid=>{
    const progress=stageMastery(sid);
    mastered+=progress.mastered;
    questions+=progress.total;
  });
  return {cleared:sids.filter(sid=>state.stageCleared[sid]).length,total:sids.length,
    pct:questions?Math.round(mastered/questions*100):0,mastered,questions};
}
export function studyMaterialStatus(id){
  const unit=studyUnitById(id);
  if(!unit)return 'available';
  if(state.studyMaterials?.[id]==='completed')return 'completed';
  if(unit.sids.length>0 && unit.sids.every(sid=>state.stageCleared[sid]))return 'completed';
  return state.studyMaterials?.[id]==='studying'?'studying':'available';
}
export function setStudyMaterialStatus(id: string,status: MaterialStatus){
  if(!studyUnitById(id) || !['studying','completed','available'].includes(status))return false;
  state.studyMaterials=normalizeStudyMaterials(state.studyMaterials);
  if(status==='available')delete state.studyMaterials[id];
  else state.studyMaterials[id]=status;
  save();
  return true;
}
/* 教科の習熟度（その教科の全問題でのマスター率, %） */
export function subjectMastery(subject){
  const sids=stagesOfSubject(subject);
  let total=0, mastered=0;
  sids.forEach(sid=>{
    const m=stageMastery(sid);
    total+=m.total; mastered+=m.mastered;
  });
  return {pct: total? Math.round(mastered/total*100):0, mastered, total};
}
/* 教科のクリア済みステージ数 */
export function subjectClearedCount(subject){
  const sids=stagesOfSubject(subject);
  return {cleared: sids.filter(sid=>state.stageCleared[sid]).length, total: sids.length};
}

/* ---------- 図鑑カードの解放 ---------- */
export function unlockCard(id){
  if(!CARD_BY_ID[id]||state.cards.has(id))return;
  state.cards.add(id);
  setTimeout(()=>toast('📖 図鑑に「'+CARD_BY_ID[id].name+'」が仲間入り！'),300);
}

/* ---------- 称号（累積マスター数で昇格。上がるときだけトースト） ---------- */
export function evalTitle(){
  const m=masteredCount();
  let best=TITLES[0].name;
  TITLES.forEach(tt=>{if(m>=tt.need)best=tt.name;});
  if(state.title!==best){
    const first=state.title!=="";
    state.title=best;
    if(first)setTimeout(()=>toast('🎖 称号が「'+best+'」に昇格！'),700);
  }
  return best;
}

export function isStageUnlockedForBoss(sid){
  return !!state.stageCleared[sid];   // そのステージを通常クリア済みなら解放
}

/* ---------- レッスン既読（まなぶ→とく） ---------- */
export function isLessonSeen(sid){ return !!(state.lessonSeen && state.lessonSeen[sid]); }
export function markLessonSeen(sid){
  if(!state.lessonSeen)state.lessonSeen={};
  if(state.lessonSeen[sid])return;
  state.lessonSeen[sid]=true;
  save();
}
