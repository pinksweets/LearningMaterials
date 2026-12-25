interface QuestionFields {
  q: string;
  exp: string;
  a?: boolean | number | (number | string)[];
  choices?: string[];
  accept?: string[];
  pairs?: { l: string; r: string }[];
  items?: { year: number; t: string }[];
  steps?: string[];
  blanks?: string[];
  card?: string | string[];
  hint?: string;
  lv?: string;
  time?: number;
  speech?: string;
  reading?: string;
  forceInput?: boolean;
  chemicalFormula?: boolean;
  strictNumeric?: boolean;
  plainText?: boolean;
  examPractice?: boolean;
  examSection?: string;
  points?: number;
  sourceStage?: string;
  /* 小テスト対策の写しが指す、元の問題のキー（js/word-tests.ts）。 */
  sourceKey?: string;
  learn?: { no: number; word: string; reading: string; meaning: string };
  diagram?: Parameters<typeof import('./bio-display.js').bioDiagram>[0];
  studyDiagram?: Question['diagram'];
  maDiagram?: Parameters<typeof import('./ma26-display.js').mathADiagram>[0];
  supportGraph?: Parameters<typeof import('./math-display.js').graphSvg>[0] & { label?: string };
  trig?: Parameters<typeof import('./trig-display.js').trigDiagram>[0];
  /* 一行ずつの解き方。これを持つ問題は、分数や太字を使った表示（js/rich-text.ts）になる。 */
  sol?: string[];
  miss?: StudyNote['miss'];
  /* 答えたあとに見せる図（js/figures.ts）。 */
  after?: unknown;
}

/* 問題につける、つまずきの説明。
   miss：4択は {"選択肢": 説明} か選択肢と同じ並び（正解の所は null）、○×は文字列1つ、
   数値入力は {"入れた数": 説明}、英語の入力は {"入れた語や文": 説明}、
   穴うめは {"何番目:入れた数": 説明, "何番目": 説明}。
   今ある問題には、問題データを変えずに data/stumbles_*.js から足す（キーは "単元ID-番号"）。
   exp はまとめのひとこと、after は答えたあとに見せる図。 */
export interface StudyNote {
  miss?: string | (string | null)[] | Record<string, string>;
  sol?: string[];
  hint?: string;
  exp?: string;
  after?: unknown;
  /* 問題文の前に出す、意味のひとこと。日本語がないと答えが1つに決まらない問題に付ける。 */
  lead?: string;
  /* 入力の問題で、正しいのに正解に入っていなかった書き方。採点で正解にする。 */
  also?: string[];
}

export type Question = QuestionFields & (
  | { type: 'yon' | 'ana'; a: number; choices: string[] }
  | { type: 'maru'; a: boolean }
  | { type: 'kumi'; pairs: { l: string; r: string }[] }
  | { type: 'nenpyo'; items: { year: number; t: string }[] }
  | { type: 'suji'; a: (number | string)[] }
  | { type: 'fill'; a: (number | string)[]; blanks: string[] }
  | { type: 'junban'; a: number[]; steps: string[] }
);

export type ActiveQuestion = Question & {
  _key: string;
  _page?: string | number;
};

export interface LessonCard {
  kind?: string;
  title: string;
  body: string;
  formula?: string;
  code?: string;
  checkpoint?: { q: string; a: string };
  graph?: Parameters<typeof import('./math-display.js').graphSvg>[0];
  graphStep?: number;
  diagram?: Question['diagram'];
  trig?: Question['trig'];
  guidedExample?: Parameters<typeof import('./quadratic-study.js').guidedStudyHtml>[0];
  explorer?: Parameters<typeof import('./quadratic-study.js').explorerHtml>[0];
  /* 分数や太字を使った表示にする（js/rich-text.ts）。 */
  rich?: boolean;
  /* 考えるための図（js/figures.ts）。 */
  figure?: unknown;
}

export interface Card {
  id: string;
  name: string;
  emoji: string;
  desc: string;
  kind: string;
}

export interface Unit {
  id: string;
  subject?: string;
  group?: string;
  title: string;
  desc: string;
  order: number;
  page?: ActiveQuestion['_page'];
  questions: Question[];
  cards?: Card[];
  lesson?: LessonCard[];
  lessonMath?: boolean;
  focus?: boolean;
  /* 試験日。書いておくと、テスト対策とホームの候補に自動で載り、7日前から迷宮がこの範囲に切り替わる。 */
  exam?: { title: string; date: string; endDate?: string; range?: string };
}

export type SessionMode = 'stage' | 'review' | 'boss' | 'practice' | 'leap-speed' | 'dungeon' | 'daily';
export type SessionResult = 'normal' | 'victory' | 'defeat';
export interface Answer {
  correct: boolean;
  timeUp: boolean;
  correctText: string;
  /* 「わからない・答えを確認する」で解説へ進んだ。 */
  unknown?: boolean;
  /* 選んだ選択肢の、もとの並びでの番号（○×は 1＝○、0＝×）。 */
  picked?: number;
}

export interface Session {
  sid: string;
  mode: SessionMode;
  title: string;
  list?: ActiveQuestion[];
  i?: number;
  startIndex?: number;
  correct?: number;
  combo?: number;
  maxCombo?: number;
  score?: number;
  wrongThisRun?: ActiveQuestion[];
  feverGauge?: number;
  feverLeft?: number;
  feverCount?: number;
  weakHits?: number;
  lives?: number;
  bossHP?: number;
  bossMaxHP?: number;
  bossName?: string;
  septemberReview?: boolean;
  september15Review?: boolean;
  _forceChoice?: boolean;
  _timeLeft?: number;
  _timeLimit?: number;
  _locked?: boolean;
  result?: SessionResult | null;
  resultApplied?: boolean;
  partial?: boolean;
  reportId?: string;
  reportQueued?: boolean;
  draft?: string[];
  choiceOrder?: number[] | null;
  _nenpyoOrder?: number[] | null;
  answer?: Answer | null;
  shuffledCorrect?: number;
  leapSession?: import('./leap-study.js').LeapSession;
  leapRecorded?: boolean;
  dungeonMessage?: string;
  /* 前の日までにまちがえていて、今日できた問題（採点した直後の表示用）。 */
  win?: Win | null;
  /* 終わったあとの「もう一度」。成績にも記録にも入れない。 */
  drill?: boolean;
}

/* できるようになった問題。from＝最後にまちがえた日（前の版からの引き継ぎでは空）、at＝できた日。 */
export interface Win {
  key: string;
  at: string;
  from: string;
}

export interface QuestionStats {
  seen: number;
  correct: number;
  box: number;
  due: string;
}

export interface StudyDay {
  answered: number;
  correct: number;
  subjects: Record<string, number>;
  modes: Record<string, number>;
}

export type MaterialStatus = 'available' | 'studying' | 'completed';

export interface MaterialSubjectPanel extends HTMLDetailsElement {
  _materialSearchActive?: boolean;
  _materialWasOpen?: boolean;
}

export interface TestPrepItem {
  subject: string;
  title: string;
  range: string;
  added: number;
  evergreen?: boolean;
  date?: string;
  endDate?: string;
  keepSubject?: boolean;
  unitId?: string;
  href?: string;
  hidden?: boolean;
}
