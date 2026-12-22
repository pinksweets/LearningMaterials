import { createRegistry } from "./_registry.js";
const HQ = createRegistry();
/* ============================================================
   総合英語 Harmony：英語の土台と、時制・助動詞の使い分け（eg1〜eg8）
   中学の範囲からやり直して、高校の文法につなぐ。すべてオリジナルの例文。
   各10問・レッスン3枚つき。入力問題の短縮形などの別解は accept に入れる。
============================================================ */
const OPTS = { examPractice: true };
function Y(q, answer, wrong, exp, hint, lv = "基礎") { return { type: "yon", lv, q, choices: [answer, ...wrong], a: 0, exp, hint, ...OPTS }; }
function I(q, answer, exp, hint, accept = [], lv = "標準") { return { type: "ana", lv, q, choices: [answer], a: 0, exp, hint, forceInput: true, accept, ...OPTS }; }
/* 語順の並べかえ。語句を押すか入力して答える。コンマや文末の記号は、なくても正解になる。 */
function W(ja, words, answer, exp, hint, accept = []) { return I(`語句を並べかえて、英文を作ろう。「${ja}」［${words}］`, answer, exp, hint, accept); }
function unit(n, group, title, desc, lesson, questions) {
  HQ.registerUnit({ id: "eg" + n, subject: "🇬🇧 総合英語 Harmony", group, title, desc, order: (n < 5 ? 18.9 : 32.1) + n / 100,
    lesson: lesson.map(([kind, title, body]) => ({ kind, title, body })), questions, cards: [] });
}

unit(1, "英語の土台（中学の総点検）", "be動詞と一般動詞", "「である」の文と「する」の文を区別する", [
  ["考え方", "英語の文は2種類", "英語の文は、「AはBだ・Aは〜にいる」のbe動詞の文と、「Aは〜する」の一般動詞の文に分かれるよ。\n1つの文に、この2つを並べて使うことはできない。I am play tennis. がまちがいなのは、このためだよ。"],
  ["形と例文", "主語で形が変わる", "be動詞は I am / you are / he is / they are。過去は was と were。\n一般動詞は、主語が he・she・it に置きかえられて現在のことなら -s を付けるよ。\nMy brother is a student.（兄は学生だ。）\nMy brother plays tennis.（兄はテニスをする。）"],
  ["注意点", "日本語の「は」にだまされない", "「私は犬が好きだ」は I am like dogs. ではなく I like dogs. だよ。「好きだ」は like 1語で動詞。\n「〜している」「〜される」のときだけ、be動詞の後ろに -ing や過去分詞が来るよ。"]
], [
  Y("「私の姉は看護師です。」My sister (　) a nurse.", "is", ["are", "am", "does"], "My sister は she に置きかえられるので is。「〜です」のbe動詞の文だよ。", "My sister を代名詞に直すと？"),
  Y("「彼らは昨日、忙しかった。」They (　) busy yesterday.", "were", ["was", "are", "did"], "busy は形容詞なのでbe動詞が必要。they の過去は were だよ。", "過去のbe動詞は was か were。"),
  Y("「私は犬が好きです。」に合う英文は？", "I like dogs.", ["I am like dogs.", "I am dogs like.", "I likes dogs."], "like が「好む」という動詞なので、be動詞はいらないよ。", "動詞は1つだけでよいよ。"),
  Y("「兄は毎日、電車を使います。」My brother (　) the train every day.", "uses", ["use", "is use", "using"], "My brother は三人称単数で、every day は現在の習慣。use に -s を付けるよ。", "he が主語の現在の文だね。"),
  Y("「生徒たちは体育館にいる。」に合う英文は？", "The students are in the gym.", ["The students is in the gym.", "The students are play in the gym.", "The students in the gym."], "「〜にいる」はbe動詞。主語が複数なので are だよ。", "動詞はある？ 主語は単数？ 複数？"),
  I("「ケンは昨日、早く家を出た。」Ken (　) home early yesterday. ［leave］を正しい形にして入力。", "left", "yesterday があるので過去形。leave → left だよ。", "leave は不規則に変化するよ。"),
  I("「その部屋には机が2つあります。」There (　) two desks in the room. 空所に1語を入力。", "are", "There is / are の文では、後ろの名詞に合わせるよ。two desks は複数なので are。", "後ろの two desks に合わせよう。"),
  I("「彼女は週末に英語を勉強します。」She (　) English on weekends. ［study］を正しい形にして入力。", "studies", "三人称単数の現在。study は y を i に変えて -es を付けるよ。", "y で終わる動詞の -s の付け方は？"),
  W("私の母はとても親切です。", "is / kind / my / mother / very", "My mother is very kind.", "主語 My mother＋is＋very kind。very は kind の前に置くよ。", "主語は「私の母」。"),
  W("彼は毎朝、公園を走ります。", "in / runs / every morning / the park / he", "He runs in the park every morning.", "主語＋動詞＋場所＋時の順。日本語と順番がちがうところだよ。", "英語では、場所の後に時を置こう。", ["Every morning he runs in the park.", "Every morning, he runs in the park."])
]);

unit(2, "英語の土台（中学の総点検）", "否定文と疑問文", "do・does・did と be動詞の使い分け", [
  ["考え方", "一般動詞には助っ人がいる", "be動詞は自分で前に出て疑問文を作れるよ。Is he busy?\n一般動詞は自分では動けないので、助っ人の do・does・did を呼ぶんだ。\n助っ人が来たら、時制や -s は助っ人が引き受けて、動詞は原形に戻るよ。"],
  ["形と例文", "作り方の型", "否定：He does not play golf. ／ He did not come.\n疑問：Does he play golf? ／ Did he come?\nbe動詞：He is not busy. ／ Is he busy?\n答えるときは Yes, he does. のように、聞かれた助っ人を使って返そう。"],
  ["注意点", "-s や過去形を二重に付けない", "Does she likes 〜? や I didn't went 〜. はまちがい。does や did が形の変化を引き受けているので、動詞は原形だよ。\nbe動詞の文に do を使って Do you busy? とするのもよくあるミスだよ。"]
], [
  Y("「彼女は牛乳を飲みません。」She (　) milk.", "doesn't drink", ["doesn't drinks", "isn't drink", "don't drink"], "三人称単数の否定は doesn't＋動詞の原形だよ。", "does を使ったら、動詞の形は？"),
  Y("「あなたは昨日、図書館に行きましたか。」(　) you go to the library yesterday?", "Did", ["Do", "Were", "Does"], "過去の一般動詞の疑問文なので Did。動詞は原形 go のままだよ。", "yesterday は過去。"),
  Y("「あなたのお父さんは忙しいですか。」に合う英文は？", "Is your father busy?", ["Does your father busy?", "Do your father is busy?", "Is busy your father?"], "busy は形容詞なのでbe動詞の文。be動詞を主語の前に出そう。", "この文に一般動詞はある？"),
  Y("Did they enjoy the concert? — No, they (　).", "didn't", ["don't", "weren't", "aren't"], "Did で聞かれたら did / didn't で答えるよ。", "聞かれた助っ人で返そう。"),
  Y("「私はその答えがわからなかった。」に合う英文は？", "I didn't know the answer.", ["I didn't knew the answer.", "I wasn't know the answer.", "I don't knew the answer."], "didn't の後ろは原形 know だよ。", "過去の印は didn't がもう持っているね。"),
  I("「トムは魚を食べますか。」(　) Tom eat fish? 空所に1語を入力。", "Does", "Tom は三人称単数。動詞が原形 eat なので、助っ人は Does だよ。", "eat に -s がないのはなぜ？"),
  I("「彼らは疲れていませんでした。」They (　) tired. 空所に短縮形1語を入力。", "weren't", "tired は形容詞なのでbe動詞の過去 were＋not。短縮して weren't だよ。", "be動詞の過去の否定。", ["were not"]),
  I("「彼女は昨日、宿題をしなかった。」She did not (　) her homework yesterday. 空所に1語を入力。", "do", "did not の後ろは動詞の原形。「宿題をする」の動詞は do だよ。", "「する」という意味の動詞の原形。"),
  W("あなたの兄はギターを弾きますか。", "play / does / the guitar / your brother", "Does your brother play the guitar?", "Does＋主語＋動詞の原形の順だよ。", "助っ人を最初に置こう。"),
  W("私たちは昨日、学校へ行きませんでした。", "go / we / to school / did not / yesterday", "We did not go to school yesterday.", "主語＋did not＋原形＋場所＋時の順だよ。", "did not の後ろは原形。", ["Yesterday we did not go to school.", "Yesterday, we did not go to school."])
]);

unit(3, "英語の土台（中学の総点検）", "疑問詞の疑問文", "what・when・where・why・how で尋ねる", [
  ["考え方", "知りたいところを先頭に出す", "You bought a book. の a book がわからないとき、そこを what に変えて先頭に出すよ。\n残りは、ふつうの疑問文の順番。What did you buy? の形だね。\nつまり「疑問詞＋いつもの疑問文」と覚えればOKだよ。"],
  ["形と例文", "よく使う組み合わせ", "How many books（何冊）／ How much（いくら）／ How long（どれくらいの間）／ How often（どれくらいの頻度で）\nWhere do you live? ／ Why was he late?\n主語を尋ねるときだけは順番がそのまま。Who broke the window?（だれが窓を割ったの？）"],
  ["注意点", "疑問詞のあとも疑問文の順番", "Where you live? は do が抜けているよ。\nただし、文の中に入ると I know where you live. と、ふつうの順番に戻るんだ。これを間接疑問というよ。\nWho が主語のときは do を使わない。Who did break 〜? としないようにしよう。"]
], [
  Y("「彼女はどこに住んでいますか。」(　) does she live?", "Where", ["When", "What", "Who"], "場所を尋ねるのは where だよ。", "場所を聞く語は？"),
  Y("How (　) do you play tennis? — Twice a week. 空所に合うのは？", "often", ["long", "many", "much"], "「週に2回」と頻度を答えているので How often だよ。", "答えの Twice a week は何を表している？"),
  Y("How (　) is this bag? — It's 3,000 yen. 空所に合うのは？", "much", ["many", "old", "far"], "値段を尋ねるときは How much だよ。", "答えは値段だね。"),
  Y("「昨日、何を買いましたか。」に合う英文は？", "What did you buy yesterday?", ["What you bought yesterday?", "What did you bought yesterday?", "What were you buy yesterday?"], "疑問詞＋did＋主語＋原形の順だよ。", "疑問詞の後ろは、いつもの疑問文。"),
  Y("「だれがこの窓を割ったのですか。」に合う英文は？", "Who broke this window?", ["Who did broke this window?", "Who this window broke?", "Did who break this window?"], "who が主語なので、後ろにそのまま動詞の過去形を続けるよ。", "「だれが」は主語だよ。"),
  Y("「彼がどこにいるか知っていますか。」Do you know where (　)?", "he is", ["is he", "does he is", "he does"], "文の中に入った疑問文は、主語＋動詞の順に戻るよ。", "間接疑問では、ふつうの順番。", "標準"),
  I("「この映画の長さはどれくらいですか。」How (　) is this movie? 空所に1語を入力。", "long", "時間の長さは How long で尋ねるよ。", "「長い」という意味の形容詞。"),
  I("「なぜ彼は遅れたのですか。」Why (　) he late? 空所に1語を入力。", "was", "late は形容詞なのでbe動詞の文。過去で主語が he なので was だよ。", "late は動詞ではないよ。"),
  W("あなたは本を何冊持っていますか。", "books / how / do / have / you / many", "How many books do you have?", "How many＋名詞の複数形をひとかたまりにして先頭に出し、do you have を続けるよ。", "How many の直後は？"),
  W("私は彼女がいつ来たのか知りません。", "when / don't / came / I / she / know", "I don't know when she came.", "間接疑問は when＋主語＋動詞。when did she come にはならないよ。", "when の後ろはふつうの順番。")
]);

unit(4, "英語の土台（中学の総点検）", "名詞・代名詞・前置詞", "数えられる名詞、he・his・him、at・on・in", [
  ["考え方", "英語は「1つか、2つ以上か」を気にする", "日本語では「本」だけで通じるけれど、英語では a book か books かを必ず選ぶよ。\nwater や money のように、1つ2つと数えないものには a も -s も付けないんだ。\n名詞を見たら「1つ？2つ以上？数えない？」と考えよう。"],
  ["形と例文", "代名詞と前置詞の表", "主語は he、持ち主は his、目的語は him。she・her・her、they・their・them も同じ順だよ。\n時の前置詞は、時刻が at、日や曜日が on、月・年・季節が in。\nat seven ／ on Sunday ／ in July"],
  ["注意点", "前置詞の後ろは目的語の形", "with he ではなく with him。前置詞の後ろは him・her・them の形だよ。\nmany は数えられる名詞、much は数えない名詞に使うよ。information や homework は数えない名詞なので、複数の -s を付けないよ。"]
], [
  Y("「私は彼を知っています。」I know (　).", "him", ["he", "his", "himself"], "動詞 know の目的語なので him だよ。", "「彼を」の形は？"),
  Y("「彼らの学校は駅の近くです。」(　) school is near the station.", "Their", ["They", "Them", "Theirs"], "名詞 school の前で持ち主を表すのは their だよ。", "後ろに名詞があるね。"),
  Y("The meeting starts (　) ten o'clock.", "at", ["on", "in", "to"], "時刻の前は at だよ。", "時刻は「点」のイメージ。"),
  Y("I was born (　) August.", "in", ["at", "on", "for"], "月の前は in だよ。日付まで言うときは on August 3 になるよ。", "月は長い期間なので？"),
  Y("We have practice (　) Saturdays.", "on", ["at", "in", "by"], "曜日の前は on だよ。", "日・曜日の前置詞は？"),
  Y("「私たちにはあまり時間がありません。」We don't have (　) time.", "much", ["many", "a few", "few"], "time は数えない名詞なので much だよ。", "time は1つ、2つと数える？"),
  Y("「私には情報がいくつか必要だ。」に合う英文は？", "I need some information.", ["I need some informations.", "I need an information.", "I need many information."], "information は数えない名詞なので、a も -s も付けないよ。", "information は数えない名詞。", "標準"),
  I("「彼女は私と一緒に来た。」She came with (　). 空所に1語を入力。", "me", "前置詞 with の後ろは目的語の形なので me だよ。", "I・my・？"),
  I("「2人の子どもが公園にいる。」Two (　) are in the park. ［child］を正しい形にして入力。", "children", "child の複数形は children。-s を付けない不規則な形だよ。", "man → men のような不規則な変化だよ。"),
  W("この傘はあなたのものですか。", "yours / umbrella / is / this", "Is this umbrella yours?", "yours は1語で「あなたのもの」。後ろに名詞はいらないよ。", "be動詞の疑問文だね。")
]);

unit(5, "時制の使い分け", "過去形と現在完了を見分ける", "「いつ起きたか」か「今どうか」かで選ぶ", [
  ["考え方", "写真と矢印のちがい", "過去形は、終わった出来事を写した1枚の写真。今とは切り離されているよ。\n現在完了は、過去から今に向かってのびる矢印。「今どうなっているか」を伝えたいときに使うんだ。\nI lost my key.（なくした。今あるかは不明）／ I have lost my key.（なくして、今もない）"],
  ["形と例文", "合図になる語", "過去形の合図：yesterday、last week、〜 ago、in 2020、When 〜?\n現在完了の合図：since、for、just、already、yet、ever、never、twice\nI visited Kyoto last year. ／ I have visited Kyoto twice."],
  ["注意点", "混ぜてはいけない組み合わせ", "I have seen him yesterday. はまちがい。はっきりした過去の時を言うなら過去形だよ。\nhave been to は「行ったことがある」、have gone to は「行ってしまって今ここにいない」。\nfor は期間、since は始まった時点だよ。"]
], [
  Y("I (　) this movie last week.", "saw", ["have seen", "see", "have saw"], "last week という過去の時があるので過去形だよ。", "last week はどちらの合図？"),
  Y("I (　) in this town since 2020.", "have lived", ["lived", "live", "am living"], "since 2020 は「2020年から今まで」。続いているので現在完了だよ。", "今も住んでいるね。"),
  Y("(　) you ever eaten Thai food?", "Have", ["Did", "Do", "Are"], "ever と過去分詞 eaten があるので、経験を聞く現在完了だよ。", "eaten は過去分詞。"),
  Y("We have known each other (　) ten years.", "for", ["since", "ago", "during"], "ten years は期間なので for だよ。", "「10年間」は期間？ 始まった時点？"),
  Y("「彼はロンドンへ行ってしまって、今ここにいません。」に合う英文は？", "He has gone to London.", ["He has been to London.", "He went to London last year.", "He is going to London."], "has gone to は「行ってしまった（今ここにいない）」、has been to は「行ったことがある」だよ。", "今ここにいないのは、gone と been のどちら？"),
  Y("When (　) you arrive?", "did", ["have", "do", "has"], "When で過去の時点を尋ねるときは過去形。現在完了とはいっしょに使わないよ。", "「いつ着いたか」は過去の一点だね。", "標準"),
  I("「彼女はもう昼食を食べました。」She has already (　) lunch. ［eat］を正しい形にして入力。", "eaten", "eat → ate → eaten。have / has の後ろは過去分詞だよ。", "過去分詞は ate ではないよ。"),
  I("「私は5年前にこの自転車を買った。」I (　) this bike five years ago. ［buy］を正しい形にして入力。", "bought", "five years ago があるので過去形。buy → bought だよ。", "ago は過去形の合図。"),
  W("私は2回、京都へ行ったことがあります。", "been / I / twice / Kyoto / have / to", "I have been to Kyoto twice.", "経験は have been to。回数の twice は文末に置くよ。", "「行ったことがある」は have been to。"),
  W("あなたはどれくらい日本語を勉強していますか。", "Japanese / long / you / how / been / have / studying", "How long have you been studying Japanese?", "How long＋have you been＋-ing で、今まで続いている動作の長さを尋ねるよ。", "How long を先頭に。")
]);

unit(6, "助動詞の基本", "can・must・should・may", "動詞に「気持ち」を足す語の使い方", [
  ["考え方", "動詞に味つけをする調味料", "He swims.（泳ぐ）に can を足すと He can swim.（泳げる）、must を足すと「泳がなければならない」、should なら「泳ぐべきだ」。\n助動詞は、動詞の前に置いて話し手の気持ちや判断を足す語だよ。"],
  ["形と例文", "後ろはいつも原形", "主語が何でも、助動詞の形は変わらず、後ろの動詞は原形だよ。\nShe can speak French. ／ You should not eat too much. ／ May I sit here?\n「〜しなければならない」は have to でも言えるよ。過去は had to を使おう。"],
  ["注意点", "must not と don't have to は大ちがい", "must not は「してはいけない」（禁止）。don't have to は「しなくてもよい」（必要がない）。\nmust には「〜にちがいない」という推量の意味もあるよ。He must be tired.（疲れているにちがいない）\nその反対は can't be（〜のはずがない）だよ。"]
], [
  Y("「彼女は3か国語を話せます。」She (　) three languages.", "can speak", ["can speaks", "cans speak", "is can speak"], "助動詞の後ろは原形。主語が she でも -s は付けないよ。", "助動詞の後ろの形は？"),
  Y("「ここで写真を撮ってはいけません。」You (　) take pictures here.", "must not", ["don't have to", "may", "should"], "禁止は must not だよ。don't have to だと「撮らなくてもよい」になるね。", "「してはいけない」は禁止。"),
  Y("「明日は来なくてもよいですよ。」You (　) come tomorrow.", "don't have to", ["must not", "can't", "should not"], "「必要がない」は don't have to だよ。", "禁止しているわけではないよ。"),
  Y("「早く寝たほうがいいよ。」You (　) go to bed early.", "should", ["may", "can't", "must not"], "すすめたり助言したりするときは should だよ。", "助言の助動詞。"),
  Y("He has worked for ten hours. He (　) be tired. 空所に合うのは？", "must", ["can't", "must not", "should not"], "10時間も働いたのだから「疲れているにちがいない」。推量の must だよ。", "「〜にちがいない」。", "標準"),
  Y("「それは本当のはずがない。」It (　) be true.", "can't", ["must", "may", "must not"], "「〜のはずがない」は can't be。must の推量の反対だよ。", "must not は「禁止」だったね。", "標準"),
  I("「窓を開けてもいいですか。」(　) I open the window? 空所に1語を入力（mで始まる語）。", "May", "May I 〜? は許可を求めるていねいな言い方。Can I 〜? でも言えるよ。", "Can より少していねいな語。"),
  I("「彼は昨日、働かなければならなかった。」He (　) to work yesterday. 空所に1語を入力。", "had", "must には過去の形がないので had to を使うよ。", "have to の過去。"),
  W("あなたは薬を飲むべきです。", "medicine / should / you / take / some", "You should take some medicine.", "主語＋should＋動詞の原形だよ。薬を「飲む」は take を使うよ。", "should の後ろに動詞。"),
  W("彼はすぐに出発しなければなりませんか。", "leave / he / at once / does / have to", "Does he have to leave at once?", "have to の疑問文は do / does を使うよ。", "have to は一般動詞と同じ作り方。")
]);

unit(7, "文をつなぐ", "接続詞", "because・when・if・though・that で2つの文をつなぐ", [
  ["考え方", "文と文をつなぐ接着剤", "「雨が降った」と「家にいた」。because でつなぐと理由、when でつなぐと時、though でつなぐと「〜だけれども」になるよ。\n接続詞の後ろには、主語と動詞のある文がまるごと入る。ここが前置詞とのちがいだよ。"],
  ["形と例文", "置く場所は2通り", "I stayed home because it rained.\nBecause it rained, I stayed home.（前に置いたらコンマ）\nI think that he is right.（that は省略できるよ）\nunless は「〜でないかぎり」、until は「〜するまで」、while は「〜する間」。"],
  ["注意点", "未来のことでも現在形", "「明日雨が降ったら」は If it rains tomorrow。時や条件を表す if・when の中では、未来のことでも will を使わないよ。\nbecause と so は1つの文で両方使わない。during は前置詞なので、後ろは名詞だけだよ。"]
], [
  Y("I was late (　) I missed the bus.", "because", ["so", "but", "if"], "「バスに乗り遅れたので」と理由を表しているよ。", "後ろの文は、前の文の理由？ 結果？"),
  Y("(　) it was cold, he went swimming.", "Though", ["Because", "If", "So"], "「寒かったけれども泳ぎに行った」と、予想と反対の内容をつなぐよ。", "2つの内容は、自然な流れ？ 意外な流れ？"),
  Y("If it (　) tomorrow, we will stay home.", "rains", ["will rain", "rained", "rain"], "条件を表す if の中では、未来のことでも現在形。it なので rains だよ。", "if の中に will は使わないよ。"),
  Y("I was cooking (　) he called me.", "when", ["during", "that", "or"], "「彼が電話してきたとき」。後ろに主語と動詞があるので接続詞 when だよ。", "後ろに文が続いているね。"),
  Y("(　) the vacation, I read ten books. 空所に合うのは？", "During", ["While", "When", "Because"], "後ろが名詞 the vacation だけなので、前置詞 during。while の後ろには文が必要だよ。", "後ろは文？ 名詞だけ？", "標準"),
  Y("Hurry up, (　) you will miss the train.", "or", ["and", "but", "so"], "命令文＋or は「〜しなさい、さもないと」。and なら「そうすれば」だよ。", "急がないと、どうなる？", "標準"),
  I("「彼が正しいと思う。」I think (　) he is right. 空所に1語を入力（省略もできる語）。", "that", "think の後ろに文を続ける that。会話ではよく省略されるよ。", "4文字で、t で始まるよ。"),
  I("「私が戻るまでここで待って。」Wait here (　) I come back. 空所に1語を入力。", "until", "until は「〜するまでずっと」。後ろは未来のことでも現在形だよ。", "u で始まる語。", ["till"]),
  W("時間があれば手伝います。", "if / help / have / I / I'll / you / time", "I'll help you if I have time.", "条件の if の中は現在形 have。主になる文のほうに will を使うよ。", "if のかたまりは後ろに置こう。", ["If I have time, I'll help you.", "If I have time I'll help you."]),
  W("彼は疲れていたので早く寝た。", "tired / because / went to bed / he / he / was / early", "He went to bed early because he was tired.", "結果の文＋because＋理由の文だよ。", "because の後ろに理由。", ["Because he was tired, he went to bed early.", "Because he was tired he went to bed early."])
]);

unit(8, "文をつなぐ", "動詞の形の総まとめ", "動詞の後ろに来る形を、目印から選ぶ", [
  ["考え方", "前の語が、次の形を決める", "英語の動詞は、すぐ前に何があるかで形が決まるよ。\n助動詞や to の後ろは原形、have の後ろは過去分詞、be動詞の後ろは -ing か過去分詞、前置詞の後ろは -ing。\n空所の問題は、まず1つ前の語を見よう。"],
  ["形と例文", "目印の一覧", "can / will / to / did＋原形：I will go.\nhave / has / had＋過去分詞：I have gone.\nbe＋-ing（している）：I am going.\nbe＋過去分詞（される）：It was made.\n前置詞＋-ing：before going"],
  ["注意点", "過去形と過去分詞を分けて覚える", "go-went-gone、write-wrote-written のように、3つとも形がちがう動詞は特に出やすいよ。\nlook forward to の to は前置詞なので、後ろは -ing。\nenjoy の後ろは -ing、want の後ろは to＋原形、のように動詞ごとの決まりもあるよ。"]
], [
  Y("I have (　) this book before.", "read", ["reading", "to read", "reads"], "have の後ろは過去分詞。read は過去分詞も同じつづりで「レッド」と読むよ。", "have の後ろの形は？"),
  Y("She is good at (　) pictures.", "drawing", ["draw", "drew", "to draw"], "at は前置詞なので後ろは -ing だよ。", "前置詞の後ろの形は？"),
  Y("They will (　) us tomorrow.", "visit", ["visiting", "visited", "to visit"], "助動詞 will の後ろは原形だよ。", "助動詞の後ろの形は？"),
  Y("English is (　) in many countries.", "spoken", ["speaking", "spoke", "speak"], "英語は「話される」側なので、be動詞＋過去分詞だよ。", "英語は話す側？ 話される側？"),
  Y("Look! Someone is (　) at the door.", "knocking", ["knock", "knocked", "to knock"], "今している動作なので be動詞＋-ing だよ。", "Look! は「今」の合図。"),
  I("［write］の過去分詞を入力しよう。write → wrote → (　)", "written", "written は t が2つ。wrote は過去形だよ。", "t を2つ重ねるよ。"),
  I("［go］を正しい形にして入力。He has (　) to the station.", "gone", "has の後ろは過去分詞。go → went → gone だよ。", "went は過去形だよ。"),
  I("［see］を正しい形にして入力。I'm looking forward to (　) you.", "seeing", "look forward to の to は前置詞なので、後ろは -ing だよ。", "この to の後ろは原形ではないよ。"),
  I("［break］を正しい形にして入力。The window was (　) by the ball.", "broken", "窓は「割られた」ので be動詞＋過去分詞。break → broke → broken だよ。", "過去分詞は n で終わるよ。"),
  W("私は映画を見て楽しみました。", "watching / I / the movie / enjoyed", "I enjoyed watching the movie.", "enjoy の後ろの動詞は -ing の形だよ。", "enjoy の後ろの形は？")
]);

export const units = HQ.units;
export const cards = HQ.cards;
