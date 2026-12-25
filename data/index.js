/* ============================================================
   単元データの集約 — 旧 index.html の <script> 読み込み順を維持する。
   新しい data ファイルを追加したら、ここに import を1行足すこと。
============================================================ */
import * as s1 from "./s1_versailles.js";
import * as s2 from "./s2_asia.js";
import * as s3 from "./s3_eastasia.js";
import * as m1 from "./m1_suushiki.js";
import * as m2 from "./m2_shuugou.js";
import * as m3 from "./m3_nijikansuu.js";
import * as e1 from "./e1_harmony_wordorder.js";
import * as e2 from "./e2_harmony_tense.js";
import * as b1 from "./b1_visual_metabolism.js";
import * as b2 from "./b2_visual_enzymes.js";
import * as ec1 from "./ec1_denki_kairo1.js";
import * as ma1 from "./ma1_suugaku_a.js";
import * as lb1 from "./lb1_leap_basic.js";
import * as lb2 from "./lb2_leap_basic.js";
import * as lb3 from "./lb3_leap_basic.js";
import * as lb4 from "./lb4_leap_basic.js";
import * as lb5 from "./lb5_leap_basic.js";
import * as lbq from "./lbq_leap_basic.js";
import * as sep from "./sep_english.js";

import * as sep15 from "./sep15_english.js";
import * as sep16Ja from "./sep16_japanese.js";
import * as sep16Ma from "./sep16_math.js";
import * as sep16En from "./sep16_english.js";
import * as njz from "./njz_nijikansuu_zero.js";
import * as ecz from "./ecz_denki_kairo_zero.js";
import * as ch1 from "./ch1_midterm.js";

import * as chMock from "./ch1_mock.js";
import * as chFormula from "./ch1_formula.js";

import * as h26 from './h26_midterm.js';
import * as h26Mock from './h26_mock.js';
import * as e26 from './e26_midterm.js';
import * as e26Mock from './e26_mock.js';

import * as ec26 from './ec26_midterm.js';
import * as ec26Mock from './ec26_mock.js';

import * as ec26Text from './ec26_textbook.js';
import * as ec26TextMock from './ec26_textbook_mock.js';
import * as b26 from './b26_midterm.js';

import * as ma26 from './ma26_midterm.js';
import * as ma26Mock from './ma26_mock.js';
import * as mqSupport from './mq_quadratic_support.js';
import * as mqMock from './mq_quadratic_mock.js';

import * as oct27En from './oct27_english.js';
import * as oct27Mock from './oct27_english_mock.js';
import * as qi from './qi_quadratic_inequalities.js';

import * as tr from './m4_trigonometry.js';
import * as nov10En from './nov10_english.js';
import * as nov10Mock from './nov10_english_mock.js';
import * as nov17En from './nov17_english.js';
import * as nov17Mock from './nov17_english_mock.js';
import * as nov24En from './nov24_english.js';
import * as nov24Mock from './nov24_english_mock.js';
import * as maFinalTriangles from './ma_final_triangles.js';
import * as maFinalCircles from './ma_final_circles.js';
import * as maFinalMock from './ma_final_mock.js';
import * as chFinalAmount from './ch_final_amount.js';
import * as chFinalMock from './ch_final_mock.js';
import * as hFinalHistory from './h_final_history.js';
import * as hFinalMock from './h_final_mock.js';
import * as m1Final from './m1_final_practice.js';
import * as m1FinalMock from './m1_final_mock.js';
import * as eFinal from './e_final_grammar.js';
import * as eFinalMock from './e_final_mock.js';
import * as itFinal from './it_final_practice.js';
import * as itFinalMock from './it_final_mock.js';
import * as bFinal from './b_final_practice.js';
import * as bFinalMock from './b_final_mock.js';
import * as m5Rebuild from './m5_math1_rebuild.js';
import * as m6Data from './m6_data_analysis.js';
import * as e3Basics from './e3_harmony_basics.js';
import * as e4Grammar from './e4_harmony_grammar.js';
import * as ma2Counting from './ma2_counting.js';
import * as ma2Probability from './ma2_probability.js';
import * as ma2Geometry from './ma2_geometry.js';
import * as ma2Integers from './ma2_integers.js';
import * as mzJunior from './mz_junior_math.js';
import * as ewWordOrder from './ew_word_order.js';
import { BASIC_LESSONS } from './basic_lessons.js';
import { MATH1_EXPRESSIONS } from './stumbles_math1_expressions.js';
import { MATH1_LOGIC } from './stumbles_math1_logic.js';
import { MATH1_QUADRATICS } from './stumbles_math1_quadratics.js';
import { MATH1_INEQUALITIES } from './stumbles_math1_inequalities.js';
import { MATH1_TRIG } from './stumbles_math1_trig.js';
import { MATH1_DATA } from './stumbles_math1_data.js';
import { ENGLISH_BASE } from './stumbles_english_base.js';
import { ENGLISH_GROUND } from './stumbles_english_ground.js';
import { ENGLISH_VOICE } from './stumbles_english_voice.js';
import { ENGLISH_CLAUSE } from './stumbles_english_clause.js';
/* できなかったときに、もどる単元の地図 */
import { bases, needs } from './prerequisites.js';

const MODULES = [s1, s2, s3, m1, m2, m3, e1, e2, b1, b2, ec1, ma1, lb1, lb2, lb3, lb4, lb5, lbq, sep, sep15, sep16Ja, sep16Ma, sep16En, njz, ecz, ch1, chMock, chFormula, h26, h26Mock, e26, e26Mock, ec26, ec26Mock, ec26Text, ec26TextMock, b26, ma26, ma26Mock, mqSupport, mqMock, oct27En, oct27Mock, qi, tr, nov10En, nov10Mock, nov17En, nov17Mock, nov24En, nov24Mock, maFinalTriangles, maFinalCircles, maFinalMock, chFinalAmount, chFinalMock, hFinalHistory, hFinalMock, m1Final, m1FinalMock, eFinal, eFinalMock, itFinal, itFinalMock, bFinal, bFinalMock, m5Rebuild, m6Data, e3Basics, e4Grammar, ma2Counting, ma2Probability, ma2Geometry, ma2Integers, mzJunior, ewWordOrder];

/* 全単元（登録順） */
export const units = MODULES.flatMap(m => m.units);
/* 解説がなかった基礎単元に「まなぶ」を付ける（問題データは変えない） */
units.forEach(unit => { if (BASIC_LESSONS[unit.id]) Object.assign(unit, BASIC_LESSONS[unit.id]); });
/* HQ.registerCards による共有カード（現在は全ファイル未使用＝常に空） */
export const sharedCards = MODULES.flatMap(m => m.cards);
/* 今ある問題につける、つまずきの説明（問題データは変えない） */
export const stumbles = {
  ...MATH1_EXPRESSIONS, ...MATH1_LOGIC, ...MATH1_QUADRATICS, ...MATH1_INEQUALITIES, ...MATH1_TRIG, ...MATH1_DATA,
  ...ENGLISH_BASE, ...ENGLISH_GROUND, ...ENGLISH_VOICE, ...ENGLISH_CLAUSE,
};
/* できなかったときに、どこへもどるか（問題データは変えない） */
export { bases, needs };
