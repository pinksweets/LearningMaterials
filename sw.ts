/* ============================================================
   学習クエスト Service Worker

   戦略: network-first
   - オンライン時は常にネットワークから最新のファイルを取得する
     （キャッシュだけを見て古い問題データや修正前のコードが
     表示され続ける事故を防ぐ）。
   - オフライン時（電波が悪い場所・機内モードなど）はキャッシュに
     フォールバックし、一度開いたことがあれば学習を継続できる。

   運用ルール:
   - js/ data/ css/ icons/ 配下のアセットを追加・削除したら、
     このファイルの ASSETS を必ず更新すること。
   - ASSETS を更新したら CACHE_NAME を必ずバンプすること
     （バンプを忘れると古いキャッシュがいつまでも残り続ける）。
   - music/ の曲は大きいので ASSETS に入れず、流したときに MUSIC_CACHE へ残す。
     曲を差し替えたらファイル名の番号を上げ、KEPT_MUSIC も合わせること。
============================================================ */

const CACHE_NAME = 'gakushu-quest-v57';
/* 迷宮のBGM。中身が変わればファイル名も変わるので、端末にあればそれを使う。 */
const MUSIC_CACHE = 'gakushu-music';
const KEPT_MUSIC = [
  './music/camp-1.mp3',
  './music/trail-1.mp3',
  './music/cavern-1.mp3',
  './music/forge-1.mp3',
  './music/battle-1.mp3',
  './music/clash-1.mp3',
  './music/boss-1.mp3',
  './music/sage-1.mp3',
];
const worker = self as unknown as ServiceWorkerGlobalScope;
let cacheFallbackUntil = 0;

const ASSETS = [
  './data/_kit.js',
  './data/ma2_counting.js',
  './data/ma2_probability.js',
  './data/ma2_geometry.js',
  './data/ma2_integers.js',
  './data/mz_junior_math.js',
  './data/ew_word_order.js',
  './data/prerequisites.js',
  './data/stumbles_math1_expressions.js',
  './data/stumbles_math1_logic.js',
  './data/stumbles_math1_quadratics.js',
  './data/stumbles_math1_inequalities.js',
  './data/stumbles_math1_trig.js',
  './data/stumbles_math1_data.js',
  './data/stumbles_english_base.js',
  './data/stumbles_english_ground.js',
  './data/stumbles_english_voice.js',
  './data/stumbles_english_clause.js',
  './js/figures.js',
  './js/rich-text.js',
  './js/feedback.js',
  './data/b_final_practice.js',
  './data/b_final_mock.js',
  './data/m5_math1_rebuild.js',
  './data/m6_data_analysis.js',
  './data/e3_harmony_basics.js',
  './data/e4_harmony_grammar.js',
  './data/basic_lessons.js',
  './data/ch_final_amount.js',
  './data/ch_final_mock.js',
  './data/ma_final_triangles.js',
  './data/ma_final_circles.js',
  './data/ma_final_mock.js',
  './data/nov24_english.js',
  './data/nov24_english_mock.js',
  './data/nov17_english.js',
  './data/nov17_english_mock.js',
  './data/nov10_english.js',
  './data/nov10_english_mock.js',
  './data/m4_trigonometry.js',
  './js/trig-display.js',
  './data/qi_quadratic_inequalities.js',
  './',
  './index.html',
  './manifest.webmanifest',
  './css/style.css',
  './css/dungeon-dot.woff2',
  './icons/dungeon-art.png',
  './icons/dungeon-frame-dark.png',
  './icons/dungeon-frame-gold.png',
  './icons/dungeon-frame-stone.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png',
  './icons/apple-touch-icon.png',
  './js/ma26-display.js',
  './js/quadratic-study.js',
  './data/mq_quadratic_support.js',
  './data/mq_quadratic_mock.js',
  './data/ma26_midterm.js',
  './data/ma26_mock.js',
  './js/main.js',
  './js/content.js',
  './js/stage-merge.js',
  './js/utils.js',
  './js/answers.js',
  './js/state.js',
  './js/session.js',
  './js/reporting.js',
  './js/views/reporting.js',
  './js/math-display.js',
  './js/audio.js',
  './js/bgm.js',
  './js/music-list.js',
  './js/timer.js',
  './js/fever.js',
  './js/leap-study.js',
  './js/word-tests.js',
  './js/views/home.js',
  './js/views/materials.js',
  './js/views/start.js',
  './js/stars.js',
  './js/daily.js',
  './js/keypad.js',
  './js/carry.js',
  './js/views/daily.js',
  './js/views/sky.js',
  './js/views/carry.js',
  './js/views/subject.js',
  './js/views/math.js',
  './js/views/collection.js',
  './js/views/quiz.js',
  './js/views/results.js',
  './js/views/leap.js',
  './js/views/september.js',
  './data/sep_english.js',
  './data/sep15_english.js',
  './js/views/september15.js',
  './js/lesson.js',
  './js/bio-display.js',
  './js/views/lesson.js',
  './data/_registry.js',
  './data/index.js',
  './data/oct27_english.js',
  './data/oct27_english_mock.js',
  './data/ch1_midterm.js',
  './data/ch1_mock.js',
  './data/ch1_formula.js',
  './data/h26_midterm.js',
  './data/h26_mock.js',
  './data/h_final_history.js',
  './data/h_final_mock.js',
  './data/m1_final_practice.js',
  './data/m1_final_mock.js',
  './data/e_final_grammar.js',
  './data/e_final_mock.js',
  './data/it_final_practice.js',
  './data/it_final_mock.js',
  './data/e26_midterm.js',
  './data/e26_mock.js',
  './data/ec26_midterm.js',
  './data/ec26_mock.js',
  './data/ec26_textbook.js',
  './data/ec26_textbook_mock.js',
  './js/mock-exam.js',
  './js/dungeon-art.js',
  './js/dungeon-scene.js',
  './js/dungeon-stage.js',
  './js/dungeon-terrain.js',
  './js/dungeon.js',
  './js/views/dungeon.js',
  './js/views/dungeon-study.js',
  './data/sep16_japanese.js',
  './data/sep16_math.js',
  './data/sep16_english.js',
  './data/njz_nijikansuu_zero.js',
  './data/ecz_denki_kairo_zero.js',
  './data/s1_versailles.js',
  './data/s2_asia.js',
  './data/s3_eastasia.js',
  './data/m1_suushiki.js',
  './data/m2_shuugou.js',
  './data/m3_nijikansuu.js',
  './data/e1_harmony_wordorder.js',
  './data/e2_harmony_tense.js',
  './data/b1_visual_metabolism.js',
  './data/b2_visual_enzymes.js',
  './data/b26_midterm.js',
  './data/ec1_denki_kairo1.js',
  './data/ma1_suugaku_a.js',
  './data/lb1_leap_basic.js',
  './data/lb2_leap_basic.js',
  './data/lb3_leap_basic.js',
  './data/lb4_leap_basic.js',
  './data/lb5_leap_basic.js',
  './data/lbq_leap_basic.js',
];

worker.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  worker.skipWaiting();
});

worker.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME && key !== MUSIC_CACHE)
          .map((key) => caches.delete(key))
      )
    ).then(dropOldMusic)
  );
  worker.clients.claim();
});

async function dropOldMusic() {
  const cache = await caches.open(MUSIC_CACHE).catch(() => null);
  if (!cache) return;
  const kept = KEPT_MUSIC.map((path) => new URL(path, worker.location.href).href);
  for (const request of await cache.keys()) if (!kept.includes(request.url)) await cache.delete(request);
}

/* 曲は端末にあるものを先に使う。なければ読み込み、全部そろってから残す。 */
async function musicResponse(request: Request) {
  const cache = await caches.open(MUSIC_CACHE).catch(() => null);
  const cached = await cache?.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.status === 200) cache?.put(request, response.clone()).catch(() => {/* 空きがなくても、再生はできる。 */});
  return response;
}

worker.addEventListener('fetch', (event) => {
  const { request } = event;

  // GET 以外（POST等）は対象外。クロスオリジン（YouTube 等）も素通しする。
  if (request.method !== 'GET') return;
  if (new URL(request.url).origin !== worker.location.origin) return;
  if (new URL(request.url).pathname.endsWith('.mp3')) {
    event.respondWith(musicResponse(request));
    return;
  }

  event.respondWith(
    (async()=>{
      const cache=await caches.open(CACHE_NAME).catch(()=>null);
      if(Date.now()<cacheFallbackUntil){
        const cached=await cache?.match(request);
        if(cached)return cached;
      }
      // Some mobile/proxied connections stall instead of rejecting offline.
      // Bound network-first waiting so a cached lesson can still open promptly.
      const controller=new AbortController();
      const timeout=setTimeout(()=>controller.abort(),3000);
      try{
        const response=await fetch(request,{signal:controller.signal});
        if (response.ok) {
          try{await cache?.put(request,response.clone());}catch{/* Full storage must not block online learning. */}
        }
        return response;
      }catch{
        // Avoid paying the timeout again at every level of the ESM import graph.
        cacheFallbackUntil=Date.now()+10000;
        const cached=await cache?.match(request);
        if(cached)return cached;
        if(request.mode==='navigate')return await cache?.match('./') || Response.error();
        return Response.error();
      }finally{clearTimeout(timeout);}
    })()
  );
});
