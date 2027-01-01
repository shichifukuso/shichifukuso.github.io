// トップ条件: あと何点の和了で、どの順位になれるかを調べる。見えている点数だけを使い、画面には依存しない
const COND = (() => {
  // 出やすい翻と符から、点数の小さい順の表を作る
  const table = dealer => {
    const ron = new Map(), tsumo = new Map(), put = (m, k, v, fu) => { const o = m.get(k), q = [30, 40, 25, 20, 50, 60, 70].indexOf(fu); if (!o || q < o.q) m.set(k, { ...v, q }); }; // 同じ点数なら、よく出る符で呼ぶ
    for (const [han, fus] of [[1, [30, 40, 50]], [2, [20, 25, 30, 40, 50, 60]], [3, [20, 25, 30, 40, 50, 60]], [4, [20, 25, 30]], [5, [30]], [6, [30]], [8, [30]], [11, [30]], [13, [30]]]) for (const fu of fus) {
      const p = MJ.payments(MJ.basePoints(han, fu), dealer), name = han >= 13 ? '役満' : han >= 11 ? '三倍満' : han >= 8 ? '倍満' : han >= 6 ? '跳満' : han >= 5 ? '満貫' : fu === 25 ? `七対子 ${han}翻` : `${han}翻${fu}符`;
      if (fu !== 20) put(ron, p.ron, { pts: p.ron, name }, fu);
      if (fu === 25 && han < 3) continue; // 七対子のツモは3翻から
      const sum = dealer ? p.child * 3 : p.child * 2 + p.parent; put(tsumo, sum, { sum, pay: p, name }, fu);
    }
    return { ron: [...ron.values()].sort((a, b) => a.pts - b.pts), tsumo: [...tsumo.values()].sort((a, b) => a.sum - b.sum) };
  };
  // 和了ったあとの点数。from が null ならツモ
  function after(g, p, w, from) {
    const s = g.scores.slice(), h = g.honba;
    if (from === null) for (let i = 0; i < 4; i++) { if (i === p) continue; const v = (p !== g.dealer && i === g.dealer ? w.pay.parent : w.pay.child) + h * 100; s[i] -= v; s[p] += v; }
    else { const v = w.pts + h * 300; s[from] -= v; s[p] += v; }
    s[p] += g.sticks * 1000; return s;
  }
  const rank = (g, s, p) => [0, 1, 2, 3].sort((a, b) => s[b] - s[a] || (a - g.first + 4) % 4 - (b - g.first + 4) % 4).indexOf(p) + 1;
  // target 位以上になる、いちばん小さい和了。need が null なら届かない
  function need(g, p, target) {
    const t = table(p === g.dealer);
    return [null, 1, 2, 3].map(d => {
      const from = d === null ? null : (p + d) % 4;
      for (const w of from === null ? t.tsumo : t.ron) { const s = after(g, p, w, from); if (rank(g, s, p) <= target) return { from, need: w, s }; }
      return { from, need: null };
    });
  }
  // いま1位のとき、相手 q がどれだけの和了で抜くか。mine: 自分からの直撃、tsumo: ツモ
  const chase = (g, p, q) => { const l = need(g, q, 1), f = x => l.find(y => y.from === x).need; return { p: q, mine: f(p), tsumo: f(null) }; };
  const isLast = g => g.round >= g.rounds - 1;
  function make(g, p = 0) {
    const now = rank(g, g.scores, p), rows = [];
    for (let t = now - 1; t >= 1; t--) rows.push({ target: t, list: need(g, p, t) });
    const order = [0, 1, 2, 3].sort((a, b) => rank(g, g.scores, a) - rank(g, g.scores, b));
    return { now, rows, chase: now === 1 ? [1, 2, 3].map(d => chase(g, p, (p + d) % 4)) : [], gaps: order.map(i => ({ p: i, score: g.scores[i], diff: g.scores[i] - g.scores[p] })), last: isLast(g), dealer: p === g.dealer };
  }
  return { make, need, after, rank, isLast, table };
})();
