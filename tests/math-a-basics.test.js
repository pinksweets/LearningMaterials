/* tests/math-a-basics.test.js — 数学A「きほんから」30単元（mak1〜mak30）の検算。
   ・答えは、問題データを見ずに、全部の場合を書き出す・計算し直す・座標から測る、のどれかで出して比べる。
   ・計算に使った数が問題文と同じかも、文の一部（needs）で確かめる。
   ・図は、書きこまれた長さ・角度が、座標から測った値と合っているかを調べる。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { units } from '../_site/data/index.js';
import { answerNumber } from '../_site/js/answers.js';

const UNITS=units.filter(unit=>/^mak\d+$/.test(unit.id));
const byId=new Map(UNITS.map(unit=>[unit.id,unit]));

/* ---------- 数え上げの道具 ---------- */
const range=(from,to)=>Array.from({length:to-from+1},(_,index)=>from+index);
const permutations=(list,size=list.length)=>size===0?[[]]:list.flatMap((item,index)=>permutations([...list.slice(0,index),...list.slice(index+1)],size-1).map(rest=>[item,...rest]));
const combinations=(list,size)=>size===0?[[]]:list.flatMap((item,index)=>combinations(list.slice(index+1),size-1).map(rest=>[item,...rest]));
const words=(letters,length)=>length===0?[[]]:letters.flatMap(letter=>words(letters,length-1).map(rest=>[letter,...rest]));
const count=(list,condition)=>list.filter(condition).length;
const sum=list=>list.reduce((total,value)=>total+value,0);
const gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a);
const lcm=(a,b)=>a*b/gcd(a,b);
const fraction=(top,bottom)=>{const g=gcd(top,bottom);return bottom/g===1?String(top/g):`${top/g}/${bottom/g}`;};
const chance=(list,condition)=>fraction(count(list,condition),list.length);
const next=(line,a,b)=>Math.abs(line.indexOf(a)-line.indexOf(b))===1;
const DICE2=words(range(1,6),2), COIN=n=>words(['表','裏'],n);
const uniq=list=>new Set(list.map(item=>JSON.stringify(item))).size;
/* 丸いテーブル：回して同じになるものを1つにまとめる。 */
const roundTables=people=>permutations(people).filter(seat=>seat[0]===people[0]);
/* 名前のない組分け。 */
const splits=(people,sizes)=>uniq(permutations(people).map(line=>{const groups=[];let at=0;for(const size of sizes){groups.push(line.slice(at,at+size).sort());at+=size;}return groups.map(group=>group.join('')).sort();}));
/* 遠回りしない道。 */
const paths=(right,up)=>uniq(permutations([...'右'.repeat(right),...'上'.repeat(up)]));
const divisors=n=>range(1,n).filter(value=>n%value===0);
const isPrime=n=>n>1 && divisors(n).length===2;
const near=(value,digits=6)=>Number(value.toFixed(digits));

/* ---------- 図形の道具 ---------- */
const rad=degree=>degree*Math.PI/180, deg=value=>value*180/Math.PI;
const distance=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
const angleAt=(p,v,q)=>{const a=[p[0]-v[0],p[1]-v[1]],b=[q[0]-v[0],q[1]-v[1]];return deg(Math.acos((a[0]*b[0]+a[1]*b[1])/(Math.hypot(...a)*Math.hypot(...b))));};
const onCircle=degree=>[Math.cos(rad(degree)),Math.sin(rad(degree))];
const triangle=(ab,bc,ca)=>{const x=(ab*ab+bc*bc-ca*ca)/(2*bc);return {A:[x,Math.sqrt(ab*ab-x*x)],B:[0,0],C:[bc,0]};};
const between=(p,q,m,n)=>[(n*p[0]+m*q[0])/(m+n),(n*p[1]+m*q[1])/(m+n)];
const crossing=(p,d,q,e)=>{const w=d[0]*e[1]-d[1]*e[0],t=((q[0]-p[0])*e[1]-(q[1]-p[1])*e[0])/w;return [p[0]+d[0]*t,p[1]+d[1]*t];};
const toward=(p,q)=>[q[0]-p[0],q[1]-p[1]];
const unit=(p,q)=>{const d=distance(p,q);return [(q[0]-p[0])/d,(q[1]-p[1])/d];};
/* 角Aの二等分線（内角・外角）が直線BCと交わる点。公式は使わず、向きから求める。 */
const bisectorFoot=(t,outside=false)=>{const u=unit(t.A,t.B),v=unit(t.A,t.C),s=outside?-1:1;return crossing(t.A,[u[0]+s*v[0],u[1]+s*v[1]],t.B,toward(t.B,t.C));};
const incenter=t=>{const a=distance(t.B,t.C),b=distance(t.C,t.A),c=distance(t.A,t.B),w=a+b+c;return [(a*t.A[0]+b*t.B[0]+c*t.C[0])/w,(a*t.A[1]+b*t.B[1]+c*t.C[1])/w];};
const circumcenter=t=>{const m=between(t.A,t.B,1,1),n=between(t.B,t.C,1,1),u=toward(t.A,t.B),v=toward(t.B,t.C);return crossing(m,[-u[1],u[0]],n,[-v[1],v[0]]);};
const byAngles=(atB,atC)=>{const x=Math.tan(rad(atC))/(Math.tan(rad(atB))+Math.tan(rad(atC)));return {A:[x,x*Math.tan(rad(atB))],B:[0,0],C:[1,0]};};
/* 直線と円の交点までの長さ（点pから、向きdへ）。 */
const reach=(p,degree,r=1,c=[0,0])=>{const d=[Math.cos(rad(degree)),Math.sin(rad(degree))],f=[p[0]-c[0],p[1]-c[1]],b=f[0]*d[0]+f[1]*d[1],q=f[0]**2+f[1]**2-r*r,root=Math.sqrt(b*b-q);return [-b-root,-b+root];};
/* 円の内部をふくむ立体：頂点・辺・面を数えるための立方体。 */
const CUBE=(()=>{const names=[...'ABCDEFGH'],at={A:[0,0,1],B:[1,0,1],C:[1,1,1],D:[0,1,1],E:[0,0,0],F:[1,0,0],G:[1,1,0],H:[0,1,0]};
  const edges=combinations(names,2).filter(([p,q])=>sum(at[p].map((value,index)=>Math.abs(value-at[q][index])))===1);
  const way=([p,q])=>at[q].map((value,index)=>value-at[p][index]);
  const parallel=(e,f)=>Math.abs(sum(way(e).map((value,index)=>value*way(f)[index])))===1;
  return {at,edges,way,parallel,meets:(e,f)=>e.some(name=>f.includes(name))};})();
const others=edge=>CUBE.edges.filter(item=>item.join('')!==edge);
const reads=[];
/* 意味・言葉をたずねる問題。計算では確かめられないので、答えの文だけを固定して、人が読んで確かめる。 */
const words_=(text)=>{const value=()=>text;value.read=true;return value;};

/* ---------- 期待する答え ---------- */
const EXPECT={
  mak1:[
    [[],()=>'3人'],
    [[],()=>{const {left,both,right}=byId.get('mak1').questions[1].maDiagram;return Number(left)+Number(both)+Number(right);}],
    [['30人','18人','12人'],()=>[30+18,12,(30-12)+12+(18-12)]],
    [['40人','36人'],()=>40-36],
    [['1から30','4の倍数'],()=>count(range(1,30),n=>n%4===0)],
    [['1から50','3の倍数または5の倍数'],()=>[count(range(1,50),n=>n%3===0),count(range(1,50),n=>n%5===0),count(range(1,50),n=>n%3===0&&n%5===0),count(range(1,50),n=>n%3===0||n%5===0)]],
    [['1から50','23個','3でも5でも割り切れない'],()=>count(range(1,50),n=>n%3&&n%5)],
    [['n(A)＝35','n(B)＝28','n(A∩B)＝10'],()=>(35-10)+10+(28-10)],
    [['60個','n(A)＝35','n(B)＝28','n(A∩B)＝10'],()=>[60-35,25+10+18,60-(25+10+18)]],
    [['50人','22人','27人','9人'],()=>[50-9,22+27,range(0,22).find(both=>(22-both)+both+(27-both)===50-9)]],
  ],
  mak2:[
    [[],()=>2*3+'通り'],
    [['3種類','4種類'],()=>uniq(range(1,3).flatMap(a=>range(1,4).map(b=>[a,b])))],
    [['バスが3路線','電車が2路線'],()=>3+2+'通り'],
    [['1、2、3の3枚','2けた'],()=>[3,2,permutations([1,2,3],2).length]],
    [['和が5'],()=>count(DICE2,([a,b])=>a+b===5)],
    [['和が4以下'],()=>[...[2,3,4].map(total=>count(DICE2,([a,b])=>a+b===total)),count(DICE2,([a,b])=>a+b<=4)]],
    [['和食が3種類','洋食が4種類','2種類から1つ'],()=>[3+4,uniq([...range(1,3).map(n=>'和'+n),...range(1,4).map(n=>'洋'+n)].flatMap(food=>[1,2].map(drink=>[food,drink])))]],
    [['A、B、Cの3人','じゃんけん'],()=>words(['グー','チョキ','パー'],3).length],
    [['100円玉、50円玉、10円玉','150円'],()=>count(range(0,1).flatMap(a=>range(0,3).flatMap(b=>range(0,15).map(c=>100*a+50*b+10*c))),total=>total===150)],
    [['A、B、Cの3人','自分以外'],()=>count(permutations([0,1,2]),line=>line.every((gift,person)=>gift!==person))],
  ],
  mak3:[
    [['4人から2人','1列'],()=>[4,3,permutations(range(1,4),2).length]],
    [['₅P₂'],()=>permutations(range(1,5),2).length],
    [['4!'],()=>permutations(range(1,4)).length],
    [['順列'],words_('6人から、班長と副班長を1人ずつ決める')],
    [['6人から','班長と副班長'],()=>permutations(range(1,6),2).length],
    [['5人全員が1列'],()=>permutations(range(1,5)).length],
    [['₇P₃'],()=>permutations(range(1,7),3).length],
    [['10人の中から','第3走者'],()=>permutations(range(1,10),3).length],
    [['8人で','1位・2位・3位'],()=>{const total=permutations(range(1,8),3).length;assert.equal(8*7*6,total);return '8×7×6';}],
    [['a、b、c、d、e','3文字','左端が必ず a'],()=>[1,4,3,count(permutations([...'abcde'],3),line=>line[0]==='a')]],
  ],
  mak4:[
    [['大人2人と子ども3人','両端が大人'],()=>[2,6,count(permutations(['大1','大2','子1','子2','子3']),line=>line[0][0]==='大'&&line[4][0]==='大')]],
    [['A、B、C、Dの4人','AとBが隣り合う'],()=>[permutations(['箱','C','D']).length,2,count(permutations([...'ABCD']),line=>next(line,'A','B'))]],
    [['A、B、C、D、Eの5人','AとBが隣り合う'],()=>count(permutations([...'ABCDE']),line=>next(line,'A','B'))],
    [['A、B、C、D、Eの5人','隣り合わない'],()=>count(permutations([...'ABCDE']),line=>!next(line,'A','B'))],
    [['0、1、2、3の4枚','3けた'],()=>{const all=permutations([0,1,2,3],3).filter(n=>n[0]!==0);return [new Set(all.map(n=>n[0])).size,new Set(all.filter(n=>n[0]===1).map(n=>n[1])).size,new Set(all.filter(n=>n[0]===1&&n[1]===0).map(n=>n[2])).size,all.length];}],
    [['1、2、3、4、5の5枚','3けた','偶数'],()=>{const all=permutations(range(1,5),3).filter(n=>n[2]%2===0);return [new Set(all.map(n=>n[2])).size,new Set(all.filter(n=>n[2]===2).map(n=>n[0])).size,new Set(all.filter(n=>n[2]===2&&n[0]===1).map(n=>n[1])).size,all.length];}],
    [['隣り合う','手順'],words_(null)],
    [['男子3人と女子2人','交互'],()=>[6,2,count(permutations(['男1','男2','男3','女1','女2']),line=>line.every((p,i)=>i===0||p[0]!==line[i-1][0]))]],
    [['0、1、2、3、4の5枚','3けた'],()=>count(permutations(range(0,4),3),n=>n[0]!==0)],
    [['0、1、2、3の4枚','偶数'],()=>{const all=permutations(range(0,3),3).filter(n=>n[0]!==0&&n[2]%2===0);return [count(all,n=>n[2]===0),count(all,n=>n[2]===2),all.length];}],
  ],
  mak5:[
    [['A、B、Cの3人','丸いテーブル'],()=>roundTables([...'ABC']).length+'通り'],
    [['5人が丸い'],()=>[4,roundTables(range(1,5)).length]],
    [['6人が丸い'],()=>roundTables(range(1,6)).length],
    [['○か×','4問'],()=>words(['○','×'],4).length],
    [['3人が','4種類','同じ種類を選んでもよい'],()=>{assert.equal(words(range(1,4),3).length,4*4*4);return '4×4×4';}],
    [['1、2、3の数字をくり返し','4けた'],()=>words([1,2,3],4).length],
    [['5人が','Aの部屋かBの部屋'],()=>words(['A','B'],5).length],
    [['5人がAかBの部屋','少なくとも1人'],()=>[words(['A','B'],5).length,count(words(['A','B'],5),line=>new Set(line).size===1),count(words(['A','B'],5),line=>new Set(line).size===2)]],
    [['大人2人と子ども4人','丸いテーブル','隣り合う'],()=>{const seats=roundTables(['大1','大2','子1','子2','子3','子4']);return [5,24,2,count(seats,line=>line[1]==='大2'||line[5]==='大2')];}],
    [['大人2人と子ども4人','等間隔','向かい合う'],()=>[1,24,count(roundTables(['大1','大2','子1','子2','子3','子4']),line=>line[3]==='大2')]],
  ],
  mak6:[
    [['A、B、C、Dの4人から2人'],()=>combinations([...'ABCD'],2).length+'通り'],
    [['₅C₂'],()=>[5*4,2*1,combinations(range(1,5),2).length]],
    [['₆C₃'],()=>combinations(range(1,6),3).length],
    [['₈C₆'],()=>combinations(range(1,8),6).length],
    [['組合せ'],words_('7人から、買い出しに行く3人を選ぶ')],
    [['10人の中から','2人'],()=>combinations(range(1,10),2).length],
    [['男子4人、女子5人','男子2人と女子2人'],()=>[combinations(range(1,4),2).length,combinations(range(1,5),2).length,count(combinations(['男1','男2','男3','男4','女1','女2','女3','女4','女5'],4),group=>count(group,p=>p[0]==='男')===2)]],
    [['正六角形','3つを選んで'],()=>combinations(range(1,6),3).length],
    [['正六角形の対角線'],()=>{const pairs=combinations(range(0,5),2),side=([a,b])=>(b-a)===1||(b-a)===5;return [pairs.length,count(pairs,side),count(pairs,pair=>!side(pair))];}],
    [['男子4人、女子5人','4人を選ぶ','少なくとも1人'],()=>{const all=combinations(['男1','男2','男3','男4','女1','女2','女3','女4','女5'],4);return [all.length,count(all,group=>group.every(p=>p[0]==='男')),count(all,group=>group.some(p=>p[0]==='女'))];}],
  ],
  mak7:[
    [['4人を','A室に2人、B室に2人'],()=>combinations(range(1,4),2).length+'通り'],
    [['6人を','A室に4人、B室に2人'],()=>[combinations(range(1,6),2).length,1,combinations(range(1,6),4).length]],
    [['6人を','A室・B室・C室に2人ずつ'],()=>[combinations(range(1,6),2).length,combinations(range(1,4),2).length,1,count(words(['A','B','C'],6),line=>['A','B','C'].every(room=>count(line,x=>x===room)===2))]],
    [['4人を','2人ずつの2組','名前はつけない'],()=>splits(range(1,4),[2,2])],
    [['6人を','2人ずつの3組','名前はつけない'],()=>splits(range(1,6),[2,2,2])],
    [['a、a、a、b、b'],()=>uniq(permutations([...'aaabb']))],
    [['1、1、2、2、3'],()=>[combinations(range(1,5),2).length,combinations(range(1,3),2).length,1,uniq(permutations([1,1,2,2,3]))]],
    [['AからBまで遠回りせず'],()=>[5,2,paths(3,2)]],
    [['Pを通って'],()=>[paths(1,1),paths(2,1),paths(1,1)*paths(2,1)]],
    [['7人を','3人・2人・2人','名前はつけない'],()=>splits(range(1,7),[3,2,2])+'通り'],
  ],
  mak8:[
    [['3以上'],()=>chance(range(1,6),n=>n>=3)],
    [['和が5'],()=>count(DICE2,([a,b])=>a+b===5)],
    [['和が7'],()=>chance(DICE2,([a,b])=>a+b===7)],
    [['2個とも同じ目'],()=>[DICE2.length,count(DICE2,([a,b])=>a===b),DICE2.length/count(DICE2,([a,b])=>a===b)]],
    [['硬貨を2枚','1枚が表で、1枚が裏'],()=>chance(COIN(2),line=>count(line,x=>x==='表')===1)],
    [['赤玉3個と白玉2個','同時に2個','2個とも赤'],()=>{const all=combinations(['赤1','赤2','赤3','白1','白2'],2),hit=g=>g.every(x=>x[0]==='赤');return [all.length,count(all,hit),chance(all,hit)];}],
    [['1から20','3の倍数'],()=>chance(range(1,20),n=>n%3===0)],
    [['積が奇数'],()=>chance(DICE2,([a,b])=>a*b%2===1)],
    [['A、B、C、D、Eの5人','Aが左端'],()=>chance(permutations([...'ABCDE']),line=>line[0]==='A')],
    [['10本のくじ','当たりが4本','1本ずつ'],()=>{const all=combinations(range(1,10),2),hit=g=>count(g,n=>n<=4)===1;return [all.length,count(all,hit),chance(all,hit)];}],
  ],
  mak9:[
    [['排反'],()=>{const events={'「1の目が出る」':n=>n===1,'「偶数の目が出る」':n=>n%2===0,'「3の倍数の目が出る」':n=>n%3===0,'「3以上の目が出る」':n=>n>=3,'「奇数の目が出る」':n=>n%2===1,'「2以下の目が出る」':n=>n<=2};
      const free=byId.get('mak9').questions[0].choices.filter(choice=>{const [a,b]=choice.split('と').reduce((parts,piece)=>{if(piece.startsWith('「'))parts.push(piece);else parts[parts.length-1]+='と'+piece;return parts;},[]);assert.ok(events[a]&&events[b],choice);return !range(1,6).some(n=>events[a](n)&&events[b](n));});assert.equal(free.length,1);return free[0];}],
    [['赤玉3個、白玉4個、青玉2個'],()=>[3+4,3+4+2,fraction(7,9)]],
    [['2/5','はずれる'],()=>fraction(5-2,5)],
    [['3枚','少なくとも1枚は表'],()=>{const rest=COIN(3).filter(line=>!line.includes('表'));assert.deepEqual(rest,[['裏','裏','裏']]);return '3枚とも裏';}],
    [['硬貨を3枚','少なくとも1枚は表'],()=>[COIN(3).length,count(COIN(3),line=>!line.includes('表')),chance(COIN(3),line=>line.includes('表'))]],
    [['赤玉3個と白玉4個','同じ色'],()=>{const all=combinations(['赤1','赤2','赤3','白1','白2','白3','白4'],2);return [all.length,count(all,g=>g.every(x=>x[0]==='赤')),count(all,g=>g.every(x=>x[0]==='白')),chance(all,g=>g[0][0]===g[1][0])];}],
    [['少なくとも1個は6'],()=>chance(DICE2,pair=>pair.includes(6))],
    [['1から30','2の倍数または3の倍数'],()=>[2,3,6].map(k=>count(range(1,30),n=>n%k===0)).concat(chance(range(1,30),n=>n%2===0||n%3===0))],
    [['10本のくじ','当たりが3本','少なくとも1本'],()=>chance(combinations(range(1,10),2),g=>g.some(n=>n<=3))],
    [['和が10以下'],()=>chance(DICE2,([a,b])=>a+b<=10)],
  ],
  mak10:[
    [['硬貨が表','5以上'],()=>chance(['表','裏'].flatMap(c=>range(1,6).map(n=>[c,n])),([c,n])=>c==='表'&&n>=5)],
    [['赤3個と白2個','赤1個と白3個'],()=>[fraction(3,5),fraction(1,4),chance(['赤','赤','赤','白','白'].flatMap(a=>['赤','白','白','白'].map(b=>a+b)),x=>x==='赤赤')]],
    [['1回目が表、2回目が表、3回目が裏'],()=>chance(COIN(3),line=>line.join('')==='表表裏')],
    [['3回','ちょうど2回'],()=>count(words(['○','×'],3),line=>count(line,x=>x==='○')===2)],
    [['硬貨を3回','ちょうど2回'],()=>chance(COIN(3),line=>count(line,x=>x==='表')===2)],
    [['4回','1の目がちょうど1回'],()=>{const all=words(range(1,6),4);assert.equal(chance(all,line=>count(line,n=>n===1)===1),'125/324');return [4,3];}],
    [['3回','1の目がちょうど2回'],()=>chance(words(range(1,6),3),line=>count(line,n=>n===1)===2)],
    [['2/3','3試合','2勝'],()=>chance(words([1,1,0],3),line=>sum(line)===2)],
    [['＋2','−1','4回','＋2の位置'],()=>{const hit=line=>sum(line.map(x=>x==='表'?2:-1))===2,all=COIN(4);return [count(all.find(hit),x=>x==='表'),count(all,hit),chance(all,hit)];}],
    [['Aは 1/2','Bは 1/3','Cは 1/4','少なくとも1人'],()=>chance(range(1,2).flatMap(a=>range(1,3).flatMap(b=>range(1,4).map(c=>[a,b,c]))),line=>line.includes(1))],
  ],
  mak11:(()=>{
    const people=[...Array(12).fill('男運'),...Array(6).fill('男他'),...Array(8).fill('女運'),...Array(14).fill('女他')];
    const inside=(among,hit)=>{const list=people.filter(p=>p.includes(among));return chance(list,p=>p.includes(hit));};
    const draws=permutations(range(1,10),2), win=n=>n<=3;
    return [
      [['40人'],()=>{assert.equal(people.length,40);return count(people,p=>p.includes('運'));}],
      [['運動部の人の中から','女子'],()=>inside('運','女')],
      [['女子の中から','運動部'],()=>inside('女','運')],
      [['偶数','4以上'],()=>[3,count([2,4,6],n=>n>=4),chance([2,4,6],n=>n>=4)]],
      [['10本','当たりが3本','2人とも'],()=>[fraction(3,10),chance(draws.filter(([a])=>a===1),([,b])=>win(b)),chance(draws,([a,b])=>win(a)&&win(b))]],
      [['赤玉4個と白玉2個','2回とも赤'],()=>chance(permutations(range(1,6),2),([a,b])=>a<=4&&b<=4)],
      [['赤玉3個と白玉5個','1回目が白','2回目が赤'],()=>chance(permutations(range(1,8),2).filter(([a])=>a>3),([,b])=>b<=3)],
      [['10本','当たりが3本','Bが当たる'],()=>chance(draws,([,b])=>win(b))],
      [['少なくとも1個は6','10以上'],()=>{const some=DICE2.filter(pair=>pair.includes(6)),hit=([a,b])=>a+b>=10;return [some.length,count(some,hit),chance(some,hit)];}],
      [['Aが60％','Bが40％','Aが2％、Bが3％','1000個'].map(text=>text.replace('Aが60％','機械Aが60％').replace('Bが40％','機械Bが40％')),()=>[1000*60/100*2/100,1000*40/100*3/100,fraction(12,24)]],
    ];
  })(),
  mak12:[
    [['500円の当たりが1本','100円の当たりが3本','6本は0円'],()=>sum([500,100,100,100,0,0,0,0,0,0])],
    [['10本','800円'],()=>800/10],
    [['さいころを1個'],()=>[sum(range(1,6)),sum(range(1,6))/6]],
    [['赤玉の個数'],()=>{const all=combinations(['赤1','赤2','赤3','白1','白2'],2),p=k=>chance(all,g=>count(g,x=>x[0]==='赤')===k);assert.deepEqual([p(0),p(1)],['1/10','3/5']);return p(2);}],
    [['硬貨を2枚'],()=>{const all=COIN(2),heads=line=>count(line,x=>x==='表');return [chance(all,l=>heads(l)===1),chance(all,l=>heads(l)===2),sum(all.map(heads))/all.length];}],
    [['赤玉3個と白玉2個','同時に2個'],()=>{const all=combinations(['赤1','赤2','赤3','白1','白2'],2),reds=g=>count(g,x=>x[0]==='赤');return [count(all,g=>reds(g)===1),count(all,g=>reds(g)===2),sum(all.map(reds))/all.length];}],
    [['6の目なら600円','4か5の目なら150円'],()=>sum([0,0,0,150,150,600])/6],
    [['参加費100円','300円'],()=>{const mean=sum([0,0,0,0,0,300])/6;assert.equal(mean,50);return `期待値は${mean}円なので、参加費より少なくて損`;}],
    [['1/10の確率で1000円','1/2の確率で300円'],()=>`Qのほうが${300/2-1000/10}円高い`],
    [['3枚のカード 1、2、3','大きいほう'],()=>{const all=combinations([1,2,3],2).map(pair=>Math.max(...pair));return [count(all,x=>x===2),count(all,x=>x===3),fraction(sum(all),all.length)];}],
  ],
  mak13:[
    [['50°','60°'],()=>180-50-60],
    [['外角'],()=>50+60],
    [['AB＝AC','∠A＝40°'],()=>near(angleAt([0,0],[1,0],onCircle(40)))],
    [['2：3＝6：□'],()=>6*3/2],
    [['□：4＝3：2'],()=>4*3/2],
    [['AD＝4、AB＝6、BC＝9'],()=>{const t=triangle(6,9,7.5);return near(distance(between(t.A,t.B,4,2),between(t.A,t.C,4,2)));}],
    [['AD：DB＝2：1'],()=>{const t=triangle(6,9,7.5);return fraction(1,1)&&ratio(distance(between(t.A,t.B,2,1),between(t.A,t.C,2,1)),9);}],
    [['AD＝3、DB＝2、AE＝6'],()=>{const t=triangle(5,12,10),D=between(t.A,t.B,3,2),E=crossing(D,[1,0],t.A,toward(t.A,t.C));assert.equal(near(distance(t.A,E)),6);return near(distance(E,t.C));}],
    [['AO＝4、OD＝6、AB＝6'],()=>{const A=[-2,3],O=[0,0],B=[4,3],k=6/4;return near(distance([-A[0]*k,-A[1]*k],[-B[0]*k,-B[1]*k])/distance(A,B)*6);}],
    [['6 と 8'],()=>Math.hypot(6,8)],
  ],
  mak14:[
    [['長さ10','3：2 に内分'],()=>between([0,0],[10,0],3,2)[0]],
    [[],()=>{const {A,B,P}=byId.get('mak14').questions[1].maDiagram.pts;return `${ratio(P[0]-A[0],P[0]-B[0])} に外分する`;}],
    [['AB＝6','3：1 に外分'],()=>{const Q=between([0,0],[6,0],3,-1)[0];assert.equal(ratio(Q,Q-6),'3：1');return [2,6/2,Q-6,Q];}],
    [['AP：PB＝2：3、AQ＝4'],()=>{const t=triangle(8,12,10),P=between(t.A,t.B,2,3),Q=crossing(P,[1,0],t.A,toward(t.A,t.C));assert.equal(near(distance(t.A,Q)),4);return near(distance(Q,t.C));}],
    [['いつでも成り立つ'],()=>{const t=triangle(7,8,5),D=bisectorFoot(t);assert.equal(near(distance(t.B,D)/distance(D,t.C)),near(7/5));assert.notEqual(near(distance(t.B,D)),near(distance(D,t.C)));assert.notEqual(near(angleAt(t.A,D,t.C)),90);return 'BD：DC＝AB：AC';}],
    [['AB＝6、AC＝4、BC＝5'],()=>{const t=triangle(6,5,4),D=bisectorFoot(t);return [2,near(distance(t.B,D)),near(distance(D,t.C))];}],
    [['AB＝9、AC＝6、BC＝10','BDの長さ'],()=>{const t=triangle(9,10,6);return near(distance(t.B,bisectorFoot(t)));}],
    [['BD＝4、DC＝3、AB＝8'],()=>range(1,14).find(ca=>ca+8>7&&Math.abs(8-ca)<7&&near(distance(triangle(8,7,ca).B,bisectorFoot(triangle(8,7,ca))))===4)],
    [['AB＝6、AC＝4、BC＝3','外角'],()=>{const t=triangle(6,3,4),E=bisectorFoot(t,true);assert.equal(ratio(distance(t.B,E),distance(E,t.C)),'3：2');return [2,near(3/(distance(t.B,E)-distance(E,t.C))),near(distance(t.C,E))];}],
    [['AB＝6、AC＝4、BC＝5','DEの長さ'],()=>{const t=triangle(6,5,4),D=bisectorFoot(t),E=bisectorFoot(t,true);return [near(distance(D,t.C)),near(distance(t.C,E)),near(distance(D,E))];}],
  ],
  mak15:[
    [['頂点から、同じ距離'],()=>{const t=triangle(7,8,6),O=circumcenter(t);assert.equal(near(distance(O,t.A)),near(distance(O,t.B)));assert.equal(near(distance(O,t.A)),near(distance(O,t.C)));return '外心';}],
    [['AM＝9'],()=>{const t=triangle(10,8,Math.sqrt(2*81+2*16-100)),M=between(t.B,t.C,1,1),G=[sum([t.A[0],t.B[0],t.C[0]])/3,sum([t.A[1],t.B[1],t.C[1]])/3];assert.equal(near(distance(t.A,M)),9);return near(distance(t.A,G));}],
    [['∠IBC＝25°、∠ICB＝35°'],()=>{const t=byAngles(50,70),I=incenter(t);assert.deepEqual([near(angleAt(I,t.B,t.C)),near(angleAt(I,t.C,t.B))],[25,35]);return [50,70,near(angleAt(t.B,t.A,t.C))];}],
    [['内心','∠A＝80°'],()=>{const found=[30,44,60].map(b=>{const t=byAngles(b,100-b);return near(angleAt(t.B,incenter(t),t.C));});assert.equal(new Set(found).size,1);return [100,50,found[0]];}],
    [['外心','∠OBC＝20°'],()=>{const t={A:onCircle(110),B:onCircle(200),C:onCircle(340)};assert.equal(near(angleAt([0,0],t.B,t.C)),20);return [near(angleAt([0,0],t.C,t.B)),near(angleAt(t.B,[0,0],t.C)),near(angleAt(t.B,t.A,t.C))];}],
    [['外心','∠A＝65°'],()=>{const t=byAngles(60,55),O=circumcenter(t);assert.equal(near(angleAt(t.B,t.A,t.C)),65);return near(angleAt(t.B,O,t.C));}],
    [['∠OAB＝30°、∠OBC＝25°'],()=>{const A=onCircle(90),B=onCircle(90+120),C=onCircle(90+120+130),O=[0,0];assert.deepEqual([near(angleAt(O,A,B)),near(angleAt(O,B,C))],[30,25]);return near(angleAt(O,A,C));}],
    [['BC＝12','平行'],()=>{const t=triangle(11,12,9),G=[sum([t.A[0],t.B[0],t.C[0]])/3,sum([t.A[1],t.B[1],t.C[1]])/3];return near(distance(crossing(G,[1,0],t.A,toward(t.A,t.B)),crossing(G,[1,0],t.A,toward(t.A,t.C))));}],
    [['面積が18'],()=>{const t={A:[2,6],B:[0,0],C:[6,0]},G=[8/3,2];return 6*G[1]/2;}],
    [['5、12、13'],()=>{const t=triangle(13,12,5);assert.equal(near(angleAt(t.A,t.C,t.B)),90);return [5*12/2,(5+12+13)/2,near(incenter(t)[1])];}],
  ],
  mak16:[
    [['AR/RB×BP/PC×□＝1'],()=>{cevaCheck(3,2,4,3);return 'CQ/QA';}],
    [['AR＝3、RB＝2、BP＝4、PC＝3、QA＝6'],()=>[3/2*4/3,fraction(1,2),near(6*cevaCheck(3,2,4,3))]],
    [['AR：RB＝1：2、BP：PC＝3：1'],()=>ratio(cevaCheck(1,2,3,1),1)],
    [['1周の順番'],words_('A→R→B→P→C→Q→A')],
    [['AR：RB＝2：1、BP：PC＝3：1'],()=>[2/1*3/1,fraction(1,6),near(1/menelausCheck(2,1,3,1))]],
    [['メネラウスの定理を使う'],words_('三角形を、1本の直線が横切っているとき')],
    [['AR＝3、RB＝2、BC＝6、CP＝6、QA＝6'],()=>near(6*menelausCheck(3,2,6+6,6))],
    [['AR：RB＝2：1、BP：PC＝1：2'],()=>{const t={A:[1,5],B:[0,0],C:[6,0]},R=between(t.A,t.B,2,1),P=between(t.B,t.C,1,2),O=crossing(t.A,toward(t.A,P),t.C,toward(t.C,R));const k=near(distance(t.A,O)/distance(O,P));return [2,fraction(1,k),k];}],
    [['AO：OP＝3：1'],()=>fraction(1,3+1)],
    [['Pは辺BCの真ん中','AR：RB＝3：2'],()=>ratio(1,cevaCheck(3,2,1,1))],
  ],
  mak17:[
    [['∠Bの向かい'],()=>'辺CA'],
    [['AB＝7、BC＝5、CA＝6'],()=>{const t=triangle(7,5,6),a={'∠A':angleAt(t.B,t.A,t.C),'∠B':angleAt(t.A,t.B,t.C),'∠C':angleAt(t.A,t.C,t.B)};return Object.keys(a).sort((x,y)=>a[y]-a[x])[0];}],
    [['∠A＝50°、∠B＝70°'],()=>{const t=byAngles(70,60),s={'辺AB':distance(t.A,t.B),'辺BC':distance(t.B,t.C),'辺CA':distance(t.C,t.A)};return Object.keys(s).sort((x,y)=>s[y]-s[x])[0];}],
    [['三角形ができる'],()=>{const ok=byId.get('mak17').questions[3].choices.filter(choice=>{const [a,b,c]=choice.split('、').map(Number).sort((x,y)=>x-y);return a+b>c;});assert.equal(ok.length,1);return ok[0];}],
    [['4、7、x'],()=>{const ok=range(1,200).map(n=>n/10).filter(x=>x+4>7&&x+7>4&&4+7>x);assert.deepEqual([ok[0],ok[ok.length-1]],[3.1,10.9]);return [11,3];}],
    [['4と9','二等辺三角形'],()=>{const ok=[4,9].filter(x=>{const [a,b,c]=[4,9,x].sort((p,q)=>p-q);return a+b>c;});assert.equal(ok.length,1);return String(ok[0]);}],
    [['4、7、x','整数'],()=>count(range(1,30),x=>x+4>7&&4+7>x)],
    [['AB＝8、BC＝6、CA＝7'],()=>{const t=triangle(8,6,7),a={'∠A':angleAt(t.B,t.A,t.C),'∠B':angleAt(t.A,t.B,t.C),'∠C':angleAt(t.A,t.C,t.B)};return Object.keys(a).sort((x,y)=>a[y]-a[x]).join('＞');}],
    [['垂線の足をH'],()=>{for(const q of [-3,-.1,.2,5])assert.ok(1<Math.hypot(1,q));return 'PH＜PQ';}],
    [['x、x＋2、x＋5'],()=>range(1,20).find(x=>x+(x+2)>x+5)],
  ],
  mak18:[
    [['∠AOB＝100°'],()=>near(angleAt(onCircle(220),onCircle(80),onCircle(320)))],
    [['∠APB＝35°'],()=>{assert.equal(near(angleAt(onCircle(235),onCircle(130),onCircle(305))),35);return near(angleAt(onCircle(235),onCircle(60),onCircle(305)));}],
    [['直径','∠PAB＝28°'],()=>{const A=onCircle(180),B=onCircle(0),P=onCircle(56);assert.equal(near(angleAt(P,A,B)),28);return near(angleAt(P,B,A));}],
    [['∠A＝75°'],()=>quad(75,85).C],
    [['∠A＝80°、∠B＝70°'],()=>[quad(80,70).C,quad(80,70).D]],
    [['∠A＝85°','∠DCE'],()=>near(180-quad(85,80).C)],
    [['∠BDC＝40°、∠DBC＝30°'],()=>{const [A,B,C,D]=[100,200,280,340].map(onCircle);assert.deepEqual([near(angleAt(B,D,C)),near(angleAt(D,B,C))],[40,30]);return [near(angleAt(B,C,D)),near(angleAt(B,A,D))];}],
    [['∠BOD＝140°'],()=>{const [A,B,C,D]=[100,200,280,340].map(onCircle);assert.equal(near(angleAt(B,[0,0],D)),140);return [near(angleAt(B,A,D)),near(angleAt(B,C,D))];}],
    [['いつでも円に内接'],()=>{assert.equal(75+105,180);assert.notEqual(90+80,180);return '∠A＝75°、∠C＝105° のとき';}],
    [['AB＝AD、∠C＝100°'],()=>{const [A,B,C,D]=[90,190,290,350].map(onCircle);assert.equal(near(distance(A,B)),near(distance(A,D)));assert.equal(near(angleAt(B,C,D)),100);return near(angleAt(A,B,D));}],
  ],
  mak19:[
    [['PA＝7'],()=>7],
    [['半径5','距離が3'],()=>count([-1,1],s=>Number.isFinite(s*Math.sqrt(25-9)))+'個'],
    [['半径が3、OP＝5'],()=>[90,Math.sqrt(25-9)]],
    [['∠P＝50°'],()=>{const P=[1/Math.sin(rad(25)),0],A=onCircle(65),B=onCircle(-65);assert.equal(near(angleAt(A,P,B)),50);assert.equal(near(angleAt([0,0],A,P)),90);return near(angleAt(A,[0,0],B));}],
    [['∠BATと同じ'],()=>{const t=chordTangent(50,65);assert.equal(t.C,t.T);assert.notEqual(t.B,t.T);assert.notEqual(t.A,t.T);return '∠ACB';}],
    [['∠BAT＝60°、∠ABC＝70°'],()=>{const t=chordTangent(60,70);assert.deepEqual([t.T,t.B],[60,70]);return [t.C,t.A];}],
    [['AB＝7、BC＝8、CA＝5'],()=>{const t=triangle(7,8,5),I=incenter(t),u=unit(t.A,t.B),x=(I[0]-t.A[0])*u[0]+(I[1]-t.A[1])*u[1];return [2,near(x)];}],
    [['∠P＝40°','大きいほうの弧'],()=>{const P=[1/Math.sin(rad(20)),0],A=onCircle(70),B=onCircle(-70);assert.equal(near(angleAt(A,P,B)),40);const found=[100,170,200].map(at=>near(angleAt(A,onCircle(at),B)));assert.equal(new Set(found).size,1);return found[0];}],
    [['AB＝6、BC＝7、CD＝5'],()=>6+5-7],
    [['CA＝6、CB＝8、AB＝10'],()=>{const t=triangle(10,8,6);assert.equal(near(angleAt(t.A,t.C,t.B)),90);return [2,near(incenter(t)[1])];}],
  ],
  mak20:(()=>{
    /* 円の外の点：P=(-d,0)、半径1の円。PAの長さが near になる向きを探して、もう1本の直線の長さを測る。 */
    const product=(d)=>{const values=[2,7,12].map(angle=>{const [a,b]=reach([-d,0],angle);return a*b;});assert.ok(values.every(v=>Math.abs(v-values[0])<1e-9));return values[0];};
    assert.ok(product(1.7)>0);
    return [
      [['PA＝3、PB＝8、PC＝4'],()=>3*8/4],
      [['正しい式'],()=>{const [a,b]=reach([-1.5,.2],5),[c,d]=reach([-1.5,.2],-20);assert.equal(near(a*b),near(c*d));assert.notEqual(near(a*(b-a)),near(c*(d-c)));assert.notEqual(near(a*c),near(b*d));assert.notEqual(near(a+b),near(c+d));return 'PA×PB＝PC×PD';}],
      [['PA＝2、PB＝9、PC＝3'],()=>[2*9,2*9/3]],
      [['PA＝4、AB＝5、PC＝3'],()=>[4+5,4*9,4*9/3]],
      [['PA＝4、PB＝9'],()=>Math.sqrt(4*9)],
      [['PT＝6、PA＝3'],()=>36/3-3],
      [['PA＝3、AB＝5、PC＝4'],()=>[3+5,3*8/4,3*8/4-4]],
      [['PT＝6、AB＝5'],()=>[36,range(1,40).find(x=>x*(x+5)===36)]],
      [['半径5','距離が3'],()=>{const [a,b]=reach([3,0],65,5);return [5-3,5+3,near(-a*b)];}],
      [['4点A、B、C、D'],()=>{const ok=byId.get('mak20').questions[9].choices.filter(choice=>{const [a,b,c,d]=choice.match(/\d+/g).map(Number);return a*b===c*d;});assert.equal(ok.length,1);return ok[0];}],
    ];
  })(),
  mak21:[
    [['半径5','半径3','距離が8'],()=>relation(5,3,8)],
    [['半径5','半径3','距離が6'],()=>relation(5,3,6)],
    [['半径5','半径3','内接'],()=>{assert.equal(relation(5,3,2),'内からくっつく（内接）');return 5-3;}],
    [['半径4','外接','距離は10'],()=>range(1,20).find(r=>relation(4,r,10)==='外からくっつく（外接）')],
    [['はなれている'],()=>commonTangents(3,2,8)+'本'],
    [['外接'],()=>commonTangents(3,2,5)+'本'],
    [['半径6','半径1','13'],()=>[6-1,tangentLength(6,1,13)]],
    [['半径5','半径2','距離は5'],()=>tangentLength(5,2,5)],
    [['半径3','半径2','13','間を横切る'],()=>[3+2,tangentLength(3,-2,13)]],
    [['5、6、7'],()=>{const all=range(1,9).flatMap(a=>range(1,9).flatMap(b=>range(1,9).map(c=>[a,b,c]))).filter(([a,b,c])=>a+b===5&&b+c===6&&c+a===7);assert.equal(all.length,1);return [sum(all[0]),Math.min(...all[0]),Math.max(...all[0])];}],
  ],
  mak22:[
    [['コンパス'],words_('同じ長さを、別の場所にうつす')],
    [['垂直二等分線'],()=>{for(const y of [-2,0,3])assert.equal(distance([0,y],[-1,0]),distance([0,y],[1,0]));return 'AとBから、同じ距離にある';}],
    [['3：2 に内分'],words_(null)],
    [['1：3 に内分'],()=>1+3],
    [['2：3 に内分','5つ'],()=>`${range(1,5).find(n=>ratio(n,5-n)==='2：3')}番目`],
    [['長さ1と3'],()=>{const h=Math.sqrt(2*2-1*1);return [1+3,near(h*h)];}],
    [['√6'],()=>{const ok=byId.get('mak22').questions[6].choices.filter(choice=>{const [a,b]=choice.match(/\d+/g).map(Number),r=(a+b)/2;return near(Math.sqrt(r*r-(r-a)**2))===near(Math.sqrt(6));});assert.equal(ok.length,1);return ok[0];}],
    [['1：a＝b：x'],()=>formula('mak22',7,(a,b)=>a*b/1)],
    [['b：a＝1：x'],()=>formula('mak22',8,(a,b)=>a/b)],
    [['OPを直径とする円'],()=>{const P=[2.5,0],A=onCircle(deg(Math.acos(1/2.5)));assert.equal(near(distance(A,[1.25,0])),1.25);assert.equal(near(angleAt([0,0],A,P)),90);return '直径に対する円周角だから、∠OAP＝90°になる';}],
  ],
  mak23:[
    [['ABと平行'],()=>count(others('AB'),e=>CUBE.parallel(e,['A','B']))],
    [['交わって','垂直'],()=>count(others('AB'),e=>CUBE.meets(e,['A','B'])&&!CUBE.parallel(e,['A','B']))],
    [['ねじれの位置にある辺はどれ'],()=>{const ok=byId.get('mak23').questions[2].choices.filter(choice=>{const e=[...choice.slice(1)].sort();return !CUBE.meets(e,['A','B'])&&!CUBE.parallel(e,['A','B']);});assert.equal(ok.length,1);return ok[0];}],
    [['ねじれの位置','全部で何本'],()=>count(others('AB'),e=>!CUBE.meets(e,['A','B'])&&!CUBE.parallel(e,['A','B']))],
    [['三角柱'],()=>[3*2,3+2,3*3]],
    [['平面と垂直'],words_('平面の上の、交わる2本の直線と垂直なとき')],
    [['直線ABと直線DG'],()=>{const a=CUBE.way(['A','B']),b=CUBE.way(['D','G']);return near(deg(Math.acos(Math.abs(sum(a.map((v,i)=>v*b[i])))/(Math.hypot(...a)*Math.hypot(...b)))));}],
    [['正多面体'],()=>regular().length],
    [['正三角形8枚'],()=>{const solid=regular().find(([p,,,,f])=>p===3&&f===8);return [solid[3],solid[2]];}],
    [['正五角形12枚'],()=>{const solid=regular().find(([p,,,,f])=>p===5&&f===12);return [solid[3],solid[2]];}],
  ],
  mak24:[
    [['18の正の約数'],()=>divisors(18).length],
    [['3の倍数'],()=>only('mak24',1,n=>n%3===0)],
    [['4の倍数'],()=>only('mak24',2,n=>n%4===0)],
    [['52□','9の倍数'],()=>{const ok=range(0,9).filter(d=>(520+d)%9===0);assert.equal(ok.length,1);return ok[0];}],
    [['234は6の倍数'],()=>{assert.equal(234%6,0);return '偶数で、位の和も3の倍数だから、6の倍数';}],
    [['7□4','3の倍数'],()=>count(range(0,9),d=>(704+10*d)%3===0)],
    [['12','自然数'],()=>count(range(1,12),x=>12%x===0)],
    [['6','整数'],()=>count(range(-6,6),x=>x&&6%x===0)],
    [['(x−1)(y＋2)＝5'],()=>{const all=range(1,20).flatMap(x=>range(1,20).map(y=>[x,y])).filter(([x,y])=>(x-1)*(y+2)===5);assert.equal(all.length,1);return [all[0][0]-1,...all[0]];}],
    [['xy＋2x＋y＝5'],()=>{const all=range(-50,50).flatMap(x=>range(-50,50).map(y=>[x,y])).filter(([x,y])=>x*y+2*x+y===5);assert.ok(all.every(([x,y])=>(x+1)*(y+2)===7));return [7,all.length];}],
  ],
  mak25:[
    [['素数はどれ'],()=>only('mak25',0,isPrime)],
    [['20以下の素数'],()=>count(range(1,20),isPrime)],
    [['60を素因数分解'],()=>{const ok=byId.get('mak25').questions[2].choices.filter(choice=>{const parts=choice.split('×').flatMap(part=>{const [,base,power]=/^(\d+)([²³]?)$/.exec(part);return Array(power==='²'?2:power==='³'?3:1).fill(Number(base));});return parts.every(isPrime)&&parts.reduce((a,b)=>a*b,1)===60;});assert.equal(ok.length,1);return ok[0];}],
    [['72を素因数分解'],()=>{const power=p=>{let n=72,k=0;while(n%p===0){n/=p;k++;}return k;};assert.equal(2**3*3**2,72);return [power(2),power(3)];}],
    [['72＝2³×3²'],()=>[4,3,divisors(72).length]],
    [['100＝2²×5²'],()=>divisors(100).length],
    [['60の約数'],()=>divisors(60).length],
    [['√(24×n)'],()=>range(1,100).find(n=>Number.isInteger(Math.sqrt(24*n)))],
    [['12＝2²×3'],()=>[1+2+4,1+3,sum(divisors(12))]],
    [['10!'],()=>{let n=sum([1])*range(1,10).reduce((a,b)=>a*b,1),k=0;while(n%2===0){n/=2;k++;}return [2,4,8].map(m=>count(range(1,10),x=>x%m===0)).concat(k);}],
  ],
  mak26:[
    [['12と18の最大公約数'],()=>gcd(12,18)],
    [['4と6の最小公倍数'],()=>range(1,100).find(n=>n%4===0&&n%6===0)],
    [['24＝2³×3、36＝2²×3²'],()=>[gcd(24,36),range(1,999).find(n=>n%24===0&&n%36===0)]],
    [['互いに素'],()=>pair('mak26',3)],
    [['12分おき','18分おき'],()=>range(1,999).find(n=>n%12===0&&n%18===0)],
    [['48cm','60cm'],()=>Math.max(...range(1,48).filter(n=>48%n===0&&60%n===0))],
    [['鉛筆48本とノート36冊'],()=>{const people=Math.max(...range(1,36).filter(n=>48%n===0&&36%n===0));return [people,48/people,36/people];}],
    [['最大公約数は6、最小公倍数は60、1つは12'],()=>{const ok=range(1,200).filter(n=>gcd(n,12)===6&&lcm(n,12)===60);assert.equal(ok.length,1);return ok[0];}],
    [['4、6、10'],()=>range(1,999).find(n=>n%4===0&&n%6===0&&n%10===0)],
    [['最大公約数が5、最小公倍数が60'],()=>{const all=range(1,60).flatMap(a=>range(a+1,60).map(b=>[a,b])).filter(([a,b])=>gcd(a,b)===5&&lcm(a,b)===60);return [all[0][0]/5*all[0][1]/5,all.length];}],
  ],
  mak27:[
    [['50を7で割った'],()=>[Math.floor(50/7),50%7]],
    [['金曜日','30日後'],()=>{const friday=new Date(Date.UTC(2026,0,2));assert.equal(friday.getUTCDay(),5);friday.setUTCDate(friday.getUTCDate()+30);return '日月火水木金土'[friday.getUTCDay()]+'曜日';}],
    [['8で割ると、商が6で余りが5'],()=>range(1,99).find(n=>Math.floor(n/8)===6&&n%8===5)],
    [['5で割ると3余る','a＋4'],()=>same(range(1,60).filter(a=>a%5===3).map(a=>(a+4)%5))],
    [['5で割ると3余る','3×a'],()=>same(range(1,60).filter(a=>a%5===3).map(a=>3*a%5))],
    [['−7 を3で割った'],()=>range(0,2).find(r=>Number.isInteger((-7-r)/3))],
    [['7で割ると3余り','7で割ると5余る'],()=>{const A=range(1,60).filter(n=>n%7===3),B=range(1,60).filter(n=>n%7===5),pairs=A.flatMap(a=>B.map(b=>[a,b]));return [same(pairs.map(([a,b])=>(a+b)%7)),same(pairs.map(([a,b])=>a*b%7))];}],
    [['2を10回','3で割った'],()=>[4%3,10/2,1024%3]],
    [['7を100回','一の位'],()=>Number(7n**100n%10n)],
    [['2乗','3で割った余り'],()=>[0,1,2].map(r=>same(range(1,60).filter(n=>n%3===r).map(n=>n*n%3)))],
  ],
  mak28:[
    [['60と42'],()=>[...euclid(60,42).rests.slice(0,2),gcd(60,42)]],
    [['143と65'],()=>String(gcd(143,65))],
    [['91と35'],()=>gcd(91,35)],
    [['323と247'],()=>[...euclid(323,247).rests.slice(0,2),gcd(323,247)]],
    [['35/91'],()=>[gcd(35,91),35/gcd(35,91),91/gcd(35,91)]],
    [['403と155'],()=>gcd(403,155)],
    [['120cm','168cm'],()=>[gcd(120,168),(120/gcd(120,168))*(168/gcd(120,168))]],
    [['1071と1029'],()=>[...euclid(1071,1029).rests.slice(0,2),gcd(1071,1029)]],
    [['互いに素'],()=>pair('mak28',8)],
    [['17x＋5y＝1'],()=>{assert.equal(17*-2+5*7,1);return [7,-2,7];}],
  ],
  mak29:[
    [['3x＋2y＝1'],()=>{const ok=byId.get('mak29').questions[0].choices.filter(choice=>{const [x,y]=choice.replace(/−/g,'-').match(/-?\d+/g).map(Number);return 3*x+2*y===1;});assert.equal(ok.length,1);return ok[0];}],
    [['2x＋3y＝12','自然数'],()=>{const all=range(1,12).flatMap(x=>range(1,12).map(y=>[x,y])).filter(([x,y])=>2*x+3*y===12);assert.equal(all.length,1);return [all[0][1],all[0][0]];}],
    [['5x＝3y'],()=>line((x,y)=>5*x===3*y,3,0,5,0)],
    [['4x−3y＝1','整数k'],()=>line((x,y)=>4*x-3*y===1,3,1,4,1)],
    [['4x−3y＝1','k＝2'],()=>[3*2+1,4*2+1,4*7-3*9]],
    [['5x＋2y＝1'],()=>{const [a,b]=line((x,y)=>5*x+2*y===1,2,1,-5,-2);return [(1-5)/2,a,b];}],
    [['4x−3y＝5','5倍'],()=>[5,5,4*5-3*5]],
    [['17×(−2)＋5×7＝1'],()=>line((x,y)=>17*x+5*y===1,5,-2,-17,7)],
    [['50円の鉛筆','80円のノート','510円'],()=>{const all=range(1,10).flatMap(x=>range(1,6).map(y=>[x,y])).filter(([x,y])=>50*x+80*y===510);assert.equal(all.length,1);return [all[0][1],all[0][0]];}],
    [['3で割ると2余り、5で割ると3余る'],()=>range(1,99).find(n=>n%3===2&&n%5===3)],
  ],
  mak30:[
    [['101₍₂₎'],()=>parseInt('101',2)],
    [['1101₍₂₎'],()=>parseInt('1101',2)],
    [['13を、2進法'],()=>(13).toString(2)+'₍₂₎'],
    [['10を、2進法'],()=>(10).toString(2)],
    [['212₍₃₎'],()=>parseInt('212',3)],
    [['25を、5進法'],()=>(25).toString(5)],
    [['1011₍₂₎＋110₍₂₎'],()=>(parseInt('1011',2)+parseInt('110',2)).toString(2)],
    [['4けた','いちばん大きい'],()=>Math.max(...range(0,99).filter(n=>n.toString(2).length===4))],
    [['0.11₍₂₎'],()=>[2,4,parseInt('11',2)/4]],
    [['17を、n進法','32₍ₙ₎'],()=>[17,range(4,20).find(n=>(17).toString(n)==='32')]],
  ],
};
function ratio(a,b){for(let q=1;q<=20;q++)for(let p=1;p<=20;p++)if(gcd(p,q)===1&&Math.abs(a/b-p/q)<1e-3)return `${p}：${q}`;return '?';}
/* チェバ：座標の上で3本目を引いて、CQ/QA を測る。 */
function cevaCheck(ar,rb,bp,pc){const t={A:[1,5],B:[0,0],C:[6,0]},R=between(t.A,t.B,ar,rb),P=between(t.B,t.C,bp,pc),O=crossing(t.A,toward(t.A,P),t.C,toward(t.C,R)),Q=crossing(t.B,toward(t.B,O),t.A,toward(t.A,t.C));return distance(t.C,Q)/distance(Q,t.A);}
/* メネラウス：BPとPCの長さから外側のPを置き、直線RPとACの交点を測る。 */
function menelausCheck(ar,rb,bp,pc){const t={A:[1,5],B:[0,0],C:[6,0]},R=between(t.A,t.B,ar,rb),P=between(t.B,t.C,bp,-pc),Q=crossing(R,toward(R,P),t.A,toward(t.A,t.C));return distance(t.C,Q)/distance(Q,t.A);}
function quad(a,b){const [A,B,C,D]=[110,205,470-2*b,205+2*a].map(onCircle);assert.deepEqual([near(angleAt(D,A,B)),near(angleAt(A,B,C))],[a,b]);return {C:near(angleAt(B,C,D)),D:near(angleAt(C,D,A))};}
function chordTangent(chord,atB){const A=onCircle(-90),B=onCircle(-90+2*chord),C=onCircle(-90-2*atB),T=[2,-1];return {T:near(angleAt(B,A,T)),A:near(angleAt(B,A,C)),B:near(angleAt(A,B,C)),C:near(angleAt(A,C,B))};}
function relation(R,r,d){return d>R+r?'はなれている':d===R+r?'外からくっつく（外接）':d>Math.abs(R-r)?'2点で交わる':d===Math.abs(R-r)?'内からくっつく（内接）':'中に入る';}
/* 共通接線の本数。外側（差）と内側（和）の組で、直角三角形が作れるかを数える。 */
function commonTangents(R,r,d){return sum([R-r,R+r].map(gap=>d>Math.abs(gap)?2:d===Math.abs(gap)?1:0));}
function tangentLength(R,r,d){const angle=Math.acos((R-r)/d),A=[R*Math.cos(angle),R*Math.sin(angle)],B=[d+r*Math.cos(angle),r*Math.sin(angle)];return near(distance(A,B));}
function regular(){const out=[];for(let p=3;p<=9;p++)for(let q=3;q<=9;q++){const w=4-(p-2)*(q-2);if(w<=0)continue;const v=4*p/w,e=2*p*q/w,f=4*q/w;assert.equal(v-e+f,2);out.push([p,q,v,e,f]);}return out;}
function only(id,index,condition){const ok=byId.get(id).questions[index].choices.filter(choice=>condition(Number(choice)));assert.equal(ok.length,1);return ok[0];}
function pair(id,index){const ok=byId.get(id).questions[index].choices.filter(choice=>gcd(...choice.split('と').map(Number))===1);assert.equal(ok.length,1);return ok[0];}
function same(list){assert.equal(new Set(list).size,1);return list[0];}
function euclid(a,b){const rests=[];while(b){rests.push(a%b);[a,b]=[b,a%b];}return {rests,last:a};}
/* x＝pk＋q、y＝rk＋s が、式の整数解の全部と一致するか。 */
function line(condition,p,q,r,s){const all=new Set(range(-40,40).flatMap(x=>range(-80,80).filter(y=>condition(x,y)).map(y=>x+','+y)));const made=new Set(range(-60,60).map(k=>[p*k+q,r*k+s]).filter(([x,y])=>Math.abs(x)<=40&&Math.abs(y)<=80).map(pair=>pair.join(',')));assert.ok(all.size>4);assert.deepEqual([...made].sort(),[...all].sort());return [p,r];}
/* 文字式の選択肢を、いくつかの数で計算して、正しいものが1つかを確かめる。 */
function formula(id,index,right){const values={'ab':(a,b)=>a*b,'a/b':(a,b)=>a/b,'a＋b':(a,b)=>a+b,'b/a':(a,b)=>b/a,'a−b':(a,b)=>a-b};const ok=byId.get(id).questions[index].choices.filter(choice=>[[3,5],[7,2],[4,9]].every(([a,b])=>Math.abs(values[choice](a,b)-right(a,b))<1e-9));assert.equal(ok.length,1);return ok[0];}

test('「きほんから」は30単元で、1単元は10問とまなぶ3枚',()=>{
  assert.deepEqual(UNITS.map(unit=>unit.id),range(1,30).map(n=>'mak'+n));
  for(const unit of UNITS){
    assert.equal(unit.questions.length,10,unit.id);
    assert.deepEqual(unit.lesson.map(card=>card.kind),['イメージ','やり方','まちがえやすい所'],unit.id);
    assert.ok(unit.lesson.every(card=>card.rich && card.checkpoint?.q && card.checkpoint?.a),unit.id+': 自分で確認');
  }
  assert.deepEqual([...new Set(UNITS.map(unit=>unit.group))],['きほんから｜場合の数','きほんから｜確率','きほんから｜図形の性質','きほんから｜整数の性質']);
  const orders=UNITS.map(unit=>unit.order);
  assert.deepEqual([...orders].sort((a,b)=>a-b),orders,'学ぶ順に並んでいる');
});

test('答えは、書き出し・計算・座標からの測定と一致する',()=>{
  let checked=0;
  for(const unit of UNITS){
    const list=EXPECT[unit.id];
    assert.equal(list?.length,10,unit.id+' の検算');
    unit.questions.forEach((q,index)=>{
      const [needs,compute]=list[index], key=unit.id+'-'+index;
      for(const text of needs)assert.ok(q.q.includes(text),`${key}: 問題文に「${text}」がない\n${q.q}`);
      if(compute.read){reads.push(key);if(compute()!==null)assert.equal(q.choices[q.a],compute(),key);return;}
      const value=compute();
      checked++;
      if(q.type==='yon')assert.equal(q.choices[q.a],String(value),key);
      else {
        const expected=[value].flat();
        assert.equal(q.a.length,expected.length,key+' の欄の数');
        expected.forEach((item,at)=>assert.ok(Math.abs(answerNumber(q.a[at])-answerNumber(String(item)))<1e-9,`${key}[${at}] 答え ${q.a[at]} / 検算 ${item}`));
      }
    });
  }
  assert.equal(checked+reads.length,300);
  assert.ok(reads.length<=8,'計算で確かめられない問題は8問まで: '+reads);
});

test('まちがえた答えには、理由がつき、正解と重ならない',()=>{
  for(const unit of UNITS)unit.questions.forEach((q,index)=>{
    const key=unit.id+'-'+index;
    assert.ok(q.sol?.length>=2,key+': 一行ずつの解き方');
    assert.ok(q.hint && q.exp,key);
    if(q.type==='yon'){
      assert.equal(new Set(q.choices).size,q.choices.length,key+': 同じ選択肢');
      assert.ok(q.choices.length>=3,key);
      q.choices.forEach((_,at)=>assert.equal(!!q.miss[at],at!==q.a,`${key} 選択肢${at}の理由`));
      const numbers=q.choices.map(answerNumber);
      if(numbers.every(value=>value!==null))assert.equal(new Set(numbers).size,numbers.length,key+': 同じ大きさの選択肢');
    }
    if(q.type==='suji'){
      const keys=Object.keys(q.miss);
      assert.ok(keys.length,key+': よくあるまちがい');
      for(const wrong of keys){assert.notEqual(answerNumber(wrong),null,key+' '+wrong);assert.ok(q.a.every(right=>answerNumber(right)!==answerNumber(wrong)),`${key}: ${wrong} は正解と同じ`);}
      assert.equal(new Set(keys.map(answerNumber)).size,keys.length,key+': 同じ数の理由が2つ');
    }
    if(q.type==='fill'){
      assert.equal(q.blanks.length,q.a.length,key);
      for(const wrong of Object.keys(q.miss)){
        const [,at,value]=/^(\d):(.+)$/.exec(wrong)||[];
        assert.ok(Number(at)<q.a.length,`${key}: ${wrong}`);
        assert.notEqual(answerNumber(value),null,`${key}: ${wrong}`);
        assert.notEqual(answerNumber(value),answerNumber(q.a[at]),`${key}: ${wrong} は正解と同じ`);
      }
    }
  });
});

test('図は、書きこんだ長さ・角度のとおりに描かれている',()=>{
  let lengths=0,angles=0,asked=0;
  const wrong=[], check=(condition,message)=>{if(!condition)wrong.push(message);};
  const digits='①②③④⑤⑥⑦⑧⑨';
  for(const unit of UNITS){
    const figures=[...unit.lesson.map((card,index)=>[unit.id+' まなぶ'+(index+1),card.figure,null]),...unit.questions.flatMap((q,index)=>[[`${unit.id}-${index}`,q.maDiagram,q],[`${unit.id}-${index} 答えのあと`,q.after,null]])].filter(item=>item[1]);
    for(const [where,fig,q] of figures){
      check(fig.alt?.length>5,where+': 図の説明');
      if(fig.kind!=='geo')continue;
      const at=name=>{assert.ok(fig.pts[name],`${where}: 点${name}がない`);return fig.pts[name];};
      for(const [name,[x,y]] of Object.entries(fig.pts))check(x>=8&&x<=492&&y>=8&&y<=330,`${where}: 点${name}(${x},${y})が枠の外`);
      for(const circle of fig.circles||[])check(circle.c[0]-circle.r>=0&&circle.c[0]+circle.r<=500&&circle.c[1]-circle.r>=0&&circle.c[1]+(circle.half?0:circle.r)<=330,where+': 円が枠の外');
      for(const [a,b] of fig.lines||[]){at(a);at(b);}
      for(const names of fig.fills||[])names.forEach(at);
      // 長さ：数字どうしは同じ縮尺。丸数字は、同じ直線の上どうしで比べる。
      const plain=(fig.labels||[]).filter(([, ,text])=>/^\d+(\.\d+)?$/.test(text)), scales=plain.map(([a,b,text])=>distance(at(a),at(b))/Number(text));
      scales.forEach(scale=>{lengths++;check(Math.abs(scale/scales[0]-1)<.02,`${where}: 長さの縮尺が合わない ${plain.map((l,i)=>l.join('')+' '+scales[i].toFixed(1)).join(' / ')}`);});
      const circled=(fig.labels||[]).filter(([, ,text])=>text.length===1&&digits.includes(text)).map(([a,b,text])=>({p:at(a),q:at(b),scale:distance(at(a),at(b))/(digits.indexOf(text)+1)}));
      circled.forEach(one=>circled.forEach(two=>{const u=unit2(one.p,one.q),v=unit2(two.p,two.q);if(Math.abs(u[0]*v[1]-u[1]*v[0])<.02){lengths++;check(Math.abs(one.scale/two.scale-1)<.03,`${where}: 丸数字の比が合わない`);}}));
      for(const [a,v,b,text] of fig.angles||[]){
        const real=angleAt(at(a),at(v),at(b));
        const number=/^(\d+)°$/.exec(text||'');
        if(number){angles++;check(Math.abs(real-Number(number[1]))<1.2,`${where}: ∠${a}${v}${b} は ${real.toFixed(1)}°（表示 ${text}）`);}
        if(q && (text==='?'||text==='x') && q.type==='suji'){asked++;check(Math.abs(real-Number(q.a[0]))<1.2,`${where}: 求める角は ${real.toFixed(1)}°（答え ${q.a[0]}）`);}
        if(q && q.type==='fill' && digits.includes(text) && text){asked++;check(Math.abs(real-Number(q.a[digits.indexOf(text)]))<1.2,`${where}: ${text}は ${real.toFixed(1)}°（答え ${q.a[digits.indexOf(text)]}）`);}
      }
      if(q && scales.length)for(const [a,b,text] of fig.labels||[]){
        if(text!=='?'&&text!=='x')continue;
        const real=distance(at(a),at(b))/scales[0], answer=q.type==='suji'?q.a[0]:q.a[q.a.length-1];
        asked++;check(Math.abs(real-Number(answer))<.12,`${where}: ${a}${b} は ${real.toFixed(2)}（答え ${answer}）`);
      }
      for(const [a,v,b] of fig.rights||[])check(Math.abs(angleAt(at(a),at(v),at(b))-90)<1.2,`${where}: ∠${a}${v}${b} が直角でない`);
      const ticks=new Map();
      for(const [a,b,n] of fig.ticks||[]){const length=distance(at(a),at(b));if(ticks.has(n))check(Math.abs(length/ticks.get(n)-1)<.02,`${where}: 印${n}の長さがちがう`);else ticks.set(n,length);}
    }
  }
  assert.deepEqual(wrong,[]);
  assert.ok(lengths>=100 && angles>=35 && asked>=30,`長さ${lengths} 角度${angles} 求める値${asked}`);
});
function unit2(p,q){const d=distance(p,q);return [(q[0]-p[0])/d,(q[1]-p[1])/d];}
