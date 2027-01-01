// 対局進行。画面には依存しない: ask(席, 選択肢) で判断を聞き、show(種類, 情報) で演出を待つ
class Game {
  constructor({ rounds = 8, ask, show, saved, rand = Math.random }) {
    Object.assign(this, { rounds, ask, show, rand });
    Object.assign(this, saved || {
      rounds, scores: [25000, 25000, 25000, 25000], round: 0, honba: 0, sticks: 0, first: rand() * 4 | 0, wall: null
    });
  }
  save() {
    const { rounds, scores, round, honba, sticks, first, wall } = this;
    return { rounds, scores: scores.slice(), round, honba, sticks, first, wall: wall && wall.slice() };
  }
  get dealer() { return (this.first + this.round) % 4; }
  get roundWind() { return 27 + (this.round >> 2) % 4; }
  seatWind(p) { return 27 + (p - this.dealer + 4) % 4; }
  get roundName() { return '東南西北'[(this.round >> 2) % 4] + (this.round % 4 + 1) + '局'; }
  get left() { return 70 - this.drawn - this.kans; }
  get doraInd() { return Array.from({ length: this.doraN }, (_, i) => this.wall[126 + i * 2]); }
  get uraInd() { return Array.from({ length: this.doraN }, (_, i) => this.wall[127 + i * 2]); }

  async play() {
    for (;;) {
      const r = await this.playHand();
      await this.show('result', r);
      if (this.advance(r)) break;
      this.wall = null;
    }
    // 残った供託は1位へ
    const order = this.ranking();
    this.scores[order[0]] += this.sticks * 1000; this.sticks = 0;
    const uma = [15, 5, -5, -15];
    const final = order.map((p, i) => ({ p, score: this.scores[p], pt: (this.scores[p] - 25000) / 1000 + uma[i] }));
    this.over = true;
    await this.show('end', final);
    return final;
  }
  ranking() { return [0, 1, 2, 3].sort((a, b) => this.scores[b] - this.scores[a] || (a - this.first + 4) % 4 - (b - this.first + 4) % 4); }
  advance(r) { // true = 終局
    const d = this.dealer, stay = r.stay;
    if (stay || r.type === 'draw') this.honba++; else this.honba = 0;
    if (this.scores.some(s => s < 0)) return true;
    const top = this.ranking()[0], ok = this.scores[top] >= 30000, last = this.round >= this.rounds - 1;
    if (stay) return last && ok && top === d && !r.abort;
    this.round++;
    return (last && ok) || this.round >= this.rounds + 4;
  }

  deal() {
    if (!this.wall) {
      const w = [...Array(136).keys()];
      for (let i = 135; i > 0; i--) { const j = this.rand() * (i + 1) | 0; [w[i], w[j]] = [w[j], w[i]]; }
      this.wall = w;
    }
    // 122..125 嶺上牌、126.. ドラ表示・裏ドラ
    this.drawn = 0; this.kans = 0; this.doraN = 1; this.pendDora = 0; this.anyCall = false; this.last = null; this.turn = this.dealer;
    this.ps = [0, 1, 2, 3].map(i => ({
      hand: this.wall.slice(i * 13, i * 13 + 13).sort((a, b) => a - b), draw: null, melds: [], river: [],
      riichi: 0, ippatsu: false, temp: false, rfuri: false, safe: new Set(), ban: [], pao: null, kans: 0
    }));
    this.pos = 52;
  }
  tilesOf(p) { const q = this.ps[p]; return q.draw === null ? q.hand : [...q.hand, q.draw]; }
  counts(p) { return MJ.countsOf(this.tilesOf(p)); }
  waitsOf(p) { const q = this.ps[p]; return MJ.waits(MJ.countsOf(q.hand), q.melds); }
  furiten(p) { const q = this.ps[p]; return q.temp || q.rfuri || this.waitsOf(p).some(k => q.river.some(r => r.t >> 2 === k)); }
  // 席pから見えていない残り枚数
  unseen(p) {
    const c = Array(34).fill(4);
    for (const t of this.tilesOf(p)) c[t >> 2]--;
    for (const t of this.doraInd) c[t >> 2]--;
    for (const q of this.ps) { for (const m of q.melds) for (const t of m.tiles) c[t >> 2]--; for (const r of q.river) if (!r.called) c[r.t >> 2]--; }
    return c;
  }
  evalWin(p, tile, o = {}) {
    const q = this.ps[p], tiles = o.tsumo ? this.tilesOf(p) : [...q.hand, tile];
    return MJ.evaluate({
      tiles, melds: q.melds, win: tile, tsumo: !!o.tsumo, riichi: q.riichi, ippatsu: q.ippatsu,
      last: this.left === 0 && !o.chankan, rinshan: o.rinshan, chankan: o.chankan, first: !this.anyCall && !q.river.length,
      seat: this.seatWind(p), round: this.roundWind, dora: this.doraInd, ura: o.ura ? this.uraInd : []
    });
  }
  canRon(p, tile, o) { return this.ps[p].melds.length * 3 + this.ps[p].hand.length === 13 && this.waitsOf(p).includes(tile >> 2) && !this.furiten(p) && !!this.evalWin(p, tile, o); }
  flip() { while (this.pendDora) { this.pendDora--; this.doraN++; } }

  // 立直宣言できる打牌
  riichiDiscards(p) {
    const q = this.ps[p];
    if (q.riichi || q.melds.some(m => m.type !== 'ankan') || this.scores[p] < 1000 || this.left < 4) return [];
    const c = this.counts(p);
    if (MJ.shanten(c, q.melds.length) > 0) return [];
    return this.tilesOf(p).filter(t => { c[t >> 2]--; const ok = MJ.waits(c, q.melds).length > 0; c[t >> 2]++; return ok; });
  }
  selfOptions(p, rinshan, afterCall) {
    const q = this.ps[p], tiles = this.tilesOf(p), c = MJ.countsOf(tiles), o = { type: 'self', kans: [], riichi: [] };
    o.discards = q.riichi ? [q.draw] : tiles.filter(t => !q.ban.includes(t >> 2));
    if (afterCall) return o;
    o.tsumo = MJ.shanten(c, q.melds.length) === -1 && !!this.evalWin(p, q.draw, { tsumo: true, rinshan });
    o.riichi = this.riichiDiscards(p);
    if (this.left > 0 && this.kans < 4) for (let k = 0; k < 34; k++) {
      if (c[k] === 4) {
        if (q.riichi) {
          if (q.draw >> 2 !== k) continue;
          const before = this.waitsOf(p).join(), h = c.slice(); h[k] = 0;
          if (MJ.waits(h, [...q.melds, { type: 'ankan', tiles: [k * 4, k * 4 + 1, k * 4 + 2, k * 4 + 3] }]).join() !== before) continue;
        }
        o.kans.push({ type: 'ankan', kind: k });
      } else if (c[k] && !q.riichi && q.melds.some(m => m.type === 'pon' && m.kind === k)) o.kans.push({ type: 'kakan', kind: k });
    }
    o.kyushu = !this.anyCall && !q.river.length && MJ.YAO.filter(k => c[k]).length >= 9;
    return o;
  }
  // 喰い替えで切れなくなる種類
  banKinds(type, use, k) {
    if (type !== 'chi') return [k];
    const s = [...use.map(t => t >> 2), k].sort((a, b) => a - b), b = [k];
    if (k === s[0] && k % 9 < 6) b.push(k + 3);
    if (k === s[2] && k % 9 > 2) b.push(k - 3);
    return b;
  }
  callOptions(p, from, tile) {
    const q = this.ps[p], k = tile >> 2, o = { type: 'call', tile, from, pon: [], chi: [], kan: false, ron: this.canRon(p, tile) };
    if (q.riichi || this.left === 0) return o;
    const same = q.hand.filter(t => t >> 2 === k);
    const legal = (type, use) => { const ban = this.banKinds(type, use, k); return q.hand.some(t => !use.includes(t) && !ban.includes(t >> 2)); };
    const uniq = (list) => { const seen = new Set(); return list.filter(u => { const key = u.map(t => t >> 2 + 0).join() + u.filter(MJ.isRed).length + '/' + u.map(t => t >> 2).join(); if (seen.has(key)) return false; seen.add(key); return true; }); };
    if (same.length >= 2) {
      const reds = same.filter(MJ.isRed), n = same.filter(t => !MJ.isRed(t)), l = [];
      if (reds.length) l.push([reds[0], n[0]]);
      if (n.length >= 2) l.push([n[0], n[1]]);
      o.pon = l.filter(u => legal('pon', u));
    }
    if (same.length === 3 && this.kans < 4) o.kan = true;
    if ((from + 1) % 4 === p && k < 27) {
      const pick = kk => { const a = q.hand.filter(t => t >> 2 === kk); const r = a.find(MJ.isRed), n = a.find(t => !MJ.isRed(t)); return [r, n].filter(t => t !== undefined); };
      const l = [];
      for (const [a, b] of [[-2, -1], [-1, 1], [1, 2]]) {
        const n = k % 9; if (n + a < 0 || n + b > 8) continue;
        for (const x of pick(k + a)) for (const y of pick(k + b)) l.push([x, y]);
      }
      o.chi = uniq(l).filter(u => legal('chi', u));
    }
    return o;
  }
  take(p, tiles) { const q = this.ps[p]; q.hand = q.hand.filter(t => !tiles.includes(t)); }
  breakFirst() { this.anyCall = true; for (const q of this.ps) q.ippatsu = false; }
  settle(p) { const q = this.ps[p]; if (q.draw !== null) { q.hand.push(q.draw); q.draw = null; } q.hand.sort((a, b) => a - b); }
  checkPao(p, from) {
    const q = this.ps[p], ks = q.melds.filter(m => m.type !== 'chi').map(m => m.kind), k = ks[ks.length - 1];
    if (k >= 31 && ks.filter(x => x >= 31).length === 3) q.pao = { from, name: '大三元', n: 1 };
    if (k >= 27 && k <= 30 && ks.filter(x => x >= 27 && x <= 30).length === 4) q.pao = { from, name: '大四喜', n: 2 };
  }

  async playHand() {
    this.deal();
    await this.show('start');
    let p = this.dealer, mode = 'draw', rinshan = false;
    for (;;) {
      this.turn = p;
      const q = this.ps[p];
      if (mode === 'draw') {
        if (rinshan) { q.draw = this.wall[121 + this.kans]; }
        else {
          if (this.left === 0) return this.exhaust();
          q.draw = this.wall[this.pos++]; this.drawn++;
        }
        await this.show('draw', { p });
      }
      const opt = this.selfOptions(p, rinshan, mode === 'call');
      const a = await this.ask(p, opt);
      if (a.type === 'tsumo') return this.win([{ p, from: p, tile: q.draw, tsumo: true, rinshan }]);
      if (a.type === 'kyushu') return this.abort('九種九牌', [p]);
      if (a.type === 'kan') {
        const k = a.kind, own = this.tilesOf(p).filter(t => t >> 2 === k), ankan = own.length === 4;
        this.settle(p);
        this.take(p, own);
        if (ankan) q.melds.push({ type: 'ankan', kind: k, tiles: own, from: p });
        else { const m = q.melds.find(m => m.type === 'pon' && m.kind === k); m.type = 'kakan'; m.added = own[0]; m.tiles = [...m.tiles, own[0]]; }
        await this.show('call', { p, name: 'カン', t: own[0] });
        // 槍槓(暗槓は国士のみ)
        const rons = await this.askRon(p, own[0], ankan);
        if (rons.length) return this.win(rons.map(r => ({ p: r, from: p, tile: own[0], chankan: true })));
        this.breakFirst();
        this.kans++; q.kans++;
        this.flip();
        if (ankan) this.doraN++; else this.pendDora++;
        rinshan = true; mode = 'draw';
        continue;
      }
      // 打牌
      const t = a.tile, tsumogiri = t === q.draw, declare = a.type === 'riichi';
      this.settle(p); this.take(p, [t]);
      q.ban = []; q.temp = false; q.ippatsu = false;
      q.river.push({ t, tsumogiri, riichi: declare, called: false });
      q.safe.add(t >> 2);
      this.last = { p, t };
      this.flip();
      if (declare) await this.show('call', { p, name: 'リーチ', riichi: true });
      await this.show('discard', { p, t });
      rinshan = false;

      const res = await this.react(p, t);
      if (res.rons.length) {
        return this.win(res.rons.map(r => ({ p: r, from: p, tile: t })));
      }
      for (let i = 0; i < 4; i++) if (i !== p && this.ps[i].riichi) this.ps[i].safe.add(t >> 2);
      if (declare) {
        q.riichi = !this.anyCall && q.river.length === 1 ? 2 : 1; q.ippatsu = true;
        this.scores[p] -= 1000; this.sticks++;
        await this.show('stick', { p });
        if (this.ps.every(x => x.riichi)) return this.abort('四家立直', [0, 1, 2, 3]);
      }
      if (!this.anyCall && this.ps.every(x => x.river.length === 1)) {
        const k = this.ps[0].river[0].t >> 2;
        if (k >= 27 && k <= 30 && this.ps.every(x => x.river[0].t >> 2 === k)) return this.abort('四風連打', []);
      }
      if (this.kans === 4 && !this.ps.some(x => x.kans === 4)) return this.abort('四開槓', []);
      if (res.call) {
        const { p: c, act } = res.call, u = this.ps[c];
        q.river[q.river.length - 1].called = true;
        this.breakFirst(); this.last = null;
        if (act.type === 'kan') {
          const use = u.hand.filter(x => x >> 2 === t >> 2);
          this.take(c, use);
          u.melds.push({ type: 'minkan', kind: t >> 2, tiles: [...use, t], got: t, from: p });
          this.kans++; u.kans++; this.flip(); this.pendDora++;
          this.checkPao(c, p);
          await this.show('call', { p: c, name: 'カン' });
          p = c; mode = 'draw'; rinshan = true; continue;
        }
        this.take(c, act.use);
        u.melds.push({ type: act.type, kind: Math.min(...act.use, t) >> 2, tiles: [...act.use, t], got: t, from: p });
        u.ban = this.banKinds(act.type, act.use, t >> 2);
        this.checkPao(c, p);
        await this.show('call', { p: c, name: act.type === 'pon' ? 'ポン' : 'チー' });
        p = c; mode = 'call'; continue;
      }
      p = (p + 1) % 4; mode = 'draw';
    }
  }
  missed(i, tile) { // 見逃しフリテン
    const q = this.ps[i];
    if (this.waitsOf(i).includes(tile >> 2)) { if (q.riichi) q.rfuri = true; else q.temp = true; }
  }
  async askRon(p, tile, kokushiOnly) {
    const rons = [];
    for (let j = 1; j < 4; j++) {
      const i = (p + j) % 4;
      let ok = this.canRon(i, tile, { chankan: true });
      if (ok && kokushiOnly) ok = this.evalWin(i, tile, { chankan: true }).yaku.some(y => y[0].startsWith('国士'));
      if (ok && (await this.ask(i, { type: 'call', tile, from: p, ron: true, pon: [], chi: [], kan: false, chankan: true })).type === 'ron') rons.push(i);
      else if (!kokushiOnly) this.missed(i, tile);
    }
    return rons;
  }
  async react(p, t) {
    const acts = await Promise.all([1, 2, 3].map(async j => {
      const i = (p + j) % 4, o = this.callOptions(i, p, t);
      if (!o.ron && !o.pon.length && !o.chi.length && !o.kan) return { i, act: { type: 'pass' } };
      return { i, act: await this.ask(i, o) };
    }));
    const rons = acts.filter(a => a.act.type === 'ron').map(a => a.i);
    if (rons.length) return { rons };
    for (const a of acts) this.missed(a.i, t);
    const c = acts.find(a => a.act.type === 'pon' || a.act.type === 'kan') || acts.find(a => a.act.type === 'chi');
    return { rons, call: c && { p: c.i, act: c.act } };
  }

  win(list) {
    const deltas = [0, 0, 0, 0], wins = [], d = this.dealer;
    list.forEach((w, n) => {
      const { p, from, tile } = w, q = this.ps[p];
      const r = this.evalWin(p, tile, { ...w, ura: true });
      const honba = n ? 0 : this.honba, before = deltas[p];
      const pao = q.pao && r.ym && r.yaku.some(y => y[0] === q.pao.name) ? q.pao : null;
      const pay = (x, v) => { deltas[x] -= v; deltas[p] += v; };
      const tsumoPay = pp => { for (let i = 0; i < 4; i++) if (i !== p) pay(i, p === d || i !== d ? (p === d ? pp.child : pp.child) : pp.parent); };
      if (w.tsumo) {
        if (pao) {
          pay(pao.from, MJ.payments(8000 * pao.n, p === d).ron + honba * 300);
          if (r.ym > pao.n) tsumoPay(MJ.payments(8000 * (r.ym - pao.n), p === d));
        } else { tsumoPay(r.pay); for (let i = 0; i < 4; i++) if (i !== p) pay(i, honba * 100); }
      } else {
        const half = pao && pao.from !== from ? MJ.payments(8000 * pao.n, p === d).ron / 2 : 0;
        if (half) pay(pao.from, half);
        pay(from, r.pay.ron - half + honba * 300);
      }
      const gain = deltas[p] - before;
      if (!n) { deltas[p] += this.sticks * 1000; this.sticks = 0; }
      const hand = (w.tsumo ? q.hand : q.hand).slice();
      wins.push({ ...w, r, gain, hand, melds: q.melds, riichi: q.riichi, dora: this.doraInd, ura: q.riichi ? this.uraInd : null });
    });
    this.scores = this.scores.map((s, i) => s + deltas[i]);
    return { type: 'win', wins, deltas, stay: list.some(w => w.p === d) };
  }
  abort(reason, open) { return { type: 'draw', reason, abort: true, open, tenpai: [], deltas: [0, 0, 0, 0], stay: true }; }
  exhaust() {
    const tenpai = [0, 1, 2, 3].filter(p => this.waitsOf(p).length), deltas = [0, 0, 0, 0], d = this.dealer;
    const nag = [0, 1, 2, 3].filter(p => this.ps[p].river.length && this.ps[p].river.every(r => MJ.isYao(r.t >> 2) && !r.called));
    if (nag.length) for (const p of nag) for (let i = 0; i < 4; i++) {
      if (i === p) continue;
      const v = p === d || i === d ? 4000 : 2000; deltas[i] -= v; deltas[p] += v;
    } else if (tenpai.length % 4) for (let i = 0; i < 4; i++) deltas[i] += tenpai.includes(i) ? 3000 / tenpai.length : -3000 / (4 - tenpai.length);
    this.scores = this.scores.map((s, i) => s + deltas[i]);
    return { type: 'draw', reason: nag.length ? '流し満貫' : '荒牌平局', open: tenpai, tenpai, deltas, stay: tenpai.includes(d) };
  }
}
