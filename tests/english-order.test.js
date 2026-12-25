/* tests/english-order.test.js — 総合英語「語順のきほん」（ew1〜ew6）の点検。
   英語の自然さはプログラムでは確かめられないので、ここでは「押せる語句だけで正解が作れる」「図が正解の文と同じ順」
   「まちがいの例が、本当に正解とちがう並び」のように、形で確かめられることだけを見る。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { units } from '../_site/data/index.js';
import { figureHtml, isFigure } from '../_site/js/figures.js';
import { sameSentence } from '../_site/js/answers.js';

const UNITS=units.filter(unit=>/^ew\d$/.test(unit.id));
const each=visit=>UNITS.forEach(unit=>unit.questions.forEach((q,index)=>visit(q,unit.id+'-'+index)));
const words=text=>text.toLowerCase().replace(/[.,?!/]/g,' ').trim().split(/\s+/).sort().join(' ');
const chipsOf=q=>/［([^］]+)］$/.exec(q.q)[1].split(' / ');
const sentence=figure=>figure.items.map(item=>item[1]).join(' ');

test('語順のきほんは6単元60問で、英語の最初の単元より前に並ぶ',()=>{
  assert.deepEqual(UNITS.map(unit=>unit.id),['ew1','ew2','ew3','ew4','ew5','ew6']);
  const subject=units.filter(unit=>unit.subject===UNITS[0].subject);
  const others=subject.filter(unit=>!UNITS.includes(unit)).map(unit=>unit.order);
  assert.ok(UNITS.every((unit,index)=>unit.order<Math.min(...others) && (!index || unit.order>UNITS[index-1].order)));
  assert.equal(new Set(UNITS.map(unit=>unit.group)).size,1);
  for(const unit of UNITS){
    assert.equal(unit.questions.length,10,unit.id);
    assert.equal(unit.lesson.length,3,unit.id);
    // 選ぶ問題から始まり、自分で並べる問題で終わる
    assert.deepEqual(unit.questions.slice(0,2).map(q=>q.type),['yon','yon'],unit.id);
    assert.deepEqual(unit.questions.slice(-3).map(q=>q.type),['ana','ana','ana'],unit.id);
  }
});

test('並べかえ：押せる語句をぜんぶ使うと、正解とほかの正解が作れて、出す順のままでは正解にならない',()=>{
  let count=0;
  each((q,key)=>{
    if(q.type!=='ana')return;
    count++;
    const chips=chipsOf(q),right=[q.choices[0],...q.accept];
    assert.ok(chips.length>=3 && chips.length<=5,key);
    assert.equal(new Set(chips).size,chips.length,key);
    right.forEach(answer=>assert.equal(words(answer),words(chips.join(' ')),`${key} ${answer}`));
    assert.ok(right.every(answer=>!sameSentence(answer,chips.join(' '))),key);
    assert.ok(right.every((answer,index)=>right.findIndex(other=>sameSentence(answer,other))===index),`${key} 同じ正解が2つある`);
    // 語句の区切りをこわさずに並んでいるか（先頭から順に、どれか1つの語句がぴったり合う）
    for(const answer of right){
      const walk=(rest,left)=>!rest?!left.length:left.some((chip,index)=>(rest+' ').startsWith(chip.toLowerCase()+' ') && walk(rest.slice(chip.length).trim(),left.filter((_,other)=>other!==index)));
      assert.ok(walk(answer.toLowerCase().replace(/[.,?!]/g,''),chips),`${key} ${answer}`);
    }
    // まちがいの例も、同じ語句の並べかえで、正解とはちがう
    assert.ok(Object.keys(q.miss).length>=2,key);
    for(const wrong of Object.keys(q.miss)){
      assert.equal(words(wrong),words(chips.join(' ')),`${key} ${wrong}`);
      assert.ok(right.every(answer=>!sameSentence(answer,wrong)),`${key} ${wrong}`);
    }
  });
  assert.equal(count,23);
});

test('箱の図は、正解の英文と同じ順に並ぶ',()=>{
  let count=0;
  each((q,key)=>{
    if(!q.after)return;
    assert.ok(isFigure(q.after) && figureHtml(q.after).includes('<figure'),key);
    const english=q.type==='ana'?q.choices[0]:q.type==='yon' && /^[A-Z][^（]*[.?]$/.test(q.choices[0])?q.choices[0].replaceAll(' / ',' '):'';
    if(english){count++;assert.ok(sameSentence(sentence(q.after),english),`${key} ${sentence(q.after)}`);}
    // 図の文が問題文に出ている英文なら、その語順とも同じ
    const asked=/([A-Z][A-Za-z' ,]+\.)/.exec(q.type==='yon'?q.q:'')?.[1];
    if(asked && !english && !asked.includes('('))assert.ok(sameSentence(sentence(q.after),asked),`${key} ${asked}`);
  });
  assert.ok(count>=30,String(count));
});

test('選択肢は重ならず、まちがいには1つずつちがう説明が付く',()=>{
  each((q,key)=>{
    if(q.type==='yon'){
      assert.equal(new Set(q.choices).size,4,key);
      assert.ok(q.miss.slice(1).every(Boolean),key);
      assert.equal(new Set(q.miss.slice(1)).size,3,key);
      // 並べかえただけの選択肢が、うっかり正解と同じ文になっていない
      assert.ok(q.choices.slice(1).every(choice=>!sameSentence(choice,q.choices[0])),key);
    }else if(q.type==='maru')assert.ok(q.miss.length>10,key);
    assert.ok(q.hint && q.exp && q.sol.length>=2 && q.sol.length<=4,key);
  });
});
