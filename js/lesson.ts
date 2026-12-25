import { trigDiagram } from './trig-display.js';
/* js/lesson.js — 「まなぶ→とく」レッスンカードの表示データ生成。
   DOM・state に依存しないため、ブラウザと node:test の両方で検証できる。
   単元の lesson は「①たとえ話 ②式と単位 ③よくある勘違い」の3枚固定を運用ルールとする。 */
import { escapeHtml } from './utils.js';
import { mathText, graphSvg } from './math-display.js';
import { bioDiagram } from './bio-display.js';
import { guidedStudyHtml, explorerHtml } from './quadratic-study.js';
import { figureHtml } from './figures.js';
import { richText } from './rich-text.js';
import type { LessonCard } from './types.js';

type LessonOptions = { math?: boolean; rich?: boolean };

export const LESSON_CARD_COUNT = 3;
export const LESSON_KINDS = ['たとえ話', '式と単位', 'よくある勘違い'];

export function hasLesson(stage: { lesson?: LessonCard[] }){
  return !!(stage && Array.isArray(stage.lesson) && stage.lesson.length);
}

/* 本文は "\n" 区切りの段落。数式まじりの行は mathText で MathML 化する。 */
export function lessonBodyHtml(body: string, options: LessonOptions={}){
  const render = options.rich ? richText : options.math ? (t)=>mathText(t) : (t)=>escapeHtml(t);
  return String(body||'').split('\n').filter(p=>p.trim()).map(p=>`<p>${render(p)}</p>`).join('');
}

export function lessonCardHtml(card: LessonCard, index: number, options: LessonOptions={}){
  const kind = card.kind || LESSON_KINDS[index] || '';
  if(card.rich)options={rich:true};
  const figure = (card.graph ? graphSvg(card.graph, card.graphStep ?? 2) : '') + bioDiagram(card.diagram) + trigDiagram(card.trig) + figureHtml(card.figure);
  const formula = card.formula ? `<div class="lessonFormula">${options.rich?richText(card.formula):options.math?mathText(card.formula):escapeHtml(card.formula)}</div>` : '';
  const code = card.code ? `<pre class="lessonCode"><code>${escapeHtml(card.code)}</code></pre>` : '';
  return `<article class="lessonCard" data-lesson-card="${index}">
    <div class="lessonKind">${index+1}/${LESSON_CARD_COUNT}　${escapeHtml(kind)}</div>
    <h3>${escapeHtml(card.title||'')}</h3>
    ${lessonBodyHtml(card.body, options)}
    ${card.rich ? formula + figure : ''}
    ${card.checkpoint ? `<aside><p><strong>自分で確認：</strong>${options.rich?richText(card.checkpoint.q):escapeHtml(card.checkpoint.q)}</p><details><summary>考えてから答えを見る</summary>${lessonBodyHtml(card.checkpoint.a, options)}</details></aside>` : ''}
    ${card.rich ? '' : formula}
    ${code}
    ${card.rich ? '' : figure}
    ${card.guidedExample ? guidedStudyHtml(card.guidedExample) : ''}
    ${card.explorer ? explorerHtml(card.explorer) : ''}
  </article>`;
}

export function lessonCardsHtml(lesson: LessonCard[], options: LessonOptions={}){
  return (lesson||[]).map((card,i)=>lessonCardHtml(card,i,options)).join('');
}
