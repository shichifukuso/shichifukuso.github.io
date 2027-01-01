// 牌譜の検討: 自分の判断をすべて「つよい」のAIと比べ、損の見積もりを集める。画面には依存しない
const REVIEW = (() => {
  // tick(進み 0〜1) が false を返したらやめる
  async function run(rec, tick = () => true) {
    const items = [], hands = [], T = Object.fromEntries(THEMES.map(k => [k, { n: 0, same: 0, sum: 0, over: 0, under: 0, overLoss: 0, underLoss: 0, pats: {} }])), N = rec.hands.length; let n = 0, same = 0, sum = 0, bad = 0, t = performance.now();
    for (let h = 0; h < N; h++) {
      let steps; try { steps = await LOG.expand(rec, h); } catch { bad++; continue; }
      let lost = 0; const open = { from: null, to: null, n: 0, same: 0, aims: null };
      for (let k = 0; k < steps.length; k++) {
        const s = steps[k];
        if (performance.now() - t > 40) { if (!tick((h + k / steps.length) / N)) return null; await new Promise(r => setTimeout(r, 0)); t = performance.now(); }
        if (!s.ask || !s.did) continue;
        // 選びようのない場面(立直後のツモ切り)は数えない
        if (s.ask.type === 'self' && s.g.ps[0].riichi && !s.ask.tsumo && !s.ask.kans.length) continue;
        const r = await (typeof BRAIN === 'undefined' ? CPU : BRAIN).grade(s.g, 0, s.ask, s.did); n++;
        const c = r.cmp || { theme: 'eff' }, th = T[c.theme], close = r.loss !== null && r.loss < 100;
        if (c.mine && !open.aims && s.turn === 1) { open.from = c.min; open.aims = aims(s.g); }
        if (c.mine && c.turn <= 6) { open.to = c.mine.s; open.n++; open.same += close; }
        if (r.loss !== null) { sum += Math.min(r.loss, 4000); lost += r.loss; th.n++; th.sum += Math.min(r.loss, 4000); }
        if (close) { same++; th.same++; continue; } // ほとんど差がなければ一致とみなす
        const pat = r.loss === null ? null : pattern(c, r, s.did);
        if (pat) { const q = th.pats[pat] ||= { n: 0, loss: 0 }; q.n++; q.loss += r.loss; }
        if (c.theme === 'push') { if (c.over) { th.over++; th.overLoss += r.loss || 0; } if (c.under) { th.under++; th.underLoss += r.loss || 0; } }
        items.push({ n: h, k, turn: s.turn, did: s.did, act: r.act, loss: r.loss, why: r.why, cmp: c, theme: c.theme, pat });
      }
      hands.push({ n: h, loss: lost, open });
    }
    items.sort((a, b) => (b.loss ?? -1) - (a.loss ?? -1));
    for (const k of THEMES) { const q = T[k]; q.score = q.n ? Math.round(100 * Math.exp(-q.sum / q.n / SCALE)) : null; }
    return { items, hands, themes: T, n, same, bad, avg: n ? sum / n : 0, score: n ? Math.round(100 * Math.exp(-sum / n / SCALE)) : 0 };
  }
  const SCALE = 160; // 1判断あたりの平均の損(点)から採点に直す目盛り
  const THEMES = ['eff', 'push', 'open', 'call'];
  // 損をした理由の型。[名前, 直し方]
  const PATS = {
    win: ['和了を見逃した', '和了れる牌が出たら、まず点数と順位を確かめます。見逃して得をするのは、オーラスの順位争いなど限られた場面です。'],
    over: ['押しすぎた', '自分の手が遠いときや安いときは、相手のリーチに危険な牌を切らず、早めに安全な牌を選びます。'],
    under: ['降りすぎた', '自分も聴牌に近く打点があるときは、少し危険な牌でも進めたほうが得なことがあります。'],
    risk: ['同じ進み方で、より危険な牌を切った', '手の進みが同じなら、現物や筋など、当たりにくい牌から切ります。'],
    back: ['和了から遠ざかる牌を切った', '切ると面子や塔子が減る牌です。切る前に、浮いている牌がほかにないか探します。'],
    ryan: ['両面の形を崩した', '両面は2種類の牌で面子になる、強い形です。カンチャンやペンチャン、浮いた牌を先に切ります。'],
    pair: ['対子を崩した', '対子は雀頭や刻子になります。雀頭の候補がなくなる切り方は、手が遅くなりがちです。'],
    yaku: ['役牌を先に切った', '役牌は重なると1翻になります。手が遅いときは、客風や端の牌を先に切り、重なりを待ちます。'],
    dora: ['ドラを切った', 'ドラは1枚で打点が大きく上がります。使い切れないと分かるまで、残せる形を考えます。'],
    wide: ['受け入れの広い切り方を逃した', '手が進む牌の枚数を比べます。同じ向聴数なら、枚数の多いほうが早く聴牌できます。'],
    shape: ['打点や形で差がついた', '受け入れの枚数が近いときは、役やドラ、最後に残る待ちの良さで選びます。'],
    riichi: ['リーチの判断', '待ちの枚数、打点、残りの巡目で決めます。役のない聴牌は、リーチが基本です。'],
    last: ['オーラスの判断', '順位が上がる点数を確かめ、必要な打点に届く手を選びます。']
  };
  function pattern(c, r, did) {
    if (/見逃した/.test(r.why)) return 'win';
    if (!c.mine) return null;
    if (/リーチ|ダマ/.test(r.why)) return 'riichi';
    const a = c.mine, b = c.best;
    if (c.theme === 'push') { if (c.over) return 'over'; if (c.under) return 'under'; if (a.d - b.d > .015 && a.s <= b.s) return 'risk'; }
    if (/打ち比べ/.test(r.why)) return 'last';
    if (a.s > b.s) return 'back';
    if (a.dora && !b.dora) return 'dora';
    if (a.role === '両面の形' && b.role !== '両面の形') return 'ryan';
    if (a.role === '対子' && b.role !== '対子') return 'pair';
    if (b.uke - a.uke >= 2) return 'wide';
    if (a.role === '孤立した役牌' && b.role !== '孤立した役牌') return 'yaku';
    return 'shape';
  }
  // 1巡目の手から、ねらいの候補を挙げる(決めつけず、2つまで)
  function aims(g) {
    const ts = g.tilesOf(0), c = MJ.countsOf(ts), l = [], yh = [27, 28, 29, 30, 31, 32, 33].filter(k => k >= 31 || k === g.roundWind || k === g.seatWind(0));
    const doras = g.doraInd.map(t => MJ.doraOf(t >> 2)), nd = ts.filter(t => MJ.isRed(t) || doras.includes(t >> 2)).length;
    const y = yh.filter(k => c[k] >= 2), honor = ts.filter(t => t >> 2 >= 27).length, mid = ts.filter(t => t >> 2 < 27 && (t >> 2) % 9 && (t >> 2) % 9 < 8).length, pairs = c.filter(x => x >= 2).length;
    const suit = [0, 1, 2].map(s => ts.filter(t => t < 108 && (t / 36 | 0) === s).length), big = suit.indexOf(Math.max(...suit));
    if (y.length) l.push(`役牌の${y.map(k => MJ.NAMES[k]).join('・')}が2枚以上あり、鳴いて早く和了る道がある`);
    if (suit[big] + honor >= 10 && suit[big] >= 6) l.push(`${['萬子', '筒子', '索子'][big]}と字牌が多く、染め手も見られる`);
    if (pairs >= 5) l.push('対子が多く、七対子も見られる');
    if (mid >= 11) l.push('2〜8の牌が多く、タンヤオをねらえる');
    if (!l.length) l.push(MJ.shanten(c, 0) >= 5 ? '手が遠いので、安全な牌も残しながら進める' : '鳴かずに進め、リーチをねらう');
    return { list: l.slice(0, 2), dora: nd };
  }
  return { run, PATS, THEMES, pattern };
})();
