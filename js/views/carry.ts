/* js/views/carry.ts — 「ホーム画面に置いておく」案内と、記録のひっこし。
   記録の形とまぜ方は js/carry.ts。案内は、記録が消されることのある iPad・iPhone のブラウザで開いたときだけ出す。 */
import { mergeSaves, packSave, unpackSave } from '../carry.js';
import { icon } from '../dungeon-art.js';
import { adoptSave, readSave, starCount } from '../state.js';
import { configureReporting, reportConfig } from '../reporting.js';
import { toast } from '../utils.js';

/* iPad・iPhone だけにある値。true＝ホーム画面から開いた、false＝ブラウザで開いた。 */
export function appleHomeScreen(){return (globalThis.navigator as (Navigator & { standalone?: boolean }) | undefined)?.standalone;}

/* 締めの画面と「星の記録」に置く案内。最初の星座ができた日だけ、開いて見せる。 */
export function carryTipHtml(){
  if(appleHomeScreen()!==false || !starCount())return '';
  return `<details class="carryTip"${starCount()===3?' open':''}><summary>${icon('camp')}ホーム画面に置いておく<small>つぎから1タップ。記録も消えない</small></summary>
    <ol><li><button class="dgKey" type="button" data-carry="copy">いまの記録をコピー</button></li>
      <li>ブラウザの共有ボタン（四角から ↑ が出ているマーク）から「ホーム画面に追加」</li>
      <li>できたアイコンから開いて、「コピーした記録を貼りつける」</li></ol>
    <p>iPad や iPhone のブラウザは、7日くらい開かなかったサイトの記録を、自動で消すことがある。ホーム画面に置いたほうは、休んでも残るよ。</p></details>`;
}
/* ホーム画面から、まだ記録のない状態で開いたとき。 */
export function carryWelcomeHtml(){
  if(appleHomeScreen()!==true || starCount())return '';
  return `<section class="carryBox" aria-label="記録のひっこし"><p>ブラウザで使っていた記録は、ここに移せるよ。</p>${pasteHtml()}</section>`;
}
export function carrySettingsHtml(){
  return `<div class="carryBox"><p><b>記録のひっこし</b><br>べつの端末や、ホーム画面に置いたほうへ記録を移すとき。ここでコピーして、移した先で貼りつけてね。</p>
    <button class="btn secondary small" type="button" data-carry="copy">いまの記録をコピー</button>${pasteHtml()}</div>`;
}
export function pasteHtml(){
  return `<button class="btn secondary small" type="button" data-carry="paste">コピーした記録を貼りつける</button>
    <form data-carry-form hidden><label>ここに貼りつけてね<textarea name="record" rows="3" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea></label><button class="btn small" type="submit">記録を引きつぐ</button></form>`;
}

/* 貼りつけた文字の記録を、この端末の記録とまぜる。読めなければ false。 */
export function takeCarry(text: string){
  const pack=unpackSave(text), mine=readSave(), fresh=!starCount();
  if(!pack)return false;
  if(!adoptSave(mine?mergeSaves(mine,pack.save):pack.save))return false;
  // 学習実績の学習者コードも引きつぐ。この端末でもう勉強していたら、いまのコードのままにする。
  if(fresh && pack.report)try{configureReporting(pack.report.learner,pack.report.enabled);}catch{/* 使えないコードなら、この端末で決めたコードのまま続ける。 */}
  return true;
}
/* done＝引きついだあとの、画面の描きなおし。 */
export function bindCarry(done: ()=>void){
  const finish=(text: string)=>{
    if(!takeCarry(text))return false;
    done();toast('記録を引きついだよ。星は'+starCount()+'こ。');
    return true;
  };
  document.querySelectorAll<HTMLElement>('[data-carry="copy"]').forEach(button=>button.addEventListener('click',()=>{
    const {learner,enabled}=reportConfig(), copied=navigator.clipboard?.writeText(packSave(readSave(),learner?{learner,enabled}:null));
    if(!copied){toast('このブラウザでは、コピーできなかったよ。');return;}
    copied.then(()=>{button.textContent='コピーした';toast('記録をコピーしたよ。');},()=>toast('コピーできなかったよ。もう一度押してみてね。'));
  }));
  document.querySelectorAll<HTMLElement>('[data-carry="paste"]').forEach(button=>button.addEventListener('click',()=>{
    // 読み取りを断られたときと、中身が記録ではなかったときは、手で貼りつける欄を出す。
    const byHand=()=>{const form=button.parentElement.querySelector<HTMLFormElement>('[data-carry-form]');form.hidden=false;form.querySelector('textarea').focus();};
    const read=navigator.clipboard?.readText?.();
    if(!read){byHand();return;}
    read.then(text=>{if(!finish(text)){toast('コピーした記録が見つからなかったよ。');byHand();}},byHand);
  }));
  document.querySelectorAll<HTMLFormElement>('[data-carry-form]').forEach(form=>form.addEventListener('submit',event=>{
    event.preventDefault();
    if(!finish(form.querySelector('textarea').value))toast('記録として読めなかったよ。もう一度コピーしてみてね。');
  }));
}
