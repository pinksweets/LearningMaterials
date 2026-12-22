import { createRegistry } from "./_registry.js";
const HQ = createRegistry();
/* ============================================================
   総合英語 Harmony：受動態・不定詞・動名詞・分詞・比較・関係詞・仮定法・短い読解（eh1〜eh18）
   すべてオリジナルの例文と文章。各10問・レッスン3枚つき。
============================================================ */
const OPTS = { examPractice: true };
function Y(q, answer, wrong, exp, hint, lv = "基礎") { return { type: "yon", lv, q, choices: [answer, ...wrong], a: 0, exp, hint, ...OPTS }; }
function I(q, answer, exp, hint, accept = [], lv = "標準") { return { type: "ana", lv, q, choices: [answer], a: 0, exp, hint, forceInput: true, accept, ...OPTS }; }
/* 語順の並べかえ。語句を押すか入力して答える。コンマや文末の記号は、なくても正解になる。 */
function W(ja, words, answer, exp, hint, accept = []) { return I(`語句を並べかえて、英文を作ろう。「${ja}」［${words}］`, answer, exp, hint, accept); }
function unit(n, group, title, desc, lesson, questions) {
  HQ.registerUnit({ id: "eh" + n, subject: "🇬🇧 総合英語 Harmony", group, title, desc, order: 32.3 + n / 100,
    lesson: lesson.map(([kind, title, body]) => ({ kind, title, body })), questions, cards: [] });
}

unit(1, "受動態", "受動態の基本", "be動詞＋過去分詞で「〜される」を表す", [
  ["考え方", "カメラを向ける相手を変える", "「トムが窓を割った」はトムにカメラを向けた文。「窓が割られた」は窓にカメラを向けた文だよ。\nだれがしたかより、何がされたかを伝えたいときに受動態を使うんだ。"],
  ["形と例文", "be動詞＋過去分詞", "Tom broke the window. → The window was broken by Tom.\n時制はbe動詞で表すよ。現在なら is / are、過去なら was / were。\n否定は was not broken、疑問は Was it broken? の形だよ。"],
  ["注意点", "be動詞を忘れない", "This temple built in 1600. はまちがい。was built とbe動詞が必要だよ。\nする人がわからないときや、言わなくてもわかるときは by 〜 を付けないよ。\nhappen や arrive のように目的語をとらない動詞は、受動態にできないよ。"]
], [
  Y("「この寺は400年前に建てられました。」This temple (　) 400 years ago.", "was built", ["built", "is built", "was building"], "寺は「建てられた」側で、過去のことなので was＋過去分詞だよ。", "寺は、建てた側？ 建てられた側？"),
  Y("「この部屋は毎日そうじされます。」This room (　) every day.", "is cleaned", ["is cleaning", "cleans", "was cleaned"], "毎日のことなので現在形の is＋過去分詞だよ。", "every day は現在の習慣。"),
  Y("Tom broke the window. を受動態にすると？", "The window was broken by Tom.", ["The window broke by Tom.", "The window is broken by Tom.", "Tom was broken by the window."], "目的語 the window を主語にして、broke（過去）に合わせて was broken とするよ。", "主語になるのは、割られたもの。"),
  Y("「これらの本は英語で書かれています。」These books (　) in English.", "are written", ["is written", "are wrote", "are writing"], "主語が複数なので are。write の過去分詞は written だよ。", "主語は単数？ 複数？"),
  Y("(　) this letter written by your sister?", "Was", ["Did", "Does", "Were"], "過去分詞 written があるので受動態の疑問文。主語が単数なので Was だよ。", "written は過去分詞だね。"),
  I("「その歌は多くの人に愛されています。」The song is (　) by many people. ［love］を正しい形にして入力。", "loved", "be動詞の後ろに過去分詞 loved を置いて「愛されている」だよ。", "規則変化の動詞だよ。"),
  I("「その会議は昨日、開かれなかった。」The meeting (　) not held yesterday. 空所に1語を入力。", "was", "受動態の否定は be動詞＋not＋過去分詞。過去で単数なので was だよ。", "held は過去分詞。"),
  I("「この机は木でできている。」This desk is (　) of wood. ［make］を正しい形にして入力。", "made", "見て材料がわかるときは be made of。ワインとぶどうのように形が変わるときは be made from だよ。", "make の過去分詞は？"),
  W("この写真は私の父によって撮られました。", "taken / picture / by / was / my father / this", "This picture was taken by my father.", "take → took → taken。was taken by の順だよ。", "主語は「この写真」。"),
  W("この国では何語が話されていますか。", "language / in this country / is / what / spoken", "What language is spoken in this country?", "What language が主語なので、後ろに is spoken をそのまま続けるよ。", "What language をひとかたまりに。")
]);

unit(2, "受動態", "いろいろな受動態", "助動詞・進行形・完了形と、by を使わない表現", [
  ["考え方", "be の部分だけが着替える", "受動態は「be＋過去分詞」。この be だけが場面に合わせて着替えるよ。\n助動詞が来れば can be done、進行形なら is being done、完了形なら has been done。\n過去分詞はずっと変わらないんだ。"],
  ["形と例文", "3つの形", "助動詞：The work must be finished today.\n進行形：The bridge is being repaired.（修理されているところ）\n完了形：The room has been cleaned.（そうじされたところ）\nby 以外の決まった形：be interested in、be covered with、be known to"],
  ["注意点", "being と been を見分ける", "being の前は be動詞、been の前は have / has。前の語を見れば決まるよ。\nspeak to のような2語の動詞は、受動態でも離さない。I was spoken to by a stranger.\ngive のように目的語が2つある動詞は、人も物も主語にできるよ。"]
], [
  Y("「星は夜に見ることができます。」Stars (　) at night.", "can be seen", ["can see", "can be saw", "are can seen"], "助動詞の後ろは原形 be、その後ろに過去分詞 seen だよ。", "助動詞＋be＋過去分詞。"),
  Y("「その橋は今、修理されているところです。」The bridge is (　) repaired now.", "being", ["been", "be", "to be"], "is の後ろなので being。「〜されているところ」の進行形だよ。", "前にあるのは is？ has？"),
  Y("「その部屋はもうそうじされました。」The room has already (　) cleaned.", "been", ["being", "be", "was"], "has の後ろなので been だよ。", "前にあるのは is？ has？"),
  Y("「私は音楽に興味があります。」I am interested (　) music.", "in", ["by", "with", "to"], "be interested in で覚えよう。by は使わないよ。", "決まった組み合わせだよ。"),
  Y("「山は雪でおおわれています。」The mountain is covered (　) snow.", "with", ["in", "of", "to"], "be covered with で「〜でおおわれている」だよ。", "「〜といっしょに」のイメージの前置詞。"),
  Y("My aunt gave me this watch. を me を主語にして言いかえると？", "I was given this watch by my aunt.", ["I gave this watch by my aunt.", "Me was given this watch by my aunt.", "I was gave this watch by my aunt."], "me を主語にすると I。give → gave → given だよ。", "主語になるので I だよ。", "標準"),
  I("「この仕事は今日終えられなければならない。」This work must (　) finished today. 空所に1語を入力。", "be", "助動詞 must の後ろは原形なので be だよ。", "be動詞の原形は？"),
  I("「彼は多くの人に知られている。」He is known (　) many people. 空所に1語を入力（byではない語）。", "to", "be known to は「〜に知られている」。know は by を使わないのがふつうだよ。", "2文字の前置詞。"),
  W("その犬は彼に世話をされています。", "taken / the dog / care of / by him / is", "The dog is taken care of by him.", "take care of をひとまとまりにして、of を忘れずに残すよ。", "care of の後ろに by him。"),
  W("新しい駅が建てられているところです。", "being / station / is / a / built / new", "A new station is being built.", "is being＋過去分詞で「〜されているところ」だよ。", "進行形の受動態。")
]);

unit(3, "不定詞", "不定詞の3つの使い方", "名詞・形容詞・副詞のはたらきを区別する", [
  ["考え方", "to＋原形は、変身できる道具", "to read は、置く場所によって「読むこと」「読むための」「読むために」に変身するよ。\n動詞の目的語の場所なら「〜すること」、名詞の後ろなら「〜するための」、それ以外の付け足しなら「〜するために」。\n場所を見れば、意味が決まるんだ。"],
  ["形と例文", "3つの例", "名詞：I want to read this book.（読むこと→読みたい）\n形容詞：I have a book to read.（読むための本）\n副詞：I went to the library to read a book.（読むために）\n気持ちの原因も表すよ。I'm glad to see you.（会えてうれしい）"],
  ["注意点", "to の後ろはいつも原形", "主語が she でも、過去の話でも、to の後ろは原形だよ。She wanted to go.\n否定は not to＋原形。\na house to live in のように、前置詞が最後に残る形も大事。live in a house だから in が必要なんだ。"]
], [
  Y("「私は医者になりたい。」I want (　) a doctor.", "to be", ["be", "being", "to being"], "want の後ろは to＋原形だよ。", "want の後ろの形は？"),
  Y("I went to the park to play tennis. の to play の意味は？", "テニスをするために", ["テニスをすること", "テニスをするための公園", "テニスをしてうれしい"], "公園に行った目的を表しているよ。副詞のはたらきだね。", "なぜ公園に行った？"),
  Y("「何か飲むものをください。」Please give me something (　).", "to drink", ["drink", "drinking", "to drinking"], "something を後ろから説明する to drink。「飲むための何か」だよ。", "something の後ろに説明を付けよう。"),
  Y("I was happy (　) the news.", "to hear", ["hear", "heard", "to hearing"], "「聞いてうれしかった」。気持ちの原因を to＋原形で表すよ。", "うれしかった原因は？"),
  Y("I have a lot of homework to do. の to do と同じはたらきのものは？", "He has no time to sleep.", ["He got up early to run.", "He likes to sing.", "He was sad to leave."], "どちらも前の名詞（homework / time）を説明する形容詞のはたらきだよ。", "前の名詞を説明しているのは？", "標準"),
  Y("「彼女は遅れないように早く家を出た。」She left home early so as (　) late.", "not to be", ["to not", "not be", "to be not"], "不定詞の否定は to の前に not を置くよ。", "not の場所は、to の前。", "標準"),
  I("「私たちには住む家が必要だ。」We need a house to live (　). 空所に1語を入力。", "in", "live in a house なので、in を最後に残すよ。", "live ( ) a house の空所と同じ語。"),
  I("「彼の夢は世界中を旅することです。」His dream is (　) travel around the world. 空所に1語を入力。", "to", "「旅すること」を表す to＋原形。is の後ろで名詞のはたらきをしているよ。", "「〜すること」の形を作ろう。"),
  W("私はあなたに会えてうれしい。", "glad / to / I / see / am / you", "I am glad to see you.", "気持ちを表す形容詞＋to＋原形で、その原因を表すよ。", "be glad to の形。"),
  W("彼は牛乳を買うためにその店へ行った。", "to buy / to the store / he / milk / went", "He went to the store to buy milk.", "行き先の to the store を先に、目的の to buy milk を後に置くよ。", "目的は後ろに付けよう。", ["To buy milk, he went to the store."])
]);

unit(4, "不定詞", "It is 〜 to と疑問詞＋to", "形式主語と、how to・too 〜 to の表現", [
  ["考え方", "長い主語は後ろに回す", "To learn a new language is fun. は主語が長くて頭でっかち。\nそこで先頭に仮の It を置いて、It is fun to learn a new language. とするよ。\nこの It は「それ」と訳さず、後ろの to 以下のことだと考えよう。"],
  ["形と例文", "よく使う型", "It is important for us to sleep well.（私たちにとって）\nhow to swim（泳ぎ方）／ what to do（何をすべきか）／ where to go（どこへ行くべきか）\ntoo hot to drink（熱すぎて飲めない）／ old enough to drive（運転できる年齢だ）"],
  ["注意点", "for と of の使い分け", "人の性格をほめたり責めたりする形容詞（kind、careless など）のときは of を使うよ。It is kind of you to help me.\ntoo 〜 to には「〜できない」という否定の意味が入っているので、not を重ねないでね。"]
], [
  Y("(　) is important to eat breakfast.", "It", ["That", "This", "There"], "本当の主語 to eat breakfast の代わりに置く、形式主語の It だよ。", "後ろの to 以下を受ける仮の主語。"),
  Y("「私はこの機械の使い方を知りません。」I don't know (　) this machine.", "how to use", ["how use", "to how use", "how using"], "how to＋原形で「〜のしかた」だよ。", "「〜のしかた」の形。"),
  Y("「このコーヒーは熱すぎて飲めません。」This coffee is (　) hot to drink.", "too", ["very", "so", "enough"], "too 〜 to ... で「〜すぎて…できない」だよ。", "「〜すぎる」という語。"),
  Y("It is difficult (　) me to get up early.", "for", ["of", "to", "with"], "「私にとって」は for me。difficult は人の性格ではないので for だよ。", "difficult は人の性格？"),
  Y("It is kind (　) you to help me.", "of", ["for", "to", "by"], "kind は人の性格を表すので of だよ。", "kind は人の性格を表しているね。", "標準"),
  Y("She is old (　) to drive a car.", "enough", ["too", "so", "very"], "形容詞＋enough to で「〜するのに十分…」。enough は形容詞の後ろに置くよ。", "enough の位置に注目。"),
  I("「次に何をすればよいか教えてください。」Please tell me (　) to do next. 空所に1語を入力。", "what", "what to do で「何をすべきか」だよ。", "「何」を表す疑問詞。"),
  I("「この箱は重すぎて運べない。」This box is too heavy (　) carry. 空所に1語を入力。", "to", "too heavy to carry で「重すぎて運べない」だよ。", "too 〜 ( ) … の形。"),
  W("英語を話すことは楽しい。", "speak / it / fun / is / English / to", "It is fun to speak English.", "It is＋形容詞など＋to＋原形の順だよ。", "仮の主語 It から始めよう。"),
  W("彼女は私に駅への行き方を教えてくれた。", "get / told / to / how / she / me / to the station", "She told me how to get to the station.", "tell＋人＋how to＋原形だよ。", "tell の後ろは「人」が先。")
]);

unit(5, "不定詞", "人に〜してもらう表現", "want 人 to、let・make・help の使い分け", [
  ["考え方", "だれがするのかを間にはさむ", "I want to go. は行くのが「私」。I want you to go. と間に you を入れると、行くのは「あなた」になるよ。\n動詞と to の間に人をはさむだけで、「人に〜してほしい」が言えるんだ。"],
  ["形と例文", "to がある仲間、ない仲間", "to あり：want / ask / tell / allow＋人＋to＋原形\nMy mother told me to clean my room.\nto なし：make（無理にさせる）／ let（許す）／ have（してもらう）＋人＋原形\nShe let me use her bike.\nhelp は to があってもなくてもOKだよ。"],
  ["注意点", "make・let の後ろに to を入れない", "He made me to wait. はまちがいで、He made me wait. が正しいよ。\nただし受動態にすると to が復活する。I was made to wait.\nsay は say 人 to の形を作れないので、tell を使おう。"]
], [
  Y("「私はあなたに来てほしい。」I want (　).", "you to come", ["you come", "to you come", "that you come"], "want＋人＋to＋原形だよ。", "人を、want と to の間に。"),
  Y("「先生は私たちに静かにするように言った。」The teacher (　) us to be quiet.", "told", ["said", "spoke", "talked"], "人＋to の形を作れるのは tell だよ。", "後ろに「人＋to」を続けられる動詞は？"),
  Y("「彼女は私に自転車を使わせてくれた。」She let me (　) her bike.", "use", ["to use", "using", "used"], "let＋人＋原形。to は付けないよ。", "let の仲間は to なし。"),
  Y("「母は私に部屋をそうじさせた。」My mother made me (　) my room.", "clean", ["to clean", "cleaning", "cleaned"], "make＋人＋原形で「（無理に）〜させる」だよ。", "make の仲間は to なし。"),
  Y("My parents allowed me (　) abroad.", "to study", ["study", "studying", "studied"], "allow＋人＋to＋原形で「〜することを許す」だよ。let とちがって to が必要だね。", "allow は to が必要な仲間。"),
  Y("I was made (　) for an hour.", "to wait", ["wait", "waiting", "waited"], "make を受動態にすると to が必要になるよ。「1時間待たされた」だね。", "受動態では to が復活する。", "標準"),
  I("「彼に電話をくれるように頼んでください。」Please ask him (　) call me. 空所に1語を入力。", "to", "ask＋人＋to＋原形で「人に〜するように頼む」だよ。", "ask は to が必要な仲間。"),
  I("「私は父が車を洗うのを手伝った。」I (　) my father wash the car. ［help］を正しい形にして入力。", "helped", "help＋人＋(to)＋原形。過去のことなので helped だよ。", "過去の出来事だね。"),
  W("私は彼に窓を開けるように頼んだ。", "open / asked / I / to / him / the window", "I asked him to open the window.", "ask＋人＋to＋原形の順だよ。", "頼んだ相手を先に。"),
  W("私にそれをやらせてください。", "it / let / do / me", "Let me do it.", "Let me＋原形で「私に〜させて」。会話でもよく使うよ。", "let＋人＋原形。")
]);

unit(6, "動名詞", "動名詞の基本", "-ing で「〜すること」を表す", [
  ["考え方", "動詞を名詞に着替えさせる", "swim（泳ぐ）に -ing を付けると swimming（泳ぐこと）。名詞の服を着たので、主語にも目的語にもなれるよ。\n前置詞の後ろは名詞の席だから、動詞を置きたいときは -ing に着替える必要があるんだ。"],
  ["形と例文", "置ける場所", "主語：Swimming is fun.（1つのこととして数えるので is）\n目的語：I enjoy cooking.\n前置詞の後ろ：Thank you for helping me.\n決まった表現：How about going out? ／ be used to -ing（〜に慣れている）"],
  ["注意点", "進行形とのちがい", "My hobby is painting. は「趣味＝描くこと」の動名詞。He is painting now. は「描いている」の進行形だよ。\nused to go（以前は行っていた）と be used to going（行くのに慣れている）も、be動詞があるかで見分けよう。"]
], [
  Y("「本を読むことは楽しい。」(　) books is fun.", "Reading", ["Read", "Reads", "To reading"], "主語の場所なので「読むこと」の形にするよ。動詞は is のままだよ。", "主語になれる形は？"),
  Y("I enjoy (　) music.", "listening to", ["to listen to", "listen to", "listened to"], "enjoy の後ろは -ing だよ。", "enjoy の後ろの形は？"),
  Y("Thank you for (　) me.", "helping", ["help", "to help", "helped"], "for は前置詞なので後ろは -ing だよ。", "前置詞の後ろの形は？"),
  Y("Washing the dishes (　) my job.", "is", ["are", "were", "do"], "「皿を洗うこと」は1つのことなので単数扱い。dishes に引っぱられないでね。", "主語は「皿」ではなく「洗うこと」。"),
  Y("How about (　) out for lunch?", "going", ["go", "to go", "goes"], "about は前置詞なので後ろは -ing だよ。", "about は前置詞。"),
  Y("「彼女は早起きに慣れています。」She is used to (　) up early.", "getting", ["get", "got", "gets"], "be used to の to は前置詞なので後ろは -ing。「以前は〜した」の used to とは別だよ。", "is があるね。", "標準"),
  I("［swim］を正しい形にして入力。He is good at (　).", "swimming", "at の後ろなので -ing。swim は m を重ねて swimming だよ。", "m を2つ重ねるよ。"),
  I("「彼はさよならを言わずに出ていった。」He left without (　) goodbye. ［say］を正しい形にして入力。", "saying", "without は前置詞なので後ろは -ing。「〜しないで」だよ。", "前置詞の後ろの形は？"),
  W("私の趣味は写真を撮ることです。", "taking / my / is / pictures / hobby", "My hobby is taking pictures.", "is の後ろに「撮ること」taking pictures を置くよ。", "主語は「私の趣味」。", ["Taking pictures is my hobby."]),
  W("寝る前に歯をみがきなさい。", "going / your teeth / before / brush / to bed", "Brush your teeth before going to bed.", "before＋-ing で「〜する前に」だよ。", "命令文は動詞から始めよう。", ["Before going to bed, brush your teeth."])
]);

unit(7, "動名詞", "動名詞と不定詞の使い分け", "動詞ごとの後ろの形と、意味が変わる動詞", [
  ["考え方", "to は「これから」、-ing は「もうしている」", "to には「→ 向かう」イメージがあるので、want・hope・decide のように、これからのことを言う動詞と仲よし。\n-ing には「している・した」イメージがあるので、enjoy・finish・stop のように、今までの動作を言う動詞と仲よしだよ。"],
  ["形と例文", "仲間で覚える", "to の仲間：want、hope、decide、plan、promise、learn\n-ing の仲間：enjoy、finish、stop、give up、mind、avoid、practice\nどちらもOK：like、start、begin"],
  ["注意点", "意味が変わる動詞", "remember to call（忘れずに電話する）／ remember calling（電話したのを覚えている）\nstop to smoke（吸うために立ち止まる）／ stop smoking（吸うのをやめる）\ntry to open（開けようとする）／ try opening（試しに開けてみる）"]
], [
  Y("I finished (　) my homework.", "doing", ["to do", "do", "done"], "finish は -ing の仲間だよ。", "もうしている動作を終えた、のイメージ。"),
  Y("She decided (　) abroad.", "to go", ["going", "go", "gone"], "decide はこれからのことを決めるので to の仲間だよ。", "これからのことだね。"),
  Y("Would you mind (　) the window?", "opening", ["to open", "open", "opened"], "mind は -ing の仲間。「窓を開けてくれませんか」とていねいに頼む言い方だよ。", "mind は -ing の仲間。"),
  Y("I hope (　) you again.", "to see", ["seeing", "see", "saw"], "hope はこれからの希望なので to の仲間だよ。", "「また会いたい」は、これからのこと。"),
  Y("「彼はたばこを吸うのをやめた。」He stopped (　).", "smoking", ["to smoke", "smoke", "smoked"], "stop -ing で「〜するのをやめる」。stop to smoke だと「吸うために立ち止まる」だよ。", "していることをやめた、だね。"),
  Y("Don't forget (　) the door when you leave. に合うのは？", "to lock", ["locking", "lock", "locked"], "「これからカギをかけるのを忘れないで」なので to。forget locking は「かけたのを忘れる」だよ。", "カギをかけるのは、これから？ もう終わった？", "標準"),
  I("「彼女はピアノを弾く練習をした。」She practiced (　) the piano. ［play］を正しい形にして入力。", "playing", "practice は -ing の仲間だよ。", "practice は -ing の仲間。"),
  I("「私は以前、彼に会ったのを覚えている。」I remember (　) him before. ［meet］を正しい形にして入力。", "meeting", "過去にしたことを覚えているので -ing だよ。", "会ったのは、これから？ 過去？"),
  W("彼らは話すのをやめた。", "talking / stopped / they", "They stopped talking.", "stop＋-ing で「〜するのをやめる」だよ。", "3語の短い文だよ。"),
  W("私たちは来月、旅行をする計画です。", "to / next month / we / take a trip / plan", "We plan to take a trip next month.", "plan は to の仲間。時を表す next month は最後に置くよ。", "plan の後ろは to。", ["Next month we plan to take a trip."])
]);

unit(8, "分詞", "名詞を説明する分詞", "-ing（している）と過去分詞（された）を選ぶ", [
  ["考え方", "名詞が「する側」か「される側」か", "a sleeping baby は、赤ちゃんが眠っている側なので -ing。\na broken cup は、カップが割られた側なので過去分詞。\n説明したい名詞に「する？ される？」と聞けば、形が決まるよ。"],
  ["形と例文", "1語なら前、長ければ後ろ", "1語なら名詞の前：a running dog\n2語以上なら名詞の後ろ：the dog running in the park\na letter written in English（英語で書かれた手紙）\n日本語とちがって、長い説明が後ろに来るのがポイントだよ。"],
  ["注意点", "気持ちを表す分詞", "exciting は「わくわくさせる」、excited は「わくわくさせられた＝わくわくしている」。\n試合は exciting、見ている人は excited だよ。\nI am boring. と言うと「私は退屈な人だ」になってしまうので気をつけよう。"]
], [
  Y("Look at the (　) baby. 「眠っている赤ちゃん」", "sleeping", ["slept", "sleep", "sleeps"], "赤ちゃんは眠っている側なので -ing だよ。", "赤ちゃんは、する側？ される側？"),
  Y("This is a car (　) in Germany. 「ドイツで作られた車」", "made", ["making", "makes", "was made"], "車は作られた側なので過去分詞。後ろから車を説明しているよ。", "車は、作る側？ 作られる側？"),
  Y("The girl (　) the piano is my sister.", "playing", ["played", "plays", "is playing"], "女の子は弾いている側なので -ing。文の動詞は後ろの is だよ。", "文の動詞はもう is があるね。"),
  Y("The game was (　). 「試合はわくわくするものだった」", "exciting", ["excited", "excite", "to excite"], "試合は人をわくわくさせる側なので exciting だよ。", "試合は、わくわくさせる側？"),
  Y("I was (　) at the news. 「私はその知らせに驚いた」", "surprised", ["surprising", "surprise", "surprises"], "私は驚かされた側なので surprised だよ。", "人の気持ちは、どちらの形？"),
  Y("「英語で書かれた手紙」を表すのは？", "a letter written in English", ["a letter writing in English", "a written in English letter", "a letter wrote in English"], "2語以上の説明は名詞の後ろ。手紙は書かれた側なので written だよ。", "長い説明は、名詞の前？ 後ろ？"),
  I("「割れた窓に触らないで。」Don't touch the (　) window. ［break］を正しい形にして入力。", "broken", "窓は割られた側なので過去分詞 broken だよ。", "break → broke → ?"),
  I("「公園を走っている犬は私のです。」The dog (　) in the park is mine. ［run］を正しい形にして入力。", "running", "犬は走っている側なので -ing。n を重ねるよ。", "n を2つ重ねるよ。"),
  W("ベンチに座っている男性は私のおじです。", "is / sitting / the man / my uncle / on the bench", "The man sitting on the bench is my uncle.", "The man を sitting on the bench が後ろから説明して、その後に文の動詞 is が来るよ。", "「ベンチに座っている男性」までが主語。"),
  W("これは多くの人に愛されている歌です。", "loved / a song / is / by many people / this", "This is a song loved by many people.", "歌は愛されている側なので loved。後ろから説明するよ。", "a song を後ろから説明しよう。")
]);

unit(9, "分詞", "分詞構文と知覚動詞", "「〜しながら」の -ing と、see 人 -ing", [
  ["考え方", "2つの動作を軽くつなぐ", "Listening to music, I did my homework. は「音楽を聞きながら宿題をした」。\nwhen や because を使わなくても、-ing だけで時・理由・同時の動作を付け足せるよ。\n主語が同じときに使える省エネの書き方なんだ。"],
  ["形と例文", "作り方", "When I walked in the park, I met Ken.\n→ 接続詞と主語を消して、動詞を -ing に。\n→ Walking in the park, I met Ken.\n知覚動詞は see / hear＋人＋-ing（しているところ）か原形（全部）。have＋物＋過去分詞は「〜してもらう」だよ。"],
  ["注意点", "主語が同じか確かめる", "Walking in the park, the rain started. だと「雨が公園を歩いた」ことになって変だよ。\n「〜されて」の意味なら過去分詞で始めよう。Written in easy English, this book is good for beginners.\n否定は Not を -ing の前に置くよ。"]
], [
  Y("(　) in the park, I met Ken. 「公園を歩いていて、ケンに会った」", "Walking", ["Walked", "Walk", "To walked"], "I が歩いている側なので -ing で始めるよ。", "歩いていたのは「私」。"),
  Y("(　) in easy English, this book is good for beginners.", "Written", ["Writing", "Wrote", "To write"], "この本は書かれた側なので過去分詞で始めるよ。", "本は、書く側？ 書かれる側？"),
  Y("I saw him (　) the street. 「彼が通りを渡っているのを見た」", "crossing", ["crossed", "to cross", "crosses"], "see＋人＋-ing で「〜しているところを見る」だよ。", "渡っている最中だね。"),
  Y("I heard my name (　). 「名前が呼ばれるのが聞こえた」", "called", ["calling", "call", "to call"], "名前は呼ばれる側なので過去分詞だよ。", "名前は、呼ぶ側？ 呼ばれる側？", "標準"),
  Y("I had my hair (　) yesterday. 「昨日、髪を切ってもらった」", "cut", ["cutting", "to cut", "cuts"], "have＋物＋過去分詞で「〜してもらう」。cut は過去分詞も同じ形だよ。", "髪は切られる側。"),
  Y("Not (　) what to say, I kept silent. に合うのは？", "knowing", ["known", "know", "to knowing"], "「何を言えばよいかわからなかったので」。否定は Not を -ing の前に置くよ。", "私は、知る側？ 知られる側？", "標準"),
  I("「彼女は笑いながら部屋に入ってきた。」She came into the room (　). ［smile］を正しい形にして入力。", "smiling", "同時の動作を -ing で付け足すよ。smile は e を取って -ing だよ。", "e を取って -ing。"),
  I("「空から見ると、その島は美しい。」(　) from the sky, the island is beautiful. ［see］を正しい形にして入力（大文字で始める）。", "Seen", "島は見られる側なので過去分詞 Seen だよ。", "島は、見る側？ 見られる側？"),
  W("私は彼らが歌っているのを聞いた。", "singing / heard / them / I", "I heard them singing.", "hear＋人＋-ing だよ。them と目的語の形にしよう。", "hear の直後に「人」。"),
  W("疲れていたので、私は早く寝た。", "tired / I / early / being / went to bed", "Being tired, I went to bed early.", "Because I was tired の接続詞と主語を消して、was を Being にした形だよ。", "Being から始めよう。")
]);

unit(10, "比較", "比較の基本", "as 〜 as・-er than・the -est を使い分ける", [
  ["考え方", "天びん・背比べ・表彰台", "as tall as は、天びんがつり合う「同じくらい」。\ntaller than は、2人の背比べで「〜より高い」。\nthe tallest は、表彰台のいちばん上で「いちばん高い」。\n何人（いくつ）を比べているかを、まず見よう。"],
  ["形と例文", "-er と more", "短い語は -er / -est、長い語は more / most。\nold-older-oldest ／ famous-more famous-most famous\n不規則：good-better-best、bad-worse-worst、many-more-most\n「〜の中で」は、仲間の数なら of、場所や集団なら in だよ。"],
  ["注意点", "二重にしない・抜かさない", "more taller のように2つ重ねるのはまちがい。\nas と as の間は、形を変えない元の形だよ。\n最上級には the を付けよう。big は g を重ねて bigger、easy は y を i に変えて easier になるよ。"]
], [
  Y("Ken is (　) than his father. 「お父さんより背が高い」", "taller", ["tall", "tallest", "more tall"], "than があるので比較級。tall は短い語なので -er だよ。", "than は比較級の合図。"),
  Y("This bag is as (　) as that one.", "heavy", ["heavier", "heaviest", "more heavy"], "as と as の間は、形を変えない元の形だよ。", "as 〜 as の間の形は？"),
  Y("Mt. Fuji is the (　) mountain in Japan.", "highest", ["higher", "high", "most high"], "the と in Japan があるので最上級だよ。", "日本の中でいちばん。"),
  Y("This question is (　) than that one.", "more difficult", ["difficulter", "most difficult", "difficult"], "difficult は長い語なので more を付けるよ。", "長い語の比較級は？"),
  Y("She is the youngest (　) the four.", "of", ["in", "than", "at"], "the four は仲間の数なので of だよ。", "「4人」は仲間の数？ 場所？"),
  Y("My English is not as good as yours. の意味は？", "私の英語は、あなたの英語ほど上手ではない。", ["私の英語は、あなたの英語と同じくらい上手だ。", "あなたの英語は、私の英語ほど上手ではない。", "私の英語も、あなたの英語も上手ではない。"], "not as 〜 as は「…ほど〜ではない」。上手なのは yours のほうだよ。", "どちらが上手？"),
  I("［good］を正しい形にして入力。This plan is (　) than mine.", "better", "good-better-best の不規則変化だよ。", "-er は付けないよ。"),
  I("［big］を正しい形にして入力。Your room is (　) than mine.", "bigger", "big は g を重ねて bigger だよ。", "g を重ねよう。"),
  W("この本はあの本よりおもしろい。", "interesting / than / this book / more / is / that one", "This book is more interesting than that one.", "長い語なので more interesting。その後に than だよ。", "more interesting をひとまとまりに。"),
  W("彼はクラスでいちばん速く走る。", "the fastest / runs / in / he / his class", "He runs the fastest in his class.", "副詞の最上級。集団の中なので in his class だよ。", "動詞の後ろに「いちばん速く」。")
]);

unit(11, "比較", "比較の応用", "倍数・比較級の強調・最上級の言いかえ", [
  ["考え方", "差の大きさまで伝える", "「ずっと高い」「2倍大きい」のように、どれくらい差があるかを言えると表現が広がるよ。\n「ずっと」は much、「2倍」は twice、「3倍」は three times。\n比較級や as 〜 as の直前に置くだけだよ。"],
  ["形と例文", "覚えておく型", "much taller than（ずっと高い）\ntwice as large as（2倍の大きさ）\nthe＋比較級, the＋比較級（〜すればするほど…）\nNo other city is larger than Tokyo.（東京ほど大きい都市はない＝いちばん大きい）"],
  ["注意点", "very は比較級に使えない", "very taller はまちがい。比較級の強調は much か far だよ。\nmore and more は「ますます」。\nas soon as possible は「できるだけ早く」。possible の代わりに you can でも言えるよ。"]
], [
  Y("This box is (　) heavier than that one. 「ずっと重い」", "much", ["very", "more", "so"], "比較級を強めるときは much だよ。very は使えないよ。", "比較級を強められるのは？"),
  Y("This room is (　) as large as mine. 「2倍の広さ」", "twice", ["two", "second", "double than"], "「2倍」は twice as 〜 as だよ。", "「2回・2倍」を表す1語。"),
  Y("The sooner, the (　). 「早ければ早いほどよい」", "better", ["good", "best", "well"], "the＋比較級, the＋比較級なので better だよ。", "good の比較級。"),
  Y("It is getting (　) and warmer.", "warmer", ["warm", "warmest", "more warm"], "比較級＋and＋比較級で「ますます〜」だよ。", "同じ比較級をくり返すよ。"),
  Y("No other student in the class is taller than Ken. と同じ意味は？", "Ken is the tallest student in the class.", ["Ken is as tall as the other students.", "Ken is not the tallest in the class.", "Ken is shorter than some students."], "「ケンより背の高い生徒はほかにいない」＝いちばん高い、だよ。", "ケンより高い人は何人いる？", "標準"),
  Y("Which do you like (　), tea or coffee?", "better", ["best", "well", "more than"], "2つを比べて「どちらのほうが好き」は like 〜 better だよ。3つ以上なら best だね。", "比べているのは2つ。"),
  I("「この橋はあの橋の3倍の長さです。」This bridge is three (　) as long as that one. 空所に1語を入力。", "times", "3倍以上は「数＋times as 〜 as」だよ。", "「〜倍・〜回」を表す語の複数形。"),
  I("「できるだけ早く返事をください。」Please answer me as soon as (　). 空所に1語を入力（pで始まる語）。", "possible", "as soon as possible で「できるだけ早く」だよ。", "「可能な」という形容詞。"),
  W("東京は日本で最も大きい都市の1つです。", "one of / cities / in Japan / Tokyo / the largest / is", "Tokyo is one of the largest cities in Japan.", "one of the＋最上級＋複数形。cities と複数にするのがポイントだよ。", "one of the largest の後ろは複数形。"),
  W("練習すればするほど、上手になる。", "you / the better / practice / the more / become / you", "The more you practice, the better you become.", "the＋比較級＋主語＋動詞を2回くり返すよ。間にコンマを入れよう。", "The more から始めよう。", ["The more you practice the better you become."])
]);

unit(12, "関係詞", "関係代名詞 who・which・that", "2つの文を1つにして、名詞をくわしく説明する", [
  ["考え方", "名詞に説明のしっぽを付ける", "a friend（友だち）だけでは、どの友だちかわからない。\nそこで a friend who lives in Osaka（大阪に住んでいる友だち）と、後ろに説明のしっぽを付けるよ。\nつなぎ目の who・which・that が関係代名詞なんだ。"],
  ["形と例文", "選び方", "説明する名詞が人なら who、物なら which。that はどちらにも使えるよ。\n主語のはたらき：the boy who runs fast（後ろに動詞）\n目的語のはたらき：the book which I bought（後ろに主語＋動詞。省略できる）"],
  ["注意点", "説明される語を二重に言わない", "the book which I bought it は、it が余分だよ。which が it の代わりをしているからね。\n動詞の形は、説明される名詞に合わせよう。a friend who lives の -s に注意。\n関係代名詞の後ろが動詞なら、省略はできないよ。"]
], [
  Y("I have a friend (　) lives in Osaka.", "who", ["which", "whose", "what"], "説明する名詞が人（a friend）で、後ろが動詞なので who だよ。", "説明する名詞は、人？ 物？"),
  Y("This is the bus (　) goes to the station.", "which", ["who", "whose", "where"], "説明する名詞が物（the bus）なので which だよ。that でも言えるよ。", "バスは、人？ 物？"),
  Y("The girl who (　) over there is my sister.", "is standing", ["are standing", "standing", "stand"], "説明される The girl は単数なので is。who の後ろには動詞が必要だよ。", "The girl に合わせよう。"),
  Y("The book (　) yesterday was interesting. 「私が昨日買った本」", "I bought", ["I bought it", "bought I", "which bought"], "目的語の which を省略した形。it は付けないよ。", "「本」を二重に言わないで。"),
  Y("次のうち、関係代名詞を省略できる文は？", "This is the picture which he took.", ["I know a man who can ski well.", "This is a shop which sells flowers.", "The boy who won the race is Ken."], "後ろが主語＋動詞（he took）なら省略できるよ。後ろがすぐ動詞なら省略できないね。", "関係代名詞の後ろが「主語＋動詞」のものは？", "標準"),
  Y("the man who I met yesterday の意味は？", "私が昨日会った男性", ["昨日、私に会った男性", "男性が昨日会った私", "昨日会った男性と私"], "the man を「私が昨日会った」が後ろから説明しているよ。", "後ろの「主語＋動詞」から訳そう。"),
  I("「英語を話す人が必要です。」We need someone (　) speaks English. 空所に1語を入力。", "who", "someone は人なので who。that でも正解だよ。", "someone は人だね。", ["that"]),
  I("「これは父がくれた時計です。」This is the watch (　) my father gave me. 空所に1語を入力。", "which", "物を説明する which。that でも正解。ここは省略もできるよ。", "watch は物だね。", ["that"]),
  W("あなたには英語を話せる友だちがいますか。", "who / do / speak English / have / you / can / a friend", "Do you have a friend who can speak English?", "a friend のすぐ後ろに who can speak English を付けるよ。", "まず Do you have a friend まで作ろう。"),
  W("これは私が作ったケーキです。", "I / the cake / made / is / this", "This is the cake I made.", "the cake の後ろに I made を続けるよ。関係代名詞が省略されているね。", "「私が作った」は、ケーキの後ろ。")
]);

unit(13, "関係詞", "whose・what・前置詞つき", "持ち主の whose と「〜すること・もの」の what", [
  ["考え方", "what は名詞入りのおべんとう", "which や who は、前に説明する名詞が必要だよ。\nwhat は the thing which が1つに入ったセット。だから前に名詞はいらない。\nWhat he said is true.（彼が言ったことは本当だ）のように「〜すること・もの」と訳そう。"],
  ["形と例文", "whose と前置詞", "whose は「その人の」。後ろにすぐ名詞が来るよ。a boy whose father is a doctor（お父さんが医者の男の子）\n前置詞の位置は2通り。the house in which I live ／ the house which I live in"],
  ["注意点", "that にできない場所", "前置詞のすぐ後ろに that は置けないよ。in that はまちがい。\nコンマの後ろでも that は使えない。My brother, who lives in Kyoto, is a teacher.\n前に名詞があったら what は選ばない。まず空所の前を見よう。"]
], [
  Y("I know a boy (　) father is a doctor.", "whose", ["who", "which", "that"], "「その男の子の」お父さん。すぐ後ろに名詞 father があるので whose だよ。", "「男の子の」お父さん、だね。"),
  Y("(　) he said is true. 「彼が言ったことは本当だ」", "What", ["That", "Which", "Who"], "前に名詞がなく「〜すること」なので What だよ。", "前に名詞はある？"),
  Y("This is the thing (　) I wanted.", "that", ["what", "whose", "who"], "前に the thing があるので what は使えないよ。that か which だね。", "前に名詞はある？"),
  Y("This is the house (　) which he was born.", "in", ["on", "to", "with"], "He was born in the house なので in which だよ。", "He was born ( ) the house."),
  Y("My brother, (　) lives in Kyoto, came home.", "who", ["that", "what", "whose"], "コンマの後ろでは that は使えないよ。人なので who だね。", "コンマの後ろで使えないのは？", "標準"),
  Y("Show me what you have in your hand. の意味は？", "手に持っているものを見せて。", ["手に何か持っていますか。", "何を手に持つべきか教えて。", "あなたの手を見せて。"], "what you have は「あなたが持っているもの」だよ。", "what は「〜もの」と訳そう。"),
  I("「大切なのは努力することだ。」(　) is important is to make an effort. 空所に1語を入力（大文字で始める）。", "What", "What is important で「大切なこと」。これ全体が主語だよ。", "「〜なこと」を1語で。"),
  I("「屋根が赤いあの家を見て。」Look at the house (　) roof is red. 空所に1語を入力。", "whose", "「その家の」屋根。物にも whose を使えるよ。", "「その家の」屋根。"),
  W("私は彼が言ったことを信じない。", "what / said / don't / I / he / believe", "I don't believe what he said.", "believe の目的語に what he said を置くよ。", "「彼が言ったこと」をひとまとまりに。"),
  W("彼女は私がよく一緒に話す友だちです。", "often talk / a friend / is / I / with / she / whom", "She is a friend whom I often talk with.", "I often talk with her の her が whom になって前に出た形。with が最後に残るよ。", "with を最後に残そう。", ["She is a friend with whom I often talk."])
]);

unit(14, "関係詞", "関係副詞 where・when・why・how", "場所・時・理由・方法をくわしく説明する", [
  ["考え方", "後ろの文に「穴」があるか", "関係代名詞の後ろの文には、主語か目的語の穴があるよ。the town which I visited（visited の後ろが穴）\n関係副詞の後ろの文は、穴がなく完成している。the town where I was born（完成）\n名詞だけでなく、後ろの文の形で選ぼう。"],
  ["形と例文", "4つの関係副詞", "場所：the place where we met\n時：the day when we met\n理由：the reason why he left\n方法：how he did it（the way とは一緒に使わない）\n前の名詞は省略できることもあるよ。"],
  ["注意点", "場所だから where、とは限らない", "the park which I like は、like の目的語が穴なので which だよ。\nthe way how 〜 は使えない。the way か how のどちらか1つにしよう。\n複合関係詞の whatever（何でも）や wherever（どこでも）も、少しずつ覚えよう。"]
], [
  Y("This is the town (　) I was born.", "where", ["which", "when", "what"], "I was born は穴のない完成した文なので where だよ。", "後ろの文に穴はある？"),
  Y("This is the town (　) I visited last year.", "which", ["where", "when", "why"], "visited の目的語が穴になっているので which だよ。場所でも where とは限らないね。", "visited の後ろに、何か足りない？"),
  Y("I remember the day (　) we first met.", "when", ["where", "which", "how"], "the day は時を表し、後ろは完成した文なので when だよ。", "the day は、場所？ 時？"),
  Y("Tell me the reason (　) you were late.", "why", ["how", "which", "where"], "the reason には why だよ。", "「理由」に合うのは？"),
  Y("This is (　) he solved the problem. 「このようにして彼は問題を解いた」", "how", ["the way how", "which", "what"], "方法は how か the way のどちらか1つだけを使うよ。", "the way と how は一緒に使えない。"),
  Y("Do you know a shop (　) sells old books?", "that", ["where", "when", "how"], "sells の主語が穴になっているので、関係代名詞 that だよ。", "sells の主語は？", "標準"),
  I("「夏は多くの人が海へ行く季節です。」Summer is the season (　) many people go to the sea. 空所に1語を入力。", "when", "季節は時を表すので when。後ろは完成した文だね。", "季節は、場所？ 時？"),
  I("「どこでも好きな所に座ってください。」Sit (　) you like. 空所に1語を入力（whereで始まる語）。", "wherever", "wherever は「〜する所ならどこでも」だよ。", "where＋ever。"),
  W("ここは私がかぎをなくした場所です。", "lost / where / the place / I / this is / my key", "This is the place where I lost my key.", "the place の後ろに、完成した文 I lost my key を続けるよ。", "the place の直後に where。"),
  W("それが、私が英語を勉強する理由です。", "study / that / why / I / is / English", "That is why I study English.", "the reason が省略された形。That is why で「だから〜だ」とも訳せるよ。", "That is why の形。")
]);

unit(15, "仮定法", "仮定法過去", "「もし〜なら…なのに」と、今の事実と反対のことを言う", [
  ["考え方", "過去形は「現実から離れた」しるし", "If I had wings, I could fly.（もし翼があれば飛べるのに）\n今の話なのに過去形を使うのは、「現実から離れた想像だよ」と知らせるため。\n時間の過去ではなく、現実からの距離を表しているんだ。"],
  ["形と例文", "型を丸ごと覚える", "If＋主語＋過去形, 主語＋would / could＋原形.\nIf I were you, I would ask him.（私があなたなら、彼に聞くのに）\nbe動詞は were を使うことが多いよ。\nI wish I had more time.（もっと時間があればなあ）"],
  ["注意点", "ただの条件とのちがい", "If it rains tomorrow, I will stay home. は、実際に起こりそうな条件。現在形と will だよ。\nIf の中に would は入れない。If I would have はまちがいだよ。\n訳すときは「〜なのに」「〜だろうに」と、現実とちがうことがわかるようにしよう。"]
], [
  Y("If I (　) you, I would ask him.", "were", ["am", "will be", "would be"], "現実にはありえない「私があなたなら」。仮定法過去では were を使うよ。", "今の事実と反対だね。"),
  Y("If I had more money, I (　) a new bike.", "would buy", ["will buy", "bought", "buy"], "If の中が過去形（had）なので、後ろは would＋原形だよ。", "If の中の had は過去形。"),
  Y("If I knew his address, I could write to him. の意味に合うのは？", "住所を知らないので、手紙を書けない。", ["住所を知っているので、手紙を書ける。", "住所を知っていたので、手紙を書いた。", "住所を知らなかったが、手紙を書いた。"], "仮定法過去は今の事実と反対。本当は知らないんだね。", "本当は、住所を知っている？"),
  Y("I wish I (　) speak English well.", "could", ["can", "will", "may"], "I wish の後ろも過去形。「うまく話せたらなあ」だよ。", "I wish の後ろは過去の形。"),
  Y("If it (　) tomorrow, the game will be canceled. に合うのは？", "rains", ["rained", "would rain", "will rain"], "後ろが will なので、実際に起こりそうな条件。現在形を使うよ。", "後ろは will？ would？", "標準"),
  Y("He talks as if he (　) everything. 「まるで何でも知っているかのように」", "knew", ["knows", "will know", "has known"], "as if の後ろも、現実とちがうことなら過去形だよ。", "本当は、何でも知っている？", "標準"),
  I("「もし時間があれば、君を手伝えるのに。」If I (　) time, I could help you. 空所に1語を入力。", "had", "今の事実と反対なので、have を過去形 had にするよ。", "have の過去形。"),
  I("「もし私が鳥なら、飛べるのに。」If I were a bird, I (　) fly. 空所に1語を入力（cで始まる語）。", "could", "「〜できるのに」なので can の過去形 could だよ。", "can の過去形。"),
  W("もっと背が高ければなあ。", "taller / I / were / I / wish", "I wish I were taller.", "I wish＋主語＋過去形で「〜ならなあ」だよ。", "I wish から始めよう。"),
  W("私があなたなら、そんなことはしない。", "you / would not / do that / if / I / I / were", "If I were you, I would not do that.", "If の文の後ろにコンマを入れて、would not＋原形を続けるよ。", "If I were you から始めよう。", ["I would not do that if I were you.", "If I were you I would not do that."])
]);

unit(16, "仮定法", "仮定法過去完了", "「あのとき〜していたら…だったのに」と過去を振り返る", [
  ["考え方", "もう一段、過去へずらす", "今の反対を言うときは過去形だった。過去の反対を言うときは、もう一段昔の had＋過去分詞にずらすよ。\nIf I had studied, I would have passed.（勉強していたら合格したのに＝勉強しなかったので合格しなかった）"],
  ["形と例文", "型を丸ごと覚える", "If＋主語＋had＋過去分詞, 主語＋would / could＋have＋過去分詞.\nI wish I had studied harder.（もっと勉強しておけばよかった）\nWithout your help, I would have failed.（あなたの助けがなかったら失敗していた）"],
  ["注意点", "前半と後半で時がちがう文", "「あのとき〜していたら、今ごろ…なのに」は、前半が過去完了、後半は would＋原形だよ。\nIf I had eaten breakfast, I would not be hungry now.\nwould have の後ろは過去分詞。would had としないようにしよう。"]
], [
  Y("If I (　) harder, I would have passed the test.", "had studied", ["studied", "have studied", "would study"], "後ろが would have passed なので、過去の事実の反対。If の中は had＋過去分詞だよ。", "後ろの would have がヒント。"),
  Y("If she had left earlier, she (　) the train.", "would have caught", ["would catch", "had caught", "will have caught"], "If の中が had left なので、would have＋過去分詞だよ。", "If の中は過去完了だね。"),
  Y("If I had known the truth, I would have told you. の意味に合うのは？", "真実を知らなかったので、言わなかった。", ["真実を知っていたので、言った。", "真実を知っているが、言わない。", "真実を知っていたのに、言わなかった。"], "過去の事実と反対。本当は知らなかったんだね。", "本当は、知っていた？"),
  Y("I wish I (　) his advice then. 「あのとき助言を聞いておけばよかった」", "had followed", ["followed", "follow", "would follow"], "then（あのとき）のことなので had＋過去分詞だよ。", "今のこと？ 過去のこと？"),
  Y("(　) your help, I would have failed.", "Without", ["With", "Unless", "If"], "「あなたの助けがなかったら」。後ろが名詞だけなので Without だよ。", "後ろは名詞だけだね。"),
  Y("If I had eaten breakfast, I (　) hungry now.", "would not be", ["would not have been", "was not", "had not been"], "now があるので、後半は今のこと。would＋原形だよ。", "後半の now に注目。", "標準"),
  I("「雨が降らなかったら、出かけていたのに。」If it had not (　), I would have gone out. ［rain］を正しい形にして入力。", "rained", "had not の後ろは過去分詞 rained だよ。", "had の後ろの形は？"),
  I("「君が来ていたら、楽しかっただろうに。」If you had come, it would (　) been fun. 空所に1語を入力。", "have", "would の後ろは原形 have、その後ろが過去分詞 been だよ。", "would の後ろは原形。"),
  W("もっと早く起きればよかった。", "had / I / got up / I / earlier / wish", "I wish I had got up earlier.", "過去の後悔は I wish＋had＋過去分詞だよ。アメリカ英語では gotten とも言うよ。", "I wish から始めよう。"),
  W("地図を持っていたら、道に迷わなかったのに。", "had / would not / a map / if / I / had / have got lost / I", "If I had had a map, I would not have got lost.", "have a map を had＋過去分詞にすると had had。2つ続いて正しいんだよ。", "had が2回続くよ。", ["If I had had a map I would not have got lost.", "I would not have got lost if I had had a map."])
]);

const P1 = "Yuki is a first-year high school student. She joined the cooking club in April. At first, she could not cut vegetables well, so she practiced at home every weekend. In October, the club sold soup at the school festival. Many people said it was delicious. Yuki was very happy because she had made it with her friends.";
const P2 = "Our town has a small library. Last year, fewer people visited it than before, so the staff started a new plan. They opened a room where visitors can talk and eat. Now students come after school to do their homework together. The number of visitors has doubled. “A library does not have to be silent,” one staff member says.";
const R = (passage, question, answer, wrong, exp, hint, lv) => Y(`【英文】${passage}\n\n【問い】${question}`, answer, wrong, exp, hint, lv);

unit(17, "短い英文を読む", "読み方の練習", "だれが・何を・なぜをつかむ。同じ英文から5問ずつ", [
  ["考え方", "全部訳さなくてだいじょうぶ", "読むときは、まず1文ごとに「だれが」「どうした」だけをつかもう。\n知らない単語があっても、止まらず最後まで進む。あとの文がヒントをくれることが多いよ。\nクラブ活動の話、町の話、のように話題をつかめたら半分は読めているんだ。"],
  ["形と例文", "つなぎの語は道しるべ", "so（だから）の後ろは結果、because（なぜなら）の後ろは理由、but（しかし）の後ろは大事なこと。\nAt first（最初は）、Now（今は）などの時の語は、変化を伝えるよ。\n問いの Why? は、because や so の近くを探そう。"],
  ["注意点", "代名詞は、だれ・何かを確かめる", "it・they・she が出てきたら、前の文にもどって何を指すか確かめよう。\n答えを選ぶときは「たぶんこう」ではなく、本文のどの文が根拠かを指でさせるようにしよう。\n先に問いを読んでから本文を読むのも、よい作戦だよ。"]
], [
  R(P1, "ユキが入ったクラブは？", "料理部", ["園芸部", "美術部", "音楽部"], "She joined the cooking club in April. が根拠だよ。", "joined の後ろを見よう。"),
  R(P1, "最初、ユキがうまくできなかったことは？", "野菜を切ること", ["スープを売ること", "友だちを作ること", "早起きすること"], "At first, she could not cut vegetables well. が根拠だよ。", "At first の文を見よう。"),
  R(P1, "ユキが毎週末に家でしたことは？", "野菜を切る練習", ["スープの販売", "文化祭の準備", "友だちとの勉強"], "so の後ろに、うまく切れなかった結果として practiced at home とあるよ。", "so の後ろを見よう。"),
  R(P1, "文化祭で売ったものは？", "スープ", ["野菜", "ケーキ", "本"], "In October, the club sold soup at the school festival. が根拠だよ。", "October の文を見よう。"),
  R(P1, "ユキがとてもうれしかった理由は？", "友だちといっしょに作ったスープがほめられたから", ["料理大会で優勝したから", "スープを全部1人で作ったから", "クラブの部長になったから"], "「おいしい」と言われ、because she had made it with her friends と続いているよ。it は soup のことだね。", "because の後ろを見よう。", "標準"),
  R(P2, "図書館が新しい計画を始めた理由は？", "利用者が前より減ったから", ["本が古くなったから", "職員が増えたから", "建物をこわすことになったから"], "fewer people visited it than before, so 〜 と、so の前に理由があるよ。", "so の前を見よう。"),
  R(P2, "新しい部屋でできることは？", "話したり食べたりすること", ["本を売ること", "静かに眠ること", "映画をとること"], "a room where visitors can talk and eat が根拠。where は部屋をくわしく説明しているよ。", "where の後ろを見よう。"),
  R(P2, "放課後、生徒たちが図書館に来る目的は？", "いっしょに宿題をするため", ["夕食を作るため", "職員の手伝いをするため", "本を返すためだけ"], "to do their homework together の to は「〜するために」だよ。", "after school の後ろの to に注目。"),
  R(P2, "The number of visitors has doubled. の意味は？", "利用者の数が2倍になった。", ["利用者の数が半分になった。", "利用者が2人になった。", "利用者の数は変わらなかった。"], "double は「2倍になる」。has doubled は、その結果が今も続いていることを表すよ。", "double は「2倍」。"),
  R(P2, "職員の言葉 “A library does not have to be silent.” の意味は？", "図書館は静かでなくてもよい。", ["図書館は静かでなければならない。", "図書館で話してはいけない。", "図書館はいつもうるさい。"], "does not have to は「〜しなくてもよい」。must not（してはいけない）とはちがうよ。", "don't have to の意味を思い出そう。", "標準")
]);

const P3 = "When I was a child, my grandfather often took me fishing. I thought fishing was boring because we had to wait for a long time. One day, I asked him, “Why do you like waiting?” He smiled and said, “I am not waiting. I am listening to the river.” I did not understand him then. Now I am sixteen, and I sometimes go to the river alone. I think I know what he meant.";
const P4 = "Do you throw away old clothes? In Japan, a lot of clothes are burned every year. Some companies are trying to change this. They collect used clothes at their shops and make new ones from them. One company gives a discount ticket to people who bring old clothes. However, recycling needs energy, too. The best way is to wear the clothes you already have for a longer time.";

unit(18, "短い英文を読む", "筆者の考えを読み取る", "気持ちの変化や、いちばん言いたいことを見つける", [
  ["考え方", "変化を追いかける", "物語では「前はこう思っていた → 今はこう思う」という変化が大切だよ。\n説明文では「問題 → 取り組み → 筆者の意見」の順に進むことが多いんだ。\n今どの部分を読んでいるかがわかると、迷子にならないよ。"],
  ["形と例文", "大事な文の目印", "However（しかしながら）の後ろには、筆者がいちばん言いたいことが来やすいよ。\nThe best way is 〜（いちばんよい方法は〜）や I think 〜 も意見の目印。\n最後の1〜2文は、必ずていねいに読もう。"],
  ["注意点", "書いていないことは選ばない", "選択肢の中には「ありそうだけれど、本文に書いていない」ものが混ざっているよ。\nall（すべて）、always（いつも）、only（だけ）のような強い言葉が入った選択肢は、特に疑って本文と比べよう。"]
], [
  R(P3, "子どものころ、筆者が釣りを退屈だと思っていた理由は？", "長い時間待たなければならなかったから", ["魚が苦手だったから", "川が遠かったから", "祖父が話してくれなかったから"], "because we had to wait for a long time が根拠だよ。", "because の後ろを見よう。"),
  R(P3, "祖父は、自分が何をしていると言った？", "川の音に耳をかたむけている", ["魚を待っている", "孫を待っている", "本を読んでいる"], "“I am not waiting. I am listening to the river.” が根拠だよ。", "祖父の言葉の2文目。"),
  R(P3, "祖父の言葉を聞いたとき、筆者はどうだった？", "意味がわからなかった", ["すぐに納得した", "怒って帰った", "感動して泣いた"], "I did not understand him then. の then は、言葉を聞いた「そのとき」だよ。", "then の文を見よう。"),
  R(P3, "今の筆者について正しいのは？", "ときどき1人で川へ行く", ["毎日、祖父と釣りをする", "もう川へは行かない", "釣りの先生をしている"], "I sometimes go to the river alone. が根拠。alone は「1人で」だよ。", "Now の文を見よう。"),
  R(P3, "I think I know what he meant. に表れている筆者の変化は？", "祖父の言葉の意味が、今ならわかる気がする", ["祖父の言葉はまちがいだったと思う", "祖父の言葉を忘れてしまった", "祖父にもう一度聞きたいと思う"], "what he meant は「彼が言いたかったこと」。昔はわからなかったことが、今はわかる気がするんだね。", "what は「〜こと」と訳そう。", "標準"),
  R(P4, "日本で毎年、多くの服はどうなっている？", "燃やされている", ["外国へ送られている", "店で売られている", "全部、作り直されている"], "a lot of clothes are burned every year が根拠。are burned は受動態だよ。", "2文目の動詞を見よう。"),
  R(P4, "一部の会社がしている取り組みは？", "古い服を集めて、新しい服を作る", ["古い服を安く売る", "服の値段を上げる", "服の作り方を教える"], "They collect used clothes at their shops and make new ones from them. の ones は clothes だよ。", "They の文を見よう。"),
  R(P4, "割引券をもらえるのは、どんな人？", "古い服を持ってくる人", ["新しい服をたくさん買う人", "会社で働く人", "服を燃やさない人すべて"], "people who bring old clothes が根拠。who の後ろが people を説明しているよ。", "who の後ろを見よう。"),
  R(P4, "However の後ろで、筆者が指摘している問題は？", "リサイクルにもエネルギーが必要なこと", ["リサイクルする会社がないこと", "古い服が足りないこと", "割引券が高いこと"], "recycling needs energy, too の too は「リサイクルにも」という意味だよ。", "However のすぐ後ろ。"),
  R(P4, "筆者がいちばん言いたいことは？", "今持っている服を、より長く着るのがよい", ["新しい服をできるだけ多く買うのがよい", "古い服はすぐに店へ持っていくべきだ", "リサイクルはしてはいけない"], "最後の The best way is to wear the clothes you already have for a longer time. が筆者の意見だよ。", "The best way is の後ろ。", "標準")
]);

export const units = HQ.units;
export const cards = HQ.cards;
