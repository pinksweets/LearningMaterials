/* tests/helpers/screen.js — 画面1枚ぶんの最小DOMスタブ。
   app() に入れた HTML を文字列で持ち、id のついた要素が登録したイベントを実行できる。
   ブラウザの描画検証は別途行う。 */
import { createLocalStorage } from './env.js';

function node(html=''){
  return {
    html, innerHTML:html, textContent:'', value:'', style:{}, dataset:{}, disabled:false,
    classList:{add(){},remove(){},toggle(){}}, events:{},
    addEventListener(type,fn){this.events[type]=fn;}, focus(){}, select(){},
    querySelectorAll(){return [];},
    querySelector(selector){
      if(selector==='form')return {elements:{learner:{value:''},enabled:{checked:false}},addEventListener(){}};
      if(selector==='[data-retry]')return node();
      return null;
    }
  };
}

/* document・window・localStorage・sessionStorage を入れかえ、画面の中身を見る手段を返す。 */
export function installScreen(){
  const nodes=new Map(), screen=node();
  // 入れた要素そのものの id は、登録ずみのイベントごと使えるように、同じ物を指しておく。
  const register=child=>{
    const own=/^<\w+[^>]*?\bid="([^"]+)"/.exec(child.innerHTML)?.[1];
    for(const [,id] of child.innerHTML.matchAll(/\bid="([^"]+)"/g))nodes.set(id,id===own?child:attach(node()));
  };
  function attach(target){
    target.appendChild=child=>{target.innerHTML+=child.innerHTML;register(child);};
    return target;
  }
  nodes.set('app',attach(screen));nodes.set('toast',node());
  globalThis.document={
    getElementById:id=>nodes.get(id)||null, querySelectorAll:()=>[],addEventListener(){},
    querySelector:selector=>selector==='h1'?{textContent:/<h1[^>]*>(.*?)<\/h1>/.exec(screen.innerHTML)?.[1] || ''}:null,
    createElement(){const builder=node();Object.defineProperty(builder,'firstChild',{get(){return attach(node(builder.innerHTML));}});return builder;}
  };
  globalThis.window={
    location:{hash:'#home',href:'http://127.0.0.1:8012/LearningMaterials/#home'},scrollY:0,scrollTo(){},addEventListener(){},
    history:{pushState(_s,_t,hash){window.location.hash=hash;},replaceState(_s,_t,hash){window.location.hash=hash;}}
  };
  globalThis.localStorage=createLocalStorage();
  globalThis.sessionStorage=createLocalStorage();
  return {
    screen,
    toast:nodes.get('toast'),
    has:id=>!!nodes.get(id),
    html:id=>nodes.get(id)?.innerHTML ?? '',
    click(id){const target=nodes.get(id);if(!target?.events.click)throw Error(`#${id} に、押したときの動きがない`);target.events.click();}
  };
}
