/* data/_kit.js — 「一行ずつの解き方」と「つまずきの説明」を持つ問題を、短く書くための道具。
   ここで作る問題は、問題の形（type・q・a・exp・hint）に加えて、
     sol   … 一行ずつの解き方（答え合わせのあとに順に見せる）
     miss  … 選んだ答え・入れた数ごとの「どこでつまずいたか」
     maDiagram / after … 問題といっしょに見せる図 ／ 答えたあとに見せる図（js/figures.ts）
   を持つ。文の中の「1/6」「(5×4)/(2×1)」は、画面では上下に積んだ分数になる（js/rich-text.ts）。 */

const extras = ({ hint, sol, exp, fig, after }) => {
  const out = { exp, hint, sol, examPractice: true };
  if (fig) out.maDiagram = fig;
  if (after) out.after = after;
  return out;
};
/* 4択。先頭が正解、うしろは [まちがい, なぜそうなるか] の組。画面では並びを混ぜる。 */
export const yon = (lv, q, answer, wrongs, more) => ({
  type: "yon", lv, q, choices: [answer, ...wrongs.map(item => item[0])], a: 0, ...extras(more), miss: [null, ...wrongs.map(item => item[1])],
});
/* 数の入力。miss は { "入れた数": 説明 }。 */
export const suji = (lv, q, answer, miss, more) => ({
  type: "suji", lv, q, a: [String(answer)], ...extras(more), miss,
});
/* 順にうめる穴うめ。blanks は [欄の名前, 答え] の組。miss は { "何番目:入れた数": 説明 }（0から数える）。 */
export const fill = (lv, q, blanks, miss, more) => ({
  type: "fill", lv, q, blanks: blanks.map(item => item[0]), a: blanks.map(item => String(item[1])), ...extras(more), miss,
});
/* 手順の並べかえ。steps は正しい順。 */
export const junban = (lv, q, steps, more) => ({
  type: "junban", lv, q, steps, a: steps.map((_, index) => index), ...extras(more),
});

/* 「まなぶ」の3枚。イメージ → やり方 → まちがえやすい所。 */
const KINDS = ["イメージ", "やり方", "まちがえやすい所"];
export const lesson = (...cards) => cards.map(([title, body, more = {}], index) => {
  const out = { kind: KINDS[index], title, body, rich: true };
  if (more.formula) out.formula = more.formula;
  if (more.ask) out.checkpoint = { q: more.ask[0], a: more.ask[1] };
  if (more.fig) out.figure = more.fig;
  return out;
});

/* ---------- 図の座標（500×300の枠。小数第1位まで） ---------- */
const r1 = value => Math.round(value * 10) / 10;
/* 中心 c・半径 r の円の上の点。角度は右を0°として反時計回り。 */
export const onCircle = (c, r, degree) => [r1(c[0] + r * Math.cos(degree * Math.PI / 180)), r1(c[1] - r * Math.sin(degree * Math.PI / 180))];
/* 線分PQを m:n に分ける点（n を負にすると外側）。 */
export const divide = (p, q, m, n) => [r1((n * p[0] + m * q[0]) / (m + n)), r1((n * p[1] + m * q[1]) / (m + n))];
/* 直線ABと直線CDの交点。 */
export const meet = (a, b, c, d) => {
  const x = (p, q) => p[0] * q[1] - p[1] * q[0], u = [a[0] - b[0], a[1] - b[1]], v = [c[0] - d[0], c[1] - d[1]], w = x(u, v);
  return [r1((x(a, b) * v[0] - u[0] * x(c, d)) / w), r1((x(a, b) * v[1] - u[1] * x(c, d)) / w)];
};
/* 点Pから直線ABに下ろした垂線の足。 */
export const foot = (p, a, b) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy);
  return [r1(a[0] + t * dx), r1(a[1] + t * dy)];
};
/* 3辺の長さが決まった三角形。B を左下、C を右下に置く（k は1あたりの長さ）。 */
export const bySides = (b, k, ab, bc, ca) => {
  const x = (ab * ab + bc * bc - ca * ca) / (2 * bc);
  return { A: [r1(b[0] + x * k), r1(b[1] - Math.sqrt(ab * ab - x * x) * k)], B: b, C: [r1(b[0] + bc * k), b[1]] };
};
/* 両はしの角（度）が決まった三角形の、上の頂点。 */
export const apex = (b, c, atB, atC) => {
  const s = Math.tan(atB * Math.PI / 180), t = Math.tan(atC * Math.PI / 180), x = (c[0] - b[0]) * t / (s + t);
  return [r1(b[0] + x), r1(b[1] - x * s)];
};
/* 3点を通る円と、三角形にぴったり入る円。どちらも { c: 中心, r: 半径 }。 */
export const throughPoints = (a, b, c) => {
  const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1])), q = p => p[0] * p[0] + p[1] * p[1];
  const x = (q(a) * (b[1] - c[1]) + q(b) * (c[1] - a[1]) + q(c) * (a[1] - b[1])) / d, y = (q(a) * (c[0] - b[0]) + q(b) * (a[0] - c[0]) + q(c) * (b[0] - a[0])) / d;
  return { c: [r1(x), r1(y)], r: r1(Math.hypot(a[0] - x, a[1] - y)) };
};
export const insideCircle = (a, b, c) => {
  const la = Math.hypot(b[0] - c[0], b[1] - c[1]), lb = Math.hypot(c[0] - a[0], c[1] - a[1]), lc = Math.hypot(a[0] - b[0], a[1] - b[1]), w = la + lb + lc;
  const area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]));
  return { c: [r1((la * a[0] + lb * b[0] + lc * c[0]) / w), r1((la * a[1] + lb * b[1] + lc * c[1]) / w)], r: r1(area / w) };
};
/* 点 p から、角度 degree の向きに length 進んだ点（右を0°として反時計回り）。 */
export const go = (p, degree, length) => onCircle(p, length, degree);
/* 図形の図。loop("ABC") は AB・BC・CA の3本の線。 */
export const geo = (alt, pts, more = {}) => ({ kind: "geo", alt, pts, ...more });
export const loop = names => [...names].map((name, index) => [name, names[(index + 1) % names.length]]);
/* さいころ2個の表で、条件に合うマス。 */
export const cells = test => {
  const out = [];
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (test(a, b)) out.push([a, b]);
  return out;
};
