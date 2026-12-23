/* 迷宮のBGM：楽譜の長さ・音の高さ・和音との合い方と、場面ごとの選曲を確かめる。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { SCORES } from '../_site/js/music-scores.js';
import { compile, chordTones, parseLead, pitch } from '../_site/js/music.js';
import { sceneTune, mapTune } from '../_site/js/views/dungeon.js';
import { MUSIC_LABELS, musicLevel, cycleMusic } from '../_site/js/bgm.js';
import { BIOMES } from '../_site/js/dungeon.js';
import { state, load, SAVE_KEY } from '../_site/js/state.js';
import { createLocalStorage } from './helpers/env.js';

test('どの旋律も、1小節がちょうど16で、コードと同じ小節数になる',()=>{
  for(const [id,score] of Object.entries(SCORES)){
    assert.ok(score.order.every(part=>score.parts[part]),id);
    for(const [name,part] of Object.entries(score.parts)){
      const bars=part.chords.split('|');assert.equal(bars.length,8,id+name);
      if(!part.lead)continue;
      const lead=parseLead(part.lead);assert.equal(lead.length,bars.length,id+name);
      lead.forEach((bar,i)=>assert.equal(bar.reduce((sum,note)=>sum+note.length,0),16,`${id}/${name} ${i+1}小節目`));
    }
  }
});

test('旋律は聞きやすい高さにあり、のばす音のほとんどがコードの音と合う',()=>{
  for(const [id,score] of Object.entries(SCORES))for(const [name,part] of Object.entries(score.parts)){
    if(!part.lead)continue;
    const chords=part.chords.split('|').map(bar=>chordTones(bar.trim()));let long=0,match=0;
    parseLead(part.lead).forEach((bar,i)=>bar.forEach(({midi,length})=>{
      if(!midi)return;
      assert.ok(midi+(part.up||0)>=pitch('G4')&&midi+(part.up||0)<=pitch('C7'),`${id}/${name} ${midi}`);
      if(length>=6){long++;if(chords[i].includes(midi%12))match++;}
    }));
    assert.ok(match>=long*.7,`${id}/${name} ${match}/${long}`);
  }
});

test('戦闘の曲は1分以上くり返さず、どの曲も同時に鳴る音が多すぎない',()=>{
  for(const [id,score] of Object.entries(SCORES)){
    const tune=compile(score), seconds=tune.steps*15/tune.bpm;
    assert.ok(seconds>=(id==='sage'?50:60),`${id} ${seconds}秒`);
    assert.ok(tune.notes.every(note=>note.at>=0&&note.at<tune.steps&&note.length>0&&Number.isFinite(note.volume)));
    for(let at=0;at<tune.steps;at++)assert.ok(tune.notes.filter(note=>note.at===at).length<=20,id+' '+at);
  }
});

test('場面に合う曲を選ぶ',()=>{
  const run=(phase,role,floor=1)=>({phase,floor,base:0,mobId:1,map:{mobs:[{id:1,role}]}});
  assert.equal(sceneTune(run('battle','boss',5)),'boss');
  assert.equal(sceneTune(run('battle','theme',1)),'battle');
  assert.equal(sceneTune(run('battle','theme',2)),'clash');
  assert.equal(sceneTune(run('aid','theme')),'sage');
  BIOMES.forEach((_,i)=>assert.ok(SCORES[mapTune(i)]));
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
