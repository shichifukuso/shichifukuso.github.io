// 牌・向聴数・役・点数計算
// 牌ID 0..135、種類 = id>>2 (0-8萬 9-17筒 18-26索 27-30東南西北 31白 32發 33中)
const MJ = (() => {
  const kind = t => t >> 2;
  const RED = new Set([16, 52, 88]);
  const isRed = t => RED.has(t);
  const isHonor = k => k >= 27;
  const isTerm = k => k < 27 && (k % 9 === 0 || k % 9 === 8);
  const isYao = k => isHonor(k) || isTerm(k);
  const YAO = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
  const NAMES = [...Array(27).keys()].map(k => '一二三四五六七八九'[k % 9] + '萬筒索'[k / 9 | 0])
    .concat(['東', '南', '西', '北', '白', '發', '中']);
  const countsOf = tiles => { const c = Array(34).fill(0); for (const t of tiles) c[t >> 2]++; return c; };
  const doraOf = k => k < 27 ? (k - k % 9) + (k % 9 + 1) % 9 : k < 31 ? 27 + (k - 26) % 4 : 31 + (k - 30) % 3;

  // ---- 向聴数(色ごとの分解表をキャッシュ) ----
  const cache = [new Map(), new Map()];
  function table(c, from, n) {
    let key = 0;
    for (let i = 0; i < n; i++) key = key * 5 + c[from + i];
    const memo = cache[n === 9 ? 0 : 1];
    let r = memo.get(key);
    if (r) return r;
    r = new Int8Array(10).fill(-1);
    const a = c.slice(from, from + n), seq = n === 9;
    const rec = (i, m, d, p) => {
      while (i < n && a[i] === 0) i++;
      if (i >= n) { const x = p * 5 + m; if (d > r[x]) r[x] = d; return; }
      if (a[i] >= 3 && m < 4) { a[i] -= 3; rec(i, m + 1, d, p); a[i] += 3; }
      if (seq && i < 7 && a[i + 1] && a[i + 2] && m < 4) { a[i]--; a[i + 1]--; a[i + 2]--; rec(i, m + 1, d, p); a[i]++; a[i + 1]++; a[i + 2]++; }
      if (a[i] >= 2) {
        a[i] -= 2;
        if (!p) rec(i, m, d, 1);
        if (d < 4) rec(i, m, d + 1, p);
        a[i] += 2;
      }
      if (seq && d < 4) {
        if (i < 8 && a[i + 1]) { a[i]--; a[i + 1]--; rec(i, m, d + 1, p); a[i]++; a[i + 1]++; }
        if (i < 7 && a[i + 2]) { a[i]--; a[i + 2]--; rec(i, m, d + 1, p); a[i]++; a[i + 2]++; }
      }
      rec(i + 1, m, d, p);
    };
    rec(0, 0, 0, 0);
    memo.set(key, r);
    return r;
  }
  function shantenStd(c, melds) {
    let cur = [0, -1, -1, -1, -1, -1, -1, -1, -1, -1];
    for (const [f, n] of [[0, 9], [9, 9], [18, 9], [27, 7]]) {
      const t = table(c, f, n), nx = Array(10).fill(-1);
      for (let x = 0; x < 10; x++) if (cur[x] >= 0)
        for (let y = 0; y < 10; y++) if (t[y] >= 0) {
          const p = (x > 4) + (y > 4), m = x % 5 + y % 5;
          if (p > 1 || m > 4) continue;
          const d = cur[x] + t[y];
          if (d > nx[p * 5 + m]) nx[p * 5 + m] = d;
        }
      cur = nx;
    }
    let best = 8;
    for (let x = 0; x < 10; x++) if (cur[x] >= 0) {
      const m = x % 5 + melds;
      if (m > 4) continue;
      best = Math.min(best, 8 - 2 * m - Math.min(cur[x], 4 - m) - (x > 4));
    }
    return best;
  }
  function shanten(c, melds = 0) {
    let s = shantenStd(c, melds);
    if (!melds) {
      let pairs = 0, kinds = 0, yk = 0, yp = 0;
      for (let k = 0; k < 34; k++) if (c[k]) { kinds++; if (c[k] > 1) pairs++; }
      for (const k of YAO) if (c[k]) { yk++; if (c[k] > 1) yp = 1; }
      s = Math.min(s, 6 - pairs + Math.max(0, 7 - kinds), 13 - yk - yp);
    }
    return s;
  }
  // 待ち牌(自分で4枚使っている牌は除く)
  function waits(c, meldList = []) {
    if (shanten(c, meldList.length) !== 0) return [];
    const own = c.slice();
    for (const m of meldList) for (const t of m.tiles) own[t >> 2]++;
    const w = [];
    for (let k = 0; k < 34; k++) {
      if (own[k] >= 4) continue;
      c[k]++;
      if (shanten(c, meldList.length) === -1) w.push(k);
      c[k]--;
    }
    return w;
  }

  // ---- 和了形の分解 ----
  function decompose(c) {
    const out = [], a = c.slice(), g = [];
    const rec = (i, head) => {
      while (i < 34 && !a[i]) i++;
      if (i === 34) { out.push({ head, groups: g.slice() }); return; }
      if (a[i] >= 3) { a[i] -= 3; g.push({ s: 0, k: i }); rec(i, head); g.pop(); a[i] += 3; }
      if (i < 27 && i % 9 < 7 && a[i + 1] && a[i + 2]) {
        a[i]--; a[i + 1]--; a[i + 2]--; g.push({ s: 1, k: i }); rec(i, head); g.pop(); a[i]++; a[i + 1]++; a[i + 2]++;
      }
    };
    for (let h = 0; h < 34; h++) if (a[h] >= 2) { a[h] -= 2; rec(0, h); a[h] += 2; }
    return out;
  }

  function basePoints(han, fu, ym) {
    if (ym) return 8000 * ym;
    if (han >= 13) return 8000;
    if (han >= 11) return 6000;
    if (han >= 8) return 4000;
    if (han >= 6) return 3000;
    if (han >= 5) return 2000;
    return Math.min(2000, fu * 2 ** (2 + han));
  }
  const up100 = x => Math.ceil(x / 100) * 100;
  function payments(base, dealer) {
    return { ron: up100(base * (dealer ? 6 : 4)), child: up100(base * (dealer ? 2 : 1)), parent: up100(base * 2) };
  }
  function limitName(han, fu, ym) {
    if (ym) return ym === 1 ? '役満' : ['', '', '二', '三', '四', '五', '六'][ym] + '倍役満';
    if (han >= 13) return '数え役満';
    if (han >= 11) return '三倍満';
    if (han >= 8) return '倍満';
    if (han >= 6) return '跳満';
    return basePoints(han, fu, 0) >= 2000 ? '満貫' : '';
  }

  /* x: {tiles(和了牌込みの手牌ID), melds, win(ID), tsumo, riichi(0/1/2), ippatsu, last, rinshan, chankan,
         first(天和/地和), seat, round, dora:[表示牌ID], ura:[表示牌ID]}  役が無ければ null */
  function evaluate(x) {
    const c = countsOf(x.tiles), w = x.win >> 2, melds = x.melds;
    if (shanten(c, melds.length) !== -1) return null;
    const closed = melds.every(m => m.type === 'ankan');
    const all = x.tiles.concat(...melds.map(m => m.tiles)), ac = countsOf(all);
    const kinds = [...Array(34).keys()].filter(k => ac[k]);
    const suits = new Set(kinds.filter(k => k < 27).map(k => k / 9 | 0)), honor = kinds.some(isHonor);
    const dealer = x.seat === 27;

    const common = [];
    if (x.riichi === 2) common.push(['ダブル立直', 2]); else if (x.riichi) common.push(['立直', 1]);
    if (x.ippatsu) common.push(['一発', 1]);
    if (closed && x.tsumo) common.push(['門前清自摸和', 1]);
    if (x.rinshan) common.push(['嶺上開花', 1]);
    else if (x.last) common.push([x.tsumo ? '海底摸月' : '河底撈魚', 1]);
    if (x.chankan) common.push(['槍槓', 1]);
    if (kinds.every(k => !isYao(k))) common.push(['断幺九', 1]);
    if (suits.size === 1) common.push(honor ? ['混一色', closed ? 3 : 2] : ['清一色', closed ? 6 : 5]);
    const allYao = kinds.every(isYao);
    if (allYao) common.push(['混老頭', 2]);

    const ymCommon = [];
    if (x.first && x.tsumo) ymCommon.push([dealer ? '天和' : '地和', 1]);
    if (kinds.every(isHonor)) ymCommon.push(['字一色', 1]);
    if (kinds.every(isTerm)) ymCommon.push(['清老頭', 1]);
    if (kinds.every(k => [19, 20, 21, 23, 25, 32].includes(k))) ymCommon.push(['緑一色', 1]);

    const extra = [];
    const count = inds => inds.reduce((n, i) => n + ac[doraOf(i >> 2)], 0);
    const nd = count(x.dora), nr = all.filter(isRed).length, nu = x.riichi ? count(x.ura || []) : 0;
    if (nd) extra.push(['ドラ', nd]);
    if (nr) extra.push(['赤ドラ', nr]);
    if (nu) extra.push(['裏ドラ', nu]);

    let best = null;
    const consider = (yaku, fu, ym, det) => {
      let r;
      if (ym.length) r = { yaku: ym, ym: ym.reduce((s, y) => s + y[1], 0), han: 0, fu };
      else {
        if (!yaku.length) return;
        r = { yaku: yaku.concat(extra), ym: 0, han: 0, fu };
        for (const y of r.yaku) r.han += y[1];
      }
      r.base = basePoints(r.han, r.fu, r.ym);
      r.det = det; // 面子の分け方と待ち(符の内訳の説明に使う)
      if (!best || r.base > best.base || (r.base === best.base && r.han > best.han)) best = r;
    };

    if (!melds.length) {
      if (YAO.every(k => c[k]) && allYao) consider([], 0, [...ymCommon, c[w] === 2 ? ['国士無双十三面待ち', 2] : ['国士無双', 1]]);
      if (kinds.length === 7 && kinds.every(k => c[k] === 2)) consider([...common, ['七対子', 2]], 25, ymCommon);
    }
    const open = melds.map(m => ({ s: m.type === 'chi' ? 1 : 0, k: m.kind, open: m.type !== 'ankan', kan: /kan/.test(m.type), fixed: 1 }));
    const yh = k => (k >= 31) + (k === x.seat) + (k === x.round);

    for (const d of decompose(c)) {
      if (d.groups.length + melds.length !== 4) continue;
      const spots = [];
      if (d.head === w) spots.push(-1);
      d.groups.forEach((g, i) => { if (g.s ? w >= g.k && w <= g.k + 2 && w < 27 : g.k === w) spots.push(i); });
      for (const sp of spots) {
        const gs = d.groups.map((g, i) => ({ ...g, open: i === sp && !g.s && !x.tsumo })).concat(open);
        const seqs = gs.filter(g => g.s), kos = gs.filter(g => !g.s);
        const ankou = kos.filter(g => !g.open).length, kans = kos.filter(g => g.kan).length;
        let ryanmen = false, wfu = 0;
        if (sp < 0) wfu = 2;
        else if (d.groups[sp].s) {
          const p = w - d.groups[sp].k, n = d.groups[sp].k % 9;
          if (p === 1 || (p === 2 && n === 0) || (p === 0 && n === 6)) wfu = 2; else ryanmen = true;
        }
        const pinfu = closed && seqs.length === 4 && ryanmen && !yh(d.head);
        let fu;
        if (pinfu) fu = x.tsumo ? 20 : 30;
        else {
          fu = 20 + wfu + (x.tsumo ? 2 : closed ? 10 : 0) + 2 * ((d.head >= 31) + (d.head === x.seat) + (d.head === x.round));
          for (const g of kos) fu += (g.open ? 2 : 4) * (isYao(g.k) ? 2 : 1) * (g.kan ? 4 : 1);
          fu = Math.max(30, Math.ceil(fu / 10) * 10);
        }
        // 役満
        const ym = ymCommon.slice(), has = k => kos.some(g => g.k === k);
        const dr = [31, 32, 33].filter(has).length, wi = [27, 28, 29, 30].filter(has).length;
        if (ankou === 4) ym.push(sp < 0 ? ['四暗刻単騎', 2] : ['四暗刻', 1]);
        if (dr === 3) ym.push(['大三元', 1]);
        if (wi === 4) ym.push(['大四喜', 2]);
        else if (wi === 3 && d.head >= 27 && d.head <= 30) ym.push(['小四喜', 1]);
        if (kans === 4) ym.push(['四槓子', 1]);
        if (!melds.length && suits.size === 1 && !honor) {
          const b = [...suits][0] * 9, need = [3, 1, 1, 1, 1, 1, 1, 1, 3];
          if (need.every((n, i) => c[b + i] >= n)) ym.push(need.every((n, i) => c[b + i] - (b + i === w) === n) ? ['純正九蓮宝燈', 2] : ['九蓮宝燈', 1]);
        }
        // 通常役
        const y = common.slice();
        if (pinfu) y.push(['平和', 1]);
        const names = { 31: '役牌 白', 32: '役牌 發', 33: '役牌 中' };
        for (const g of kos) {
          if (g.k >= 31) y.push([names[g.k], 1]);
          if (g.k === x.round) y.push(['場風 ' + NAMES[g.k], 1]);
          if (g.k === x.seat) y.push(['自風 ' + NAMES[g.k], 1]);
        }
        if (closed) {
          const sc = {}; for (const g of seqs) sc[g.k] = (sc[g.k] || 0) + 1;
          const pr = Object.values(sc).reduce((n, v) => n + (v >> 1), 0);
          if (pr === 2) y.push(['二盃口', 3]); else if (pr === 1) y.push(['一盃口', 1]);
        }
        for (let n = 0; n < 7; n++) if ([0, 9, 18].every(b => seqs.some(g => g.k === b + n))) { y.push(['三色同順', closed ? 2 : 1]); break; }
        for (let n = 0; n < 9; n++) if ([0, 9, 18].every(b => has(b + n))) { y.push(['三色同刻', 2]); break; }
        for (const b of [0, 9, 18]) if ([0, 3, 6].every(n => seqs.some(g => g.k === b + n))) y.push(['一気通貫', closed ? 2 : 1]);
        if (kos.length === 4) y.push(['対々和', 2]);
        if (ankou === 3) y.push(['三暗刻', 2]);
        if (kans === 3) y.push(['三槓子', 2]);
        if (dr === 2 && d.head >= 31) y.push(['小三元', 2]);
        if (seqs.length && isYao(d.head) && gs.every(g => g.s ? g.k % 9 === 0 || g.k % 9 === 6 : isYao(g.k)))
          y.push(honor ? ['混全帯幺九', closed ? 2 : 1] : ['純全帯幺九', closed ? 3 : 2]);
        consider(y, fu, ym, { gs, head: d.head, sp, pinfu, wait: sp < 0 ? '単騎' : !wfu ? '' : w - d.groups[sp].k === 1 ? '嵌張' : '辺張' });
      }
    }
    if (best) { best.limit = limitName(best.han, best.fu, best.ym); best.pay = payments(best.base, dealer); }
    return best;
  }

  return { kind, isRed, isHonor, isTerm, isYao, YAO, NAMES, countsOf, doraOf, shanten, waits, evaluate, payments, basePoints };
})();
