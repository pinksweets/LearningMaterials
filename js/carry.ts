/* js/carry.ts — 記録のひっこし。ほかのモジュールに依存しない。
   iPad・iPhone の Safari は、使っていて7日のあいだ一度もさわらなかったサイトの保存データを、自動で消す。
   ホーム画面に置いた版は消されない（https://webkit.org/tracking-prevention/ ）が、保存場所が別なので、記録は自動では引きつがれない。
   そこで、記録をまるごと文字にしてコピーし、移した先で貼りつける。 */
type Save=Record<string, unknown>;
export interface CarryPack { save: Save; report: { learner: string; enabled: boolean } | null }

const MARK='gakushu-quest-1:';
const isMap=(value: unknown): value is Save=>!!value && typeof value==='object' && !Array.isArray(value);

/* 記録を、コピーしても形がくずれない文字（英数字だけ）にする。 */
export function packSave(save: Save,report: CarryPack['report']=null){
  const bytes=new TextEncoder().encode(JSON.stringify({save,report}));
  let text='';
  for(let at=0;at<bytes.length;at+=8192)text+=String.fromCharCode(...bytes.subarray(at,at+8192));
  return MARK+btoa(text);
}
/* 貼りつけた文字から記録を取り出す。前後にほかの文字や改行が入っていても読む。形が合わなければ null。 */
export function unpackSave(text: string): CarryPack | null {
  const body=new RegExp(MARK+'([A-Za-z0-9+/\\s]+={0,2})').exec(String(text))?.[1];
  if(!body)return null;
  try{
    const bytes=Uint8Array.from(atob(body.replace(/\s/g,'')),char=>char.charCodeAt(0)), pack=JSON.parse(new TextDecoder().decode(bytes));
    if(!isMap(pack?.save) || !isMap(pack.save.qStats) || !isMap(pack.save.studyLog))return null;
    const report=pack.report;
    return {save:pack.save,report:isMap(report) && typeof report.learner==='string'?{learner:report.learner,enabled:report.enabled===true}:null};
  }catch{return null;}
}

/* 1問でも解いた記録があるか。 */
export function hasStudied(save: Save){return [save.studyLog,save.leapDailySessions].some(log=>isMap(log) && Object.keys(log).length>0);}

/* この端末の記録（mine）と、持ってきた記録（other）をまぜる。片方にしかないものは残し、両方にあるものは進んでいるほうを使う。 */
export function mergeSaves(mine: Save,other: Save): Save {
  if(!hasStudied(mine))return other;
  const number=(value: unknown)=>Number(value)||0;
  const map=(key: string,better: (a: any,b: any)=>boolean)=>{
    const out: Save={...(isMap(mine[key])?mine[key]:{})};
    if(isMap(other[key]))Object.entries(other[key]).forEach(([id,value])=>{if(!(id in out) || better(value,out[id]))out[id]=value;});
    return out;
  };
  const list=(key: string)=>[mine[key],other[key]].flatMap(value=>Array.isArray(value)?value:[]);
  const larger=(a: unknown,b: unknown)=>number(a)>number(b), keep=()=>false;
  const wins=(list('wins') as { key: string; at: string }[]).sort((a,b)=>a.at<b.at?-1:a.at>b.at?1:0);
  const last=String(other.lastStudyDate||'')>String(mine.lastStudyDate||'')?other:mine;
  const date=(save: Save)=>isMap(save.daily)?String(save.daily.date||''):'', runs=(save: Save)=>isMap(save.dungeon) && isMap(save.dungeon.meta)?number(save.dungeon.meta.runs):-1;
  return {...other,...mine,
    totalScore:Math.max(number(mine.totalScore),number(other.totalScore)),
    stageCleared:map('stageCleared',larger),bossCleared:map('bossCleared',larger),lessonSeen:map('lessonSeen',larger),
    stageBest:map('stageBest',larger),stageLastAt:map('stageLastAt',larger),leapDailySessions:map('leapDailySessions',larger),
    qStats:map('qStats',(a,b)=>larger(a?.seen,b?.seen)),studyLog:map('studyLog',(a,b)=>larger(a?.answered,b?.answered)),
    studyMaterials:map('studyMaterials',keep),testDates:map('testDates',keep),
    badges:[...new Set(list('badges'))],cards:[...new Set(list('cards'))],
    wins:wins.filter((win,index)=>wins.findIndex(item=>item.key===win.key)===index),
    wordTests:[...new Map(list('wordTests').map(test=>[JSON.stringify(test),test])).values()],
    streak:last.streak,lastStudyDate:last.lastStudyDate,title:'',
    dungeon:runs(other)>runs(mine)?other.dungeon:mine.dungeon,daily:date(other)>date(mine)?other.daily:mine.daily,
    // 「学習完了」の指定はまざるので、章に単元を足した版の引きつぎが、どちらかで済んでいなければ、もう一度通す。
    contentRev:Math.min(number(mine.contentRev),number(other.contentRev)),
    currentSession:mine.currentSession||other.currentSession||null
  };
}
