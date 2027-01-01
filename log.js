// 牌譜: 局ごとに「始まりの状態・牌山・全員の選択」を残し、再生するときは同じ進行をやり直して各場面を作る。画面には依存しない
const LOG = (() => {
  const KEY = 'kemono-log', MAX = 50, PAGE = 50;
  let list = [], col = null, state = 'local', gen = 0; // state: local / synced / error / off(保存先の準備前)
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
    while (list.length > MAX) { const i = list.findIndex(r => r.up); list.splice(i < 0 ? 0 : i, 1); } // アカウントに保存済みのものから消す
    for (;;) try { localStorage.setItem(KEY, JSON.stringify(list)); return true; } catch (e) { if (list.length < 2) return false; list.shift(); }
  }
  // ---- アカウントへの保存 ----
  let busy = Promise.resolve();
  const push = () => busy = busy.then(async () => {
    const c = col; if (!c || state === 'off') return;
    let ok = true;
    for (const r of list.filter(x => !x.up && x.hands.length)) {
      const was = r.hands[r.hands.length - 1], fin = r.final;
      try { const { up, ...d } = r; await c.put({ ...d, n: r.hands.length }); }
      catch (e) {
        if (c !== col) return;
        if (e && e.code === '23514' && !/kind/.test(e.message || '')) { r.up = 2; continue; } // 大きすぎる1件だけは、この端末に残す
        state = e && e.code === '23514' ? 'off' : 'error'; ok = false; break;
      }
      if (c !== col) return;
      if (r.final === fin && r.hands[r.hands.length - 1] === was) r.up = 1; // 送っている間に進んだときは、次に送り直す
    }
    if (ok) state = 'synced';
    keep();
  }).catch(() => { });
  async function connect() {
    const my = ++gen; col = null; state = 'local';
    const c = typeof ACCOUNT !== 'undefined' && ACCOUNT.logs ? await ACCOUNT.logs().catch(() => null) : null;
    if (my !== gen || !c) return;
    col = c; await push();
  }
  // 一覧の続きを読む。before より前の PAGE 件の見出し。通信できないときは例外
  const page = async before => { if (!col || state === 'off') return null; const l = await col.page(before, PAGE); return { list: l, more: l.length === PAGE }; };
  const fetchOne = async id => { const r = col && await col.get(id); return r && Array.isArray(r.hands) && r.hands.length ? r : null; };
  if (typeof addEventListener === 'function') addEventListener('online', () => push());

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
        delete rec.up; keep(); push();
      },
      finish(final) { rec.final = final.map(x => [x.p, x.score, +x.pt.toFixed(1)]); delete rec.up; keep(); push(); }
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
  return { reload() { read(); connect(); }, connect, push, page, fetch: fetchOne, get state() { return state; }, open, expand, get list() { return list; }, get: id => list.find(r => r.id === id), enc, dec };
})();
