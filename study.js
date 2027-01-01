// 学ぶ: 麻雀のルール、点数計算の解説、点数計算問題、学習履歴
const STUDY = (() => {
  const { payments, basePoints, NAMES, evaluate } = MJ;
  const rnd = n => Math.random() * n | 0, pick = l => l[rnd(l.length)], chance = p => Math.random() < p;
  const shuffle = l => { l = l.slice(); for (let i = l.length; i > 1;) { const j = rnd(i--); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const up100 = x => Math.ceil(x / 100) * 100;

  // ==== 保存: 1回分(最大10問)=1件 {id, at, mode, lv, items:[{m, lv, q, a, c, ok, s, k}]} ====
  // この端末に保存し、使えるときは本人専用の保存先(data/users/<id>/lists/study)にも同期する
  const DB = (() => {
    const KEY = 'kemono-study';
    let list = [], col = null, state = 'local', busy = Promise.resolve(), onChange = () => { };
    const read = () => { list = []; try { list = (JSON.parse(localStorage.getItem(KEY)) || []).filter(valid); } catch { } };
    read();
    function valid(r) { return r && typeof r.id === 'string' && +r.at > 0 && Array.isArray(r.items); }
    const keep = () => {
      let l = list;
      for (;;) try { localStorage.setItem(KEY, JSON.stringify(l)); return; } catch { if (l.length < 2) return; l = l.slice(Math.ceil(l.length / 5)); }
    };
    const body = ({ dirty, ...r }) => JSON.parse(JSON.stringify(r));
    const push = () => busy = busy.then(async () => {
      if (!col) return;
      for (const r of list.filter(x => x.dirty)) {
        const n = r.items.length;
        try { await col.doc(r.id).set(body(r)); if (r.items.length === n) r.dirty = false; state = 'synced'; } catch { state = 'error'; break; }
      }
      keep(); onChange();
    });
    async function pull() {
      if (!col) return;
      try {
        const snap = await col.orderBy('at', 'desc').limit(1000).get(), have = new Map(list.map(r => [r.id, r]));
        for (const d of snap.docs) {
          const r = JSON.parse(JSON.stringify({ ...d.data(), id: d.id })), mine = have.get(d.id);
          if (!valid(r)) continue;
          if (!mine) list.push(r); else if (r.items.length > mine.items.length) mine.items = r.items;
        }
        list.sort((a, b) => a.at - b.at); state = 'synced'; keep(); onChange();
      } catch { state = 'error'; onChange(); }
    }
    async function connect() {
      try {
        const [db, user] = await Promise.all([window.claude?.use?.('db'), window.claude?.use?.('user')]), id = user && await user.id();
        if (!db || !id) return;
        col = db.collection('data/users/' + id + '/lists/study'); await pull(); push();
      } catch { state = 'error'; }
    }
    function save(rec) { if (!list.includes(rec)) list.push(rec); rec.dirty = true; keep(); push(); }
    return { reload() { col = null; state = 'local'; read(); onChange(); connect(); }, connect, pull, save, get list() { return list; }, get state() { return state; }, set onChange(f) { onChange = f; } };
  })();
  const newRec = (mode, lv) => ({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), at: Date.now(), mode, lv, items: [] });

  // ==== 符の内訳 ====
  function fuRows(x, r) {
    const d = r.det, closed = x.melds.every(m => m.type === 'ankan');
    if (!d) return { rows: [['七対子は25符で固定', 25]], raw: 25, fu: 25 };
    if (d.pinfu) return x.tsumo ? { rows: [['副底（基本の符）', 20], ['平和のツモは20符で固定（ツモの2符は付けない）', 0]], raw: 20, fu: 20 }
      : { rows: [['副底（基本の符）', 20], ['門前でロン', 10]], raw: 30, fu: 30 };
    const rows = [['副底（基本の符）', 20]];
    if (x.tsumo) rows.push(['ツモ', 2]); else if (closed) rows.push(['門前でロン', 10]);
    d.gs.forEach((g, i) => {
      if (g.s) return;
      const yao = MJ.isYao(g.k), f = (g.open ? 2 : 4) * (yao ? 2 : 1) * (g.kan ? 4 : 1);
      rows.push([`${NAMES[g.k]}の${g.open ? '明' : '暗'}${g.kan ? '槓' : '刻'}（${yao ? '一九字牌' : '中張牌'}）${i === d.sp && !x.tsumo ? ' ロンで完成したので明刻' : ''}`, f, g.k]);
    });
    const h = d.head, hf = 2 * ((h >= 31) + (h === x.seat) + (h === x.round));
    if (hf) rows.push([`${NAMES[h]}の雀頭（${hf === 4 ? '場風と自風の両方' : h >= 31 ? '三元牌' : h === x.seat ? '自風' : '場風'}）`, hf, h]);
    if (d.wait) rows.push([d.wait + '待ち', 2]);
    const raw = rows.reduce((s, y) => s + y[1], 0);
    return { rows, raw, fu: Math.max(30, Math.ceil(raw / 10) * 10) };
  }

  // ==== 支払いの表し方 ====
  function payOf(o) { // {f, n, d(親), t(ツモ), h(本場), y(役満)}
    const p = payments(basePoints(o.n, o.f, o.y || 0), !!o.d), h = o.h || 0;
    if (!o.t) return { text: `${p.ron + 300 * h}点`, sum: p.ron + 300 * h };
    if (o.d) return { text: `${p.child + 100 * h}点オール`, sum: 3 * (p.child + 100 * h) };
    return { text: `子${p.child + 100 * h}点・親${p.parent + 100 * h}点`, sum: 2 * (p.child + 100 * h) + p.parent + 100 * h };
  }
  const limitOf = (n, f, y) => y ? '役満' : n >= 13 ? '数え役満' : n >= 11 ? '三倍満' : n >= 8 ? '倍満' : n >= 6 ? '跳満' : basePoints(n, f, 0) >= 2000 ? '満貫' : '';
  const canBe = (f, n, t) => f === 20 ? t && n >= 2 : f === 25 ? n >= (t ? 3 : 2) : !(f === 110 && n === 1 && t);

  // ==== 手牌の問題を作る ====
  function rawHand(lv) {
    const ro = pick([27, 27, 28]), se = 27 + rnd(4), free = Array.from({ length: 34 }, (_, k) => shuffle([0, 1, 2, 3].map(i => k * 4 + i)));
    const kind = pick(['pinfu', 'tanyao', 'yaku', 'yaku', 'flush', 'toitoi', 'chiitoi', 'sanshoku', 'ittsu', 'any', 'any']);
    const suit = 9 * rnd(3), left = Array(34).fill(4), G = [];
    const add = (s, k) => { const ks = s ? [k, k + 1, k + 2] : [k, k, k]; for (const q of ks) if (--left[q] < 0) return false; G.push({ s, k }); return true; };
    const anyK = () => kind === 'flush' ? (chance(.3) ? 27 + rnd(7) : suit + rnd(9)) : kind === 'tanyao' ? 9 * rnd(3) + 1 + rnd(7) : rnd(34);
    const seqK = () => (kind === 'flush' ? suit : 9 * rnd(3)) + (kind === 'tanyao' ? 1 + rnd(5) : rnd(7));
    if (kind === 'chiitoi') {
      const ks = shuffle([...Array(34).keys()].filter(k => chance(.5) || !MJ.isHonor(k))).slice(0, 7);
      return finish(ks.flatMap(k => [free[k].pop(), free[k].pop()]), []);
    }
    if (kind === 'sanshoku') { const n = rnd(7); for (const b of [0, 9, 18]) add(1, b + n); }
    if (kind === 'ittsu') for (const n of [0, 3, 6]) add(1, suit + n);
    if (kind === 'yaku') add(0, pick([31, 32, 33, ro, se]));
    const pSeq = { pinfu: 1, toitoi: .1, yaku: .55, tanyao: .65 }[kind] ?? .6;
    while (G.length < 4) if (chance(pSeq) ? !add(1, seqK()) : !add(0, anyK())) return null;
    let head = chance(.2) ? pick([31, 32, 33, ro, se]) : anyK();
    if (kind === 'tanyao' || kind === 'flush' || kind === 'pinfu') head = kind === 'pinfu' ? 9 * rnd(3) + rnd(9) : anyK();
    if ((left[head] -= 2) < 0) return null;
    const melds = [], hand = [];
    const openRate = kind === 'pinfu' ? .1 : .3, hide = chance(.5);
    for (const g of G) {
      const ks = g.s ? [g.k, g.k + 1, g.k + 2] : [g.k, g.k, g.k], ts = ks.map(k => free[k].pop());
      if (!g.s && lv === 2 && left[g.k] === 1 && chance(.35)) {
        left[g.k]--; ts.push(free[g.k].pop());
        melds.push(chance(.5) ? { type: 'ankan', kind: g.k, tiles: ts, from: 0 } : { type: 'minkan', kind: g.k, tiles: ts, got: ts[3], from: 1 + rnd(3) });
      } else if (!hide && chance(openRate)) melds.push({ type: g.s ? 'chi' : 'pon', kind: g.k, tiles: ts, got: g.s ? pick(ts) : ts[2], from: g.s ? 3 : 1 + rnd(3) });
      else hand.push(...ts);
    }
    hand.push(free[head].pop(), free[head].pop());
    return finish(hand, melds);
    function finish(tiles, melds) {
      const closed = melds.every(m => m.type === 'ankan'), rest = shuffle(free.flat()), n = 1 + melds.filter(m => /kan/.test(m.type)).length, ri = closed && chance(.55) ? 1 : 0;
      return { tiles, melds, win: pick(tiles), tsumo: chance(.45), riichi: ri, ippatsu: !!ri && chance(.15), seat: se, round: ro, dora: rest.slice(0, n), ura: ri ? rest.slice(n, 2 * n) : [], honba: lv === 2 && chance(.6) ? 1 + rnd(3) : 0 };
    }
  }
  const evalQ = x => evaluate(x);
  function handQ(m, lv) {
    const fuT = pick([[20, 25, 30, 30, 40, 40], [25, 30, 40, 40, 50, 60], [40, 50, 60, 70, 80]][lv]), hanT = pick([[1, 2, 3, 4], [1, 2, 3, 4, 5, 6], [2, 3, 4, 5, 6, 8]][lv]);
    for (let i = 0; i < 6000; i++) {
      const x = rawHand(lv); if (!x) continue;
      const r = evalQ(x); if (!r || r.ym || r.han > 12) continue;
      if (m === 'fu') { if (r.base >= 2000) continue; if (r.fu !== fuT && i < 4000) continue; }
      else if (i < 4000 && (hanT > 6 ? r.han < 8 : r.han !== hanT)) continue;
      if (lv === 0 && (r.han > 5 || r.fu > 40)) continue;
      return x;
    }
    return null;
  }
  // 保存用の短い形 <-> 評価用の形
  const pack = x => JSON.stringify([x.tiles, x.melds.map(m => [m.type, m.kind, m.tiles, m.got ?? -1, m.from]), x.win, +x.tsumo, x.riichi, +x.ippatsu, x.seat, x.round, x.dora, x.ura, x.honba]);
  const unpack = s => { const [tiles, m, win, ts, riichi, ip, seat, round, dora, ura, honba] = JSON.parse(s); return { tiles, melds: m.map(([type, kind, t, got, from]) => ({ type, kind, tiles: t, from, ...(got >= 0 ? { got } : {}) })), win, tsumo: !!ts, riichi, ippatsu: !!ip, seat, round, dora, ura, honba }; };

  // ==== 出題 ====
  const MODES = { table: ['早見表', '符と翻から点数を答える'], fu: ['符計算', '手牌を見て符を答える'], han: ['翻数', '手牌を見て役とドラの翻を答える'], score: ['点数計算', '手牌を見て点数まで答える'] };
  const LEVELS = ['初級', '中級', '上級'];
  const LVNOTE = ['40符・5翻まで。カンと本場はなし', '60符くらいまで。満貫や跳満も出る', 'カン、高い符、倍満、本場も出る'];
  function make(m, lv) {
    if (m !== 'table') { const x = handQ(m, lv); return x ? build(m, lv, pack(x)) : make('table', lv); }
    for (;;) {
      const f = pick([[20, 25, 30, 30, 40, 40], [20, 25, 30, 40, 50, 60], [25, 40, 50, 60, 70, 80, 90, 100, 110]][lv]), n = pick([[1, 2, 3, 4, 5], [1, 2, 3, 4, 4, 5, 6], [1, 2, 3, 3, 6, 8, 11, 13]][lv]), t = +chance(.5);
      if (canBe(f, n, t)) return build(m, lv, JSON.stringify({ f, n, d: +chance(.4), t, h: lv === 2 && chance(.6) ? 1 + rnd(3) : 0 }));
    }
  }
  const near = (l, v) => { const i = l.indexOf(v), a = Math.max(0, Math.min(l.length - 4, i - rnd(4))); return l.slice(a, a + 4); };
  function scoreChoices(o) {
    const right = payOf(o), seen = new Map([[right.text, right.sum]]);
    const put = q => { if (seen.size < 4) { const p = payOf(q); if (!seen.has(p.text)) seen.set(p.text, p.sum); } };
    const FU = [20, 25, 30, 40, 50, 60, 70, 80], bump = (f, s) => FU[Math.max(0, Math.min(7, (FU.indexOf(f) < 0 ? 7 : FU.indexOf(f)) + s))];
    const l = o.n >= 5 || basePoints(o.n, o.f, 0) >= 2000 ? [{ ...o, n: 5 }, { ...o, n: 6 }, { ...o, n: 8 }, { ...o, n: 11 }, { ...o, n: 13 }, { ...o, d: !o.d }, { ...o, n: 3, f: 60 }]
      : [{ ...o, n: o.n + 1 }, { ...o, f: bump(o.f, 1) }, { ...o, f: bump(o.f, -1) }, { ...o, d: !o.d }, ...(o.n > 1 ? [{ ...o, n: o.n - 1 }] : [])];
    if (o.h) put({ ...o, h: 0 });
    shuffle(l).forEach(put); for (let n = 1; n < 9; n++) put({ ...o, n });
    return [...seen].sort((a, b) => a[1] - b[1]).map(x => x[0]);
  }
  function build(m, lv, q) {
    if (m === 'table') { const o = JSON.parse(q); return { m, lv, q, o, c: payOf(o).text, choices: scoreChoices(o), k: [o.d, o.t, o.f, o.n] }; }
    const x = unpack(q), r = evalQ(x), d = +(x.seat === 27), o = { f: r.fu, n: r.han, d, t: +x.tsumo, h: x.honba }, k = [d, o.t, r.fu, r.han];
    if (m === 'fu') return { m, lv, q, x, r, o, k, c: r.fu + '符', choices: near([20, 25, 30, 40, 50, 60, 70, 80, 90, 100, 110], r.fu).map(f => f + '符') };
    if (m === 'han') return { m, lv, q, x, r, o, k, c: r.han + '翻', choices: near(Array.from({ length: 15 }, (_, i) => i + 1), r.han).map(n => n + '翻') };
    return { m, lv, q, x, r, o, k, c: payOf(o).text, choices: scoreChoices(o) };
  }

  // ==== 集計 ====
  const dayKey = t => { const d = new Date(t); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
  const items = () => DB.list.flatMap(r => r.items.map(i => ({ ...i, at: r.at })));
  function missed() { // 最後に解いたときに間違えていた問題
    const m = new Map();
    for (const i of items()) { const k = i.m + i.q; m.delete(k); if (!i.ok && MODES[i.m]) m.set(k, i); }
    return [...m.values()];
  }
  function streak() {
    const days = new Set(items().map(i => dayKey(i.at))), d = new Date(); let n = 0;
    if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
    while (days.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  const rate = l => l.length ? Math.round(100 * l.filter(i => i.ok).length / l.length) : 0;

  // ==== 役の一覧 (例は m=萬 p=筒 s=索 z=東南西北白發中、最後の1枚が和了牌) ====
  const YAKU = [
    ['1翻', [['立直', 1, 0, '門前でテンパイし、1000点棒を出して宣言する。', '234m567m34p678s55s5p', { riichi: 1 }], ['一発', 1, 0, 'リーチ後、1巡以内に和了する。途中で誰かが鳴くと消える。', '234m567m34p678s55s5p', { riichi: 1, ippatsu: 1 }], ['門前清自摸和', 1, 0, '鳴かずにテンパイし、自分で引いて和了する。', '234m678m345p78s99s6s', { tsumo: 1 }], ['平和', 1, 0, '順子4つと役牌でない雀頭。両面待ちに限る。', '234m678m345p78s99s6s'], ['断幺九', 1, 1, '2〜8の数牌だけで作る。', '234m666m345p78s55s6s'], ['一盃口', 1, 0, '同じ種類の同じ順子を2組作る。', '223344m789p11s56s7s'], ['役牌 白', 1, 1, '白・發・中、場風、自風のどれかを3枚そろえる。場風と自風が同じなら2翻。', '234m789p11s55z67s5z8s'], ['嶺上開花', 1, 1, 'カンをして引いた牌で和了する。', '234m678m345p78s99s6s', { tsumo: 1, rinshan: 1 }], ['槍槓', 1, 1, '他の人が加槓した牌でロンする。', '234m678m345p78s99s6s', { chankan: 1 }], ['海底摸月', 1, 1, '最後のツモ牌で和了する。', '234m678m345p78s99s6s', { tsumo: 1, last: 1 }], ['河底撈魚', 1, 1, '最後に捨てられた牌でロンする。', '234m678m345p78s99s6s', { last: 1 }]]],
    ['2翻', [['ダブル立直', 2, 0, '最初の自分の番でリーチする。', '234m567m34p678s55s5p', { riichi: 2 }], ['七対子', 2, 0, '違う対子を7組作る。同じ牌4枚は2組と数えない。', '1155m2288p33s66z4s4s'], ['対々和', 2, 2, '刻子（槓子）を4つ作る。', '222m555p88s333s99p8s', {}], ['三暗刻', 2, 2, '自分で引いてそろえた刻子を3つ作る。', '222m555p888s34s99p2s'], ['三色同刻', 2, 2, '萬子・筒子・索子で同じ数字の刻子を作る。', '222m222p222s67s99p8s'], ['三槓子', 2, 2, 'カンを3回する。', null], ['小三元', 2, 2, '白・發・中のうち2つを刻子、1つを雀頭にする。', '555z666z77z234m67s8s'], ['混老頭', 2, 2, '一九牌と字牌だけで作る。対々和か七対子が必ず付く。', '1199m11p99s2255z6z6z'], ['三色同順', 2, 1, '萬子・筒子・索子で同じ数字の順子を作る。', '234m234p234s67s99m8s'], ['一気通貫', 2, 1, '同じ種類で123・456・789をそろえる。', '123456789m67s55p8s'], ['混全帯幺九', 2, 1, 'すべての面子と雀頭に一九字牌が入る。順子も必要。', '123m789p99s222z78s9s']]],
    ['3翻', [['二盃口', 3, 0, '一盃口を2組作る。', '223344m556677p9s9s'], ['純全帯幺九', 3, 2, 'すべての面子と雀頭に一九牌が入る。字牌は使わない。', '123m789m789p99s78s9s'], ['混一色', 3, 2, '1種類の数牌と字牌だけで作る。', '123m567m99m222z78m9m']]],
    ['6翻', [['清一色', 6, 5, '1種類の数牌だけで作る。', '123m567m22m345m78m9m']]],
    ['役満', [['国士無双', 13, 0, '一九字牌13種をそろえ、どれか1種を2枚にする。', '119m19p19s123456z7z'], ['四暗刻', 13, 0, '暗刻を4つ作る。単騎待ちならダブル役満。', '222m555p888s33s99p3s', { tsumo: 1 }], ['大三元', 13, 13, '白・發・中をすべて刻子にする。', '555z666z777z23m99s4m'], ['小四喜', 13, 13, '風牌のうち3つを刻子、1つを雀頭にする。', '111z222z333z44z23m4m'], ['大四喜', 13, 13, '風牌4つをすべて刻子にする。ダブル役満。', '111z222z333z444z5m5m'], ['字一色', 13, 13, '字牌だけで作る。', '111z222z555z66z77z6z'], ['緑一色', 13, 13, '索子の2・3・4・6・8と發だけで作る。', '223344s666s88s66z8s'], ['清老頭', 13, 13, '一九牌だけで作る。', '111m999m111p99p11s9p'], ['九蓮宝燈', 13, 0, '1種類で1112345678999に1枚足す。9面待ちならダブル役満。', '1112345678899m9m'], ['四槓子', 13, 13, 'カンを4回する。', null], ['天和', 13, 0, '親が配牌で和了している。子が最初のツモで和了すると地和。', '234m678m345p78s99s6s', { tsumo: 1, first: 1 }]]]
  ];
  function parse(s) {
    const used = {}, out = [];
    for (const [, ns, u] of s.matchAll(/(\d+)([mpsz])/g)) for (const n of ns) { const k = 'mpsz'.indexOf(u) * 9 + +n - 1, i = used[k] = (used[k] ?? (k < 27 && k % 9 === 4 ? 0 : -1)) + 1; out.push(k * 4 + (i > 3 ? 0 : i)); }
    return out;
  }
  const exHand = (s, o = {}) => { const t = parse(s); return { tiles: t, melds: [], win: t[t.length - 1], tsumo: !!o.tsumo, riichi: o.riichi || 0, ippatsu: !!o.ippatsu, last: !!o.last, rinshan: !!o.rinshan, chankan: !!o.chankan, first: !!o.first, seat: 27, round: 27, dora: [], ura: [], honba: 0 }; };

  // ==== 画面 ====
  // ui: { modal, tile, meld, snd, esc, signed }
  function open(ui) {
    const { tile, meld, snd, esc } = ui, $ = id => document.getElementById(id);
    const T = k => tile(k * 4 + 1), row = (s, c = '') => `<div class="sty ${c}">${s}</div>`;
    const mini = s => row(parse(s).map(t => tile(t)).join(''));
    const seqs = l => row(l.map(s => `<span>${parse(s).map(t => tile(t)).join('')}</span>`).join(''));
    let view = 'hub', tab = 0, dealer = 0, conf = { m: 'score', lv: 0 }, ses = null;
    try { const c = JSON.parse(localStorage.getItem('kemono-studycfg')); if (c && MODES[c.m] && LEVELS[c.lv]) conf = { m: c.m, lv: c.lv }; } catch { }
    const head = (t, back = 'hub') => `<div class="sth"><h2>${t}</h2><button type="button" data-s="go:${back}">戻る</button></div>`;
    const tabs = l => `<div class="stt" role="group">${l.map((t, i) => `<button type="button" data-s="tab:${i}" aria-pressed="${i === tab}">${t}</button>`).join('')}</div>`;
    const go = (s, t, sub) => `<button type="button" class="go ${sub ? 'sub' : ''}" data-s="${s}">${t}</button>`;

    // ---- 入口 ----
    function hub() {
      const n = items(), w = missed().length;
      return `<h2>学ぶ</h2><p>ルールと点数計算を覚え、問題で確かめられます。</p><div class="sthub">
        <button type="button" data-s="go:rules">${row(T(27) + T(31) + T(33))}<b>麻雀のルール</b><span>チュートリアル、鳴き、リーチ、役の一覧</span></button>
        <button type="button" data-s="go:calc">${row(T(0) + T(0) + T(0))}<b>点数計算の方法</b><span>符と翻の数え方、点数の早見表</span></button>
        <button type="button" data-s="go:setup" class="hot">${row(T(10) + T(11) + T(12))}<b>点数計算問題</b><span>4種類、3段階。1回10問</span></button>
        <button type="button" data-s="go:hist">${row(T(18) + T(19) + T(20))}<b>学習履歴</b><span>${n.length ? `${n.length}問・正解率${rate(n)}%${w ? `・復習${w}問` : ''}` : 'まだ記録がありません'}</span></button></div>
        <button type="button" class="go sub" data-go="ok">閉じる</button>`;
    }

    // ---- ルール ----
    const RULES = ['基本', '鳴きとリーチ', '役', '局の終わり'];
    function rules() {
      const b = [() => `<h3>目的</h3><p>4人で打ち、牌をそろえて和了（あがり）、点数を増やすゲームです。25000点から始め、最後に点数がいちばん多い人が勝ちます。</p>
        <h3>牌は34種類、4枚ずつで136枚</h3><p>萬子・筒子・索子の数牌は1〜9。字牌は風牌（東南西北）と三元牌（白發中）です。1と9と字牌を合わせて「幺九牌」、2〜8を「中張牌」と呼びます。</p>${seqs(['123456789m'])}${seqs(['123456789p'])}${seqs(['123456789s'])}${seqs(['1234z', '567z'])}
        <h3>和了の形は「面子4つ＋雀頭1つ」の14枚</h3>${seqs(['234m', '678p', '345s', '777z', '99p'])}
        <dl><dt>順子</dt><dd>同じ種類で連続する3枚。字牌では作れません。</dd><dt>刻子</dt><dd>同じ牌3枚。</dd><dt>槓子</dt><dd>同じ牌4枚。カンをして1つの面子として使います。</dd><dt>雀頭</dt><dd>同じ牌2枚。</dd></dl><p>例外は、対子7組の「七対子」と、幺九牌13種の「国士無双」です。</p>
        <h3>進め方</h3><ol><li>親は14枚、子は13枚の配牌で始めます。</li><li>自分の番に1枚引き（ツモ）、1枚捨てます。反時計回りに進みます。</li><li>あと1枚で和了できる状態が「テンパイ」です。</li><li>自分で引けば「ツモ」、他の人の捨て牌なら「ロン」で和了します。</li></ol>
        <p class="stk"><b>役が1つ以上ないと和了できません。</b>ドラは役に数えません。</p>`,
      () => `<h3>鳴き</h3><p>他の人の捨て牌をもらって面子を作ります。手が早く進みますが、門前（鳴いていない状態）が崩れ、使えない役や翻が下がる役があります。</p>
        <dl><dt>チー</dt><dd>左どなりの人の捨て牌で順子を作る。</dd><dt>ポン</dt><dd>誰かの捨て牌で刻子を作る。</dd><dt>大明槓</dt><dd>誰かの捨て牌で槓子を作る。</dd><dt>加槓</dt><dd>ポンした刻子に4枚目を足す。</dd><dt>暗槓</dt><dd>自分で引いた4枚で作る。門前のままです。</dd></dl><p>カンをすると1枚引き足し、ドラ表示牌が1枚増えます。</p>
        <h3>リーチ</h3><p>門前でテンパイしたら、1000点棒を出して宣言できます。1翻が付き、和了すると裏ドラも見られます。宣言後は手を変えられません。</p>
        <h3>フリテン</h3><p>次のときはロンできません。どの場合も、ツモなら和了できます。</p><dl><dt>捨て牌</dt><dd>待ち牌のどれか1つでも、自分が捨てている。</dd><dt>同巡</dt><dd>待ち牌を見逃した。次に自分がツモるまで続く。</dd><dt>リーチ後</dt><dd>リーチ中に見逃した。その局の終わりまで続く。</dd></dl>
        <h3>ドラ</h3><p>表示牌の「次の牌」がドラで、1枚につき1翻増えます。9の次は1、北の次は東、中の次は白です。赤い5も1枚1翻です。</p>${row(`<span>${T(3)}</span><b>の次</b><span>${T(4)}</span><i></i><span>${T(30)}</span><b>の次</b><span>${T(27)}</span><i></i><span>${T(33)}</span><b>の次</b><span>${T(31)}</span>`)}`,
      () => `<p>数字は門前の翻数です。例の右端が和了牌です。</p>${YAKU.map(([t, l]) => `<h3>${t}</h3><div class="sty-l">${l.map(([n, h, o, d, ex]) => `<section><h4>${n === '役牌 白' ? '役牌' : n}<em>${h === 13 ? (o ? '鳴いてもよい' : '門前のみ') : !o ? '門前のみ' : o < h ? `鳴くと${o}翻` : '鳴いてもよい'}</em></h4><p>${d}</p>${ex ? (() => { const a = parse(ex); return row(`<span>${a.slice(0, -1).sort((x, y) => x - y).map(x => tile(x)).join('')}</span><span>${tile(a[a.length - 1], 'w')}</span>`); })() : ''}</section>`).join('')}</div>`).join('')}`,
      () => `<h3>誰も和了しなかったとき（流局）</h3><p>牌山がなくなると流局です。テンパイしていない人が、合計3000点をテンパイの人に払います。全員テンパイ、または全員ノーテンなら動きません。</p>
        <h3>親の続行（連荘）</h3><p>親が和了するか、流局時に親がテンパイなら、同じ人が親を続けます。それ以外は次の人が親になります。</p>
        <h3>本場と供託</h3><p>親の連荘か流局で本場が1つ増えます。1本場につき、和了の点数が300点増えます。リーチ棒は、次に和了した人がまとめて受け取ります。</p>
        <h3>途中流局</h3><dl><dt>九種九牌</dt><dd>最初のツモで幺九牌が9種類以上あるとき、宣言できる。</dd><dt>四風連打</dt><dd>最初の巡で4人が同じ風牌を捨てた。</dd><dt>四開槓</dt><dd>2人以上で合計4回カンをした。</dd><dt>四家立直</dt><dd>4人全員がリーチした。</dd></dl>
        <h3>対局の終わり</h3><p>東風戦は東場の4局、半荘戦は東場と南場の8局です。誰かの点数が0点を下回っても終わります。最後の局で1位が30000点に届かなければ延長します。</p>
        <p class="note">このゲーム独自の細かい設定は、最初の画面の「ルールと役」にまとめています。</p>`];
      const td = TUTOR.done, tn = TUTOR.count;
      return head('麻雀のルール') + `<button type="button" class="tug" data-s="go:tutor">${row(T(1) + T(2) + T(3))}<b>チュートリアル</b><span>${!td ? `初めての人はこちら。牌を触りながら学べます（全${tn}章）` : td < tn ? `続きから進められます（${tn}章のうち${td}章が完了）` : `全${tn}章を完了しました`}</span></button>` + tabs(RULES) + b[tab]();
    }

    // ---- 点数計算の解説 ----
    const CALC = ['手順', '符の数え方', '早見表', '例題'];
    const EX = [{ s: '234m678m345p78s99p6s', o: { riichi: 1 }, t: '子のリーチ・平和をロン', seat: 28 }, { s: '555z234m678p99s67s8s', o: { tsumo: 1 }, t: '親の役牌・ツモ', seat: 27 }, { s: '1155m2288p33s66z4s4s', o: { riichi: 1 }, t: '子のリーチ・七対子をロン', seat: 29 }];
    function calc() {
      const p = (f, n, t) => canBe(f, n, t) ? payOf({ f, n, d: dealer, t }).text.replace(/子(\d+)点・親(\d+)点/, '$1/<wbr>$2').replace(/点$/, '').replace('点オール', '<wbr>オール') : '–';
      const b = [() => `<ol class="stp"><li><b>翻を数える</b>役の翻とドラの枚数を足します。</li><li><b>5翻以上なら、符は不要</b>下の表の点数で決まりです。</li><li><b>4翻以下なら、符を数える</b>合計の1の位を切り上げます（32符→40符）。七対子の25符だけは切り上げません。</li><li><b>点数を出す</b>早見表で引くか、下の式で計算します。</li></ol>
        <h3>5翻以上の点数</h3><div class="scroll"><table class="stab"><thead><tr><th></th><th>翻</th><th>子のロン</th><th>親のロン</th></tr></thead><tbody>${[['満貫', '5', 5], ['跳満', '6〜7', 6], ['倍満', '8〜10', 8], ['三倍満', '11〜12', 11], ['役満', '13以上', 13]].map(([a, t, n]) => `<tr><th>${a}</th><td>${t}</td><td>${payOf({ n, f: 30 }).sum}</td><td>${payOf({ n, f: 30, d: 1 }).sum}</td></tr>`).join('')}</tbody></table></div><p>4翻40符以上、3翻70符以上も満貫です。切り上げ満貫はないので、4翻30符と3翻60符は子7700点、親11600点です。</p>
        <h3>4翻以下の式</h3><p class="stk"><b>基本点 ＝ 符 × 2 を（翻＋2）回かける</b><br>例：30符3翻なら 30×2×2×2×2×2 ＝ 960</p>
        <dl><dt>子のロン</dt><dd>基本点×4を、放銃した人が払う</dd><dt>親のロン</dt><dd>基本点×6を、放銃した人が払う</dd><dt>子のツモ</dt><dd>子は基本点×1、親は×2を払う</dd><dt>親のツモ</dt><dd>子3人が基本点×2ずつ払う</dd></dl><p>どれも、払う人ごとに100点未満を切り上げます。例の960なら、子のロンは3840→3900点です。</p>
        <h3>本場</h3><p>1本場につき、ロンは300点、ツモは1人100点ずつ増えます。</p>`,
      () => `<h3>必ず付く符</h3><table class="stab"><tbody><tr><th>副底</th><td>すべての和了に付く</td><td>20符</td></tr><tr><th>門前ロン</th><td>鳴かずにロン</td><td>10符</td></tr><tr><th>ツモ</th><td>平和のツモには付かない</td><td>2符</td></tr></tbody></table>
        <h3>面子</h3><p>順子は0符です。</p><table class="stab"><thead><tr><th></th><th>中張牌（2〜8）</th><th>幺九牌</th></tr></thead><tbody><tr><th>明刻（ポン）</th><td>2符</td><td>4符</td></tr><tr><th>暗刻</th><td>4符</td><td>8符</td></tr><tr><th>明槓</th><td>8符</td><td>16符</td></tr><tr><th>暗槓</th><td>16符</td><td>32符</td></tr></tbody></table><p>暗刻は明刻の2倍、幺九牌は中張牌の2倍、カンは刻子の4倍です。<b>ロンで3枚目がそろった刻子は明刻</b>です。</p>
        <h3>雀頭</h3><p>三元牌・場風・自風なら2符。場風と自風が重なる牌は、このゲームでは4符です（2符とするルールもあります）。</p>
        <h3>待ちの形</h3><table class="stab"><tbody>${[['嵌張', '間を待つ', '46m', 2], ['辺張', '端を待つ', '12m', 2], ['単騎', '雀頭を待つ', '5z', 2], ['両面', '両側を待つ', '45m', 0], ['双碰', '対子2組で待つ', '22m77p', 0]].map(([a, t, s, f]) => `<tr><th>${a}</th><td>${mini(s)}</td><td>${t}</td><td>${f}符</td></tr>`).join('')}</tbody></table>
        <h3>決まった符</h3><dl><dt>平和ツモ</dt><dd>20符</dd><dt>平和ロン</dt><dd>30符</dd><dt>七対子</dt><dd>25符</dd><dt>鳴いて20符</dt><dd>鳴いた手のロンで符が何も付かないときは、30符にする</dd></dl>`,
      () => `<div class="stt" role="group"><button type="button" data-s="dl:0" aria-pressed="${!dealer}">子の和了</button><button type="button" data-s="dl:1" aria-pressed="${!!dealer}">親の和了</button></div><p>上の段がロン、下の段がツモです。${dealer ? '「オール」は子3人がそれぞれ払う点数です。' : 'ツモは「子が払う点数/親が払う点数」です。'}</p>
        <table class="stab big4"><thead><tr><th>符</th>${[1, 2, 3, 4].map(n => `<th>${n}翻</th>`).join('')}</tr></thead><tbody>${[20, 25, 30, 40, 50, 60, 70, 80, 90, 100, 110].map(f => `<tr><th>${f}</th>${[1, 2, 3, 4].map(n => basePoints(n, f, 0) >= 2000 ? '<td class="mg">満貫</td>' : `<td><b>${p(f, n, 0)}</b><span>${p(f, n, 1)}</span></td>`).join('')}</tr>`).join('')}</tbody></table>
        <p>まず30符の行を覚えるのが近道です。ロンなら子は1000・2000・3900・7700、親は1500・2900・5800・11600。1翻増えるごとに、ほぼ2倍になります。</p>`,
      () => EX.map(e => { const x = exHand(e.s, e.o); x.seat = e.seat; const q = build('score', 0, pack(x)); return `<h3>${e.t}</h3>${handHtml(q)}${explain(q)}`; }).join('') + go('go:setup', '問題を解いてみる')];
      return head('点数計算の方法') + tabs(CALC) + b[tab]();
    }

    // ---- 問題 ----
    function setup() {
      const w = missed().length;
      return head('点数計算問題') + `<h3>問題の種類</h3><div class="stm">${Object.entries(MODES).map(([k, v]) => `<button type="button" data-s="mode:${k}" aria-pressed="${conf.m === k}"><b>${v[0]}</b><span>${v[1]}</span></button>`).join('')}</div>
        <h3>難しさ</h3><div class="stt" role="group">${LEVELS.map((t, i) => `<button type="button" data-s="lv:${i}" aria-pressed="${conf.lv === i}">${t}</button>`).join('')}</div><p>${LVNOTE[conf.lv]}</p>
        ${go('begin', '10問始める')}${w ? go('review', `間違えた問題を復習する（${Math.min(10, w)}問）`, 1) : ''}`;
    }
    const chips = l => `<div class="stc">${l.filter(Boolean).map(t => `<span>${t}</span>`).join('')}</div>`;
    function handHtml(q) {
      if (q.m === 'table') { const o = q.o; return `<div class="stq"><b>${o.f}符 ${o.n}翻</b><span>${o.d ? '親' : '子'}の${o.t ? 'ツモ' : 'ロン'}${o.h ? `・${o.h}本場` : ''}</span></div>`; }
      const x = q.x, hand = x.tiles.filter(t => t !== x.win).sort((a, b) => a - b), inds = l => l.map(t => tile(t)).join('');
      return chips([`${NAMES[x.round]}場`, `${NAMES[x.seat]}家（${x.seat === 27 ? '親' : '子'}）`, x.tsumo ? 'ツモ' : 'ロン', x.riichi && 'リーチ', x.ippatsu && '一発', x.honba && `${x.honba}本場`])
        + `<div class="sthand"><span>${hand.map(t => tile(t)).join('')}</span><span class="wn">${tile(x.win, 'w')}<small>${x.tsumo ? 'ツモ' : 'ロン'}</small></span>${x.melds.map(m => meld(m, 0)).join('')}</div>
        ${x.dora.length ? `<div class="stds"><span><b>ドラ表示牌</b>${inds(x.dora)}</span>${x.ura.length ? `<span><b>裏ドラ表示牌</b>${inds(x.ura)}</span>` : ''}</div>` : ''}`;
    }
    const li = (a, b, k) => `<li><span>${k !== undefined ? `<i class="sti">${T(k)}</i>` : ''}${a}</span><b>${b}</b></li>`;
    function explain(q) {
      const o = q.o, lim = limitOf(o.n, o.f), base = o.f * 2 ** (o.n + 2), pay = payOf(o), p = payments(basePoints(o.n, o.f, 0), !!o.d); let h = '';
      if (q.r && q.m !== 'fu') h += `<h4>翻</h4><ul class="stl">${q.r.yaku.map(y => li(y[0], y[1] + '翻')).join('')}${li('合計', o.n + '翻')}</ul>`;
      if (q.r && q.m !== 'han' && (q.m === 'fu' || o.n < 5)) { const f = fuRows(q.x, q.r); h += `<h4>符</h4><ul class="stl">${f.rows.map(y => li(y[0], y[1] + '符', y[2])).join('')}${li(f.raw === f.fu ? '合計' : f.raw === 20 ? '合計20符。鳴いたロンは30符にする' : `合計${f.raw}符を切り上げ`, f.fu + '符')}</ul>`; }
      if (q.m === 'table' || q.m === 'score') {
        const B = basePoints(o.n, o.f, 0), part = (n, r) => `${B}×${n}${B * n === r ? '' : `＝${B * n}→`}${B * n === r ? '＝' : ''}${r}`;
        h += `<h4>点数</h4><ul class="stl">${lim ? li(`${o.n}翻${o.n < 5 ? `${o.f}符` : ''}は${lim}`, `基本点${B}`) : li(`${o.f}符×2を${o.n + 2}回`, `基本点${base}`)}${o.t ? (o.d ? li('子3人がそれぞれ', part(2, p.child)) : li('子が払う', part(1, p.child)) + li('親が払う', part(2, p.parent))) : li(o.d ? '親のロンは6倍' : '子のロンは4倍', part(o.d ? 6 : 4, p.ron))}${o.h ? li(`${o.h}本場`, o.t ? `1人+${100 * o.h}` : `+${300 * o.h}`) : ''}${li('答え', pay.text)}</ul>`;
      }
      return `<div class="ste">${h}</div>`;
    }
    const ASK = { table: '何点？', fu: '何符？', han: 'ドラも入れて何翻？', score: '何点？' };
    function quiz() {
      const q = ses.q, a = ses.ans, n = ses.i + 1;
      return `<div class="sth"><h2>${ses.review ? '復習' : MODES[q.m][0]}　${n}/${ses.n}</h2><button type="button" data-s="go:setup">やめる</button></div>
        <div class="stdots" role="img" aria-label="${ses.rec.items.filter(i => i.ok).length}問正解">${Array.from({ length: ses.n }, (_, i) => { const x = ses.rec.items[i]; return `<i class="${x ? x.ok ? 'o' : 'x' : i === ses.i ? 'n' : ''}"></i>`; }).join('')}</div>
        ${handHtml(q)}<h3 class="ask">${ASK[q.m]}</h3><div class="stans">${q.choices.map((c, i) => `<button type="button" data-s="ans:${i}" ${a ? 'disabled' : ''} class="${a ? c === q.c ? 'ok' : c === a ? 'ng' : '' : ''}">${c}</button>`).join('')}</div>
        ${a ? `<p class="stv ${a === q.c ? 'ok' : 'ng'}" role="status">${a === q.c ? '正解！' : `不正解。答えは ${q.c}`}</p>${go('next', n < ses.n ? '次の問題' : '結果を見る')}${explain(q)}` : ''}`;
    }
    function begin(list) {
      const review = !!list;
      ses = { review, list, n: review ? list.length : 10, i: 0, ans: null, rec: newRec(review ? 'review' : conf.m, conf.lv), q: null, t: 0 };
      ses.next = () => { const w = review && list[ses.i]; ses.q = w ? build(w.m, +w.lv || 0, w.q) : make(conf.m, conf.lv); ses.ans = null; ses.t = Date.now(); };
      ses.next(); show('quiz');
    }
    const usable = l => l.filter(i => { try { return build(i.m, 0, i.q).c === i.c; } catch { return false; } });
    const review = () => { const l = usable(missed()); if (l.length) begin(shuffle(l).slice(0, 10)); else show('setup'); };
    const qText = i => { const [d, t, f, n] = i.k || []; return `${d ? '親' : '子'}・${t ? 'ツモ' : 'ロン'}・${i.m === 'han' || (i.m !== 'fu' && n >= 5) ? '' : f + '符'}${i.m === 'fu' ? '' : n + '翻'}`; };
    function result() {
      const l = ses.rec.items, ok = l.filter(i => i.ok).length, bad = l.filter(i => !i.ok), sec = l.reduce((s, i) => s + i.s, 0) / l.length;
      return `<h2>${ses.review ? '復習' : `${MODES[conf.m][0]}（${LEVELS[conf.lv]}）`}の結果</h2><div class="big"><div><b>${ok}/${l.length}</b><span>正解</span></div><div><b>${rate(l)}%</b><span>正解率</span></div><div><b>${sec.toFixed(0)}秒</b><span>1問の平均</span></div></div>
        ${bad.length ? `<h3>間違えた問題</h3><ol class="stb">${bad.map(i => `<li><span>${MODES[i.m][0]}　${qText(i)}</span><s>${esc(i.a)}</s><b>${esc(i.c)}</b></li>`).join('')}</ol>` : '<p class="stk"><b>全問正解です。</b></p>'}
        ${ses.review ? '' : go('begin', 'もう10問解く')}${missed().length ? go('review', '間違えた問題を復習する', 1) : ''}<div class="two">${go('go:hist', '学習履歴', 1)}${go('go:hub', '学ぶのメニュー', 1)}</div>`;
    }

    // ---- 学習履歴 ----
    function hist() {
      const l = items(), where = `<p class="note">${DB.state === 'synced' ? 'あなただけが見られる場所に保存しています。ほかの端末でも見られます。' : 'この端末のブラウザに保存しています。'}</p>`;
      if (!l.length) return head('学習履歴') + `<p class="none">まだ記録がありません。点数計算問題を解くと、正解率と間違えた問題がここに残ります。</p>${go('go:setup', '問題を解く')}${where}`;
      const w = missed().length, days = Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 13 + i); const x = l.filter(j => dayKey(j.at) === dayKey(d)); return { d, n: x.length, ok: x.filter(j => j.ok).length }; }), top = Math.max(10, ...days.map(d => d.n));
      const bar = (t, x) => `<span>${t}</span><div><i style="width:${rate(x)}%"></i></div><b>${x.length ? `${rate(x)}%（${x.length}問）` : '–'}</b>`;
      const g = [['親の点数', i => i.m !== 'fu' && i.m !== 'han' && i.k[0]], ['子の点数', i => i.m !== 'fu' && i.m !== 'han' && !i.k[0]], ['ロンの点数', i => i.m !== 'fu' && i.m !== 'han' && !i.k[1]], ['ツモの点数', i => i.m !== 'fu' && i.m !== 'han' && i.k[1]], ['25符以下', i => i.m !== 'han' && i.k[2] <= 25 && i.k[3] < 5], ['30・40符', i => i.m !== 'han' && i.k[2] > 25 && i.k[2] <= 40 && i.k[3] < 5], ['50符以上', i => i.m !== 'han' && i.k[2] > 40 && i.k[3] < 5], ['満貫以上', i => (i.m === 'score' || i.m === 'table') && i.k[3] >= 5]]
        .map(([t, f]) => [t, l.filter(i => Array.isArray(i.k) && f(i))]).filter(x => x[1].length >= 3).sort((a, b) => rate(a[1]) - rate(b[1])).slice(0, 4);
      return head('学習履歴') + `<div class="big"><div><b>${l.length}</b><span>解いた問題</span></div><div><b>${rate(l)}%</b><span>正解率</span></div><div><b>${streak()}日</b><span>連続学習</span></div></div>
        ${w ? go('review', `間違えたままの問題を復習する（${w}問）`) : ''}
        <h3>この14日間に解いた数</h3><div class="stday">${days.map((d, i) => `<div title="${d.n}問中${d.ok}問正解"><small>${d.n || ''}</small><u style="height:${100 * d.n / top}%"><i style="height:${d.n ? 100 * d.ok / d.n : 0}%"></i></u><span>${i === 0 || d.d.getDate() === 1 ? `<em>${d.d.getMonth() + 1}/</em>` : ''}${d.d.getDate()}</span></div>`).join('')}</div><p class="note">濃い色が正解した数です。</p>
        <h3>種類ごとの正解率</h3><div class="bars">${Object.keys(MODES).map(k => bar(MODES[k][0], l.filter(i => i.m === k))).join('')}</div>
        ${g.length ? `<h3>正解率が低い分野</h3><div class="bars">${g.map(x => bar(x[0], x[1])).join('')}</div>` : ''}
        <h3>最近の学習</h3><ol class="stb rec">${DB.list.filter(r => r.items.length).slice(-15).reverse().map(r => { const d = new Date(r.at), z = n => String(n).padStart(2, '0'); return `<li><span>${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${z(d.getMinutes())}　${r.mode === 'review' ? '復習' : `${MODES[r.mode] ? MODES[r.mode][0] : ''}・${LEVELS[r.lv] || ''}`}</span><b>${r.items.filter(i => i.ok).length}/${r.items.length}問</b></li>`; }).join('')}</ol>${where}`;
    }

    TUTOR.open({ tile, meld, snd, play: ui.play, saved: ui.saved });
    const VIEWS = { hub, tutor: TUTOR.html, rules, calc, setup, quiz, result, hist };
    function paint(top) { const b = $('study'); if (!b) return; b.innerHTML = VIEWS[view](); if (top) $('modal').scrollTop = 0; }
    function show(v) { if (v === 'tutor') TUTOR.open({ tile, meld, snd, play: ui.play, saved: ui.saved }); view = v; tab = 0; paint(true); if (v === 'hist') DB.pull(); }
    const p = ui.modal('<div id="study"></div>', 'study');
    DB.onChange = () => { if (view === 'hist' || view === 'hub') paint(); };
    paint(true);
    $('study').addEventListener('click', e => {
      const u = e.target.closest('[data-u]');
      if (u) {
        if (u.disabled) return;
        const a = u.dataset.u, r = TUTOR.click(a); if (r === undefined) return;
        paint(r === 'top');
        const f = $('study').querySelector(r === 'msg' ? '[data-u=next],[data-go=tryout]' : r === 'top' ? '.go,.tuh button,.stans button' : `[data-u="${a}"]`) || $('study').querySelector(`[data-u="${a}"]`);
        if (f) f.focus({ preventScroll: true });
        if (r === 'msg') $('tuMsg').scrollIntoView({ block: 'nearest' });
        return;
      }
      const b = e.target.closest('[data-s]'); if (!b || b.disabled) return;
      const [c, v] = b.dataset.s.split(':'); 
      if (c === 'ans') {
        if (ses.ans) return;
        const q = ses.q, a = q.choices[+v], ok = a === q.c; ses.ans = a; snd(ok ? 'dora' : 'click');
        ses.rec.items.push({ m: q.m, lv: q.lv, q: q.q, a, c: q.c, ok, s: Math.min(600, Math.round((Date.now() - ses.t) / 1000)), k: q.k });
        DB.save(ses.rec); paint(); $('study').querySelector('.stv').scrollIntoView({ block: 'nearest' }); $('study').querySelector('[data-s=next]').focus({ preventScroll: true }); return;
      }
      snd('click');
      if (c === 'go') show(v);
      else if (c === 'tab') { tab = +v; paint(true); }
      else if (c === 'dl') { dealer = +v; paint(); }
      else if (c === 'mode' || c === 'lv') { if (c === 'mode') conf.m = v; else conf.lv = +v; try { localStorage.setItem('kemono-studycfg', JSON.stringify(conf)); } catch { } paint(); }
      else if (c === 'begin') begin();
      else if (c === 'review') review();
      else if (c === 'next') { if (++ses.i < ses.n) { ses.next(); paint(true); } else show('result'); }
    });
    return p.then(r => { DB.onChange = () => { }; return r; });
  }
  return { open, connect: DB.connect, reload: DB.reload, _t: { make, build, fuRows, YAKU, exHand, payOf, evalQ, unpack, missed, DB } };
})();
