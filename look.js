// 先読み: 見えない牌を何通りも割り振り、局の終わりまで簡単な打ち方で高速に進めて、手ごとの最終ポイントの平均を比べる
// 使うのは、その席から見えている情報だけ。画面には依存しない
const LOOK = (() => {
  const isYao = k => k > 26 || k % 9 === 0 || k % 9 === 8;
  // ---- 速い向聴数(色ごとの分解を表に覚える) ----
  const IDX = new Int32Array(1953125), IDH = new Int32Array(78125); const store = new Int8Array(10 * 460000); let used = 0; // 1色14枚までの形はすべて入る
  function build(a, n) {
    const o = used * 10;
    used++;
    const r = store.subarray(o, o + 10); r.fill(-1);
    const rec = (i, m, d, p) => {
      while (i < n && !a[i]) i++;
      if (i >= n) { const x = p * 5 + m; if (d > r[x]) r[x] = d; return; }
      const s = n === 9;
      if (a[i] >= 3 && m < 4) { a[i] -= 3; rec(i, m + 1, d, p); a[i] += 3; }
      if (s && i < 7 && a[i + 1] && a[i + 2] && m < 4) { a[i]--; a[i + 1]--; a[i + 2]--; rec(i, m + 1, d, p); a[i]++; a[i + 1]++; a[i + 2]++; }
      if (a[i] >= 2) { a[i] -= 2; if (!p) rec(i, m, d, 1); if (d < 4) rec(i, m, d + 1, p); a[i] += 2; }
      if (s && d < 4) {
        if (i < 8 && a[i + 1]) { a[i]--; a[i + 1]--; rec(i, m, d + 1, p); a[i]++; a[i + 1]++; }
        if (i < 7 && a[i + 2]) { a[i]--; a[i + 2]--; rec(i, m, d + 1, p); a[i]++; a[i + 2]++; }
      }
      rec(i + 1, m, d, p);
    };
    rec(0, 0, 0, 0);
    return used; // 1 から始まる番号
  }
  // plan: 0・1 すべて使う / 2 断幺九(幺九牌を除く) / 3〜5 染め手(その色と字牌だけ)
  const tmp = new Uint8Array(9);
  const KEY = [0, 0, 0, 0]; let P7 = 0, K7 = 0;
  const pow = Int32Array.from([390625, 78125, 15625, 3125, 625, 125, 25, 5, 1]);
  function vec(c, s, plan) { // 色 s の表の位置
    const f = s * 9, n = s < 3 ? 9 : 7; let key = 0;
    if (plan > 2 && s < 3 && s !== plan - 3) key = 0;
    else if (plan === 2) { if (s < 3) for (let i = 1; i < 8; i++) key = key * 5 + c[f + i]; key *= 5; }
    else for (let i = 0; i < n; i++) key = key * 5 + c[f + i];
    KEY[s] = key; return look(s, key);
  }
  function look(s, key) {
    const T = s < 3 ? IDX : IDH, n = s < 3 ? 9 : 7; let id = T[key];
    if (!id) { let k = key; for (let i = n - 1; i >= 0; i--) { tmp[i] = k % 5; k = k / 5 | 0; } id = T[key] = build(tmp, n); }
    return (id - 1) * 10;
  }
  const J = []; for (let x = 0; x < 10; x++) for (let y = 0; y < 10; y++) { const p = (x > 4) + (y > 4), m = x % 5 + y % 5; if (p < 2 && m < 5) J.push(x, y, p * 5 + m); }
  const JX = Uint8Array.from(J), JN = JX.length;
  function join(A, a, B, b, R) { R.fill(-1); for (let i = 0; i < JN; i += 3) { const u = A[a + JX[i]], v = B[b + JX[i + 1]]; if (u >= 0 && v >= 0 && u + v > R[JX[i + 2]]) R[JX[i + 2]] = u + v; } }
  function close(A, a, B, b, nm) {
    let best = 8;
    for (let i = 0; i < JN; i += 3) {
      const u = A[a + JX[i]]; if (u < 0) continue; const v = B[b + JX[i + 1]]; if (v < 0) continue;
      const x = JX[i + 2], m = (x > 4 ? x - 5 : x) + nm; if (m > 4) continue;
      const d = u + v, w = 8 - 2 * m - (d < 4 - m ? d : 4 - m) - (x > 4 ? 1 : 0); if (w < best) best = w;
    }
    return best;
  }
  const q1 = new Int8Array(10), q2 = new Int8Array(10), O = [0, 1, 2, 3].map(() => new Int8Array(10)), at = [0, 0, 0, 0];
  function seven(c) { let p = 0, k = 0; for (let i = 0; i < 34; i++) if (c[i]) { k++; if (c[i] > 1) p++; } return 6 - p + (k < 7 ? 7 - k : 0); }
  function sh(c, nm, plan) {
    const a = vec(c, 0, plan), b = vec(c, 1, plan), d = vec(c, 2, plan), e = vec(c, 3, plan);
    join(store, a, store, b, q1); join(store, d, store, e, q2);
    const s = close(q1, 0, q2, 0, nm); return nm || plan > 1 ? s : Math.min(s, seven(c));
  }
  // 1枚切る(加える)試しを速くするため、ほかの3色をまとめておく
  function prep(c, plan) {
    for (let s = 0; s < 4; s++) at[s] = vec(c, s, plan);
    P7 = K7 = 0; for (let i = 0; i < 34; i++) if (c[i]) { K7++; if (c[i] > 1) P7++; }
    join(store, at[2], store, at[3], q2); join(store, at[1], q2, 0, O[0]); join(store, at[0], q2, 0, O[1]);
    join(store, at[0], store, at[1], q1); join(store, at[3], q1, 0, O[2]); join(store, at[2], q1, 0, O[3]);
  }
  // prep した手から種類 k を1枚切った(d=-1)・加えた(d=1)ときの向聴数。c は動かさない
  function one(c, k, nm, plan, d) {
    const s = k < 27 ? k / 9 | 0 : 3, off = plan === 2 ? isYao(k) : plan > 2 && s < 3 && s !== plan - 3;
    const r = close(O[s], 0, store, off ? at[s] : look(s, KEY[s] + d * pow[s < 3 ? k % 9 : k - 25]), nm);
    if (nm || plan > 1) return r;
    const n = c[k], p = P7 + (d > 0 ? n === 1 : -(n === 2)), q = K7 + (d > 0 ? n === 0 : -(n === 1)), v = 6 - p + (q < 7 ? 7 - q : 0); return v < r ? v : r;
  }

  // ---- 乱数 ----
  let seed = 1; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // ---- 見えない牌の割り振り ----
  let G, ME, base; // 対局・自分の席・共通の情報
  function setup(g, p) {
    G = g; ME = p;
    const seen = new Uint8Array(136), mark = t => { seen[t] = 1; };
    g.tilesOf(p).forEach(mark); g.doraInd.forEach(mark);
    for (const q of g.ps) { for (const m of q.melds) m.tiles.forEach(mark); for (const r of q.river) mark(r.t); }
    const pool = []; for (let t = 0; t < 136; t++) if (!seen[t]) pool.push(t);
    const yh = i => k => k > 30 || k === g.seatWind(i) || k === g.roundWind;
    const plan = g.ps.map((q, i) => {
      const op = q.melds.filter(m => m.type !== 'ankan'); if (!op.length) return 0;
      if (q.melds.some(m => m.type !== 'chi' && yh(i)(m.kind))) return 1;
      const ks = q.melds.flatMap(m => m.tiles.map(t => t >> 2)), su = new Set(ks.filter(k => k < 27).map(k => k / 9 | 0));
      if (ks.every(k => !isYao(k))) return 2;
      return su.size === 1 ? 3 + [...su][0] : 1;
    });
    base = {
      pool, plan, yh: [0, 1, 2, 3].map(yh), dora: g.doraInd.map(t => MJ.doraOf(t >> 2)),
      safe: g.ps.map(q => { const a = new Uint8Array(34); for (const k of q.safe) a[k] = 1; return a; }),
      own: g.ps.map(q => { const a = new Uint8Array(34); for (const r of q.river) a[r.t >> 2] = 1; return a; }),
      turn: g.ps.map(q => q.river.length)
    };
  }
  const left = new Int8Array(34); // 割り振り中に残っている枚数
  function take(k, hand) { left[k]--; hand.push(k); }
  function group(hand, plan, full) { // 面子か塔子を1つ抜き出す
    for (let n = 0; n < 12; n++) {
      const k = rnd() * 34 | 0; if (!left[k] || (plan === 2 && isYao(k)) || (plan > 2 && k < 27 && (k / 9 | 0) !== plan - 3)) continue;
      if (k < 27 && k % 9 < 7 && rnd() < .85) {
        if (plan === 2 && k % 9 === 6) continue;
        if (full) { if (left[k + 1] > 0 && left[k + 2] > 0) { take(k, hand); take(k + 1, hand); take(k + 2, hand); return true; } }
        else { const j = rnd() < .7 ? 1 : 2; if (left[k + j] > 0) { take(k, hand); take(k + j, hand); return true; } }
      } else if (left[k] >= (full ? 3 : 2)) { for (let i = full ? 3 : 2; i--;) take(k, hand); return true; }
    }
    return false;
  }
  const cc = new Uint8Array(34);
  function waitsOf(c, nm, plan) { const w = []; if (sh(c, nm, plan)) return w; prep(c, plan); for (let k = 0; k < 34; k++) { const n = k % 9, near = k > 26 ? c[k] : c[k] || (n && c[k - 1]) || (n < 8 && c[k + 1]); if (near && c[k] < 4 && one(c, k, nm, plan, 1) === -1) w.push(k); } return w; }
  function dealTo(i) {
    const q = G.ps[i], nm = q.melds.length, n = 13 - nm * 3, plan = base.plan[i], keep = left.slice();
    if (q.riichi) {
      for (let tryN = 0; tryN < 40; tryN++) {
        left.set(keep); const h = []; let ok = true;
        if (rnd() < .06 && !nm) { let g = 0; for (let j = 0; j < 40 && g < 7; j++) { const k = rnd() * 34 | 0; if (left[k] > 1 && !h.includes(k)) { take(k, h); take(k, h); g++; } } ok = g === 7; }
        else { for (let j = nm; j < 4 && ok; j++) ok = group(h, 0, true); if (ok) { ok = false; for (let j = 0; j < 20; j++) { const k = rnd() * 34 | 0; if (left[k] > 1) { take(k, h); take(k, h); ok = true; break; } } } }
        if (!ok) continue;
        const x = rnd() * h.length | 0; left[h[x]]++; h.splice(x, 1);
        cc.fill(0); for (const k of h) cc[k]++;
        const w = waitsOf(cc, nm, 0); if (!w.length || w.some(k => base.own[i][k] || (base.safe[i][k]))) continue;
        if (w.length < 2 && rnd() < .55) continue;
        return h;
      }
      left.set(keep);
    }
    // 自動対戦の記録に合わせ、巡目と鳴きの数から向聴数のめやすを決めて、近い手を選ぶ
    const T = base.turn[i], ops = q.melds.filter(m => m.type !== 'ankan').length;
    const mean = ops > 1 ? Math.max(.25, 1.2 - T * .1) : ops ? Math.max(.8, 2.6 - T * .22) : Math.max(1.35, 3.3 - T * .27);
    let goal = Math.max(0, Math.round(mean + (rnd() + rnd() - 1) * 1.3)); if (!ops && !goal && rnd() < .85) goal = 1;
    let best = null, gap = 9, bl = null;
    for (let j = 0; j < 8 && gap; j++) {
      left.set(keep); const h = loose(i, n, nm, plan); cc.fill(0); for (const k of h) cc[k]++;
      const e = Math.abs(sh(cc, nm, 0) - goal); if (e < gap) { gap = e; best = h; bl = left.slice(); }
    }
    left.set(bl); return best;
  }
  function loose(i, n, nm, plan) {
    const h = [], t = base.turn[i], full = Math.min(.7, .08 + t * .035), room = () => n - h.length;
    for (let j = nm; j < 4 && room() >= 3; j++) if (rnd() < .8) group(h, plan, rnd() < full);
    if (room() >= 2 && rnd() < .55 + t * .02) for (let j = 0; j < 20; j++) { const k = rnd() * 34 | 0; if (left[k] > 1) { take(k, h); take(k, h); break; } }
    while (room() > 0) { // 残りは切り残しらしい牌で埋める
      let k; for (let j = 0; j < 200; j++) { k = rnd() * 34 | 0; if (rnd() * 4 < left[k] && !(base.own[i][k] && rnd() < .7) && !(plan === 2 && isYao(k) && rnd() < .8)) break; }
      if (!left[k]) k = left.findIndex(x => x > 0); take(k, h);
    }
    return h;
  }

  // ---- 1局の残りを打ち切る ----
  const P = [0, 1, 2, 3].map(() => ({ c: new Uint8Array(34), hand: [], melds: [], plan: 0, ri: 0, ipp: 0, w: null, fur: 0, temp: 0, fold: 0, dama: 0, safe: new Uint8Array(34), own: new Uint8Array(34) }));
  let wall, wn, wp, scores, sticks, vis, rank, ura;
  function world() { // 1通りの割り振り。候補どうしで同じものを使う
    const { pool } = base, by = Array.from({ length: 34 }, () => []);
    for (let i = pool.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0, t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
    for (const t of pool) by[t >> 2].push(t);
    for (let k = 0; k < 34; k++) left[k] = by[k].length;
    const hands = [null, null, null, null], order = [0, 1, 2, 3].filter(i => i !== ME).sort((a, b) => !!G.ps[b].riichi - !!G.ps[a].riichi);
    for (const i of order) hands[i] = dealTo(i).map(k => by[k].pop());
    const rest = by.flat(); for (let i = rest.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0, t = rest[i]; rest[i] = rest[j]; rest[j] = t; }
    return { hands, wall: rest.slice(0, G.left), ura: rest.slice(-G.doraN), s: rnd() * 4294967296 | 0 };
  }
  function load(w) {
    scores = G.scores.slice(); sticks = G.sticks; wall = w.wall; wn = wall.length; wp = 0; ura = w.ura; seed = w.s;
    const o = [0, 1, 2, 3].sort((a, b) => scores[b] - scores[a]); rank = [0, 1, 2, 3].map(i => o.indexOf(i));
    vis = new Uint8Array(34);
    for (const t of G.doraInd) vis[t >> 2]++;
    for (let i = 0; i < 4; i++) {
      const q = G.ps[i], s = P[i];
      s.hand = i === ME ? G.tilesOf(i).slice() : w.hands[i].slice(); s.c.fill(0); for (const t of s.hand) s.c[t >> 2]++;
      s.melds = q.melds.slice(); s.plan = base.plan[i]; s.ri = q.riichi; s.ipp = q.ippatsu ? 1 : 0; s.fold = 0; s.dama = 0; s.temp = q.temp ? 1 : 0; s.fur = q.rfuri ? 1 : 0;
      s.safe.set(base.safe[i]); s.own.set(base.own[i]); s.w = null;
      for (const m of q.melds) for (const t of m.tiles) vis[t >> 2]++; for (const r of q.river) if (!r.called) vis[r.t >> 2]++;
      if (i !== ME) tenpai(i);
    }
    if (G.ps[ME].draw === null) tenpai(ME);
  }
  function tenpai(i) { const s = P[i], w = s.hand.length % 3 === 1 ? waitsOf(s.c, s.melds.length, s.plan) : []; s.w = w.length ? w : null; if (s.w && !s.ri) s.fur = w.some(k => s.own[k]) ? 1 : 0; }
  const drop = (s, k) => { let x = -1; for (let j = 0; j < s.hand.length; j++) if (s.hand[j] >> 2 === k) { x = j; if (!MJ.isRed(s.hand[j])) break; } s.c[k]--; return s.hand.splice(x, 1)[0]; };
  function danger(i, k) {
    let d = 0;
    for (let j = 0; j < 4; j++) {
      if (j === i || !(P[j].ri || P[j].melds.length > 2)) continue;
      const s = P[j].safe; if (s[k]) continue;
      let v; if (k > 26) v = [0, 1, 3, 6][Math.max(0, 4 - vis[k] - P[i].c[k])] ?? 6;
      else { const n = k % 9, lo = n > 2 && s[k - 3], hi = n < 6 && s[k + 3]; v = n < 3 ? (hi ? 2 : 6 + n) : n > 5 ? (lo ? 2 : 14 - n) : lo && hi ? 3 : lo || hi ? 7 : 12; }
      d += v * (P[j].ri ? 1 : .5);
    }
    return d;
  }
  const hot = i => { for (let j = 0; j < 4; j++) if (j !== i && (P[j].ri || P[j].melds.length > 2)) return true; return false; };
  // 手に残したい度合い
  function worth(s, k) {
    let v = 0; const c = s.c;
    if (k > 26) v = c[k] > 1 ? 5 : base.yh[s.i](k) && vis[k] < 2 ? 1.2 : 0;
    else { const n = k % 9; v = Math.min(n, 8 - n, 2) * .5 + 1 + (c[k] - 1) * 2.5; if (n > 0) v += c[k - 1] * 1.6; if (n < 8) v += c[k + 1] * 1.6; if (n > 1) v += c[k - 2] * .8; if (n < 7) v += c[k + 2] * .8; if (n === 4 && s.hand.some(t => t >> 2 === k && MJ.isRed(t)) && c[k] < 2) v += 2; }
    for (const d of base.dora) if (d === k) v += 2.5;
    return v;
  }
  P.forEach((s, i) => { s.i = i; });
  let lastS = 0;
  function choose(i, ban) { // 切る種類
    const s = P[i], c = s.c, nm = s.melds.length, h = hot(i);
    if (h && s.fold) return safest(i, ban);
    prep(c, s.plan);
    let best = -1, bs = 99, bv = 0; const ks = [];
    for (let k = 0; k < 34; k++) if (c[k] && k !== ban) { const x = one(c, k, nm, s.plan, -1); ks.push(k, x); if (x < bs) bs = x; }
    lastS = bs;
    if (h && (bs > 1 || (bs === 1 && rank[i] < 2))) { s.fold = 1; return safest(i, ban); }
    for (let j = 0; j < ks.length; j += 2) if (ks[j + 1] === bs) {
      const k = ks[j]; let v = -worth(s, k);
      if (bs === 0) { c[k]--; let n = 0; const w = waitsOf(c, nm, s.plan); for (const x of w) n += (4 - vis[x] - c[x]) * (s.own[x] || x === k ? .4 : 1); c[k]++; v = v * .5 + n * 1.5; }
      if (h) v -= danger(i, k) * (bs === 0 ? .3 : .6);
      if (best < 0 || v > bv) { best = k; bv = v; }
    }
    return best < 0 ? s.hand[0] >> 2 : best;
  }
  function safest(i, ban) { const s = P[i]; let b = -1, bv = 1e9; lastS = 9; for (let k = 0; k < 34; k++) if (s.c[k] && k !== ban) { const v = danger(i, k) - s.c[k] * .01 + worth(s, k) * .02; if (v < bv) { bv = v; b = k; } } return b < 0 ? s.hand[0] >> 2 : b; }

  // 終わったときの、自分の最終ポイント。まだ続くときは着順の見込みで表す
  function worthOf(win, stay) {
    const g = G, rel = i => (i - g.first + 4) % 4, o = [0, 1, 2, 3].sort((a, b) => scores[b] - scores[a] || rel(a) - rel(b)), ok = scores[o[0]] >= 30000, last = g.round >= g.rounds - 1;
    const end = scores.some(s => s < 0) || (stay ? last && ok && o[0] === g.dealer : (last && ok) || g.round + 1 >= g.rounds + 4);
    if (end) { const r = o.indexOf(ME); return (scores[ME] + (r ? 0 : sticks * 1000) - 25000) / 1000 + [15, 5, -5, -15][r]; }
    let v = (scores[ME] - 25000) / 1000 - 15; for (let j = 0; j < 4; j++) if (j !== ME) v += 10 / (1 + Math.exp(-1.7 * (scores[ME] - scores[j]) / 9000));
    return v;
  }
  function finish(i, from, t, tsumo) { // 和了。役がなければ null
    const g = G, s = P[i], r = MJ.evaluate({ tiles: tsumo ? s.hand : [...s.hand, t], melds: s.melds, win: t, tsumo, riichi: s.ri, ippatsu: !!s.ipp, last: wp >= wn, rinshan: false, chankan: false, first: false, seat: g.seatWind(i), round: g.roundWind, dora: g.doraInd, ura });
    if (!r) return null;
    const d = g.dealer;
    if (tsumo) { for (let j = 0; j < 4; j++) if (j !== i) { const v = (i !== d && j === d ? r.pay.parent : r.pay.child) + g.honba * 100; scores[j] -= v; scores[i] += v; } }
    else { const v = r.pay.ron + g.honba * 300; scores[from] -= v; scores[i] += v; }
    scores[i] += sticks * 1000; sticks = 0;
    return worthOf(i, i === d);
  }
  const canRiichi = i => { const s = P[i]; return !s.ri && !s.dama && scores[i] >= 1000 && wn - wp >= 4 && s.melds.every(m => m.type === 'ankan'); };
  let callBy = -1;
  // 牌 t を切ったあとの反応。和了なら最終ポイントを返す。鳴かれたら callBy に席が入る
  function react(i, t, ri) {
    const k = t >> 2, s = P[i]; callBy = -1;
    s.safe[k] = 1; s.own[k] = 1;
    for (let j = 1; j < 4; j++) { const x = (i + j) % 4, q = P[x]; if (q.w && !q.fur && !q.temp && q.w.includes(k)) { const v = finish(x, i, t, false); if (v !== null) return v; } }
    for (let j = 1; j < 4; j++) { const q = P[(i + j) % 4]; if (q.w && q.w.includes(k)) { if (q.ri) q.fur = 1; else q.temp = 1; } if (q.ri) q.safe[k] = 1; }
    if (ri) { s.ri = 1; s.ipp = 1; scores[i] -= 1000; sticks++; }
    vis[k]++;
    if (wp >= wn) return null;
    for (let j = 1; j < 4; j++) { const x = (i + j) % 4; if (P[x].c[k] > 1 && tryCall(x, i, t, true)) return null; }
    tryCall((i + 1) % 4, i, t, false);
    return null;
  }
  function tryCall(x, from, t, pon) {
    const q = P[x], k = t >> 2, c = q.c;
    if (q.ri || q.fold || (!pon && k > 26) || q.nocall === t) return false;
    const op = q.melds.some(m => m.type !== 'ankan'), nm = q.melds.length, yk = pon && base.yh[x](k); let plan = q.plan;
    if (!op) {
      if (yk) plan = 1;
      else { if (isYao(k)) return false; let y = 0; for (const u of q.hand) if (isYao(u >> 2)) y++; if (y > 2) return false; plan = 2; }
    } else if (yk) plan = 1;
    else if (plan === 2 && isYao(k)) return false; else if (plan > 2 && k < 27 && (k / 9 | 0) !== plan - 3) return false;
    const s0 = sh(c, nm, q.plan); if (!s0 && !op) return false; if (s0 > (yk ? 4 : op ? 5 : 2)) return false;
    if (hot(x) && s0 > 1) return false;
    let use = null;
    if (pon) { c[k] -= 2; const s1 = sh(c, nm + 1, plan); c[k] += 2; if (s1 < s0 || (yk && s1 <= s0)) use = [k, k]; }
    else { let b = s0; for (const [a, d] of [[1, 2], [-1, 1], [-2, -1]]) { const n = k % 9; if (n + a < 0 || n + d > 8 || !c[k + a] || !c[k + d]) continue; if (plan === 2 && (isYao(k + a) || isYao(k + d))) continue; c[k + a]--; c[k + d]--; const s1 = sh(c, nm + 1, plan); c[k + a]++; c[k + d]++; if (s1 < b) { b = s1; use = [k + a, k + d]; } } }
    if (!use) return false;
    meld(x, t, use, pon, plan); return true;
  }
  function meld(x, t, use, pon, plan) {
    const q = P[x], k = t >> 2, ts = use.map(u => drop(q, u));
    vis[use[0]]++; vis[use[1]]++;
    q.melds = [...q.melds, { type: pon ? 'pon' : 'chi', kind: Math.min(k, ...use), tiles: [...ts, t] }]; q.plan = plan; q.w = null; callBy = x;
    for (const s of P) s.ipp = 0;
  }
  const planFor = (i, k, use, pon) => { // 自分が鳴くときのねらい
    const q = P[i]; if ((pon && base.yh[i](k)) || q.plan === 1) return 1; if (q.hand.some(t => base.yh[i](t >> 2) && q.c[t >> 2] > 2)) return 1;
    const ks = [...use, k, ...q.melds.flatMap(m => m.tiles.map(t => t >> 2))]; if (ks.every(x => !isYao(x))) return 2; const su = new Set(ks.filter(x => x < 27).map(x => x / 9 | 0)); return su.size === 1 ? 3 + [...su][0] : 1;
  };
  // a: 候補の手。o: 選択肢(鳴きの場面なら tile と from)
  function roll(w, a, o) {
    load(w);
    let i, v;
    if (o.type === 'self') {
      const s = P[ME]; s.hand.splice(s.hand.indexOf(a.tile), 1); s.c[a.tile >> 2]--; tenpai(ME); s.temp = 0; s.ipp = 0; if (s.w && a.type !== 'riichi') s.dama = 1;
      if (s.w && s.w.includes(a.tile >> 2)) s.fur = 1;
      v = react(ME, a.tile, a.type === 'riichi'); if (v !== null) return v; i = ME;
    } else if (a.type === 'pass') { i = o.from; callBy = -1; if (P[ME].w && P[ME].w.includes(o.tile >> 2)) P[ME].temp = 1; }
    else { const u = a.use.map(t => t >> 2), pon = a.type === 'pon'; vis[o.tile >> 2]--; meld(ME, o.tile, u, pon, planFor(ME, o.tile >> 2, u, pon)); vis[o.tile >> 2]++; i = o.from; }
    for (let guard = 0; guard < 200; guard++) {
      let t; const called = callBy >= 0;
      if (called) i = callBy;
      else {
        i = (i + 1) % 4;
        if (wp >= wn) return flow();
        t = wall[wp++]; const s = P[i]; s.hand.push(t); s.c[t >> 2]++;
        if (s.w && s.w.includes(t >> 2)) { v = finish(i, i, t, true); if (v !== null) return v; }
      }
      const s = P[i]; let ri = false, k;
      if (s.ri) { k = t >> 2; s.hand.pop(); s.c[k]--; s.ipp = 0; v = react(i, t, false); if (v !== null) return v; continue; }
      k = choose(i, -1); const b = lastS, x = drop(s, k); s.temp = 0; s.ipp = 0;
      if (b === 0 || s.w) tenpai(i); else s.w = null;
      if (s.w && s.w.includes(k)) s.fur = 1;
      if (b === 0 && s.w && !called && canRiichi(i)) { let n = 0; for (const z of s.w) n += 4 - vis[z] - s.c[z]; ri = n > 1; }
      v = react(i, x, ri); if (v !== null) return v;
    }
    return flow();
  }
  function flow() {
    const ten = []; for (let i = 0; i < 4; i++) { const s = P[i]; if (s.hand.length % 3 === 1 && sh(s.c, s.melds.length, 0) === 0) ten.push(i); }
    if (ten.length % 4) for (let i = 0; i < 4; i++) scores[i] += ten.includes(i) ? 3000 / ten.length : -3000 / (4 - ten.length);
    return worthOf(-1, ten.includes(G.dealer));
  }

  // 候補を比べる。list[0] はふだんの判断で、はっきり上回った手だけが取って代わる。試すたびに見込みの薄い候補を外す
  // keep: 外さずに残す候補の番号
  // 本物のCPUで打ち継いだ答えと比べて決めた基準。差がこれより小さいときは、ふだんの判断のほうが当たりやすい(ポイント)
  const EDGE = 0.4;
  function compare(g, p, o, list, opt = {}) {
    const N = opt.n || 1600, z = opt.z ?? 1, edge = opt.edge ?? EDGE; setup(g, p);
    let h = 7; for (const t of g.tilesOf(p)) h = Math.imul(h ^ t, 16777619); for (const q of g.ps) for (const r of q.river) h = Math.imul(h ^ r.t + 200, 16777619); h = Math.imul(h ^ g.left, 16777619);
    let next = h, alive = list.map((_, i) => i); const d = list.map(() => [0, 0, 0]), v = [];
    const stat = i => { const [m, a, b] = d[i]; if (!i || !m) return { u: 0, se: 0 }; const u = a / m; return { u, se: Math.sqrt(Math.max(1e-9, b / m - u * u) / m) }; };
    for (let n = 0; n < N && alive.length > 1; n++) {
      seed = next; const w = world(); next = seed;
      for (const i of alive) v[i] = roll(w, list[i], o);
      for (const i of alive) if (i) { const x = v[i] - v[0]; d[i][0]++; d[i][1] += x; d[i][2] += x * x; }
      const m = n + 1; if (m % 100) continue;
      const room = m >= 800 ? 1 : m >= 400 ? 2 : m >= 200 ? 3 : 9, s = alive.filter(i => i && i !== opt.keep).map(i => [i, stat(i)]).filter(x => x[1].u + 1.3 * x[1].se > edge).sort((a, b) => b[1].u - a[1].u).slice(0, room).map(x => x[0]);
      const k = opt.keep > 0 ? [opt.keep] : []; if (m >= 400 && !s.length) break; alive = [0, ...s, ...k];
    }
    const gain = list.map((_, i) => stat(i)); let best = 0;
    for (const i of alive) if (i && gain[i].u > edge && gain[i].u > z * gain[i].se && gain[i].u > gain[best].u) best = i;
    return { best, gain };
  }
  return { compare };
})();
