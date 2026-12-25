/* tests/stumbles.test.js — 今ある問題につける、つまずきの説明（data/stumbles_*.js）の点検。
   ・どの問題にも説明があり、まちがいの選択肢すべてに理由がある。
   ・正解に「まちがい」の説明が付いていない。
   ・説明の中の数の等式は、計算して確かめる。図は、描けることを確かめる。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { units, stumbles } from '../_site/data/index.js';
import { isAnswerMatch } from '../_site/js/answers.js';
import { isTypedCorrect, orderChips } from '../_site/js/views/quiz.js';
import { MATH1_CHAPTERS } from '../_site/js/content.js';
import { figureHtml, isFigure } from '../_site/js/figures.js';
import { explainHtml, hintLineHtml, isRich, isUntimed, noteOf, pitfallsHtml, stumbleText } from '../_site/js/feedback.js';
import { evaluate, numericClaims } from './helpers/arithmetic.js';

const byId=new Map(units.map(unit=>[unit.id,unit]));
const question=key=>{const [sid,index]=key.split('-');return {...byId.get(sid)?.questions[Number(index)],_key:key};};
const regular=MATH1_CHAPTERS.flatMap(chapter=>chapter.sections.flatMap(section=>section.sids));

test('数学Ⅰのふだんの教材は、手順の並べかえをのぞく全部の問題に、つまずきの説明がある',()=>{
  const missing=regular.flatMap(sid=>byId.get(sid).questions.map((q,index)=>[q,sid+'-'+index]))
    .filter(([q,key])=>q.type!=='junban' && !q.miss && !stumbles[key]?.miss).map(([,key])=>key);
  assert.deepEqual(missing,[]);
});

test('総合英語のふだんの教材は、全部の問題に解き方があり、線でつなぐ問題のほかはつまずきの説明もある',()=>{
  const english=units.filter(unit=>/^e(1s|2s|g|h)\d+$/.test(unit.id));
  assert.equal(english.length,39);
  for(const unit of english)unit.questions.forEach((q,index)=>{
    const note=stumbles[`${unit.id}-${index}`];
    assert.ok(note?.sol,`${unit.id}-${index} の解き方がない`);
    assert.ok(q.type==='kumi' || note.miss,`${unit.id}-${index} のつまずきの説明がない`);
  });
});

const plainWords=text=>text.toLowerCase().replace(/[’]/g,"'").replace(/[^a-z0-9' ]/g,' ').split(/\s+/).filter(Boolean);
test('英語の入力：理由はまちがいの答えだけに付き、並べかえは出した語句だけで作れる文になっている',()=>{
  let typedCount=0,also=0;
  for(const [key,note] of Object.entries(stumbles)){
    const q=question(key), chips=orderChips(q);
    if(!q.forceInput)continue;
    assert.ok(isTypedCorrect(q,q.choices[q.a]),key);
    for(const typed of Object.keys(note.miss)){
      assert.ok(!isTypedCorrect(q,typed),`${key} 正解の ${typed} に説明がある`);
      assert.equal(stumbleText(q,{correct:false,timeUp:false,correctText:''},[typed]),note.miss[typed],`${key} ${typed}`);
      if(chips.length)assert.deepEqual(plainWords(typed).sort(),plainWords(chips.join(' ')).sort(),`${key} ${typed}`);
      typedCount++;
    }
    for(const answer of note.also||[]){
      assert.ok(isTypedCorrect(q,answer),`${key} ${answer} が正解にならない`);
      assert.ok(![q.choices[q.a],...q.accept].some(value=>plainWords(value).join(' ')===plainWords(answer).join(' ')),`${key} ${answer} は、もともと正解`);
      if(chips.length)assert.deepEqual(plainWords(answer).sort(),plainWords(chips.join(' ')).sort(),`${key} ${answer}`);
      also++;
    }
  }
  assert.ok(typedCount>300 && also>=7,`${typedCount} / ${also}`);
});

test('英文を役割の箱に分けた図は、その問題の英文と同じ語順になっている',()=>{
  let checked=0;
  for(const [key,note] of Object.entries(stumbles)){
    if(!/^e/.test(key) || note.after?.kind!=='slots')continue;
    const q=question(key), built=plainWords(note.after.items.map(item=>item[1]).join(' ')).join(' ');
    // 穴うめは、（　）に正解を入れた文とくらべる。
    const texts=[q.q,...(q.choices?[q.q.replace('（　）',` ${q.choices[q.a]} `).replace('(　)',` ${q.choices[q.a]} `),q.choices[q.a],...(q.accept||[])]:[])].map(text=>plainWords(text).join(' '));
    assert.ok(texts.some(text=>(' '+text+' ').includes(' '+built+' ')),`${key}：${built}`);
    if(orderChips(q).length)assert.equal(built,plainWords(q.choices[q.a]).join(' '),key);
    checked++;
  }
  assert.ok(checked>=60,String(checked));
});

test('1文字だけちがうつづりには、おしいことを伝える',()=>{
  const wrong=(key,typed)=>stumbleText(question(key),{correct:false,timeUp:false,correctText:''},[typed]);
  assert.match(wrong('eg8-8','brokn'),/^おしい！/);
  assert.match(wrong('eg8-8','borken'),/^おしい！/);
  assert.equal(wrong('eg8-8','window'),'');
  assert.equal(wrong('eg1-6','art'),'','短い語は、別の語かもしれないので伝えない');
});

test('説明は実在する問題につき、まちがいの答えだけに付いている',()=>{
  for(const [key,note] of Object.entries(stumbles)){
    const q=question(key);
    assert.ok(q.type,`${key} の問題がない`);
    assert.ok(q.miss===undefined,`${key} は問題そのものにも説明がある`);
    for(const field of Object.keys(note))assert.ok(['miss','sol','hint','exp','after','lead','also'].includes(field),`${key} の ${field}`);
    if(q.forceInput)continue; // 入力の問題は、上のテストで確かめる
    if(q.type==='yon' || q.type==='ana'){
      const wrong=q.choices.filter((_,index)=>index!==q.a);
      assert.deepEqual(Object.keys(note.miss).sort(),[...wrong].sort(),`${key} の選択肢と理由がそろっていない`);
      const list=noteOf(q).miss;
      q.choices.forEach((choice,index)=>assert.equal(list[index],index===q.a?null:note.miss[choice],`${key} ${choice}`));
    }else if(q.type==='maru')assert.equal(typeof note.miss,'string',key);
    else if(q.type==='suji')for(const typed of Object.keys(note.miss)){
      assert.ok(!q.a.some(answer=>isAnswerMatch(typed,answer)),`${key} 正解の ${typed} に説明がある`);
      assert.equal(stumbleText(q,{correct:false,timeUp:false,correctText:''},[typed]),note.miss[typed],`${key} ${typed}`);
    }
    else if(q.type==='fill')for(const at of Object.keys(note.miss)){
      const [place,typed]=[Number(at.slice(0,at.indexOf(':'))),at.slice(at.indexOf(':')+1)];
      assert.ok(q.a[place]!==undefined && !isAnswerMatch(typed,q.a[place]),`${key} ${at}`);
      const inputs=q.a.map((answer,index)=>index===place?typed:String(answer));
      assert.ok(stumbleText(q,{correct:false,timeUp:false,correctText:''},inputs).endsWith(note.miss[at]),`${key} ${at}`);
    }
    // 線でつなぐ問題は、選んだ組が1つに決まらないので、解き方だけを付ける。
    else assert.ok(q.type==='kumi' && note.miss===undefined && note.sol,`${key} の形式 ${q.type} には理由を付けられない`);
  }
});

test('説明は短く、同じ文を選択肢どうしで使い回しすぎない',()=>{
  for(const [key,note] of Object.entries(stumbles)){
    const reasons=typeof note.miss==='string'?[note.miss]:Object.values(note.miss || {});
    for(const text of [...reasons,...(note.sol||[]),note.hint,note.exp,note.lead].filter(Boolean)){
      assert.ok(text.trim()===text && text.length>=1,key);
      assert.ok(text.replaceAll('**','').length<=95,`${key} の説明が長い: ${text}`);
      assert.equal((text.match(/\*\*/g)||[]).length%2,0,`${key} の太字が閉じていない`);
    }
    assert.ok(new Set(reasons).size>=Math.ceil(reasons.length/2),`${key} の理由が同じ文ばかり`);
    assert.ok(!note.sol || note.sol.length>=2 && note.sol.length<=5,`${key} の解き方の行数`);
  }
});

test('説明の中の数の計算は、実際に成り立つ',()=>{
  let checked=0;
  // あとから付けた説明と、問題そのものに説明を持つ単元（数学Aのきほん・中学のあなうめ・英語の語順など）の両方。
  const parts=({miss,sol,hint,exp,after})=>[...(typeof miss==='string'?[miss]:Object.values(miss||{})),...(sol||[]),hint,exp,after?.note];
  const rich=units.flatMap(unit=>[
    ...unit.questions.flatMap((q,index)=>q.sol?[[`${unit.id}-${index}`,parts(q)]]:[]),
    ...(unit.lesson||[]).filter(card=>card.rich).map(card=>[`${unit.id} まなぶ`,[card.body,card.checkpoint?.a]]),
  ]);
  const texts=[...Object.entries(stumbles).map(([key,note])=>[key,parts(note)]),...rich].flatMap(([key,list])=>list.filter(Boolean).map(text=>[key,text]));
  for(const [key,text] of texts)for(const {left,sign,right,near} of numericClaims(text)){
    // 「0＞0 は成り立たない」のように、成り立たないことを見せている所は逆を確かめる。
    const a=evaluate(left),b=evaluate(right),equal=Math.abs(a-b)<1e-9;
    const holds=sign==='＝'?equal:sign==='＞'?a>b&&!equal:sign==='＜'?a<b&&!equal:/[≦≤]/.test(sign)?a<b||equal:a>b||equal;
    assert.equal(holds,!/^ ?は成り立たない/.test(near),`${key}「${left}${sign}${right}」 … ${text}`);
    checked++;
  }
  assert.ok(checked>1100,`確かめた計算は ${checked} 個`);
});

test('答えたあとの図は、どれも描ける',()=>{
  let drawn=0;
  for(const [key,note] of Object.entries(stumbles)){
    if(note.after===undefined)continue;
    assert.ok(isFigure(note.after) && note.after.alt,key);
    const html=figureHtml(note.after);
    assert.ok(html.startsWith('<figure') && !/NaN|undefined|Infinity/.test(html),key);
    drawn++;
  }
  assert.ok(drawn>150);
});

test('放物線の図の頂点・印の点は、式から計算した場所にある',()=>{
  for(const [key,note] of Object.entries(stumbles)){
    if(note.after?.kind!=='graph')continue;
    const curves=(note.after.curves||[]).map(({a=0,b=0,c=0})=>x=>a*x*x+b*x+c), spec=note.after;
    for(const [x,y,name] of spec.points||[]){
      if(curves.length)assert.ok(curves.some(f=>Math.abs(f(x)-y)<1e-6) || spec.points.some(point=>point[5]==='open' && point[0]===x && point[1]===y),`${key} の点 (${x}, ${y}) がグラフの上にない`);
      const written=/^\((−?[\d.]+), (−?[\d.]+)\)$/.exec(name||'');
      if(written)assert.deepEqual(written.slice(1).map(value=>Number(value.replace('−','-'))),[x,y].map(value=>Math.round(value*10)/10+0),`${key} の座標の文字`);
    }
  }
});

test('答え合わせ：まちがいには理由と解き方、「わからない」には解き方だけを見せ、時間は計らない',()=>{
  const q=question('m1s1-0');
  assert.ok(isUntimed(q));
  const index=q.choices?.findIndex((_,at)=>at!==q.a);
  const wrong=explainHtml(q,{correct:false,timeUp:false,correctText:'',...(index>=0?{picked:index}:{})},index>=0?[]:[Object.keys(stumbles['m1s1-0'].miss)[0]]);
  assert.match(wrong,/つまずいたのは、ここかも/);
  const unknown=explainHtml(q,{correct:false,timeUp:false,unknown:true,correctText:''},['']);
  assert.doesNotMatch(unknown,/つまずいたのは/);
  const steps=question('mr12-7');
  assert.match(explainHtml(steps,{correct:false,timeUp:false,correctText:'32'},['64']),/8×8 だと[\s\S]*<ol class="solSteps">[\s\S]*data-figure="graph"/);
  assert.match(explainHtml(steps,{correct:true,timeUp:false,correctText:''},['32']),/<details class="fbSteps">/);
});
test('穴うめ：正解と、まちがえやすい数は、どの欄のことか分かるように見せる',()=>{
  const wrong=key=>{const q=question(key);return explainHtml(q,{correct:false,timeUp:false,correctText:'x'},q.a.map(()=>'99'));};
  assert.match(wrong('mak7-7'),/正解：① 5、② 2、③ 10</);
  assert.match(wrong('m1s1-5'),/正解：x²の係数＝4、xの係数＝3、定数項＝−3</);
  assert.match(wrong('m3s2-0'),/正解：1</,'1つだけの欄には、名前を付けない');
  assert.match(pitfallsHtml(question('mak7-7')),/<b>① 6<\/b>[\s\S]*<b>③ 6<\/b>/);
});
test('約分できる分数で正解したときは、約分した形も伝える',()=>{
  const right=(key,inputs)=>explainHtml(question(key),{correct:true,timeUp:false,correctText:''},inputs);
  assert.match(right('mak8-7',['9/36']),/約分すると <math[\s\S]*だよ。テストでは、約分した形で書こう。/);
  assert.match(right('mak8-9',['45','24','24／45']),/約分すると/);
  for(const [key,inputs] of [['mak8-7',['1/4']],['mak8-7',['0.25']],['mak8-9',['45','24','8/15']],['mak8-5',['10','3','3/10']]])assert.doesNotMatch(right(key,inputs),/約分すると/);
});
test('ヒント：太字や分数の印を、文字のまま見せない',()=>{
  assert.match(hintLineHtml(question('tr2-7')),/<strong>よび名<\/strong>/);
  assert.match(hintLineHtml(question('qi3-1')),/x＝<math>/);
  assert.equal(hintLineHtml({...question('m1s1-0'),hint:'a < b'}),'a &lt; b','もとからあるヒントは、文字として見せる');
  for(const unit of units)unit.questions.forEach((_,index)=>assert.doesNotMatch(hintLineHtml(question(`${unit.id}-${index}`)),/\*\*|undefined/,`${unit.id}-${index}`));
});
/* 答えと同じ数が、べつの意味で出てくるだけのヒント。 */
const SAME_NUMBER_ONLY=new Set(['mak23-3','mak24-3','mak27-9','mak29-1','mak29-2','mak30-8']);
test('ヒント：数で答える問題の答えを、先に言わない',()=>{
  const plain=text=>String(text).normalize('NFKC').replace(/−/g,'-');
  const has=(text,value)=>new RegExp(`(^|[^0-9A-Za-z.])${value.replace(/[^0-9A-Za-z]/g,'\\$&')}(?![0-9A-Za-z.])`).test(text);
  const told=units.flatMap(unit=>unit.questions.map((_,index)=>question(`${unit.id}-${index}`)))
    .filter(q=>(q.type==='suji' || q.type==='fill') && (isRich(q) || stumbles[q._key]?.hint) && noteOf(q).hint)
    .filter(q=>{
      const hint=plain(noteOf(q).hint), asked=plain([q.q,...(q.blanks || [])].join(' '));
      return q.a.map(plain).some(value=>has(hint,value) && !has(asked,value));
    }).map(q=>q._key).filter(key=>!SAME_NUMBER_ONLY.has(key));
  assert.deepEqual(told,[]);
});
