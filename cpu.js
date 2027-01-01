// CPU: 牌効率 + 役の見通しを考えた鳴き + 押し引き(現物・スジ・壁に近い残り枚数)
// 点数状況(着順の見込み)、ダマや染め手への警戒、大明槓も考える。style.old を付けると、それらを使わない改良前の打ち方になる
const CPU = (() => {
  const TUNE = { loss: 8000, fut: 1, bonus: 700, call: 1, ri: 1, riHot: 1, pos: 1, watch: 1, kan: 1, sd: 10000, dama: 1, wk: 0.6, wd: 0.4, look: 1 };
  // 人物ごとのくせ: guard 守りの重さ、call 鳴きやすさ、dora ドラの大事さ、up 強さの段階を上げる
  const PLAIN = { guard: 1, call: 0, dora: 1, up: 0 }; let ST = PLAIN;
  const mask = (c, f) => c.map((n, k) => f(k) ? n : 0);
  // 鳴いた手で和了役が見込める形
  function plans(g, p, c, melds) {
    const l = [], yh = k => k >= 31 || k === g.seatWind(p) || k === g.roundWind;
    const mk = melds.flatMap(m => m.tiles.map(t => t >> 2));
    if (melds.some(m => m.type !== 'chi' && yh(m.kind)) || c.some((n, k) => n >= 3 && yh(k))) l.push({ n: 'yakuhai', f: () => true });
    if (mk.every(k => !MJ.isYao(k))) l.push({ n: 'tanyao', f: k => !MJ.isYao(k) });
    for (let s = 0; s < 3; s++) { const f = k => k >= 27 || (k / 9 | 0) === s; if (mk.every(f)) l.push({ n: 'honitsu', f }); }
    return l;
  }
  const planSh = (c, n, pl) => { let b = { s: 9, pl: null }; for (const q of pl) { const s = MJ.shanten(mask(c, q.f), n); if (s < b.s) b = { s, pl: q }; } return b; };

  const on = f => TUNE[f] && !ST.old;
  // 相手ごとの怖さ(0〜1)。suit[i] は染め手らしいときの色
  function threats(g, p) {
    const th = g.ps.map((q, i) => i === p ? 0 : q.riichi ? 1 : q.melds.filter(m => m.type !== 'ankan').length >= 3 ? 0.55 : 0);
    if (!on('watch')) return th;
    const doras = g.doraInd.map(t => MJ.doraOf(t >> 2)), yh = (k, i) => k >= 31 || k === g.seatWind(i) || k === g.roundWind;
    th.suit = [null, null, null, null];
    g.ps.forEach((q, i) => {
      if (i === p || q.riichi) return;
      const op = q.melds.filter(m => m.type !== 'ankan'), turn = q.river.length, ts = q.melds.flatMap(m => m.tiles);
      if (op.length) {
        const nd = ts.filter(t => MJ.isRed(t)).length + ts.filter(t => doras.includes(t >> 2)).length, yaku = q.melds.some(m => m.type !== 'chi' && yh(m.kind, i));
        const suits = new Set(ts.filter(t => t < 108).map(t => t / 36 | 0));
        let v = op.length >= 3 ? 0.5 : op.length === 2 ? (turn >= 11 ? 0.35 : turn >= 7 ? 0.2 : 0) : turn >= 13 ? 0.15 : 0;
        if (v) v += Math.min(0.4, nd * 0.12) + (yaku ? 0.03 : 0);
        // 1色と字牌だけで鳴き、その色をほとんど切っていなければ染め手とみる
        if (op.length >= 2 && suits.size <= 1 && turn >= 5) {
          const cut = [0, 0, 0]; for (const r of q.river) if (r.t < 108) cut[r.t / 36 | 0]++;
          const s = suits.size ? [...suits][0] : cut.indexOf(Math.min(...cut));
          if (cut[s] <= Math.max(1, turn / 7)) { th.suit[i] = s; v = Math.max(v, 0.3) + 0.15; }
        }
        th[i] = Math.min(0.95, v * TUNE.wk);
      } else {
        // ダマ: 終盤にツモ切りが続く人
        let run = 0; for (let j = turn - 1; j >= 0 && q.river[j].tsumogiri; j--) run++;
        if (turn >= 9 && run >= 3) th[i] = TUNE.wd * Math.min(0.25, 0.08 + 0.02 * run + 0.01 * (turn - 9));
      }
    });
    return th;
  }
  // ---- 点数状況: 着順点まで含めた「和了の値打ち」と「放銃の痛さ」。東1局の平たい場では素点とほぼ同じになる ----
  function outlook(g, p) {
    const sc = g.scores, left = Math.max(1, g.rounds - g.round), rel = i => (i - g.first + 4) % 4;
    const U = (s, n) => { let v = s[p]; for (let j = 0; j < 4; j++) if (j !== p) { const d = s[p] - s[j]; v += 10000 * (n > 0 ? 1 / (1 + Math.exp(-1.7 * d / (TUNE.sd * Math.sqrt(n)))) : d > 0 || (!d && rel(p) < rel(j)) ? 1 : 0); } return v; };
    const next = (s, w) => { // その局の後に残る局数。w は和了った人
      if (s.some(x => x < 0)) return 0;
      const top = Math.max(...s);
      if (w === g.dealer) return left === 1 && top >= 30000 && s[w] === top ? 0 : left;
      return left > 1 ? left - 1 : top >= 30000 ? 0 : 0.7;
    };
    const base = U(sc, left), move = (w, f, v, add) => { const s = sc.slice(); s[f] -= v; s[w] += v + add; return U(s, next(s, w)) - base; };
    const rawWin = v => { let t = 0; for (let j = 0; j < 4; j++) if (j !== p) t += move(p, j, v + g.honba * 300, g.sticks * 1000); return t / 3; };
    const rawLose = (i, v) => -move(i, p, v + g.honba * 300, g.sticks * 1000);
    const lo = [0, 1, 2, 3].filter(i => i !== p).reduce((a, i) => a + rawLose(i, 8000), 0) / 3, K = Math.max(0.4, (rawWin(8000) + lo) / 16000), memo = new Map();
    return {
      win: v => { let r = memo.get(v); if (r === undefined) memo.set(v, r = Math.max(v * 0.15, rawWin(v) / K)); return r; },
      lose: i => Math.max(2000, i === undefined ? lo / K : rawLose(i, 8000) / K), last: left === 1
    };
  }
  const FLAT = { win: v => v, lose: () => TUNE.loss, last: false };
  let OUT = FLAT;
  // いちばん怖い相手に8000点を放銃したときの痛さ
  const lossTo = th => OUT === FLAT ? TUNE.loss : OUT.lose(th.indexOf(Math.max(...th))) * TUNE.loss / 8000;
  function danger(g, p, k, un, th) {
    let sum = 0;
    for (let i = 0; i < 4; i++) {
      if (!th[i]) continue;
      const safe = g.ps[i].safe; let v;
      if (safe.has(k)) v = 0;
      else if (k >= 27) v = [0.2, 1, 3, 6][Math.min(3, un[k])];
      else {
        const n = k % 9, lo = n >= 3 ? safe.has(k - 3) : null, hi = n <= 5 ? safe.has(k + 3) : null;
        const e = Math.min(n, 8 - n);
        const no = [5, 8, 9, 12, 12][e], su = [1.5, 3, 4, 3.5, 3.5][e];
        v = lo === null ? (hi ? su : no) : hi === null ? (lo ? su : no) : lo && hi ? su : lo || hi ? 7 : no;
      }
      if (g.doraInd.some(t => MJ.doraOf(t >> 2) === k)) v *= 1.5;
      if (th.suit && th.suit[i] !== null) v *= k >= 27 ? 1.3 : (k / 9 | 0) === th.suit[i] ? 1.5 : 0.35;
      sum += v * th[i] * (i === g.dealer ? 1.3 : 1);
    }
    return sum;
  }

  function pickDiscard(g, p, list, level, all) {
    const q = g.ps[p], c = g.counts(p), n = q.melds.length, open = q.melds.some(m => m.type !== 'ankan');
    const un = g.unseen(p), th = level ? threats(g, p) : [0, 0, 0, 0], hot = th.some(x => x);
    const pl = open ? plans(g, p, c, q.melds) : [];
    const doras = g.doraInd.map(t => MJ.doraOf(t >> 2)), yh = k => k >= 31 || k === g.seatWind(p) || k === g.roundWind;
    const press = OUT === FLAT || !hot ? 1 : Math.max(0.5, Math.min(2, lossTo(th) / TUNE.loss / (OUT.win(5200) / 5200)));
    const cs = [], seen = new Set();
    for (const t of list) {
      const k = t >> 2, key = k + (MJ.isRed(t) ? 'r' : '');
      if (seen.has(key)) continue; seen.add(key);
      c[k]--;
      const b = pl.length ? planSh(c, n, pl) : { s: MJ.shanten(c, n), pl: null };
      c[k]++;
      cs.push({ t, k, s: b.s, pl: b.pl });
    }
    const min = Math.min(...cs.map(x => x.s));
    for (const x of cs) {
      x.uke = 0;
      if (x.s === min) {
        c[x.k]--;
        const m = x.pl ? mask(c, x.pl.f) : c.slice();
        for (let k = 0; k < 34; k++) if (un[k] > 0 && (!x.pl || x.pl.f(k))) { m[k]++; if (MJ.shanten(m, n) < x.s) x.uke += un[k]; m[k]--; }
        c[x.k]++;
      }
      let v = x.uke - (x.s - min) * 45;
      if (MJ.isRed(x.t)) v -= 5;
      v -= 5 * ST.dora * doras.filter(d => d === x.k).length;
      if (x.k < 27) v -= 1.5 * Math.min(x.k % 9, 8 - x.k % 9, 2) / 2; else if (yh(x.k) && un[x.k] >= 2) v -= 0.8; else v += 0.6;
      x.d = hot ? danger(g, p, x.k, un, th) : 0;
      x.v = v - x.d * ST.guard * press * (min <= 0 ? 0.9 : min === 1 ? 4 : 30);
    }
    cs.sort((a, b) => b.v - a.v);
    if (all) return cs;
    if (!level && cs.length > 1 && min > 0 && g.rand() < 0.3) return cs[1];
    return cs[0];
  }

  // ---- つよい: 和了率 × 打点 − 放銃率 × 失点 で打牌を比べる(見えている情報だけを使う) ----
  // 壁(4枚見え)で両面待ちが成立しない側はスジ扱いにする
  function danger2(g, p, k, un, th) {
    let d = danger(g, p, k, un, th);
    if (k < 27 && d > 0) {
      const n = k % 9, lowDead = n < 2 || un[k - 1] === 0 || un[k - 2] === 0, highDead = n > 6 || un[k + 1] === 0 || un[k + 2] === 0;
      if (lowDead && highDead) d *= un[k] === 0 ? 0.3 : 0.5; else if ((n >= 2 && lowDead) || (n <= 6 && highDead)) d *= 0.8;
    }
    return d;
  }
  function handValue(g, p, tiles, melds, win, riichi) {
    const r = MJ.evaluate({ tiles: [...tiles, win], melds, win, tsumo: false, riichi: riichi ? 1 : 0, seat: g.seatWind(p), round: g.roundWind, dora: g.doraInd, ura: [] });
    if (!r) return 0;
    return OUT.win(MJ.payments(MJ.basePoints(r.han + (riichi ? 0.6 : 0.15), r.fu, r.ym), p === g.dealer).ron);
  }
  // 聴牌形の「残り枚数×打点」と残り枚数
  function tenpai(g, p, tiles, melds, un, dama) {
    const closed = !dama && melds.every(m => m.type === 'ankan'), river = g.ps[p].river;
    const w = MJ.waits(MJ.countsOf(tiles), melds), fur = w.some(k => river.some(r => r.t >> 2 === k));
    let n = 0, v = 0;
    for (const k of w) {
      if (un[k] <= 0) continue;
      const val = handValue(g, p, tiles, melds, k * 4 + 1, closed);
      if (!val) continue;
      const q = un[k] * (fur ? 0.45 : k >= 27 ? 1.35 : k % 9 === 0 || k % 9 === 8 ? 1.2 : 1);
      n += q; v += q * val;
    }
    return { n, v: n ? v / n : 0 };
  }
  const winRate = (n, U, x) => 1 - (1 - Math.min(0.9, n / U)) ** x;
  // full: 検討用に、全候補の値打ちを出して並べて返す
  function pickStrong(g, p, list, full) {
    const q = g.ps[p], un = g.unseen(p), th = threats(g, p), hot = th.some(x => x);
    const all = g.tilesOf(p), c = g.counts(p), n = q.melds.length, open = q.melds.some(m => m.type !== 'ankan');
    const pl = open ? plans(g, p, c, q.melds) : [], doras = g.doraInd.map(t => MJ.doraOf(t >> 2));
    const base = pickDiscard(g, p, list, 1);
    const U = un.reduce((a, b) => a + b, 0), T = Math.max(0, g.left / 4), cs = [], seen = new Set();
    for (const t of list) {
      const k = t >> 2, key = k + (MJ.isRed(t) ? 'r' : '');
      if (seen.has(key)) continue; seen.add(key);
      c[k]--;
      const b = pl.length ? planSh(c, n, pl) : { s: MJ.shanten(c, n), pl: null };
      const x = { t, k, s: b.s, pl: b.pl, uke: 0, l: [] };
      c[k]++; cs.push(x);
    }
    const min = Math.min(...cs.map(x => x.s));
    for (const x of cs) {
      if (!full && x.s > min + (hot ? 1 : 0)) continue;
      c[x.k]--;
      const m = x.pl ? mask(c, x.pl.f) : c.slice();
      for (let k = 0; k < 34; k++) if (un[k] > 0 && (!x.pl || x.pl.f(k))) { m[k]++; if (MJ.shanten(m, n) < x.s) { x.uke += un[k]; x.l.push(k); } m[k]--; }
      c[x.k]++;
    }
    const maxU = Math.max(...cs.filter(x => x.s === min).map(x => x.uke));
    const dn = all.filter(t => MJ.isRed(t) || doras.includes(t >> 2)).length + q.melds.reduce((a, m) => a + m.tiles.filter(t => MJ.isRed(t) || doras.includes(t >> 2)).length, 0);
    const rough = OUT.win(Math.min(12000, (open ? 1300 : 2900) * 1.75 ** dn) * (p === g.dealer ? 1.5 : 1));
    const loss = lossTo(th);
    for (const x of cs) {
      const rest = all.filter(t => t !== x.t);
      let ev = 0;
      if (x.s === 0) {
        const a = tenpai(g, p, rest, q.melds, un);
        ev = (1 - (1 - Math.min(0.9, a.n / U)) ** (T * 2.3)) * (a.v + TUNE.bonus);
      } else if (x.s === 1 && x.uke && x.uke >= maxU * 0.55) {
        // 1手先の聴牌まで読む
        let sum = 0;
        for (const k of x.l) {
          const dt = k * 4 + 1, t2 = [...rest, dt], c2 = MJ.countsOf(t2); let best = 0; un[k]--;
          const done = new Set();
          for (const d of t2) {
            if (done.has(d >> 2)) continue; done.add(d >> 2);
            c2[d >> 2]--;
            if (MJ.shanten(c2, n) === 0) {
              const a = tenpai(g, p, t2.filter(y => y !== d), q.melds, un);
              best = Math.max(best, (1 - (1 - Math.min(0.9, a.n / U)) ** (T * 1.3)) * (a.v + TUNE.bonus));
            }
            c2[d >> 2]++;
          }
          un[k]++; sum += un[k] * best;
        }
        const hit = 1 - (1 - x.uke / U) ** (T * 0.85);
        ev = hit * sum / x.uke;
      } else if (x.uke) ev = (1 - (1 - x.uke / U) ** (T * 0.8)) * rough * [0, 0.3, 0.2, 0.09, 0.04, 0.02, 0.01][Math.min(6, x.s)];
      const d = hot ? danger2(g, p, x.k, un, th) / 100 : 0;
      x.ev = ev; x.d = d;
      // 押し続ける間の将来の放銃分も見込む
      const future = hot && x.s > 0 ? Math.min(1, ev / 900) * [0, 0.05, 0.08][Math.min(2, x.s)] * loss * TUNE.fut : 0;
      x.v = ev - (d * loss + future) * ST.guard;
    }
    if (!hot && min >= 2) return full ? { cs, base, min, hot, early: pickDiscard(g, p, list, 1, true) } : base;
    cs.sort((a, b) => b.v - a.v);
    return full ? { cs, base, min, hot } : cs[0];
  }

  // オーラスで、ダマのままでも着順の値打ちがほとんど変わらないなら立直しない
  function quiet(g, p, t, un) {
    if (!OUT.last || !on('dama')) return false;
    const q = g.ps[p], rest = g.tilesOf(p).filter(x => x !== t), a = tenpai(g, p, rest, q.melds, un), b = tenpai(g, p, rest, q.melds, un, true);
    return b.n >= a.n * 0.99 && b.v >= a.v * 0.93;
  }
  // 鳴いた手のおおよその点数
  const openValue = (g, p, h, melds, plan) => {
    const doras = g.doraInd.map(t => MJ.doraOf(t >> 2)), ts = melds.flatMap(m => m.tiles), yh = k => k >= 31 || k === g.seatWind(p) || k === g.roundWind;
    let han = plan === 'honitsu' ? 2 : 0; for (const m of melds) if (m.type !== 'chi' && yh(m.kind)) han++;
    if (!han) han = 1;
    for (const t of ts) han += MJ.isRed(t) + doras.filter(d => d === t >> 2).length;
    for (const d of doras) han += h[d];
    return MJ.payments(MJ.basePoints(han, 30, 0), p === g.dealer).ron;
  };

  // オーラス(延長戦も含む)だけ、候補の手を LOOK で終わりまで打ち比べる。a はふだんの判断
  const looks = (g, level) => level === 2 && on('look') && !ST.flat && g.rounds - g.round <= 1;
  function ahead(g, p, o, a, did) {
    const q = g.ps[p], c = g.counts(p), same = (x, y) => x.type === y.type && (x.tile === undefined ? 0 : (x.tile >> 2) * 2 + MJ.isRed(x.tile)) === (y.tile === undefined ? 0 : (y.tile >> 2) * 2 + MJ.isRed(y.tile)) && String((x.use || []).map(t => (t >> 2) * 2 + MJ.isRed(t)).sort()) === String((y.use || []).map(t => (t >> 2) * 2 + MJ.isRed(t)).sort());
    const list = [a], put = x => { if (!list.some(y => same(x, y))) list.push(x); };
    if (o.type === 'self') {
      if (q.riichi || (a.type !== 'discard' && a.type !== 'riichi')) return null;
      const yk = MJ.YAO.filter(k => c[k]); if (!q.melds.length && 13 - yk.length - yk.some(k => c[k] > 1) <= 2) return null; // 国士ねらいは先読みでは扱えない
      const r = pickStrong(g, p, o.discards, true), l = r.early || r.cs;
      if (o.riichi.includes(a.tile)) put({ type: a.type === 'riichi' ? 'discard' : 'riichi', tile: a.tile });
      for (const x of l.slice(0, 4)) put({ type: o.riichi.includes(x.t) ? 'riichi' : 'discard', tile: x.t });
      if (r.hot) put({ type: 'discard', tile: r.cs.reduce((x, y) => y.d < x.d ? y : x).t });
    } else {
      if (a.type === 'ron' || a.type === 'kan') return null;
      put({ type: 'pass' }); for (const type of ['pon', 'chi']) for (const use of o[type]) put({ type, use });
    }
    if (did) put(did);
    if (list.length < 2) return null;
    const r = LOOK.compare(g, p, o, list, { keep: did ? list.findIndex(x => same(x, did)) : -1 });
    return { ...r, list, act: r.best ? { ...list[r.best], look: true } : a, did: did ? list.findIndex(x => same(x, did)) : -1 };
  }
  function act(g, p, o, level = 1, style) {
    const a = usual(g, p, o, level, style);
    return looks(g, Math.min(2, level + ST.up)) ? (ahead(g, p, o, a) || { act: a }).act : a;
  }
  function usual(g, p, o, level = 1, style) {
    ST = style ? { ...PLAIN, ...style } : PLAIN; level = Math.min(2, level + ST.up);
    OUT = level && on('pos') ? outlook(g, p) : FLAT;
    const q = g.ps[p];
    if (o.type === 'self') {
      if (o.tsumo) return { type: 'tsumo' };
      const c = g.counts(p), n = q.melds.length, th = threats(g, p).some(x => x >= 0.5), sh = MJ.shanten(c, n);
      if (o.kyushu && MJ.YAO.filter(k => c[k]).length < 11) return { type: 'kyushu' };
      for (const k of o.kans) {
        if (k.type === 'ankan') {
          const h = c.slice(); h[k.kind] = 0;
          if (q.riichi || (MJ.shanten(h, n + 1) <= sh && !(th && sh > 1))) return { type: 'kan', kind: k.kind };
        } else if (!th && sh <= 1) {
          const h = c.slice(); h[k.kind]--;
          if (MJ.shanten(h, n) <= sh) return { type: 'kan', kind: k.kind };
        }
      }
      const b = level === 2 ? pickStrong(g, p, o.discards) : pickDiscard(g, p, o.discards, level);
      if (o.riichi.includes(b.t)) {
        c[b.k]--;
        const un = g.unseen(p), left = MJ.waits(c, q.melds).reduce((s, k) => s + un[k], 0);
        if (left >= (level === 2 ? (th ? TUNE.riHot : TUNE.ri) : th ? 3 : 2) && !(level === 2 && quiet(g, p, b.t, un))) return { type: 'riichi', tile: b.t };
      }
      return { type: 'discard', tile: b.t };
    }
    if (o.ron) return { type: 'ron' };
    const pass = { type: 'pass' };
    if (!o.pon.length && !o.chi.length && !o.kan) return pass;
    const c = MJ.countsOf(q.hand), n = q.melds.length, k = o.tile >> 2, open = q.melds.some(m => m.type !== 'ankan');
    const th = level ? threats(g, p).some(x => x >= 0.5) : false;
    const s0 = open ? planSh(c, n, plans(g, p, c, q.melds)).s : MJ.shanten(c, n);
    if (s0 === 0 && !open) return pass;
    // 大明槓: すでに鳴いているか役牌で、手が遅れず、攻められていないとき
    if (o.kan && level === 2 && on('kan') && !th && s0 <= 1) {
      const h = c.slice(); h[k] = 0; const melds = [...q.melds, { type: 'minkan', kind: k, tiles: [0, 1, 2, 3].map(i => k * 4 + i) }];
      const b = planSh(h, n + 1, plans(g, p, h, melds)), yaku = k >= 31 || k === g.seatWind(p) || k === g.roundWind;
      if (b.pl && b.s <= s0 && (open || yaku) && g.left >= 8) return { type: 'kan' };
    }
    const doras = g.doraInd.map(t => MJ.doraOf(t >> 2)), val = q.hand.filter(t => MJ.isRed(t) || doras.includes(t >> 2)).length;
    let best = null;
    for (const [type, l] of [['pon', o.pon], ['chi', o.chi]]) for (const use of l) {
      const h = c.slice(); for (const t of use) h[t >> 2]--;
      const melds = [...q.melds, { type, kind: Math.min(...use, o.tile) >> 2, tiles: [...use, o.tile] }];
      const b = planSh(h, n + 1, plans(g, p, h, melds));
      if (!b.pl) continue;
      const yaku = type === 'pon' && (k >= 31 || k === g.seatWind(p) || k === g.roundWind);
      if (!(b.s < s0 || ((yaku || (ST.call > 0 && s0 > 0)) && b.s <= s0))) continue;
      if (th && b.s >= 1) continue;
      const good = ST.call > 0 && b.s <= 4 ? true : yaku ? b.s <= 3 : b.pl.n === 'yakuhai' ? b.s <= 2 : b.pl.n === 'honitsu' ? b.s <= 2 : b.s <= 1 || (val && b.s <= 2);
      if (level === 2 ? !(yaku ? b.s <= 3 + TUNE.call : good || (TUNE.call > 0 && b.s <= 2)) || (TUNE.call < 0 && !yaku && !val && b.s > 0) : !good) continue;
      if (ST.call < 0 && !(yaku && ST.call > -1) && !(val && b.s <= 1)) continue;
      // 和了っても着順の足しにならない安い鳴きはしない
      if (level === 2 && OUT.last && OUT.win(openValue(g, p, h, melds, b.pl.n)) < 0.2 * openValue(g, p, h, melds, b.pl.n)) continue;
      const v = -b.s * 10 + use.filter(MJ.isRed).length + (yaku ? 3 : 0);
      if (!best || v > best.v) best = { v, a: { type, use } };
    }
    return best ? best.a : pass;
  }
  // 人間へのアドバイス: 「つよい」の判断と、打牌候補ごとの受け入れ・危険度(見えている情報だけ)
  function advise(g, p, o) {
    const a = act(g, p, o, 2);
    if (o.type !== "self" || (a.type !== "discard" && a.type !== "riichi")) return { act: a, cands: [] };
    const q = g.ps[p], n = q.melds.length, c = g.counts(p), un = g.unseen(p), th = threats(g, p), hot = th.some(x => x);
    const pl = q.melds.some(m => m.type !== "ankan") ? plans(g, p, c, q.melds) : [], cands = [], seen = new Set();
    for (const t of [a.tile, ...o.discards]) {
      const k = t >> 2; if (seen.has(k)) continue; seen.add(k);
      c[k]--;
      const b = pl.length ? planSh(c, n, pl) : { s: MJ.shanten(c, n), pl: null }, m = b.pl ? mask(c, b.pl.f) : c.slice(), x = { t, s: b.s, uke: 0, kinds: 0, d: hot ? danger2(g, p, k, un, th) : null };
      for (let j = 0; j < 34; j++) if (un[j] > 0 && (!b.pl || b.pl.f(j))) { m[j]++; if (MJ.shanten(m, n) < b.s) { x.uke += un[j]; x.kinds++; } m[j]--; }
      c[k]++; cands.push(x);
    }
    const best = cands[0], rest = cands.slice(1).sort((x, y) => x.s - y.s || y.uke - x.uke), min = Math.min(...cands.map(x => x.s));
    return { act: a, hot, cands: [best, ...rest.slice(0, 2)], widest: best.s === min && best.uke >= Math.max(...cands.filter(x => x.s === min).map(x => x.uke)), fold: hot && best.s > min };
  }
  // 手の中での牌の役目。14枚の枚数 c から、切る牌 k がどんな形に使われていたかを短い言葉にする
  function role(g, p, c, k) {
    if (c[k] >= 3) return '刻子';
    if (k >= 27) return c[k] === 2 ? '対子' : k >= 31 || k === g.roundWind || k === g.seatWind(p) ? '孤立した役牌' : '孤立した客風';
    const n = k % 9, at = d => n + d >= 0 && n + d < 9 && c[k + d] > 0;
    if ((at(-1) && at(1)) || (at(-1) && at(-2)) || (at(1) && at(2))) return '順子の一部';
    if (c[k] === 2) return '対子';
    const pair = at(1) ? n : at(-1) ? n - 1 : -1; // 隣り合う2枚の左側
    if (pair >= 0) return pair > 0 && pair < 7 ? '両面の形' : 'ペンチャンの形';
    if (at(2) || at(-2)) return 'カンチャンの形';
    return n === 0 || n === 8 ? '孤立した端の牌' : n === 1 || n === 7 ? '孤立した2・8' : '孤立した3〜7';
  }
  // 検討の場面の種類と、実際の牌・AIの牌の比べ。theme: push(押し引き) / open(序盤) / eff(牌効率) / call(鳴きとリーチ)
  function scene(g, p, o, a, did, r) {
    const cut = x => x.type === 'discard' || x.type === 'riichi', key = t => (t >> 2) + (MJ.isRed(t) ? 'r' : '');
    if (!cut(a) || !cut(did)) return { theme: 'call' };
    r = r || pickStrong(g, p, o.discards, true);
    const un = g.unseen(p), th = threats(g, p), c = g.counts(p), doras = g.doraInd.map(t => MJ.doraOf(t >> 2));
    const of = t => { const x = r.cs.find(y => key(y.t) === key(t)); return { s: x.s, uke: x.uke, d: r.hot ? danger2(g, p, x.k, un, th) / 100 : 0, role: role(g, p, c, x.k), dora: MJ.isRed(t) || doras.includes(x.k) }; };
    const min = Math.min(...r.cs.map(x => x.s)), mine = of(did.tile), best = of(a.tile), turn = g.ps[p].river.length + 1, same = key(a.tile) === key(did.tile);
    const theme = a.type !== did.type && same ? 'call' : r.hot ? 'push' : turn <= 6 && min >= 1 ? 'open' : 'eff';
    return { theme, min, turn, mine, best, over: r.hot && best.s > mine.s && mine.d - best.d > .02, under: r.hot && mine.s > best.s && best.d - mine.d > .005 };
  }
  // 牌譜の検討: 実際の手 did を「つよい」の判断と比べ、損の見積もり(点)と理由を返す。loss が null の手は点数で比べられない鳴きなどの違い
  function grade(g, p, o, did) { const r = judge(g, p, o, did); r.cmp = scene(g, p, o, r.act, did, r.r); delete r.r; return r; }
  function judge(g, p, o, did) {
    let a = usual(g, p, o, 2); const q = g.ps[p], cut = x => x.type === 'discard' || x.type === 'riichi', key = t => (t >> 2) + (MJ.isRed(t) ? 'r' : '');
    const L = looks(g, 2) && did.type !== 'kan' && did.type !== 'kyushu' && did.type !== 'ron' && did.type !== 'tsumo' ? ahead(g, p, o, a, did) : null;
    if (L) { // オーラスは、終わりまで打ち比べた最終ポイントの差で測る(1000点=1ポイント。ほかの局の目盛りに合わせて半分にする)
      const x = L.gain[L.best], y = L.gain[L.did], u = x.u - y.u, sure = L.did !== L.best && u > Math.hypot(x.se, y.se);
      return { act: L.act, loss: sure ? Math.round(u * 500) : 0, why: sure ? `最後まで打ち比べると、平均で約${u.toFixed(1)}ポイントの差` : '' };
    }
    if (looks(g, 2)) a = act(g, p, o, 2);
    if (a.type === 'tsumo' || a.type === 'ron') {
      if (did.type === a.type) return { act: a, loss: 0, why: '' };
      const r = g.evalWin(p, a.type === 'ron' ? o.tile : q.draw, { tsumo: a.type === 'tsumo', chankan: o.chankan }), dl = p === g.dealer;
      return { act: a, loss: Math.round(!r ? 1000 : OUT.win(a.type === 'ron' ? r.pay.ron : dl ? r.pay.child * 3 : r.pay.child * 2 + r.pay.parent)), why: '和了を見逃した' };
    }
    if (!cut(a) || !cut(did)) {
      const same = a.type === did.type && (!a.use || a.use.map(key).sort().join() === did.use.map(key).sort().join()) && (a.kind === undefined || a.kind === did.kind);
      return { act: a, loss: same ? 0 : null, why: same ? '' : did.type === 'pass' ? '鳴いて進める手もあった' : a.type === 'pass' ? '鳴かずに進める手もあった' : '別の選び方もあった' };
    }
    const r = pickStrong(g, p, o.discards, true), at = l => l.find(x => key(x.t) === key(did.tile)), best = r.cs.find(x => key(x.t) === key(a.tile)), mine = at(r.cs);
    let loss = 0;
    if (key(a.tile) !== key(did.tile)) loss = r.early ? (r.early[0].v - at(r.early).v) * ([0, 0, 14, 7][r.min] || 4) : r.cs[0].v - mine.v;
    let why = '';
    if (loss > 0) {
      const back = mine.s - best.s, less = best.uke - mine.uke;
      why = r.hot && mine.d - best.d > 0.015 ? (best.s > mine.s ? '守りに回りたい場面。より安全な牌があった' : '相手に当たりやすい牌だった')
        : back > 0 ? '和了から遠ざかる牌だった' : back === 0 && less > 0 ? `手が進む牌が${less}枚少なくなる` : '打点や形で差がつく';
    }
    // 立直するかどうか
    if (a.type !== did.type && mine.s === 0) {
      const un = g.unseen(p), U = un.reduce((x, y) => x + y, 0), T = Math.max(0, g.left / 4) * 2.3, rest = g.tilesOf(p).filter(t => t !== did.tile), ev = d => { const x = tenpai(g, p, rest, q.melds, un, d); return winRate(x.n * (d ? 1.2 : 1), U, T) * (x.v + TUNE.bonus); };
      const gap = did.type === 'riichi' ? ev(true) - ev(false) : ev(false) - ev(true);
      if (gap > loss) why = did.type === 'riichi' ? 'ダマで十分な場面だった' : 'リーチしたほうが得な場面だった';
      loss += Math.max(0, gap);
    }
    return { act: a, loss: Math.max(0, Math.round(loss)), why, r };
  }
  return { act, advise, grade, looks: (g, level, style = PLAIN) => !style.old && !style.flat && g.rounds - g.round <= 1 && Math.min(2, level + (style.up || 0)) === 2, TUNE };
})();
