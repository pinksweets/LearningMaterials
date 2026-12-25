/* tests/stars.test.js — 勉強した日だけふえる星（本物の星座）と、「星の記録」の画面の検証 */
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { CONSTELLATIONS, RIVER_NAME, plotStars, skyOf, starPlace } from '../_site/js/stars.js';
import { state, starCount, studyDates } from '../_site/js/state.js';
import { NAV, addDays, todayStr } from '../_site/js/utils.js';
import { announceStar, starLine } from '../_site/js/views/daily.js';
import { constellationSvg, renderSky, skyNowHtml, solvedCounts, studyDetailHtml, studyGrassHtml, winsHtml } from '../_site/js/views/sky.js';
import { installScreen } from './helpers/screen.js';

const ALL=CONSTELLATIONS.reduce((sum,item)=>sum+item.stars.length,0);
const byId=id=>CONSTELLATIONS.find(item=>item.id===id);
/* 天球の上での、2つの星の間の角度（度）。 */
function apart([ra1,dec1],[ra2,dec2]){
  const r=Math.PI/180, a=(ra1-ra2)*15*r;
  return Math.acos(Math.min(1,Math.sin(dec1*r)*Math.sin(dec2*r)+Math.cos(dec1*r)*Math.cos(dec2*r)*Math.cos(a)))/r;
}
let view;
beforeEach(()=>{
  view=installScreen();NAV.current='';NAV.restoring=false;NAV.scroll={};
  Object.assign(state,{cur:null,resumeSession:null,title:'学びの見習い',totalScore:0,qStats:{},studyLog:{},leapDailySessions:{},badges:new Set(),cards:new Set(),studyMaterials:{},wins:[],daily:null,dungeon:null,testDates:{}});
});
function days(n,first='2026-01-01'){for(let i=0;i<n;i++)state.studyLog[addDays(first,i*3)]={answered:1,correct:0,subjects:{},modes:{}};}

test('星座のデータは、線が実在する星だけを結び、名前と説明がそろっている',()=>{
  assert.equal(new Set(CONSTELLATIONS.map(item=>item.id)).size,CONSTELLATIONS.length);
  assert.equal(CONSTELLATIONS[0].stars.length,3,'最初の星座は3日で完成する');
  for(const {id,name,note,stars,lines} of CONSTELLATIONS){
    assert.ok(name && note.length>10,name);
    assert.equal(new Set(stars.map(star=>star.join())).size,stars.length,name);
    for(const [ra,dec,mag] of stars)assert.ok(ra>=0 && ra<24 && Math.abs(dec)<=90 && mag<6,name+'は、肉眼で見える星だけ');
    for(const [from,to] of lines)assert.ok(from!==to && stars[from] && stars[to],name);
    const linked=new Set(lines.flat());
    // おうし座の「すばる」だけは、牛の形からはなれた1つの光として置いている。
    assert.equal(linked.size,stars.length-(id==='taurus'?1:0),name+'の星は、線でつながっている');
  }
});

test('説明に書いたとおりの位置に、星がある',()=>{
  const [betelgeuse,sirius,procyon]=byId('winter').stars, sides=[apart(betelgeuse,sirius),apart(sirius,procyon),apart(procyon,betelgeuse)];
  assert.ok(Math.max(...sides)/Math.min(...sides)<1.1,'冬の大三角は、正三角形に近い');
  // 北斗七星の先の2つの間を約5倍のばすと、北極星。
  const [dubhe,merak]=byId('dipper').stars, polaris=byId('ursaminor').stars[0], ratio=apart(dubhe,polaris)/apart(dubhe,merak);
  assert.ok(ratio>4.5 && ratio<6,'約5倍：'+ratio);
  // 東が左、北が上。オリオン座は、左上にベテルギウス、右下にリゲル。
  const orion=byId('orion'), spots=plotStars(orion,120,76,6), red=spots[0], rigel=spots[6];
  assert.equal(orion.stars[6][2],.18);
  assert.ok(red.x<rigel.x && red.y<rigel.y);
});

test('星座は、どの大きさの枠でも、はみ出さず、形がゆがまない',()=>{
  for(const item of CONSTELLATIONS)for(const [w,h] of [[64,48],[120,76],[300,60]]){
    const spots=plotStars(item,w,h,6), span=axis=>Math.max(...spots.map(p=>p[axis]))-Math.min(...spots.map(p=>p[axis]));
    for(const {x,y} of spots)assert.ok(x>=5.99 && x<=w-5.99 && y>=5.99 && y<=h-5.99,item.name);
    const wide=plotStars(item,1000,1000), ratio=(Math.max(...wide.map(p=>p.x))-Math.min(...wide.map(p=>p.x)))/(Math.max(...wide.map(p=>p.y))-Math.min(...wide.map(p=>p.y)));
    assert.ok(Math.abs(span('x')/span('y')-ratio)<.001,item.name);
    assert.match(constellationSvg(item,2,w,h),/^<svg[^>]*aria-label="[^"]+"/);
  }
});

test('1日に星1つ。何日ぶんでも、いまの星座と、できあがった星座がつながる',()=>{
  let built=0;
  for(let total=0;total<=ALL+3;total++){
    const {done,now,lit,river}=skyOf(total);
    assert.equal(done.reduce((sum,item)=>sum+item.stars.length,0)+lit+river,total);
    if(total){
      const place=starPlace(total);
      assert.equal(place.complete,done.length>built,total+'個め');
      if(place.item && !place.complete)assert.equal(place.item,now);
      built=done.length;
    }
  }
  assert.equal(skyOf(ALL).now,null);
  assert.equal(starPlace(ALL+2).index,1);
  assert.deepEqual([skyOf(-1).lit,skyOf(NaN).lit],[0,0]);
  assert.deepEqual([starLine(0),starLine(1),starLine(3),starLine(ALL+2)],['','「冬の大三角」の、1つめの星。','「冬の大三角」が、できあがった。',RIVER_NAME+'の、2個めの星。']);
});

test('星の数は、1問でも答えた日の数。LEAPの高速周回だけの日も数え、間があいても減らない',()=>{
  state.studyLog={'2026-04-01':{answered:1,correct:0},'2026-08-30':{answered:20,correct:9},'2026-08-31':{answered:0,correct:0}};
  state.leapDailySessions={'2026-04-01':2,'2026-09-10':1,'2026-09-11':0};
  assert.deepEqual(studyDates(),['2026-04-01','2026-08-30','2026-09-10']);
  assert.equal(starCount(),3);
});

test('3問の外で学んだ日も、その日の最初の1問で星のお知らせが出る',()=>{
  state.studyLog={[todayStr()]:{answered:1,correct:0}};
  announceStar(true);
  assert.equal(view.toast.textContent,'','もうともっていた日は、何度も言わない');
  announceStar(false);
  assert.match(view.toast.textContent,/今日の星がともったよ。「冬の大三角」の、1つめの星。/);
});

test('星の記録は、何もない日から全部の星座ができたあとまで開ける',()=>{
  renderSky();
  assert.match(view.screen.innerHTML,/最初の星は、今日の1問でともるよ。/);
  assert.match(view.screen.innerHTML,/何日かあけてもう一度出てくる/);
  assert.equal(window.location.hash,'#/sky');
  days(4);renderSky();
  assert.match(view.screen.innerHTML,/カシオペヤ座[\s\S]*1つめの星まで、ともった。/);
  assert.match(view.screen.innerHTML,/できあがった星座<small>1<\/small>/);
  days(ALL+2);
  assert.match(skyNowHtml(),new RegExp(RIVER_NAME+'[\\s\\S]*2この星'));
  renderSky();
  assert.equal((view.screen.innerHTML.match(/<figure>/g)||[]).length,CONSTELLATIONS.length);
});

test('解けたことのある問題の数は、あとでまちがえても減らない',()=>{
  state.qStats={'m1s1-0':{seen:3,correct:1,box:0,due:'2026-12-25'},'m1s1-1':{seen:1,correct:0,box:0,due:'2026-12-25'},'e1s1-0':{seen:1,correct:1,box:1,due:'2026-12-26'}};
  assert.deepEqual(solvedCounts(),{m1s1:1,e1s1:1});
  days(1);renderSky();
  assert.match(view.screen.innerHTML,/解けたことのある問題<small>2<\/small>/);
});

test('できるようになった問題は、新しい順に5つ。それより前は、閉じた欄に残る',()=>{
  state.wins=Array.from({length:8},(_,i)=>({key:'m1s1-'+i,at:addDays('2026-12-01',i),from:'2026-11-30'}));
  const html=winsHtml();
  assert.ok(html.indexOf('12月8日にできた')<html.indexOf('12月7日にできた'));
  const [recent,older]=html.split('<details class="winOlder">');
  assert.equal((recent.match(/class="winWhen"/g)||[]).length,5);
  assert.equal((older.match(/class="winWhen"/g)||[]).length,3);
  state.wins=[{key:'gone-3',at:'2026-12-01',from:''}];
  assert.match(winsHtml(),/何日かあけて/,'なくなった問題の記録では止まらない');
});

test('カレンダーは、休んだ日も責めずに「お休み」とだけ書き、未来の日は押せない',()=>{
  const today='2026-12-23';
  state.studyLog={'2026-12-21':{answered:3,correct:2,subjects:{'📐 数学Ⅰ':2,'英語':1}}};
  const html=studyGrassHtml(today);
  assert.equal((html.match(/data-study-date=/g)||[]).length,14*7);
  assert.match(html,/data-study-date="2026-12-21" aria-label="12月21日　3問"/);
  assert.match(html,/data-study-date="2026-12-22" aria-label="12月22日　お休み"/);
  assert.match(html,/data-study-date="2026-12-24" aria-label="12月24日" disabled/);
  assert.match(studyDetailHtml('2026-12-21'),/3問に答えて、2問正解/);
  assert.match(studyDetailHtml('2026-12-20'),/お休み$/);
});
