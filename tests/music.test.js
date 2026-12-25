/* 迷宮のBGM：曲の一覧と音声ファイル、くり返しの時刻、場面ごとの選曲、端末への残し方を確かめる。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync, readdirSync } from 'node:fs';
import { TUNES, resumePoint } from '../_site/js/music-list.js';
import { sceneTune, mapTune } from '../_site/js/views/dungeon.js';
import { MUSIC_LABELS, musicLevel, cycleMusic } from '../_site/js/bgm.js';
import { BIOMES } from '../_site/js/dungeon.js';
import { state, load, SAVE_KEY } from '../_site/js/state.js';
import { createLocalStorage } from './helpers/env.js';

const site=new URL('../_site/',import.meta.url);
/* MP3の長さ（秒）。先頭から順にフレームを数える。 */
function mp3Seconds(bytes){
  const rates=[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320];let at=0,frames=0;
  if(bytes.toString('latin1',0,3)==='ID3')at=10+((bytes[6]<<21)|(bytes[7]<<14)|(bytes[8]<<7)|bytes[9]);
  while(at+4<bytes.length){
    assert.ok(bytes[at]===0xff&&(bytes[at+1]&0xfe)===0xfa,'44.1kHzのMP3として読めること '+at);
    assert.equal((bytes[at+2]>>2)&3,0);
    at+=Math.floor(144000*rates[bytes[at+2]>>4]/44100)+((bytes[at+2]>>1)&1);frames++;
  }
  return frames*1152/44100;
}

test('一覧の曲はすべて音声ファイルがあり、くり返しの終わりまで入っている',()=>{
  const files=Object.values(TUNES).map(tune=>tune.file).sort();
  assert.deepEqual(readdirSync(new URL('music/',site)).map(name=>'music/'+name).sort(),files);
  for(const [id,tune] of Object.entries(TUNES)){
    const bytes=readFileSync(new URL(tune.file,site));
    assert.ok(bytes.length<3.5e6,`${id} ${bytes.length}`);
    assert.ok(mp3Seconds(bytes)>tune.end+.5,id);
    assert.ok(tune.intro<tune.start&&tune.start<tune.end,id);
    assert.ok(tune.end-tune.start>=75,`${id} は75秒以上くり返さない`);
  }
});

test('止めた所の少し前にある、フレーズの頭から流し直す',()=>{
  for(const [id,tune] of Object.entries(TUNES)){
    assert.equal(resumePoint(tune,tune.intro/2),0,id);
    assert.equal(tune.cues[0],Number(tune.intro.toFixed(3)),id);
    assert.ok(tune.cues.every((cue,i)=>!i||cue>tune.cues[i-1]),id);
    const loop=tune.end-tune.start;
    for(let at=tune.intro;at<tune.end+loop*3;at+=3.7){
      const point=resumePoint(tune,at);
      assert.ok(point<tune.end&&tune.cues.includes(point),`${id} ${at}`);
      // 何周していても、同じ所で止めたら同じ所から始まる。
      if(at>tune.start+.01)assert.equal(resumePoint(tune,at+loop),resumePoint(tune,at>=tune.end?tune.start+(at-tune.start)%loop:at),`${id} ${at}`);
    }
  }
});

test('場面に合う曲を選ぶ',()=>{
  const run=(phase,role,floor=1)=>({phase,floor,base:0,mobId:1,map:{mobs:[{id:1,role}]}});
  assert.equal(sceneTune(run('battle','boss',5)),'boss');
  assert.equal(sceneTune(run('battle','theme',1)),'battle');
  assert.equal(sceneTune(run('battle','theme',2)),'clash');
  assert.equal(sceneTune(run('aid','theme')),'sage');
  BIOMES.forEach((_,i)=>assert.ok(TUNES[mapTune(i)]));
});

test('BGMの音量は効果音と別に選べ、前から音を切っていた人には鳴らさない',()=>{
  globalThis.localStorage=createLocalStorage();
  state.settings.music=2;state.settings.sound=true;
  assert.deepEqual([cycleMusic(),cycleMusic(),cycleMusic()].map(level=>MUSIC_LABELS[level]),['小さめ','なし','ふつう']);
  assert.equal(state.settings.sound,true);
  localStorage.setItem(SAVE_KEY,JSON.stringify({settings:{sound:false}}));load();assert.equal(musicLevel(),0);
  localStorage.setItem(SAVE_KEY,JSON.stringify({settings:{sound:false,music:1}}));load();assert.equal(musicLevel(),1);
  localStorage.setItem(SAVE_KEY,JSON.stringify({settings:{sound:true}}));load();assert.equal(musicLevel(),2);
});

test('曲は一度流せば端末に残り、アプリを更新しても、使う曲だけが残る',async()=>{
  const handlers={},stores=new Map([['gakushu-quest-v1',new Map()]]);let calls=0,online=true;
  const open=async name=>{
    if(!stores.has(name))stores.set(name,new Map());
    const store=stores.get(name);
    return {match:async request=>store.get(request.url)?.clone(),put:async(request,response)=>{store.set(request.url,response);},
      keys:async()=>[...store.keys()].map(url=>({url})),delete:async request=>store.delete(request.url),addAll:async()=>{}};
  };
  vm.runInNewContext(readFileSync(new URL('sw.js',site),'utf8'),{
    self:{location:{origin:'https://example.test',href:'https://example.test/LearningMaterials/sw.js'},addEventListener(name,fn){handlers[name]=fn;},clients:{claim(){}},skipWaiting(){}},
    caches:{open,keys:async()=>[...stores.keys()],delete:async name=>stores.delete(name)},URL,Response,AbortController,setTimeout,clearTimeout,
    fetch:async()=>{calls++;if(!online)throw new Error('offline');return new Response('song');}
  });
  const ask=async file=>{let result;handlers.fetch({request:{url:'https://example.test/LearningMaterials/'+file,method:'GET'},respondWith(p){result=p;}});return (await result).text();};
  const file=TUNES.battle.file;
  assert.equal(await ask(file),'song');online=false;assert.equal(await ask(file),'song');assert.equal(calls,1);
  stores.get('gakushu-music').set('https://example.test/LearningMaterials/music/battle-0.mp3',new Response('old'));
  let done;handlers.activate({waitUntil(p){done=p;}});await done;
  assert.deepEqual([...stores.get('gakushu-music').keys()],['https://example.test/LearningMaterials/'+file]);
  assert.equal(stores.has('gakushu-quest-v1'),false);
});
