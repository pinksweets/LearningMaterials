/* 総合英語の追加単元（eg・eh）の形と、入力・並べかえ問題の採点を確かめる。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { QUESTIONS } from '../_site/js/content.js';
import { normalizeAnswer } from '../_site/js/answers.js';
import { questionTextHtml, orderChips } from '../_site/js/views/quiz.js';

const sids=[...Array.from({length:8},(_,i)=>'eg'+(i+1)),...Array.from({length:18},(_,i)=>'eh'+(i+1))];
const all=sids.flatMap(sid=>QUESTIONS[sid].data.map((item,index)=>({key:sid+'-'+index,item})));
const words=text=>text.toLowerCase().replace(/[’]/g,"'").replace(/[^a-z0-9' ]/g,' ').split(/\s+/).filter(Boolean).sort();

test('26単元・260問。どの単元も10問とレッスン3枚がある',()=>{
  assert.equal(all.length,260);
  for(const sid of sids){assert.equal(QUESTIONS[sid].data.length,10,sid);assert.equal(QUESTIONS[sid].lesson.length,3,sid);}
  assert.equal(new Set(all.map(({item})=>item.q)).size,260,'同じ問題がない');
});

test('選択肢に重複がなく、並べかえは出した語句だけで正答の文が作れる',()=>{
  for(const {key,item} of all){
    if(item.type==='yon'){assert.equal(item.choices.length,4,key);assert.equal(new Set(item.choices.map(normalizeAnswer)).size,4,key);}
    if(!item.q.startsWith('語句を並べかえて'))continue;
    const chips=/［(.+)］/.exec(item.q)[1];
    assert.ok(orderChips(item).length>=3,key+' は語句を押して答えられる');
    for(const answer of [item.choices[0],...item.accept])assert.deepEqual(words(answer),words(chips),key+'：'+answer);
    assert.notEqual(normalizeAnswer(chips.replaceAll(' / ',' ')),normalizeAnswer(item.choices[0]),key+' は並べた順のままでは正答にならない');
  }
});

test('端末が自動で変える引用符・大文字・全角でも正解になる',()=>{
  assert.equal(normalizeAnswer('weren’t'),normalizeAnswer("weren't"));
  assert.equal(normalizeAnswer('Ｗｅｒｅｎ＇ｔ'),normalizeAnswer("weren't"));
  assert.equal(normalizeAnswer("I don’t know when she came."),normalizeAnswer("I don't know when she came."));
});

test('読解問題は、英文と問いを分けて表示する',()=>{
  const item=QUESTIONS.eh17.data[0], html=questionTextHtml(item.q,text=>text);
  assert.match(html,/^<span class="qpassage" lang="en">Yuki is a first-year[^<]+friends\.<\/span>ユキが入ったクラブは？$/);
  assert.equal(questionTextHtml('ふつうの問題',text=>text),'ふつうの問題');
});

test('語句を押す答え方は、並べかえの入力問題だけに付く',()=>{
  assert.deepEqual(orderChips(QUESTIONS.eg1.data[8]),['is','kind','my','mother','very']);
  assert.deepEqual(orderChips(QUESTIONS.eg1.data[5]),[],'空所に1語を入れる問題には付けない');
  assert.ok(orderChips(QUESTIONS.efs1.data[9]).length>=3,'期末対策の語順問題でも使える');
});
