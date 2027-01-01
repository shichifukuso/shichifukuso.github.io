// 戦績: 1対局=1件。この端末に保存し、使えるときは本人専用の保存先(data/users/<id>)にも同期する
const STATS = (() => {
  const KEY = 'kemono-hist', FIELDS = ['h', 'win', 'tsumo', 'deal', 'riichi', 'call', 'wp', 'dp'];
  const blank = () => ({ h: 0, win: 0, tsumo: 0, deal: 0, riichi: 0, call: 0, wp: 0, dp: 0, best: 0, bestName: '' });
  let list = [], col = null, state = 'local', onChange = () => { };
  const read = () => { list = []; try { list = JSON.parse(localStorage.getItem(KEY)) || []; } catch { } };
  read();
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { } };
  const body = r => { const { synced, ...x } = r; return x; };

  // 1局の結果を集計に足す
  function addHand(s, r, ps) {
    s.h++;
    if (ps[0].riichi) s.riichi++;
    if (ps[0].melds.some(m => m.type !== 'ankan')) s.call++;
    if (r.type !== 'win') return s;
    for (const w of r.wins) {
      if (w.p === 0) {
        s.win++; if (w.tsumo) s.tsumo++; s.wp += w.gain;
        if (w.gain > s.best) { s.best = w.gain; s.bestName = w.r.limit || `${w.r.fu}符${w.r.han}翻`; }
      } else if (!w.tsumo && w.from === 0) { s.deal++; s.dp += w.gain; }
    }
    return s;
  }
  let busy = Promise.resolve();
  const push = () => busy = busy.then(async () => {
    if (!col) return;
    for (const r of list.filter(x => !x.synced)) {
      try { await col.doc(r.id).set(body(r)); r.synced = true; state = 'synced'; }
      catch (e) { state = 'error'; break; }
    }
    keep(); onChange();
  });
  function add(rec) {
    list.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), at: Date.now(), ...rec });
    keep(); push();
  }
  async function connect() {
    try {
      const [db, user] = await Promise.all([window.claude?.use?.('db'), window.claude?.use?.('user')]);
      const id = user && await user.id();
      if (!db || !id) return;
      const c = db.collection('data/users/' + id);
      const snap = await c.orderBy('at', 'desc').limit(1000).get();
      const known = new Map(list.map(r => [r.id, r]));
      for (const d of snap.docs) {
        const r = d.data(); if (typeof r.rank !== 'number') continue;
        if (known.has(d.id)) known.get(d.id).synced = true; else list.push({ ...r, id: d.id, synced: true });
      }
      list.sort((a, b) => a.at - b.at);
      col = c; state = 'synced'; keep(); onChange(); push();
    } catch { state = 'error'; onChange(); }
  }
  function summary(level) {
    const l = list.filter(r => level === 'all' || String(r.level) === level), n = l.length, s = blank(), ranks = [0, 0, 0, 0];
    for (const r of l) {
      ranks[r.rank - 1]++;
      for (const f of FIELDS) s[f] += +r.s?.[f] || 0;
      if (+r.s?.best > s.best) { s.best = +r.s.best; s.bestName = String(r.s.bestName || ''); }
    }
    return { n, ranks, s, avg: n ? ranks.reduce((a, c, i) => a + c * (i + 1), 0) / n : 0, pt: l.reduce((a, r) => a + (+r.pt || 0), 0), recent: l.slice(-10).reverse() };
  }
  return { reload() { col = null; state = 'local'; read(); onChange(); connect(); }, blank, addHand, add, connect, summary, get state() { return state; }, set onChange(f) { onChange = f; } };
})();
