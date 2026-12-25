/* js/keypad.ts — 数字で答える問題の、画面の中のテンキー。ほかのモジュールに依存しない。
   端末のキーボードを出さないので、問題文が隠れず、記号の切りかえもいらない。 */
/* 4列に並べる。最後の「消す」は2つぶんの幅。 */
export const KEYPAD_KEYS=['7','8','9','back','4','5','6','−','1','2','3','/','0','.','clear'];

/* テンキーだけで打てる答えか（整数・小数・分数と、マイナス）。 */
export function isKeypadAnswer(answer: unknown){return /^[−-]?\d+(?:\.\d+)?(?:\/[−-]?\d+)?$/.test(String(answer).trim());}
export function canUseKeypad(q: { type: string; a?: unknown }){
  if(!Array.isArray(q.a) || !q.a.length)return false;
  return q.type==='suji'?q.a.some(isKeypadAnswer):q.type==='fill' && q.a.every(isKeypadAnswer);
}
export function keypadHtml(){
  const label: Record<string, string>={back:'1字消す',clear:'全部消す','−':'マイナス','/':'分数の線','.':'小数点'};
  const face: Record<string, string>={back:'⌫',clear:'消す'};
  return `<div class="keypad" role="group" aria-label="数字のキー">${KEYPAD_KEYS.map(key=>`<button type="button" data-key="${key}"${label[key]?` aria-label="${label[key]}"`:''}${/\d/.test(key)?'':' class="keyFn"'}>${face[key]||key}</button>`).join('')}</div>
    <button type="button" class="fallbackLink keypadSwitch" data-keypad-switch>端末のキーボードで打つ</button>`;
}
/* キーを1つ押したあとの文字列。start・end は、入力欄で選んでいる範囲。 */
export function typeKey(value: string,key: string,start=value.length,end=start){
  if(key==='clear')return {value:'',at:0};
  if(key==='back'){const from=start===end?Math.max(0,start-1):start;return {value:value.slice(0,from)+value.slice(end),at:from};}
  return {value:value.slice(0,start)+key+value.slice(end),at:start+key.length};
}
/* root の中の入力欄に、テンキーで打てるようにする。欄が複数のときは、最後にさわった欄に入る。 */
export function bindKeypad(root: ParentNode,inputs: HTMLInputElement[]){
  const pad=root.querySelector<HTMLElement>('.keypad'), toggle=root.querySelector<HTMLElement>('[data-keypad-switch]');
  if(!pad || !inputs.length)return;
  let target=inputs[0];
  const mark=()=>inputs.forEach(input=>input.classList.toggle('typing',inputs.length>1 && input===target));
  inputs.forEach(input=>input.addEventListener('focus',()=>{target=input;mark();}));
  mark();
  // 押したときに入力欄から焦点が外れると、カーソルの位置がわからなくなる。
  pad.addEventListener('pointerdown',event=>event.preventDefault());
  pad.addEventListener('click',event=>{
    const key=(event.target as HTMLElement).closest<HTMLElement>('[data-key]')?.dataset.key;
    if(!key || target.disabled)return;
    const next=typeKey(target.value,key,target.selectionStart ?? undefined,target.selectionEnd ?? undefined);
    target.value=next.value;
    target.dispatchEvent(new Event('input',{bubbles:true}));
    target.focus({preventScroll:true});
    target.setSelectionRange?.(next.at,next.at);
  });
  toggle?.addEventListener('click',()=>{
    pad.hidden=true;toggle.hidden=true;
    inputs.forEach(input=>{input.inputMode='text';});
    target.blur();target.focus();
  });
}
