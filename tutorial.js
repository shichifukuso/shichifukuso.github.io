// 麻雀のルールのチュートリアル: 短い説明を読み、牌をタップして答えながら進む。「学ぶ」の中に表示する
const TUTOR = (() => {
  const KEY = 'kemono-tutor', N = MJ.NAMES;
  let done = new Set(), ui = null, view = 'list', ch = 0, st = 0, sel = [], ok = false, msg = '', ctx = {};
  const read = () => { done = new Set(); try { const l = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(l)) done = new Set(l.filter(x => typeof x === 'string')); } catch { } };
  read();
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify([...done])); } catch { } };
  // '234m55z' -> 種類の並び (z = 東南西北白發中)
  const P = s => [...s.matchAll(/(\d+)([mpsz])/g)].flatMap(([, ns, u]) => [...ns].map(n => 'mpsz'.indexOf(u) * 9 + +n - 1));
  const id = k => k * 4 + 1, T = (k, c) => ui.tile(id(k), c);
  const row = (...l) => `<div class="sty">${l.map(s => `<span>${P(s).map(k => T(k)).join('')}</span>`).join('')}</div>`;
  const label = (t, h) => `<div class="tub"><small>${t}</small>${h}</div>`;
  const chi = (s, got) => { const k = P(s), g = P(got)[0]; return { type: 'chi', kind: Math.min(...k), tiles: k.map(id), got: id(g), from: 3 }; };
  const pon = s => { const k = P(s)[0]; return { type: 'pon', kind: k, tiles: [0, 1, 2].map(i => k * 4 + 1 + i), got: k * 4 + 3, from: 2 }; };
  const withMeld = (s, ms, win) => `<div class="sty"><span>${P(s).map(k => T(k)).join('')}</span>${win ? `<span>${T(P(win)[0], 'w')}</span>` : ''}${ms.map(m => ui.meld(m, 0)).join('')}</div>`;

  // step: {t 説明, b() 図, ask 問い, 牌を選ぶ: hand・ans・n / ボタンで答える: opts・ans, hint(選んだもの), good 正解のあとの説明}
  const CH = [
    { id: 'tiles', name: '牌を知ろう', steps: [
      { t: '麻雀の牌は34種類、それぞれ4枚ずつあります。まずは1から9まである「数牌」が3種類。上から萬子（マンズ）、筒子（ピンズ）、索子（ソーズ）です。索子の1だけは鳥の絵です。', b: () => row('123456789m') + row('123456789p') + row('123456789s') },
      { t: '残りは数字のない「字牌」です。東・南・西・北の風牌と、白・發・中の三元牌があります。白は真っ白、または枠だけの牌です。', b: () => row('1234z', '567z'), ask: '字牌を2枚選んでください', hand: '3m2z7p7z5s9s', ans: '2z7z', n: 2, hint: k => `${N[k]}は数字のある数牌です。`, good: '南と中が字牌です。数牌の1・9と字牌は、まとめて「幺九牌（ヤオチューハイ）」と呼びます。' }] },
    { id: 'shape', name: '和了の形', steps: [
      { t: '目標は、14枚で「3枚組を4つ＋同じ牌2枚」を作ることです。完成させることを「和了（ホーラ、あがり）」と言います。3枚組は「面子（メンツ）」、2枚は「雀頭（ジャントウ）」と呼びます。', b: () => row('234m', '678p', '345s', '777z', '99p') },
      { t: '面子は2種類あります。同じ種類で数字が続く3枚が「順子（シュンツ）」、同じ牌3枚が「刻子（コーツ）」です。', ask: '順子として正しいのは？', opts: [['135m', 1], ['456p', 1], ['123z', 1]], ans: 1, hint: i => i ? '字牌には順番がないので、順子は作れません。' : '間が空いています。数字が続いている必要があります。', good: '4・5・6と続いているので順子です。' },
      { t: '次の14枚は完成しています。3枚組を4つ見つけると、2枚だけ残ります。', ask: '雀頭の2枚を選んでください', hand: '123m567m33p456s888s', ans: '33p', n: 2, hint: () => 'その牌は3枚組に使っています。1〜3萬、5〜7萬のように、順に分けてみましょう。', good: '一二三萬・五六七萬・四五六索・八索3枚が面子で、三筒2枚が雀頭です。' }] },
    { id: 'turn', name: '引いて、捨てる', steps: [
      { t: '手牌はふだん13枚です。自分の番が来たら山から1枚引き（ツモ）、1枚捨てます。これを4人で順番にくり返し、手を完成に近づけます。どの組にも使えない牌から捨てるのが基本です。', b: () => row('234m', '678p', '234p', '99s', '45s') + label('今引いた牌', row('4z')), ask: 'いちばん不要な1枚を捨ててください', hand: '234m234678p4599s4z', ans: '4z', n: 1, hint: k => `${N[k]}を切ると、できている形が崩れます。1枚だけで孤立している牌を探しましょう。`, good: '北は1枚だけで、ほかの牌とつながりません。これで残り13枚は、あと1枚で完成する形になりました。' }] },
    { id: 'wait', name: 'テンパイと待ち', steps: [
      { t: 'あと1枚で和了できる状態が「テンパイ（聴牌）」、その1枚が「待ち」です。さっきの手では、面子が3つと雀頭があり、四索・五索が残っています。', b: () => row('234m', '678p', '234p', '99s', '45s'), ask: '待ち牌を2種類選んでください', hand: '2s3s6s7s9s', ans: '3s6s', n: 2, hint: k => `四索・五索に${N[k]}を足しても、続きの3枚になりません。`, good: '三索なら3・4・5、六索なら4・5・6です。両側で待つ形を「両面（リャンメン）待ち」と言います。' },
      { t: '間の1枚を待つ形もあります。「嵌張（カンチャン）待ち」と言い、待ちは1種類だけです。', b: () => row('234m', '678p', '234p', '99s', '46s'), ask: 'この手の待ち牌は？', hand: '3s5s7s', ans: '5s', n: 1, hint: () => '四索と六索の間に入る牌です。', good: '五索の1種類、最大4枚です。両面なら2種類で最大8枚なので、両面のほうが和了しやすくなります。' }] },
    { id: 'win', name: 'ツモとロン', steps: [
      { t: '和了の方法は2つです。待ち牌を自分で引けば「ツモ」、ほかの人が捨てたら「ロン」。ツモは3人全員から、ロンは捨てた1人だけから点数をもらいます。', b: () => label('あなたの手牌（待ちは三索・六索）', row('234m234p', '678p4599s')) + label('対面の人が捨てた牌', row('6s')), ask: 'どうしますか？', opts: ['ツモ', 'ロン', '何もできない'], ans: 1, hint: i => i ? '六索は待ち牌です。和了できます。' : 'ツモは、自分で引いたときの和了です。', good: 'ロンです。ただし、待ち牌が出ても和了できないことがあります。条件は次の章で学びます。' }] },
    { id: 'yaku', name: '役が必要', steps: [
      { t: '形がそろっても、「役（ヤク）」が1つもないと和了できません。最初に覚えるなら次の3つです。', b: () => `<dl><dt>リーチ</dt><dd>鳴かずにテンパイして宣言する</dd><dt>断幺九</dt><dd>タンヤオ。2〜8の数牌だけで作る</dd><dt>役牌</dt><dd>白・發・中、または場や自分の風の牌を3枚そろえる</dd></dl>` },
      { t: '2〜8の数牌だけで作る「断幺九」は、1枚でも1・9・字牌が入ると付きません。', ask: '断幺九が付くのは？', opts: [['234m678p345s666s99p', 2], ['234m678p345s666s55p', 2], ['234m678p345s444z55p', 2]], ans: 1, hint: i => i ? '北は字牌なので使えません。' : '九筒が入っています。', good: 'すべて2〜8の数牌です。断幺九は鳴いても付くので、使いやすい役です。' },
      { t: '次の3つは、どれもほかの人の牌をもらって作った手です。横向きの牌が、もらった牌です。この場合、リーチは使えません。', b: () => ['A', 'B', 'C'].map((x, i) => label(x, withMeld(...NOYAKU[i]))).join(''), ask: '役がなくて和了できないのは？', opts: ['A', 'B', 'C'], ans: 2, hint: i => i ? 'Bは2〜8だけなので、断幺九が付いています。' : 'Aは白が3枚あるので、役牌が付いています。', good: 'Cは形ができていても役がありません。鳴くときは、どの役で和了するかを先に決めましょう。' }] },
    { id: 'riichi', name: 'リーチ', steps: [
      { t: '鳴いていない状態を「門前（メンゼン）」と言います。門前でテンパイしたら、1000点を出して「リーチ」を宣言できます。リーチ自体が役になるので、ほかに役がなくても和了できます。', b: () => label('A', withMeld('234m678p4599s', [chi('789m', '7m')])) + label('B', withMeld('234m789m678p4599s', [])), ask: 'リーチできるのは？', opts: ['A', 'B', '両方'], ans: 1, hint: () => 'Aは七八九萬をもらっているので、門前ではありません。', good: 'Bは門前のテンパイなので、リーチできます。' },
      { t: 'リーチのあとは手を変えられません。引いた牌が和了牌でなければ、そのまま捨てます。その代わり、和了すると「裏ドラ」も見られて、点数が上がることがあります。', b: () => `<p class="stk"><b>迷ったら、門前を保ってリーチ。</b><br>最初のうちは、これだけで和了への道がはっきりします。</p>` }] },
    { id: 'call', name: '鳴き（ポン・チー・カン）', steps: [
      { t: 'ほかの人の捨て牌をもらって面子を作ることを「鳴き」と言います。チーは左どなりの人の牌で順子、ポンは誰の牌でも刻子、カンは同じ牌4枚の組を作ります。', b: () => label('あなたの手牌', row('234m99m46p', '268s4z55z')) + label('左どなりの人が捨てた牌', row('5p')), ask: '五筒をもらうなら、どれ？', opts: ['ポン', 'チー', 'カン'], ans: 1, hint: () => '手の中に五筒はありません。四筒と六筒の間に入ります。', good: '四筒・六筒と合わせて順子になるので、チーです。' },
      { t: 'チーに使う牌を、手牌から選びます。', b: () => label('もらう牌', row('5p')), ask: '五筒と組み合わせる2枚を選んでください', hand: '234m99m46p268s4z55z', ans: '46p', n: 2, hint: k => `${N[k]}では、五筒と続きの3枚になりません。`, good: '四五六筒の面子ができました。門前ではなくなるので、もうリーチは使えません。別の役が必要です。' },
      { t: 'チーのあと、二索を捨てました。続いて対面の人が白を捨てました。手には白が2枚あります。', b: () => label('あなたの手牌', withMeld('234m99m68s4z55z', [chi('456p', '5p')])) + label('対面の人が捨てた牌', row('5z')), ask: 'どうしますか？', opts: ['ポン', 'チー', '見送る'], ans: 0, hint: i => i === 1 ? '字牌では順子を作れません。また、チーできるのは左どなりの人の牌だけです。' : 'この手にはまだ役がありません。白を3枚そろえると役になります。', good: '白が3枚そろって役牌が付きました。次に北を捨てれば七索待ちのテンパイで、鳴いた手でも和了できます。' }] },
    { id: 'furiten', name: 'フリテン', steps: [
      { t: '自分の待ち牌を、すでに自分で捨てていると「フリテン」になり、ロンできません。待ちが2種類あるときは、片方を捨てただけで両方ともロンできなくなります。', b: () => label('あなたの手牌（待ちは三索・六索）', row('234m234p', '678p4599s')) + label('あなたの捨て牌', row('4z1m6s7z')) + label('ほかの人が捨てた牌', row('3s')), ask: '三索でロンできますか？', opts: ['できる', 'できない'], ans: 1, hint: () => '自分の捨て牌に、待ち牌の六索があります。', good: '六索を捨てているので、三索でもロンできません。' },
      { t: '同じ手のまま、次の自分の番に三索を引きました。', b: () => label('今引いた牌', row('3s')), ask: 'ツモで和了できますか？', opts: ['できる', 'できない'], ans: 0, hint: () => 'フリテンで禁止されるのはロンだけです。', good: 'ツモなら和了できます。待ち牌を見逃したときも一時的にフリテンになるので、出たらすぐ確認しましょう。' }] },
    { id: 'dora', name: 'ドラ', steps: [
      { t: '「ドラ」は、持っているだけで点数が上がる牌です。見えている「ドラ表示牌」の、次の番号の牌がドラになります。', b: () => label('ドラ表示牌', row('4m')), ask: 'ドラはどれ？', hand: '3m4m5m', ans: '5m', n: 1, hint: k => k === 3 ? '表示牌そのものではなく、その次の牌です。' : '1つ前ではなく、1つ後ろの牌です。', good: '四萬の次、五萬がドラです。' },
      { t: '最後まで行くと最初に戻ります。9の次は1です。風牌は東→南→西→北→東、三元牌は白→發→中→白の順です。', b: () => label('ドラ表示牌', row('7z')), ask: 'ドラはどれ？', hand: '1z5z6z7z', ans: '5z', n: 1, hint: () => '三元牌は、白→發→中の順で、中の次は最初に戻ります。', good: '中の次は白です。赤い5もドラとして数えます。' },
      { t: 'ドラは点数を上げますが、大事な注意が1つあります。', ask: 'ドラが3枚あり、役は1つもありません。和了できる？', opts: ['できる', 'できない'], ans: 1, hint: () => 'ドラは役には数えません。', good: 'できません。ドラは役と組み合わせて、初めて点数になります。' }] },
    { id: 'guard', name: '守り', steps: [
      { t: '相手にロンされる牌を捨てることを「放銃（ホウジュウ）」と言います。相手がリーチしたら、安全な牌を探しましょう。リーチした人が自分で捨てた牌は、フリテンになるためロンされません。これを「現物（ゲンブツ）」と言います。', b: () => label('リーチした人の捨て牌', row('9m4z1p5s2m8p')), ask: 'その人にロンされない牌を捨ててください', hand: '3m6m5p7p5s7s6z', ans: '5s', n: 1, hint: k => `${N[k]}は、その人の捨て牌にありません。ロンされるかもしれません。`, good: '五索は現物なので、その人には絶対にロンされません。自分の手が遠いときは、和了をあきらめて守るのも大切です。' }] },
    { id: 'play', name: '1局を打ってみよう', steps: [
      { t: '最後に、1局の流れを体験します。ドラ表示牌は八筒なので、ドラは九筒です。北を引きました。', start: () => { ctx = {}; }, b: () => label('ドラ表示牌', row('8p')), ask: '不要な字牌を1枚捨ててください', hand: '234m5699p34678s3z4z', ans: '3z4z', any: true, n: 1, hint: k => `${N[k]}は、ほかの牌とつながっています。孤立している牌を選びましょう。`, good: () => `${N[ctx.k]}を捨てました。`, pick: k => { ctx.k = k; ctx.rest = k === 29 ? 30 : 29; } },
      { t: '次の番に、五索を引きました。三四五索ができて、あと1枚で完成です。', b: () => row('234m', '345s', '678s', '56p', '99p'), ask: '鳴いていません。どうしますか？', opts: ['リーチする', 'リーチしない'], ans: 0, hint: () => 'それでも打てますが、リーチすれば役と裏ドラの権利が付きます。ここではリーチしてみましょう。', good: 'リーチ！　1000点を場に出します。' },
      { t: 'リーチするときに捨てる牌を選びます。テンパイになる牌を選びましょう。', ask: '捨てる牌を選んでください', hand: () => [...P('234m5699p345678s'), ctx.rest ?? 29], ans: () => [ctx.rest ?? 29], n: 1, hint: k => `${N[k]}を切ると、テンパイになりません。`, good: '待ちは四筒と七筒の両面です。あとは待ち牌が出るのを待ちます。' },
      { t: '次に引いたのは一萬でした。待ち牌ではないので、そのまま捨てます。そのあと、右どなりの人が牌を捨てました。', b: () => label('あなたの手牌（待ちは四筒・七筒）', row('234m56p99p', '345678s')) + label('右どなりの人が捨てた牌', row('7p')), ask: 'どうしますか？', opts: ['ロン', '見送る'], ans: 0, hint: () => '七筒は待ち牌です。リーチしているので役もあります。', good: () => result() }] }
  ];
  // 役の章で見せる3つの手: [手牌, 鳴き, 和了牌]
  const NOYAKU = [['678p34s99m234m', [pon('5z')], '5s'], ['678p34s55p567s', [chi('234m', '3m')], '5s'], ['678p34s99p567s', [chi('123m', '2m')], '5s']];
  const WIN = { tiles: [...P('234m56p99p345678s'), P('7p')[0]].map(id), melds: [], win: id(P('7p')[0]), tsumo: false, riichi: 1, ippatsu: false, last: false, rinshan: false, chankan: false, first: false, seat: 28, round: 27, dora: [id(P('8p')[0])], ura: [] };
  function result() {
    const r = MJ.evaluate(WIN);
    return `和了です！　おめでとうございます。</p><ul class="stl">${r.yaku.map(y => `<li><span>${y[0]}</span><b>${y[1]}翻</b></li>`).join('')}<li><span>${r.fu}符${r.han}翻</span><b>${r.pay.ron}点</b></li></ul><p>翻（ハン）は役とドラの合計で、多いほど点数が上がります。この点数は、七筒を捨てた人が払います。`;
  }

  const val = f => typeof f === 'function' ? f() : f, kinds = x => { const v = val(x); return typeof v === 'string' ? P(v) : v; };
  const step = () => CH[ch].steps[st];
  function list() {
    const n = CH.filter(c => done.has(c.id)).length, next = CH.findIndex(c => !done.has(c.id));
    return `<div class="sth"><h2>チュートリアル</h2><button type="button" data-s="go:rules">戻る</button></div><p>麻雀が初めての人向けです。牌を触りながら、和了までの流れを順に覚えます。</p>
      <button type="button" class="go" data-u="ch:${next < 0 ? 0 : next}">${!n ? '最初から始める' : next < 0 ? 'もう一度最初から' : `続きから（${next + 1}. ${CH[next].name}）`}</button>
      <ol class="tul">${CH.map((c, i) => `<li><button type="button" data-u="ch:${i}"><i>${i + 1}</i><b>${c.name}</b>${done.has(c.id) ? '<span>完了</span>' : ''}</button></li>`).join('')}</ol>`;
  }
  function lesson() {
    const c = CH[ch], s = step(), last = st === c.steps.length - 1, need = s.ask && !ok, end = last && ch === CH.length - 1;
    const hand = s.hand && kinds(s.hand), ans = s.hand && kinds(s.ans);
    const name = o => typeof o === 'string' ? o : row(o[0]);
    return `<div class="sth"><h2>${ch + 1}. ${c.name}</h2><button type="button" data-u="list">章の一覧</button></div>
      <div class="stdots" role="img" aria-label="${c.steps.length}場面中${st + 1}場面目">${c.steps.map((_, i) => `<i class="${i < st || (i === st && !need) ? 'o' : i === st ? 'n' : ''}"></i>`).join('')}</div>
      <p class="tut">${s.t}</p>${s.b ? s.b() : ''}
      ${s.ask ? `<h3 class="ask">${s.ask}</h3>` : ''}
      ${hand ? `<div class="tuh${hand.length < 9 ? ' few' : ''}">${hand.map((k, i) => `<button type="button" data-u="p:${i}" aria-label="${N[k]}" aria-pressed="${sel.includes(i)}" class="${ok && sel.includes(i) ? 'ok' : ''}" ${ok ? 'disabled' : ''}>${T(k)}</button>`).join('')}</div>${s.n > 1 && !ok ? `<p class="note">${sel.length}/${s.n}枚</p>` : ''}` : ''}
      ${s.opts ? `<div class="stans${typeof s.opts[0] === 'string' ? '' : ' wide'}">${s.opts.map((o, i) => `<button type="button" data-u="o:${i}" class="${ok && i === s.ans ? 'ok' : ''}" ${ok ? 'disabled' : ''}>${name(o)}</button>`).join('')}</div>` : ''}
      <div id="tuMsg" role="status">${ok ? `<div class="tum ok"><b>正解！</b><p>${val(s.good)}</p></div>` : msg ? `<div class="tum ng"><b>もう一度</b><p>${msg}</p></div>` : ''}</div>
      ${need ? '' : end ? `<p class="stk"><b>これでチュートリアルは終わりです。</b><br>役の一覧と点数計算は「学ぶ」でいつでも見られます。</p>${ui.play ? `<button type="button" class="go" data-go="tryout">やさしいCPUと打ってみる</button><p class="note">東風戦を、打牌アドバイスつきで始めます。${ui.saved ? '途中になっている対局は消えます。' : ''}</p>` : ''}<button type="button" class="go ${ui.play ? 'sub' : ''}" data-u="list">章の一覧へ</button>`
        : `<button type="button" class="go" data-u="next">${last ? `次の章へ（${CH[ch + 1].name}）` : '次へ'}</button>`}
      ${st || ch ? '<button type="button" class="go sub" data-u="prev">前に戻る</button>' : ''}`;
  }
  const enter = (c, s) => { view = 'lesson'; ch = c; st = s; sel = []; ok = false; msg = ''; const x = step(); if (x.start) x.start(); };
  const finish = () => { if (st === CH[ch].steps.length - 1) { done.add(CH[ch].id); keep(); } };
  function right() { ok = true; msg = ''; ui.snd('dora'); finish(); }
  // 戻り値: 'top' なら画面の先頭へ、'msg' なら答えの説明が見える位置へ
  function click(a) {
    const [c, v] = a.split(':'), s = view === 'lesson' ? step() : null;
    if (c === 'list') { ui.snd('click'); view = 'list'; return 'top'; }
    if (c === 'ch') { ui.snd('click'); enter(+v, 0); return 'top'; }
    if (c === 'next') { if (!s || (s.ask && !ok)) return; ui.snd('click'); finish(); st < CH[ch].steps.length - 1 ? enter(ch, st + 1) : enter(ch + 1, 0); return 'top'; }
    if (c === 'prev') { ui.snd('click'); st ? enter(ch, st - 1) : ch && enter(ch - 1, CH[ch - 1].steps.length - 1); return 'top'; }
    if (!s || ok) return;
    if (c === 'o') { if (+v === s.ans) right(); else { msg = s.hint(+v); ui.snd('click'); } return 'msg'; }
    if (c === 'p') {
      const hand = kinds(s.hand), want = kinds(s.ans).slice(), i = +v;
      if (sel.includes(i)) { sel = sel.filter(x => x !== i); return ''; }
      // 選んだ牌が正解に含まれないときは、その場で理由を伝える
      const used = [...sel, i].map(x => hand[x]);
      for (const k of used) { const j = want.indexOf(k); if (j < 0) { msg = s.hint(hand[i]); ui.snd('click'); return 'msg'; } want.splice(j, 1); }
      sel.push(i); msg = ''; ui.snd('tile');
      if (sel.length === s.n) { if (s.pick) s.pick(hand[i]); right(); return 'msg'; }
      return '';
    }
  }
  return {
    reload: read, open(o) { ui = o; view = 'list'; }, html: () => view === 'list' ? list() : lesson(), click,
    get count() { return CH.length; }, get done() { return CH.filter(c => done.has(c.id)).length; }, _t: { CH, P, NOYAKU, WIN, kinds, id }
  };
})();
