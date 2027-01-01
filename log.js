// 牌譜: 局ごとに「始まりの状態・牌山・全員の選択」を残し、再生するときは同じ進行をやり直して各場面を作る。画面には依存しない
const LOG = (() => {
  const KEY = 'kemono-log', MAX = 50;
  let list = [];
  const read = () => { list = []; try { list = JSON.parse(localStorage.getItem(KEY)) || []; } catch { } };
  read();
  // 選択を短い文字にする
  const CODE = { discard: 'd', riichi: 'r', tsumo: 't', ron: 'o', pass: '-', pon: 'p', chi: 'c', kan: 'k', kyushu: 'y' }, NAME = Object.fromEntries(Object.entries(CODE).map(([a, b]) => [b, a]));
  const enc = a => CODE[a.type] + (a.tile ?? (a.use ? a.use.join('.') : a.kind ?? ''));
  function dec(s) {
    const type = NAME[s[0]], v = s.slice(1);
    if (type === 'discard' || type === 'riichi') return { type, tile: +v };
    if (type === 'pon' || type === 'chi') return { type, use: v.split('.').map(Number) };
    return type === 'kan' && v ? { type, kind: +v } : { type };
  }
  const packWall = w => w.map(t => t.toString(36).padStart(2, '0')).join(''), openWall = s => s.match(/../g).map(x => parseInt(x, 36));
  function keep() { // 入りきらないときは古いものから消す
    while (list.length > MAX) list.shift();
    for (;;) try { localStorage.setItem(KEY, JSON.stringify(list)); return true; } catch (e) { if (list.length < 2) return false; list.shift(); }
  }
  // 対局の記録を始める(続きからのときは前の記録に足す)
  function open(id, info) {
    const old = id && list.find(r => r.id === id);
    const rec = old || { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: Date.now(), ...info, hands: [] };
    let cur = null;
    return {
      rec,
      begin(g) { const { wall, rounds, ...s } = g.save(); cur = { s, w: packWall(wall), a: [] }; },
      slot() { const c = cur, i = c.a.push('') - 1; return a => { c.a[i] = enc(a); }; },
      commit(g, r, text) {
        if (!cur) return;
        const { s, w, a } = cur; cur = null;
        // 同じ局をやり直したときは、前の記録と入れ替える
        const at = rec.hands.findIndex(h => h.s.round === s.round && h.s.honba === s.honba); if (at >= 0) rec.hands.length = at;
        rec.hands.push({ s, w, a: a.join(','), e: g.scores.slice(), x: text });
        if (!list.includes(rec)) list.push(rec);
        keep();
      },
      finish(final) { rec.final = final.map(x => [x.p, x.score, +x.pt.toFixed(1)]); keep(); }
    };
  }
  // その瞬間の写し。Game と同じ読み方ができる
  function copy(g) {
    const c = Object.assign(Object.create(Game.prototype), g);
    delete c.ask; delete c.show; delete c.rand;
    c.scores = g.scores.slice(); c.last = g.last && { ...g.last };
    c.ps = g.ps.map(q => ({ ...q, hand: q.hand.slice(), melds: q.melds.map(m => ({ ...m, tiles: m.tiles.slice() })), river: q.river.map(r => ({ ...r })), safe: new Set(q.safe), ban: q.ban.slice() }));
    return c;
  }
  // 1局を場面の列にする。[{type, i, g, turn(自分の何巡目か), ask, did}]
  async function expand(rec, n) {
    const h = rec.hands[n], a = h.a.split(','), steps = []; let k = 0, turn = 0;
    const g = new Game({
      rounds: rec.rounds, saved: { rounds: rec.rounds, ...h.s, scores: h.s.scores.slice(), wall: openWall(h.w) },
      async ask(p, o) {
        if (k >= a.length || !a[k]) throw Error('記録が足りません');
        const act = dec(a[k++]);
        if (!p) Object.assign(steps[steps.length - 1], { ask: o, did: act });
        return act;
      },
      async show(type, i) {
        if (type === 'stick' || (type === 'call' && i.riichi)) return; // 打牌と同じ場面なので分けない
        if (type === 'draw' && !i.p) turn++;
        steps.push({ type, i, turn, g: copy(g) });
      }
    });
    const r = await g.playHand();
    steps.push({ type: 'result', i: r, turn, g: copy(g) });
    if (k !== a.length || g.scores.some((s, i) => s !== h.e[i])) throw Error('記録と一致しません');
    return steps;
  }
  return { reload: read, open, expand, get list() { return list; }, get: id => list.find(r => r.id === id), enc, dec };
})();
