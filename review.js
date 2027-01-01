// 牌譜の検討: 自分の判断をすべて「つよい」のAIと比べ、損の見積もりを集める。画面には依存しない
const REVIEW = (() => {
  // tick(進み 0〜1) が false を返したらやめる
  async function run(rec, tick = () => true) {
    const items = [], hands = [], N = rec.hands.length; let n = 0, same = 0, sum = 0, bad = 0, t = performance.now();
    for (let h = 0; h < N; h++) {
      let steps; try { steps = await LOG.expand(rec, h); } catch { bad++; continue; }
      let lost = 0;
      for (let k = 0; k < steps.length; k++) {
        const s = steps[k];
        if (performance.now() - t > 40) { if (!tick((h + k / steps.length) / N)) return null; await new Promise(r => setTimeout(r, 0)); t = performance.now(); }
        if (!s.ask || !s.did) continue;
        // 選びようのない場面(立直後のツモ切り)は数えない
        if (s.ask.type === 'self' && s.g.ps[0].riichi && !s.ask.tsumo && !s.ask.kans.length) continue;
        const r = await (typeof BRAIN === 'undefined' ? CPU : BRAIN).grade(s.g, 0, s.ask, s.did); n++;
        if (r.loss !== null) { sum += Math.min(r.loss, 4000); lost += r.loss; }
        if (r.loss !== null && r.loss < 100) { same++; continue; } // ほとんど差がなければ一致とみなす
        items.push({ n: h, k, turn: s.turn, did: s.did, act: r.act, loss: r.loss, why: r.why });
      }
      hands.push({ n: h, loss: lost });
    }
    items.sort((a, b) => (b.loss ?? -1) - (a.loss ?? -1));
    return { items, hands, n, same, bad, avg: n ? sum / n : 0, score: n ? Math.round(100 * Math.exp(-sum / n / SCALE)) : 0 };
  }
  const SCALE = 160; // 1判断あたりの平均の損(点)から採点に直す目盛り
  return { run };
})();
