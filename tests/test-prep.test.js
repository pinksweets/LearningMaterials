import { test } from 'node:test';
import assert from 'node:assert/strict';
import { testPrepCategories, renderTestPrepPanel } from '../_site/js/views/home.js';
import { septemberSubject } from '../_site/js/views/september.js';
import { stagesOfSubject } from '../_site/js/state.js';
import { syncScreenHash, testPrepRoute } from '../_site/js/utils.js';
import { MATH1_SUBJECT, MATH1_PREP_SUBJECT } from '../_site/js/content.js';

test('テスト対策は追加順の降順、当日は過去扱いにしない',()=>{
  const oldCategories=date=>testPrepCategories(date).filter(c=>c.added<=3);
  const categories=oldCategories('2026-09-11');
  assert.deepEqual(categories.map(c=>c.title),['9/16 実力テスト対策','9/15 英語小テスト対策','9/11 小テスト対策']);
  assert.deepEqual(categories.map(c=>c.past),[false,false,false]);
  assert.equal(categories[2].status,'今日のテスト');
  assert.deepEqual(oldCategories('2026-09-12').map(c=>c.past),[false,false,true]);
  assert.deepEqual(oldCategories('2026-09-16').map(c=>c.past),[false,true,true]);
  assert.equal(oldCategories('2026-09-16')[0].status,'今日のテスト');
  assert.ok(oldCategories('2026-09-17').every(c=>c.past));
  assert.ok(testPrepCategories('2027-01-01').filter(c=>!c.evergreen).every(c=>c.past));
});
test('中間テストは期間の最終日まで開催中で、化学の教科へ移動できる',()=>{
  const first=date=>testPrepCategories(date).find(c=>c.subject==='🧪 化学基礎' && c.date==='2026-10-13');
  assert.equal(first('2026-10-12').status,'これからのテスト');
  for(const date of ['2026-10-13','2026-10-16','2026-10-19']){
    assert.equal(first(date).status,'テスト期間中');
    assert.equal(first(date).past,false);
  }
  assert.equal(first('2026-10-20').past,true);
  assert.equal(first('2026-10-20').status,'過去のテスト');
  assert.equal(first('2026-09-25').keepSubject,true);
  assert.equal(stagesOfSubject(first('2026-09-25').subject).filter(sid=>sid.startsWith('ch1')).length,14);
  assert.ok(renderTestPrepPanel('2026-09-25').includes(`href="${first('2026-09-25').href}"`));
});
test('指定した9月の3カテゴリを非表示にし、既存単元IDと残りの入口を維持する',()=>{
  const html=renderTestPrepPanel('2026-09-12');
  const categories=testPrepCategories('2026-09-12');
  assert.deepEqual(categories.filter(c=>c.hidden).map(c=>c.title),['9/16 実力テスト対策','9/15 英語小テスト対策','9/11 小テスト対策']);
  const visibleCount=categories.filter(c=>!c.hidden).length;
  assert.match(html,new RegExp(`>${visibleCount}件`));
  assert.equal((html.match(/class="testPrepCard/g)||[]).length,visibleCount);
  assert.doesNotMatch(html,/disabled/);
  for(const item of categories){
    if(item.hidden){
      assert.ok(!html.includes(item.title));
      assert.ok(!html.includes(`#test/${item.date}`));
      assert.ok(stagesOfSubject(item.subject).length>0);
    }else{
      assert.ok(html.includes(item.title));
      assert.ok(html.includes(`href="${item.href}"`));
    }
  }
  const ids=stagesOfSubject(septemberSubject());
  assert.equal(ids.length,14);
  assert.ok(ids.every(id=>id.startsWith('sepEn')));
});
test('数学Ⅰの補助教材は試験日を決めず、通常教材と別の入口に置く',()=>{
  for(const date of ['2026-10-11','2027-01-01']){
    const item=testPrepCategories(date).find(c=>c.subject===MATH1_PREP_SUBJECT);
    assert.equal(item.subject,MATH1_PREP_SUBJECT);
    assert.equal(item.evergreen,true);
    assert.equal(item.keepSubject,undefined);
    assert.notEqual(item.subject,MATH1_SUBJECT);
    assert.equal(stagesOfSubject(item.subject).length,10);
    assert.equal(stagesOfSubject(MATH1_SUBJECT).length,44);
    assert.equal(item.past,false);
    assert.equal(item.status,'基礎から確認');
    assert.ok(renderTestPrepPanel(date).includes(`href="${item.href}"`));
  }
});

test('カテゴリの直リンクを解決し、未知のURLはホームに戻す',()=>{
  assert.equal(testPrepRoute('#test/2026-09-16'),'september16');
  assert.equal(testPrepRoute('#test/2026-09-15'),'september15');
  assert.equal(testPrepRoute('#test/2026-09-11'),'september');
  for(const hash of ['', '#home', '#test/2026-09-12', '#test/bad'])assert.equal(testPrepRoute(hash),'home');
});
test('画面のURL同期は同じカテゴリの履歴を増やさず、相対ハッシュだけを渡す',()=>{
  const previous=globalThis.window;
  const pushed=[];
  globalThis.window={location:{hash:''},history:{pushState(_state,_title,hash){pushed.push(hash);window.location.hash=hash;}}};
  try{
    syncScreenHash('#home');
    assert.equal(pushed.length,0);
    syncScreenHash('#test/2026-09-15');
    syncScreenHash('#test/2026-09-15');
    syncScreenHash('#home');
    assert.deepEqual(pushed,['#test/2026-09-15','#home']);
  }finally{globalThis.window=previous;}
});
