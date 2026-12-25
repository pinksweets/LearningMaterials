/* tests/keypad.test.js — 数字で答える問題のテンキーの検証 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KEYPAD_KEYS, canUseKeypad, isKeypadAnswer, keypadHtml, typeKey } from '../_site/js/keypad.js';
import { isAnyAnswerMatch } from '../_site/js/answers.js';
import { examNumericMatch } from '../_site/js/mock-exam.js';
import { QUESTIONS } from '../_site/js/content.js';

/* 答えを、テンキーのキーだけで打つ。 */
function type(answer){
  let value='', at=0;
  for(const char of String(answer).replace(/-/g,'−')){
    assert.ok(KEYPAD_KEYS.includes(char),`「${answer}」の ${char} がテンキーにない`);
    ({value,at}=typeKey(value,char,at));
  }
  return value;
}

test('テンキーが出る問題は、全部テンキーだけで正解できる',()=>{
  let count=0;
  for(const [sid,stage] of Object.entries(QUESTIONS))stage.data.forEach((q,index)=>{
    if(!canUseKeypad(q))return;
    count++;
    const judge=(value,answers)=>q.strictNumeric?examNumericMatch(value,answers):isAnyAnswerMatch(value,answers), where=sid+'-'+index;
    if(q.type==='suji')assert.ok(judge(type(q.a.find(isKeypadAnswer)),q.a),where);
    else q.a.forEach(answer=>assert.ok(judge(type(answer),[answer]),where));
  });
  assert.ok(count>100,'数学の数値入力の多くで使える：'+count+'問');
});

test('文字や記号のいる答えには、テンキーを出さない',()=>{
  for(const answer of ['12','−3','-3','0.5','3/4','−7/2'])assert.equal(isKeypadAnswer(answer),true,answer);
  for(const answer of ['x=2','√3','2x','5cm','','1,2','±1'])assert.equal(isKeypadAnswer(answer),false,answer);
  assert.equal(canUseKeypad({type:'suji',a:['x≧2']}),false);
  assert.equal(canUseKeypad({type:'fill',a:['3','x']}),false,'1つでも打てない欄があれば出さない');
  assert.equal(canUseKeypad({type:'yon',a:1}),false);
  assert.equal(canUseKeypad({type:'suji',a:[]}),false);
});

test('カーソルの位置に打つ・1字消す・選んだ範囲を置きかえる・全部消す',()=>{
  assert.deepEqual(typeKey('12','3'),{value:'123',at:3});
  assert.deepEqual(typeKey('13','2',1),{value:'123',at:2});
  assert.deepEqual(typeKey('123','back'),{value:'12',at:2});
  assert.deepEqual(typeKey('123','back',1),{value:'23',at:0});
  assert.deepEqual(typeKey('123','back',0),{value:'123',at:0});
  assert.deepEqual(typeKey('1234','back',1,3),{value:'14',at:1});
  assert.deepEqual(typeKey('1234','9',1,3),{value:'194',at:2});
  assert.deepEqual(typeKey('−12/5','clear'),{value:'',at:0});
});

test('電卓と同じ並びで、記号のキーには読み上げ用の名前がある',()=>{
  const keys=[...keypadHtml().matchAll(/data-key="([^"]+)"(?: aria-label="([^"]+)")?/g)].map(match=>[match[1],match[2]]);
  assert.deepEqual(keys.map(([key])=>key),KEYPAD_KEYS);
  assert.deepEqual([KEYPAD_KEYS.slice(0,3),KEYPAD_KEYS.slice(4,7),KEYPAD_KEYS.slice(8,11)],[['7','8','9'],['4','5','6'],['1','2','3']]);
  for(const [key,label] of keys)if(!/\d/.test(key))assert.ok(label,key);
});
