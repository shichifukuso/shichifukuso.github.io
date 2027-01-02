// 古い Safari(15〜16)は、外側がただの { } だと中の変数を見失うことがあるため、関数で包む
(() => {
  const $ = id => document.getElementById(id), sleep = ms => new Promise(r => setTimeout(r, ms));
  const store = { get(k) { try { return JSON.parse(localStorage.getItem('kemono-' + k)); } catch { return null; } }, set(k, v) { try { v === null ? localStorage.removeItem('kemono-' + k) : localStorage.setItem('kemono-' + k, JSON.stringify(v)); } catch { } } };
  const cfg = Object.assign({ rounds: '4', level: '1', timer: '0', speed: '1', sound: '1', fx: '1', adv: '0', skTable: 'tavern', skBack: 'crest', skFace: 'ivory', skArt: 'photo', skDim: '1', tint: '1', rpOpen: '1', yomi: '0', yomiOff: '', rest: '0', me: 'hero', foes: 'mage,warrior,dragon', bgm: 'auto', bgmv: '1', voice: '1', ver: 2 }, migrate(store.get('cfg')));
  // 以前の初期の卓と牌の背のままなら、新しい初期値にそろえる(選んだ着せ替えはそのまま)
  function migrate(c) { if (c && !c.ver) { if (c.skTable === 'teal') delete c.skTable; if (c.skBack === 'orange') delete c.skBack; c.ver = 2; } return c; }
  const castCfg = () => [cfg.me, ...cfg.foes.split(',')];
  { const c = castCfg(); if (c.length !== 4 || new Set(c).size !== 4 || c.some(k => !CAST.list[k])) { cfg.me = 'hero'; cfg.foes = 'mage,warrior,dragon'; } }
  CAST.set(castCfg());
  document.body.insertAdjacentHTML('afterbegin', ART.defs());

  let g = null, wide = false, geo = null, pending = null, sel = null, riichiMode = false, lastNew = null, fly = null, drew = false, clockId = 0, bank = 20;
  const yo = { p: 0, stage: 0 }; // 読みヒント: 読む相手(0はおまかせ)と、見せる段階
  const auto = { tgWin: false, tgCall: false, tgCut: false };

  const snd = k => SOUND.play(k);
  const applyCfg = () => { SKINS.apply(cfg); SOUND.level = { 0: 0, 1: 1, 2: .4 }[cfg.sound] ?? 1; BGM.volume = { 0: 0, 1: .5, 2: .22 }[cfg.bgmv] ?? .5; VOICE.mode = cfg.voice; music(); };
  // ---- BGM ----
  // おまかせ: 最初の画面、局の進み、リーチ、学ぶ画面、牌譜の見直しに合わせて曲を変える
  let scene = 'home', woke = false;
  function tune() {
    if (cfg.bgm === 'none') return null;
    if (cfg.bgm !== 'auto') return BGM.has(cfg.bgm) ? cfg.bgm : 'tavern';
    if (scene === 'home') return 'kingdom';
    if (scene === 'study' || scene === 'review') return scene;
    if (scene === 'riichi') return 'battle';
    const r = g && g.round || 0;
    return r >= 4 ? (CAST.seat.includes('maou') ? 'throne' : 'castle') : r >= 2 ? 'meadow' : 'tavern';
  }
  function music(s) { if (s) scene = s; if (!woke) return BGM.preload(tune());
    // 作るのに数秒かかるので、リーチの曲と次の局の曲は先に用意しておく
    BGM.play(tune()).then(() => { if (cfg.bgm === "auto" && cfg.bgmv !== "0") BGM.preload(scene === "home" ? "tavern" : scene === "play" || scene === "riichi" ? "battle" : null); });
  }
  const wake = () => { SOUND.context(); if (!woke) { woke = true; music(); } };
  for (const t of ['pointerup', 'keydown']) addEventListener(t, wake, true);
  applyCfg();
  const calm = () => cfg.fx === "0" || matchMedia("(prefers-reduced-motion:reduce)").matches;

  // ---- 牌の表示 ----
  const COL = 9, ROW = 5;
  const use = t => {
    if (cfg.skArt === 'draw') return `<svg viewBox="0 0 60 80" aria-hidden="true"><use href="#f${t >> 2}${MJ.isRed(t) ? 'r' : ''}"/></svg>`;
    const n = MJ.isRed(t) ? { 4: 34, 13: 35, 22: 36 }[t >> 2] : t >> 2; // tiles.png: 0-33 が各牌、34-36 が赤五
    return `<b class="im" style="background-position:${n % COL / (COL - 1) * 100}% ${(n / COL | 0) / (ROW - 1) * 100}%"></b>`;
  };
  const isDora = t => MJ.isRed(t) || (g && g.wall && g.doraInd.some(d => MJ.doraOf(d >> 2) === t >> 2));
  const tile = (t, cls = '') => t === null ? `<i class="t b ${cls}"></i>` : `<i class="t ${cls}" data-k="${t >> 2}">${use(t)}</i>`;
  const wideName = p => [...CAST.name(p)].reduce((n, c) => n + (c > '\u00ff' ? 2 : 1), 0) > 9 ? ' class="ln"' : ''; // 長い名前は小さくして折り返す
  const kindName = r => r === 8 ? '半荘戦' : '東風戦';
  const tname = t => (MJ.isRed(t) ? '赤' : '') + MJ.NAMES[t >> 2];
  const side = (t, t2) => `<span class="side">${tile(t)}${t2 !== undefined ? tile(t2) : ''}</span>`;
  function meld(m, p) {
    if (m.type === 'ankan') { const r = m.tiles.find(MJ.isRed), a = m.tiles.filter(t => t !== r); return `<span class="m">${tile(null)}${tile(r ?? a[0])}${tile(a[1])}${tile(null)}</span>`; }
    const rest = m.tiles.filter(t => t !== m.got && t !== m.added).sort((a, b) => a - b).map(t => tile(t)), rel = (m.from - p + 4) % 4;
    rest.splice(rel === 3 ? 0 : rel === 2 ? 1 : rest.length, 0, side(m.got, m.added));
    return `<span class="m">${rest.join('')}</span>`;
  }

  // ---- 配置 ----
  const TILT = 24 * Math.PI / 180;
  // 横長の画面: 卓を画面いっぱいに広げ、左右の手牌を外へ出し、顔をそれぞれの手牌の横に置く。入らない大きさなら null
  function broad(W, H, rv) { // rv: 右に検討の欄がある牌譜の画面
    const hw = Math.min(100, H * .092, (W - (rv ? 24 : 256)) / 14.35), bot = 12 + hw * 1.64, th = 30 * Math.PI / 180, D = 2.1;
    const off = y => { const Y = (y - 50) / 100; return Y * Math.cos(th) * D / (D - Y * Math.sin(th)); }, zoom = y => D / (D - (y - 50) / 100 * Math.sin(th));
    const S = (H - bot - 20) / (off(93.5) - off(4)), u = S / 100, cx = W / 2, cy = 12 - S * off(4), ex = rv ? Math.max(0, Math.min(30, W * .37 / u - 43)) : Math.min(30, W * .37 / u - 43);
    const proj = (x, y) => [cx + (x - 50) * u * zoom(y), cy + S * off(y)];
    const edge = y => proj(97 + ex, y)[0], dw = Math.max(22, Math.min(40, W * .019)), info = 62 + 1.36 * dw;
    // 左右の顔は、左上のドラ表示より下に置く
    let a = Math.min(124, H * .125), ye = 30; const low = () => { while (proj(50, ye)[1] < info + a / 2 + 18 && ye < 60) ye++; };
    low(); a = Math.min(a, W - edge(ye) - 24); const inn = rv && a < 54; // 卓の外に顔を置く幅がなければ、卓の上の空き場所に置く
    if (hw < 40 || !rv && (ex < 13 || a < 54) || H < 640) return null;
    wide = true;
    const app = $('app'), side = Math.min(W - a / 2 - 10, edge(ye) + a / 2 + 14), y1 = proj(50, ye)[1], me = proj(26.5, 88)[0];
    app.style.setProperty('--w', hw + 'px'); app.style.setProperty('--ex', ex); app.style.setProperty('--dw', dw + 'px');
    Object.assign($('table').style, { width: S + 'px', height: S + 'px', left: cx - S / 2 + 'px', top: cy - S / 2 + 'px', transform: `perspective(${S * D}px) rotateX(30deg)` });
    $('table').style.setProperty('--u', u);
    if (inn) a = S * .09;
    const pts = inn ? [proj(28.2, 77.5), proj(77.5, 72.4), proj(71.8, 22.5), proj(22.5, 27.4)] : [[me, H - bot - a / 2 - 20], [side, y1], [proj(88, 8)[0] + a / 2 + 6, a / 2 + 20], [W - side, y1]];
    if (rv && !inn) { // 幅が狭いので、対面の顔は右上の角、下家の顔はその下に置き、下家の手牌に重ねない
      let y = ye; while (proj(50, y)[1] < a * 1.5 + 54 && y < 60) y++;
      pts[1] = [Math.min(W - a / 2 - 10, edge(y) + a / 2 + 14), proj(50, y)[1]]; pts[2] = [W - a / 2 - 10, a / 2 + 12];
    }
    $('people').className = inn ? 'in' : ''; $('dock').style.left = inn ? '12px' : me + a / 2 + 14 + 'px';
    return { a, pts, ex, tab: { S, cx, cy, D, th }, foot: { x: 50, y: 50 + 100 * D * Math.sin(th), z: 100 * D * Math.cos(th) }, say: [proj(50, 80), proj(80, 50), proj(50, 20), proj(20, 50)] };
  }
  // 牌譜の画面が広いときは、右に検討の欄を置く。幅は 1/4〜1/3 で、手牌が元の大きさで入る範囲でいちばん広くする
  function panel() {
    const on = !!rp && innerWidth >= 1000, box = $('study');
    if (on) { const W = innerWidth, H = innerHeight - 60, hw = Math.min(100, H * .092, (W - 256) / 14.35); document.body.style.setProperty('--pw', Math.round(Math.max(W / 4, Math.min(W / 3, W - hw * 14.35 - 24))) + 'px'); }
    if (on === !box.hidden) return on;
    box.hidden = !on; document.body.classList.toggle('wide', on);
    if (on) { $('studyTop').append($('toggles'), $('cdBtn'), $('menuBtn')); $('studyBody').prepend($('adv'), $('yomi')); }
    else { $('side').prepend($('yomi')); $('side').append($('adv')); $('app').append($('toggles')); $('top').append($('menuBtn'), $('cdBtn')); }
    return on;
  }
  function layout() {
    const rv = panel(), W = $('app').clientWidth, H = $('app').clientHeight;
    const big = broad(W, H, rv); $('app').classList.toggle('broad', !!big);
    if (big) { geo = big; if (g && g.ps) render(); return; }
    $('app').style.setProperty('--ex', 0);
    wide = W > H * 1.2;
    const hw = Math.min(58, (W - 16) / 14.35, H * .078), bot = 62 + hw * 1.62;
    // 左上のドラ表示が卓の角にかかる幅では、卓を少し下げる
    const topH = !wide ? 62 : W / 2 - (H - 14 - bot) * .485 < 310 ? 46 : 14;
    const S = Math.min(W / 1.17, (H - topH - bot) / .97), cx = W / 2, cy = topH + (H - topH - bot) / 2 - S * .03, P = S * 2.4;
    $('app').style.setProperty('--w', hw + 'px');
    Object.assign($('table').style, { width: S + 'px', height: S + 'px', left: cx - S / 2 + 'px', top: cy - S / 2 + 'px', transform: `perspective(${P}px) rotateX(24deg)` });
    $('table').style.setProperty('--u', S / 100);
    const proj = (x, y) => { const X = (x - 50) / 100 * S, Y = (y - 50) / 100 * S, k = P / (P - Y * Math.sin(TILT)); return [cx + X * k, cy + Y * Math.cos(TILT) * k]; };
    // 顔は自分の席のそばに置く。横に余裕があれば卓の外(右・左は卓の中央の高さ、向かいは卓の右上、自分は左下)、なければ卓の上の空き場所
    const mid = proj(50, 50)[1], a1 = Math.min(116, (W - S * 1.16) / 2 - 20, (mid - 100) / 1.5), out = wide && a1 >= 36, a = out ? a1 : S * .09;
    const R = y => proj(102.8, y)[0] + a / 2 + 12, right = x => Math.min(W - a / 2 - 8, x), y0 = Math.min(H - bot - a * .5 - 26, Math.max(mid + a + 34, H - bot - a * 1.35));
    const pts = out
      ? [[W - right(R(88)), y0], [right(R(50)), mid], [right(R(8)), 73 + a / 2], [W - right(R(50)), mid]]
      : [proj(28.2, 77.5), proj(77.5, 72.4), proj(71.8, 22.5), proj(22.5, 27.4)];
    $('people').className = out ? '' : 'in';
    // 待ち牌やアドバイスの枠が自分の顔を隠さないようにする
    $('dock').style.left = out ? Math.max(12, W / 2 - 400, pts[0][0] + a / 2 + 12) + 'px' : '';
    geo = { a, pts, ex: 0, tab: { S, cx, cy, D: 2.4, th: TILT }, foot: { x: 50, y: 50 + 240 * Math.sin(TILT), z: 240 * Math.cos(TILT) }, say: [proj(50, 80), proj(80, 50), proj(50, 20), proj(20, 50)] };
    if (g && g.ps) render();
  }

  // ---- 立体の牌 ----
  function art3(t, x, y, w, h) {
    const n = MJ.isRed(t) ? { 4: 34, 13: 35, 22: 36 }[t >> 2] : t >> 2, i = cfg.skArt === 'draw' ? .04 : .05, at = `x="${(x + w * i).toFixed(2)}" y="${(y + h * i).toFixed(2)}" width="${(w * (1 - i * 2)).toFixed(2)}" height="${(h * (1 - i * 2)).toFixed(2)}"`;
    if (cfg.skArt === 'draw') return `<svg ${at} viewBox="0 0 60 80"><use href="#f${t >> 2}${MJ.isRed(t) ? 'r' : ''}"/></svg>`;
    return `<svg ${at} viewBox="${n % COL * 66} ${(n / COL | 0) * 90} 66 90" preserveAspectRatio="none"><image href="tiles.png" width="594" height="450"/></svg>`;
  }
  // 捨て牌の置き方のばらつき(0〜1)。牌と局で決まるので、描き直しても動かない
  const wob = (t, n) => { const v = Math.sin((t + 1) * 12.9898 + n * 78.233 + (g.round * 7 + g.honba) * 37.719) * 43758.5453; return v - Math.floor(v); };
  // 打牌の出どころ。ツモ切りは手牌の右端、手出しは右端以外のどこか(相手の本当の位置は明かさない)。自分は実際に切った牌の位置
  function takeOff({ p, t }) {
    const q = g.ps[p], r = q.river[q.river.length - 1], n = q.hand.length + 1, own = r && r.tsumogiri;
    $('app').style.setProperty('--tt', cfg.speed === '1' ? '.32s' : '.13s');
    fly = { p, t, own, sep: drew, n, gap: own ? n - 1 : Math.random() * (n - 1) | 0, at: null };
    const e = p ? null : document.querySelector(`#hand [data-t="${t}"]`);
    if (e) {
      const b = e.getBoundingClientRect(), o = $('app').getBoundingClientRect(), { S, cx, cy, D, th } = geo.tab;
      const x = (b.left + b.width / 2 - o.left - cx) / S, y = (b.top + b.height / 2 - o.top - cy) / S, Y = y * D / (D * Math.cos(th) + y * Math.sin(th));
      fly.at = [50 + 100 * x * (D - Y * Math.sin(th)) / D, 50 + 100 * Y];
    }
  }
  // 手牌の i 番目の左端(席から見た位置)
  const slot = (i, n, sep, x0, w) => x0 + i * w + (sep && i === n - 1 ? 1 : 0);
  function seats3(open) {
    const L = [], pic = SKINS.motif(cfg.skBack), motif = (x, y, w, h) => pic ? `<image href="${pic}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="${w === h ? 'none' : 'xMidYMid slice'}"/>` : '';
    g.ps.forEach((q, p) => {
      // 捨て牌
      const shown = q.river.filter(r => !r.called), end = shown[shown.length - 1], W = 4.75; let n = 0, row = 0, x = 35.5, turnIt = false;
      for (const r of q.river) {
        if (r.riichi) turnIt = true;
        if (r.called) continue;
        const k = Math.min(2, n / 6 | 0); if (k !== row) { row = k; x = 35.5; }
        const cur = g.last && g.last.p === p && r === end, bottom = (p ? 72.4 : 73.2) + row * 7 + (wob(r.t, 1) - .5) * .42;
        x += .04 + wob(r.t, 2) ** 2 * .62; // たいていは狭く、ときどき広く空く
        L.push({ kind: 'river', p, t: r.t, w: W, x, y: bottom - (turnIt ? W : W * 1.36), side: turnIt, cut: r.tsumogiri && cfg.tint === '1', last: cur, isNew: cur && lastNew === r.t });
        x += turnIt ? W * 1.36 : W; turnIt = false; n++;
      }
      // 相手の手牌。伏せているときは立て、見せるときは寝かせる
      if (p) {
        const w = 4, show = open.includes(p), side = p !== 2, y = side ? 91 + geo.ex : 88.4; let hx = !side ? 14 : geo.ex ? 21 : 16.5;
        const put = t => { L.push(show ? { kind: 'cpuhand', p, t, w, x: hx, y: y - (side ? 1 : 0) } : { kind: 'cpuhand', p, t: null, w, x: hx, y, up: true, d: 2.9 }); hx += w + .1; };
        const now = fly && lastNew !== null && fly.p === p && !show;
        if (now) { const [a, b, c, d] = SOLID.turn(p, slot(fly.gap, fly.n, fly.sep, hx, w + .1), y, w, 2.9); fly.at = [(a + c) / 2, (b + d) / 2]; }
        if (fly && fly.idx >= 0 && lastNew !== null && fly.p === p && show) { const [a, b, c, d] = SOLID.turn(p, slot(fly.idx, fly.n, fly.sep, hx, w + .04), y, w, w * 1.36); fly.at = [(a + c) / 2, (b + d) / 2]; }
        if (now && !fly.own) { // 手出しの瞬間は、抜いた所が空き、ツモ牌はまだ右端にある
          const x0 = hx; for (let i = 0; i < fly.n; i++) if (i !== fly.gap) { hx = slot(i, fly.n, fly.sep, x0, w + .1); put(null); }
        } else { q.hand.forEach(put); if (q.draw !== null) { hx += 1; put(q.draw); } }
      }
      // 鳴いた牌。右端から並べる
      const w = p ? 3.9 : 4.4, H = w * 1.36, bottom = p === 0 ? 93.6 : p === 2 ? 93.4 : 96 + geo.ex; let right = p === 1 ? 93.5 : 97.5;
      for (const m of q.melds) {
        let ts;
        if (m.type === 'ankan') { const r = m.tiles.find(MJ.isRed), a = m.tiles.filter(t => t !== r); ts = [null, r ?? a[0], a[1], null].map(t => ({ t })); }
        else {
          ts = m.tiles.filter(t => t !== m.got && t !== m.added).sort((a, b) => a - b).map(t => ({ t }));
          const rel = (m.from - p + 4) % 4; ts.splice(rel === 3 ? 0 : rel === 2 ? 1 : ts.length, 0, { t: m.got, side: true, add: m.added });
        }
        let mx = right - ts.reduce((s, o) => s + (o.side ? H : w) + .04, 0); right = mx - .9;
        for (const o of ts) {
          L.push({ kind: 'melds', p, t: o.t, w, x: mx, y: bottom - (o.side ? w : H), side: o.side });
          if (o.add !== undefined) L.push({ kind: 'melds', p, t: o.add, w, x: mx, y: bottom - w * 2 - .04, side: true });
          mx += (o.side ? H : w) + .04;
        }
      }
    });
    return g.ps.map((q, p) => q.riichi ? `<div class="seat s${p}"><div class="bar"></div></div>` : '').join('') + SOLID.draw(L, geo.foot, art3, motif, lastNew !== null && fly && fly.at);
  }

  // ---- 描画 ----
  function render(opt = {}) {
    if (!g || !g.ps) return;
    // 読みヒントの間は、答え合わせをするまで相手の手牌を伏せる
    const open = opt.open || (!rp ? [] : cfg.yomi === '1' ? yo.stage > 1 ? [yo.p || YOMI.focus(g)] : [] : cfg.rpOpen === '1' ? [1, 2, 3] : []);
    $('info').innerHTML = `<span>ドラ</span><span class="d">${[0, 1, 2, 3, 4].map(i => tile(i < g.doraN ? g.doraInd[i] : null)).join('')}</span><span class="kd">${kindName(g.rounds)}</span><span>${g.honba}本場</span><span>供託 ${g.sticks}</span>`;
    $('cdBtn').hidden = !COND.isLast(g) || (rp && rp.steps[rp.k] && rp.steps[rp.k].type === 'result') || g.turn < 0;
    const deep = cfg.skDim === '1'; $('app').classList.toggle('deep', deep);
    $('seats').innerHTML = deep ? seats3(open) : g.ps.map((q, p) => {
      const rows = [[], [], []]; let n = 0, sideNext = false;
      const shown = q.river.filter(r => !r.called), end = shown[shown.length - 1];
      for (const r of q.river) {
        if (r.riichi) sideNext = true;
        if (r.called) continue;
        const cur = g.last && g.last.p === p && r === end, tint = r.tsumogiri && cfg.tint === '1' ? 'cut ' : '', c = tint + (cur ? 'last ' : '') + (cur && lastNew === r.t ? 'new' : '');
        rows[Math.min(2, n / 6 | 0)].push(sideNext ? `<span class="side ${cur ? 'last' : ''}">${tile(r.t, tint)}</span>` : tile(r.t, c));
        sideNext = false; n++;
      }
      const show = open.includes(p), hand = p ? `<div class="cpuhand">${q.hand.map(t => tile(show ? t : null)).join('')}${q.draw !== null ? tile(show ? q.draw : null, 'd') : ''}</div>` : '';
      return `<div class="seat s${p}">${q.riichi ? '<div class="bar"></div>' : ''}<div class="river" style="--fx:${fly && lastNew !== null && fly.p === p ? ((p || !fly.at ? slot(fly.gap, fly.n, fly.sep, 14, 3.7) : fly.at[0] - 2.4) - 35.5 - Math.min(5, rows[Math.min(2, (n - 1) / 6 | 0)].length - 1) * 4.83).toFixed(1) : 0}em">${rows.map(r => `<div>${r.join('')}</div>`).join('')}</div>${hand}<div class="melds">${q.melds.map(m => meld(m, p)).join('')}</div></div>`;
    }).join('');
    $('core').innerHTML = `<div class="c"><small>${kindName(g.rounds)}</small><b>${g.roundName}</b><span>残り ${g.left}</span></div>` + g.ps.map((q, p) =>
      `<div class="p s${p} ${g.turn === p ? 'on' : ''} ${g.dealer === p ? 'dl' : ''}"><div><i>${MJ.NAMES[g.seatWind(p)]}</i><b>${g.scores[p]}</b></div></div>`).join('');
    $('people').innerHTML = g.ps.map((q, p) => `<div class="who ${g.turn === p ? 'on' : ''}" style="--rim:${CAST.of(p).rim};--a:${geo.a}px;left:${geo.pts[p][0]}px;top:${geo.pts[p][1]}px">${ART.avatar(p)}<span${wideName(p)}><i>${MJ.NAMES[g.seatWind(p)]}</i>${ART.names[p]}</span></div>`).join('');
    renderHand(); showRest();
  }
  function canCut(t) {
    if (!pending || pending.o.type !== 'self') return false;
    return riichiMode ? pending.o.riichi.includes(t) : pending.o.discards.includes(t);
  }
  function renderHand() {
    const q = g.ps[0], h = $('hand');
    h.className = pending && pending.o.type === 'self' ? '' : 'idle';
    h.innerHTML = g.tilesOf(0).map(t => `<button type="button" class="t ${t === q.draw ? 'd' : ''} ${isDora(t) && !MJ.isRed(t) ? 'dora' : ''} ${sel === t ? 'sel' : ''} ${(pending ? pending.adv : rp && rp.adv)?.act.tile === t ? 'rec' : ''}${!pending && rp && rp.steps[rp.k].did && rp.steps[rp.k].did.tile === t ? ' chose' : ''}" data-t="${t}" data-k="${t >> 2}" aria-label="${tname(t)}" aria-disabled="${!canCut(t)}">${use(t)}</button>`).join('');
    showWaits(sel); showAdvice();
  }
  // ---- 打牌アドバイス ----
  function showAdvice() {
    const box = $('adv'), a = pending ? pending.adv : rp && rp.adv, did = !pending && rp && rp.adv ? rp.steps[rp.k].did : null;
    if (!a) { box.hidden = !(pending ? pending.wait : rp && rp.wait); box.innerHTML = '<p>最後まで打ち比べています…</p>'; return; }
    const x = a.act, name = { tsumo: 'ツモ和了', ron: 'ロン和了', pass: '鳴かずに進める', pon: 'ポンする', chi: 'チーする', kan: 'カンする', kyushu: '九種九牌で流す' }[x.type];
    let head = name, why = '';
    if (x.type === 'chi' || x.type === 'pon') head = x.use.map(tname).join('') + 'で' + name;
    if (a.cands.length) {
      head = (x.type === 'riichi' ? 'リーチして' : '') + tname(x.tile) + '切り';
      const b = a.cands[0];
      why = x.look ? '最後まで何度も打ち比べて、最終ポイントがいちばん高い' : a.fold ? '相手の攻めに備えて安全な牌を優先' : b.s === 0 ? '聴牌にとる' : a.widest ? '聴牌に近づく牌がいちばん多い' : '打点や形、安全度も含めた判断';
    }
    const risk = d => d === null ? '' : d < 1 ? '<em class="r0">安全</em>' : d < 5 ? '<em class="r1">やや安全</em>' : d < 9 ? '<em class="r2">注意</em>' : '<em class="r3">危険</em>';
    box.innerHTML = `<p><b>おすすめ ${head}</b>${why ? `<span>${why}</span>` : ''}${did ? `<span class="did">実際: ${didText(did)}</span>` : ''}</p>` + (a.cands.length ? `<div class="cs">${a.cands.map(c => `<div>${tile(c.t)}<span>${c.s === 0 ? '聴牌' : c.s + '向聴'}<br>${c.kinds}種${c.uke}枚${risk(c.d)}</span></div>`).join('')}</div>` : '');
    if (did && COACH.on()) { box.insertAdjacentHTML('beforeend', '<button type="button" id="coachBtn">Claudeの解説</button>'); $('coachBtn').onclick = coachBox; }
    box.hidden = false;
  }
  // ---- Claudeの解説 ----
  async function coachBox() {
    const me = rp, s = me.steps[me.k], id = `${me.rec.id}/${me.n}/${me.k}`; if (!$('modal').hidden) return; play(false); snd('click');
    const say = (t, note = '') => { const e = $('coachBody'); if (e) e.innerHTML = t.split(/\n+/).filter(Boolean).map(x => `<p>${esc(x)}</p>`).join('') + (note ? `<p class="note">${esc(note)}</p>` : ''); };
    const WARN = 'Claudeの説明は、間違うことがあります。数字はアプリのAIが計算したものです。', p = modal(`<h2>Claudeの解説</h2><p class="note">${handName(me.rec.hands[me.n].s)} ${s.turn}巡目　実際: ${didText(s.did)}</p><div id="coachBody" role="status"><p>考えています…</p></div><button type="button" class="go" data-go="ok">閉じる</button>`);
    const old = COACH.saved(id);
    if (old) say(old, WARN); else {
      let r; try { const v = await BRAIN.grade(s.g, 0, s.ask, s.did), pat = v.loss !== null && v.loss >= 100 ? REVIEW.pattern(v.cmp, v, s.did) : null; r = await COACH.ask(id, COACH.facts(s, v, pat)); } catch { r = { error: 'この場面は説明できませんでした。' }; }
      r.text ? say(r.text, `${WARN}${Number.isFinite(r.left) ? `　今日はあと${r.left}回使えます。` : ''}`) : say(r.error);
    }
    await p;
  }
  let lesson = false;
  const advise = () => {
    const me = pending; if (!me) return;
    me.adv = null; me.wait = false;
    if (!lesson) return; // 対局中は出さない。チュートリアルの後の練習だけ出す
    if (!CPU.looks(g, 2)) { me.adv = CPU.advise(g, 0, me.o); return; }
    me.wait = true;
    BRAIN.advise(g, 0, me.o).then(a => { if (pending !== me) return; me.adv = a; me.wait = false; if (!me.sub && !riichiMode) markRec(); renderHand(); });
  };
  function markRec() {
    const o = pending.o, t = pending.adv.act.type, e = document.querySelector(`#acts [data-a="${o.type === 'call' && t === 'kan' ? 'mkan' : t}"]`);
    if (e) e.classList.add('rec');
  }
  function highlight(k) { for (const e of document.querySelectorAll('.t[data-k],.q[data-k]')) e.classList.toggle('hl', k !== null && +e.dataset.k === k); }
  // 待ち牌と残り枚数。t を切ったときの待ち(null なら現在の待ち)
  function showWaits(t) {
    const box = $('waits'), q = g.ps[0];
    let tiles = g.tilesOf(0);
    if (q.riichi) tiles = q.hand;
    else if (q.draw !== null || tiles.length % 3 === 2) { if (t === null || t === undefined) { box.hidden = true; return; } tiles = tiles.filter(x => x !== t); }
    const w = MJ.waits(MJ.countsOf(tiles), q.melds);
    if (!w.length) { box.hidden = true; return; }
    if (q.riichi) t = null;
    const un = g.unseen(0), fur = q.rfuri || (q.temp && t == null) || w.some(k => q.river.some(r => r.t >> 2 === k) || (t != null && t >> 2 === k));
    const closed = q.melds.every(m => m.type === 'ankan');
    box.innerHTML = `<span>待ち${fur ? '<br><em>フリテン</em>' : ''}</span>` + w.map(k => {
      const x = k * 4 + 1, r = MJ.evaluate({ tiles: [...tiles, x], melds: q.melds, win: x, tsumo: false, riichi: q.riichi || (riichiMode ? 1 : 0), seat: g.seatWind(0), round: g.roundWind, dora: [], ura: [] });
      return `<div>${tile(x)}${un[k]}枚${r ? '' : `<br><em>${closed ? 'ロン役なし' : '役なし'}</em>`}</div>`;
    }).join('');
    box.hidden = false;
  }
  function say(p, text, blue) {
    const e = document.createElement('div'); e.className = 'say' + (blue ? ' k' : ''); e.textContent = text;
    e.style.left = geo.say[p][0] + 'px'; e.style.top = geo.say[p][1] + 'px';
    $('fx').append(e); setTimeout(() => e.remove(), 900);
  }

  const voice = (p, type, force) => { const l = CAST.pick(CAST.seat[p], type); VOICE.say(CAST.seat[p], l, force); return l; };
  // 人物のそばの吹き出し
  function talk(p, type) {
    const l = voice(p, type), e = document.createElement('div'), [x, y] = geo.pts[p], right = x > $('app').clientWidth / 2;
    e.className = 'talk'; e.textContent = l; e.style.top = Math.max(58, y - geo.a * .5) + 'px'; e.style[right ? 'right' : 'left'] = Math.max(8, (right ? $('app').clientWidth - x : x) - geo.a * .5) + 'px';
    $('fx').append(e); setTimeout(() => e.remove(), 2600);
  }
  const quote = (p, type, force) => `<p class="quote">${ART.avatar(p)}<span><b>${ART.names[p]}</b>「${voice(p, type, force)}」</span></p>`;

  // ---- 人間の操作 ----
  function answer(a) {
    if (!pending) return;
    const p = pending; pending = null; sel = null; riichiMode = false; clearInterval(clockId);
    $('acts').innerHTML = ''; highlight(null); renderHand(); p.done(a);
  }
  const btn = (id, label, c) => `<button type="button" data-a="${id}" style="--c:${c}">${label}</button>`;
  function drawActs(sub) {
    const o = pending.o, l = [];
    if (sub) l.push(...sub.map((x, i) => `<button type="button" class="pick" data-i="${i}" aria-label="${x.tiles.map(tname).join(' ')}">${x.tiles.map(t => tile(t)).join('')}</button>`), btn('back', '戻る', '#514660'));
    else if (riichiMode) l.push(btn('back', 'やめる', '#514660'));
    else if (o.type === 'self') {
      if (o.tsumo) l.push(btn('tsumo', 'ツモ', '#d0392a'));
      if (o.riichi && o.riichi.length) l.push(btn('riichi', 'リーチ', '#c7731a'));
      if (o.kans && o.kans.length) l.push(btn('kan', 'カン', '#7b3f9c'));
      if (o.kyushu) l.push(btn('kyushu', '九種九牌', '#1f6fb0'));
    } else {
      if (o.ron) l.push(btn('ron', 'ロン', '#d0392a'));
      if (o.kan) l.push(btn('mkan', 'カン', '#7b3f9c'));
      if (o.pon.length) l.push(btn('pon', 'ポン', '#1f6fb0'));
      if (o.chi.length) l.push(btn('chi', 'チー', '#0d8080'));
      l.push(btn('pass', 'スキップ', '#514660'));
    }
    $('acts').innerHTML = `<span class="clock" ${cfg.timer === '1' ? '' : 'hidden'}></span>` + l.join('');
    pending.sub = sub;
    if (pending.adv && !sub && !riichiMode) markRec();
  }
  function startClock() {
    clearInterval(clockId);
    if (cfg.timer !== '1') return;
    let base = 5; const me = pending;
    const paint = () => { const c = document.querySelector('#acts .clock'); if (c) c.textContent = base > 0 ? `${base}+${bank}` : bank; };
    paint();
    clockId = setInterval(() => {
      if (pending !== me) return clearInterval(clockId);
      if (!$('modal').hidden) return;
      if (base > 0) base--; else bank--;
      if (base <= 0 && bank <= 5) snd('hurry');
      paint();
      if (base <= 0 && bank <= 0) timeout();
    }, 1000);
  }
  function timeout() {
    const o = pending.o;
    if (o.type === 'call') return answer({ type: 'pass' });
    const d = g.ps[0].draw;
    answer({ type: 'discard', tile: o.discards.includes(d) ? d : o.discards[o.discards.length - 1] });
  }
  async function human(o) {
    const q = g.ps[0];
    if (o.type === 'call') {
      if (o.ron && auto.tgWin) return { type: 'ron' };
      if (auto.tgCall) o = { ...o, pon: [], chi: [], kan: false };
      if (!o.ron && !o.pon.length && !o.chi.length && !o.kan) return { type: 'pass' };
      highlight(o.tile >> 2);
    } else {
      if (o.tsumo && auto.tgWin) return { type: 'tsumo' };
      if (!o.tsumo && ((q.riichi && !o.kans.length) || (auto.tgCut && q.draw !== null))) { await sleep(450); return { type: 'discard', tile: q.draw }; }
    }
    return new Promise(done => {
      pending = { o, done, at: performance.now() }; advise();
      drawActs(); renderHand(); startClock();
      if (o.type === 'call') highlight(o.tile >> 2);
      if (o.type === 'call' || o.tsumo || (o.riichi && o.riichi.length)) snd('ask');
    });
  }
  function cut(t) {
    if (!canCut(t)) return;
    answer({ type: riichiMode ? 'riichi' : 'discard', tile: t });
  }
  $('acts').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !pending) return;
    const o = pending.o;
    if (b.dataset.i) return answer(pending.sub[+b.dataset.i].act);
    const a = b.dataset.a;
    const choose = l => l.length === 1 ? answer(l[0].act) : drawActs(l);
    if (a === 'back') { riichiMode = false; sel = null; drawActs(); renderHand(); }
    else if (a === 'riichi') { riichiMode = true; sel = null; drawActs(); renderHand(); }
    else if (a === 'kan') choose(o.kans.map(k => ({ tiles: [0, 1, 2, 3].map(i => k.kind * 4 + i), act: { type: 'kan', kind: k.kind } })));
    else if (a === 'mkan') answer({ type: 'kan' });
    else if (a === 'pon' || a === 'chi') choose(o[a].map(u => ({ tiles: u, act: { type: a, use: u } })));
    else answer({ type: a });
  });
  let ptr = 'mouse';
  $('hand').addEventListener('pointerdown', e => { ptr = e.pointerType; });
  $('hand').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const t = +b.dataset.t;
    // タッチは1回目で選択、2回目で打牌
    if (ptr !== 'mouse' && e.detail !== 0 && sel !== t) { sel = t; renderHand(); highlight(t >> 2); return; }
    cut(t);
  });
  $('hand').addEventListener('pointerover', e => { if (e.pointerType !== 'mouse') return; const b = e.target.closest('button'); if (b) { highlight(+b.dataset.k); showWaits(+b.dataset.t); } });
  $('hand').addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && g) { highlight(pending && pending.o.type === 'call' ? pending.o.tile >> 2 : null); showWaits(sel); } });
  // 右クリック: 鳴き・ロンの確認はスキップ、自分の番はツモ切り、牌選びやリーチ選択中は1つ戻る。タッチの長押しでは動かさない
  let downType = 'mouse';
  addEventListener('pointerdown', e => { downType = e.pointerType; }, true);
  // iPad で牌を続けて2回押したときに、画面が拡大されないようにする(2本指での拡大は使える)
  addEventListener('dblclick', e => { if (!/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) e.preventDefault(); }, { passive: false });
  $('app').addEventListener('contextmenu', e => {
    e.preventDefault();
    if (downType !== 'mouse' || !pending || !$('modal').hidden) return;
    if (pending.sub || riichiMode) { riichiMode = false; sel = null; drawActs(); renderHand(); if (pending.o.type === 'call') highlight(pending.o.tile >> 2); }
    // 出た直後の押し間違いを防ぐため、少しだけ待つ
    else if (performance.now() - pending.at <= 300) return;
    else if (pending.o.type === 'call') { snd('click'); answer({ type: 'pass' }); }
    // 自分の番はツモ切り。ツモ和了できるときは、和了を捨てないよう何もしない
    else if (!pending.o.tsumo && g.ps[0].draw !== null) cut(g.ps[0].draw);
  });
  addEventListener('keydown', e => {
    if (!$('modal').hidden || !pending) return;
    if (e.key === 'Escape' && pending.o.type === 'call') answer({ type: 'pass' });
  });
  for (const id in auto) $(id).onclick = () => {
    auto[id] = !auto[id]; $(id).setAttribute('aria-pressed', auto[id]);
    if (pending && id === 'tgCut' && auto.tgCut && pending.o.type === 'self' && !pending.o.tsumo && g.ps[0].draw !== null) timeout();
    else if (pending && id === 'tgCall' && auto.tgCall && pending.o.type === 'call' && !pending.o.ron) answer({ type: 'pass' });
    else if (pending && id === 'tgWin' && auto.tgWin) { if (pending.o.ron) answer({ type: 'ron' }); else if (pending.o.tsumo) answer({ type: 'tsumo' }); }
  };

  $('tgAdv').setAttribute('aria-pressed', cfg.adv === '1');
  $('tgAdv').onclick = () => {
    cfg.adv = cfg.adv === '1' ? '0' : '1'; store.set('cfg', cfg); $('tgAdv').setAttribute('aria-pressed', cfg.adv === '1');
    if (rp) goStep(rp.k);
  };
  // 捨て牌の色分け(ツモ切りを薄いグレーにする)
  $('tgTint').setAttribute('aria-pressed', cfg.tint === '1');
  $('tgTint').onclick = () => { cfg.tint = cfg.tint === '1' ? '0' : '1'; store.set('cfg', cfg); $('tgTint').setAttribute('aria-pressed', cfg.tint === '1'); render(); };
  $('toggles').addEventListener('click', () => snd('click'));

  // ---- 演出 ----
  // 段階 1:ふつう 2:満貫 3:跳満以上 4:役満
  function cutin(p, text, grade, ms, line = '') {
    if (calm()) { say(p, text); return; }
    const e = document.createElement('div'); e.className = `cutin g${grade}`; e.style.setProperty('--ms', ms + 'ms');
    const petals = grade < 2 ? 0 : grade * 14;
    e.innerHTML = `<div class="band"><div class="rays"></div></div><div class="pic">${ART.avatar(p, false)}</div><div class="txt">${text}<small>${ART.names[p]}${line ? `「${line}」` : ''}</small>${grade >= 3 ? '<small class="crit">会心の一局!</small>' : ''}</div>` +
      Array.from({ length: petals }, () => `<i style="left:${Math.random() * 100}%;--x:${(Math.random() * 30 - 15).toFixed(1)}vw;--r:${Math.random() * 720 | 0}deg;animation-delay:${Math.random() * ms * .45 | 0}ms;background:${['#ffe9a8', '#f6d58a', '#fff8ec', '#9fe0e8'][Math.random() * 4 | 0]}"></i>`).join('');
    $('app').append(e); setTimeout(() => e.remove(), ms + 100);
    if (grade >= 3) { $('stage').classList.add('shake'); setTimeout(() => $('stage').classList.remove('shake'), 600); }
  }
  // 和了画面: 役を1つずつ出し、点数を数え上げる
  function reveal(r, gain) {
    const el = $('gain'), n = r.yaku.length, step = r.ym ? 420 : 200;
    if (calm() || !el) return;
    const live = f => () => { if (el.isConnected && !$('modal').hidden) f(); };
    for (let i = 0; i < n; i++) setTimeout(live(() => snd('yaku')), 150 + i * step);
    el.textContent = '0点';
    const t0 = 150 + n * step;
    for (let i = 1; i <= 16; i++) setTimeout(live(() => { el.textContent = (i === 16 ? gain : Math.round(gain * i / 1600) * 100) + '点'; if (i % 2) snd('count'); }), t0 + i * 32);
    if (r.limit) setTimeout(live(() => snd('stamp')), t0 + 620);
  }

  // ---- ダイアログ ----
  function modal(html, cls = '') {
    $('modal').innerHTML = `<div class="box ${cls}" role="dialog" aria-modal="true">${html}</div>`;
    $('modal').hidden = false; $('modal').scrollTop = 0;
    return new Promise(r => { $('modal').onclick = e => { const b = e.target.closest('[data-go]'); if (b) { $('modal').hidden = true; $('modal').onclick = null; r(b.dataset.go); } }; });
  }
  const radio = (name, label, l) => `<fieldset><legend>${label}</legend>${l.map(([v, t]) => `<label><input type="radio" id="${name}-${v}" name="${name}" value="${v}" ${cfg[name] === v ? 'checked' : ''}><span>${t}</span></label>`).join('')}</fieldset>`;
  $('modal').addEventListener('change', e => { if (e.target.name in cfg) { cfg[e.target.name] = e.target.value; store.set('cfg', cfg); applyCfg(); snd('tile'); } });
  const signed = n => n > 0 ? '+' + n : String(n), cls = n => n > 0 ? 'up' : n < 0 ? 'dn' : '';

  async function winBox(w) {
    const r = w.r, d = w.p === g.dealer, hand = w.hand.filter(t => t !== w.tile).sort((a, b) => a - b);
    const pay = w.tsumo && !(g.ps[w.p].pao && r.ym) ? (d ? `${r.pay.child}オール` : `${r.pay.child}・${r.pay.parent}`) : '';
    const inds = l => [0, 1, 2, 3, 4].map(i => tile(l && i < l.length ? l[i] : null)).join('');
    const step = r.ym ? 420 : 200, end = 150 + r.yaku.length * step + 600;
    const shown = modal(`<div class="win ${calm() ? '' : 'rev'}"><h2 style="grid-column:1/-1;margin:0">${ART.names[w.p]} ${w.tsumo ? 'ツモ' : 'ロン'}</h2>
      <div class="hd"><span>${hand.map(t => tile(t)).join('')}</span>${w.melds.map(m => meld(m, w.p)).join('')}<span>${tile(w.tile, 'w')}</span></div>
      <div class="ds"><div><b>ドラ</b>${inds(w.dora)}</div>${w.ura ? `<div><b>裏ドラ</b>${inds(w.ura)}</div>` : ''}</div>
      <div class="av">${ART.avatar(w.p)}</div>
      <div><ul class="yk">${r.yaku.map((y, i) => `<li style="animation-delay:${150 + i * step}ms"><span>${y[0]}</span><b>${r.ym ? (y[1] > 1 ? 'ダブル役満' : '役満') : y[1] + '翻'}</b></li>`).join('')}</ul>
      <div class="pts">${r.ym ? '' : `<span>${r.fu}符 ${r.han}翻</span>`}<strong id="gain">${w.gain}点</strong>${r.limit ? `<em class="lim" style="animation-delay:${end}ms">${r.limit}</em>` : ''}${pay ? `<span>${pay}</span>` : ''}${g.honba ? `<span>${g.honba}本場</span>` : ''}</div></div></div>
      <button type="button" class="go" data-go="ok">確認</button>`);
    reveal(r, w.gain);
    await shown;
  }
  function rankList(order, row) { return `<ol class="rank">${order.map((p, i) => `<li class="${p ? '' : 'me'}"><i>${i + 1}位</i>${ART.avatar(p)}<span>${ART.names[p]}</span>${row(p, i)}</li>`).join('')}</ol>`; }

  async function onResult(r) {
    pending = null; $('waits').hidden = true;
    if (r.type === 'win') {
      const top = r.wins.reduce((a, b) => b.r.base > a.r.base ? b : a), b = top.r.base, grade = top.r.ym || b >= 8000 ? 4 : b >= 3000 ? 3 : b >= 2000 ? 2 : 1, ms = [0, 1500, 1800, 2000, 2800][grade];
      snd(['', 'win', 'big', 'big', 'yakuman'][grade]); render({ open: r.wins.map(w => w.p) });
      if (r.wins.length > 1) for (const w of r.wins) say(w.p, 'ロン');
      const line = voice(top.p, top.tsumo ? 'tsumo' : 'ron');
      if (r.wins.length === 1) cutin(top.p, grade === 4 ? top.r.limit : top.tsumo ? 'ツモ' : 'ロン', grade, ms, line);
      if (grade >= 2) voice(top.p, 'big', false);
      await sleep(calm() ? 1200 : ms + 300);
      for (const w of r.wins) await winBox(w);
    } else {
      snd('flow'); render({ open: r.open }); banner(r.reason); await sleep(1500);
    }
    const opens = r.type === 'draw' && r.open.length ? `<div class="opens">${r.open.map(p => `<div>${ART.names[p]}${r.tenpai.includes(p) ? ' 聴牌' : ''}<span>${g.tilesOf(p).map(t => tile(t)).join('')}</span></div>`).join('')}</div>` : '';
    // 放銃した人、ツモられたときは一番多く払った人のひとこと
    const hit = r.type !== 'win' ? -1 : !r.wins[0].tsumo ? r.wins[0].from : r.deltas.indexOf(Math.min(...r.deltas));
    await modal(`<h2>${r.type === 'win' ? '点数の移動' : r.reason}</h2>${hit >= 0 ? quote(hit, 'hurt') : ''}${opens}${rankList(g.ranking(), p => `<span class="x ${cls(r.deltas[p])}">${r.deltas[p] ? signed(r.deltas[p]) : ''}</span><span class="s">${g.scores[p]}</span>`)}<button type="button" class="go" data-go="ok">次へ</button>`);
  }
  function banner(t) { const e = document.createElement('div'); e.className = 'banner'; e.textContent = t; $('fx').append(e); setTimeout(() => e.remove(), 1250); }

  const YAKU = [['1翻', '立直、一発、門前清自摸和、平和*、断幺九、一盃口*、役牌(白・發・中・場風・自風)、嶺上開花、槍槓、海底摸月、河底撈魚'], ['2翻', 'ダブル立直*、七対子*、対々和、三暗刻、三色同刻、三槓子、小三元、混老頭、三色同順†、一気通貫†、混全帯幺九†'], ['3翻', '二盃口*、純全帯幺九†、混一色†'], ['6翻', '清一色†'], ['役満', '国士無双、四暗刻、大三元、小四喜、字一色、緑一色、清老頭、九蓮宝燈、四槓子、天和、地和'], ['ダブル役満', '国士無双十三面待ち、四暗刻単騎、純正九蓮宝燈、大四喜']];
  const rules = () => modal(`<h2>ルールと役</h2>
    <dl><dt>持ち点</dt><dd>25000点。1位が30000点未満なら延長戦(サドンデス)</dd><dt>順位点</dt><dd>+15 / +5 / −5 / −15</dd><dt>ドラ</dt><dd>赤ドラ3枚、裏ドラ、槓ドラ、槓裏、一発あり</dd><dt>鳴き</dt><dd>喰いタン・後付けあり、喰い替えなし</dd><dt>和了</dt><dd>ダブロン・トリロンあり、フリテンあり</dd><dt>途中流局</dt><dd>九種九牌、四風連打、四開槓、四家立直</dd><dt>その他</dt><dd>流し満貫、数え役満、役満の複合、トビ終了、包(パオ)あり。切り上げ満貫なし</dd></dl>
    <h3>役</h3><dl>${YAKU.map(y => `<dt>${y[0]}</dt><dd>${y[1]}</dd>`).join('')}</dl><p>* は門前限定、† は鳴くと1翻下がります。</p>
    <h3>登場人物の打ち方</h3><dl>${CAST.keys.map(k => `<dt>${CAST.list[k].name}</dt><dd>${CAST.list[k].play}</dd>`).join('')}</dl><h3>素材</h3><p>牌の画像: <a href="https://majandofu.com/mahjong-images" target="_blank" rel="noopener">麻雀豆腐</a>（加工して使用）</p><h3>操作</h3><p>マウスは牌をクリックで打牌。タッチは1回目で選択、2回目で打牌。右クリックで、自分の番はツモ切り、鳴きやロンの確認はスキップ（Escキーでもスキップ）。ツモ和了できるときは右クリックでは切れません。リーチの牌選びも右クリックで取り消せます。「色分け」を入れると、ツモ切りの捨て牌が薄いグレーになります。</p><button type="button" class="go" data-go="ok">閉じる</button>`);
  function skinBox() {
    const demo = () => [16, 52, 72, 124].map(t => tile(t)).join('') + tile(null) + tile(null) + tile(null);
    const row = (kind, label, draw) => `<h3>${label}</h3><div class="sk">${Object.entries(SKINS.lists[kind]).map(([k, v]) => `<label><input type="radio" id="${kind}-${k}" name="${kind}" value="${k}" ${cfg[kind] === k ? 'checked' : ''}><span>${draw(SKINS.style(kind, k))}${v[0]}</span></label>`).join('')}</div>`;
    const p = modal(`<h2>着せ替え</h2><div class="demo" id="demo">${demo()}</div><h3>牌の絵柄</h3>${radio('skArt', '絵柄', [['photo', '麻雀豆腐'], ['draw', 'オリジナル']])}${radio('skDim', '牌の見え方', [['1', '立体'], ['0', '軽い表示']])}${row('skTable', '卓', s => `<b class="sw" style="${s}"></b>`)}${row('skBack', '牌の背', s => `<b class="tw" style="${s}">${tile(null)}</b>`)}${row('skFace', '牌の表', s => `<b class="tw" style="${s}">${tile(132)}</b>`)}<button type="button" class="go" data-go="ok">決定</button>`);
    $("modal").querySelector(".box").addEventListener("change", e => { if (/^sk/.test(e.target.name)) setTimeout(() => { $("demo").innerHTML = demo(); if (g && g.ps) render(); }); });
    return p;
  }
  // ---- 音楽と声 ----
  function audioBox() {
    const songs = [['auto', 'おまかせ', '場面で曲が変わる'], ['kingdom', '', '晴れやかな行進曲'], ['tavern', '', 'にぎやかな踊りの曲'], ['meadow', '', 'のんびりした笛の曲'], ['castle', '', '静かなワルツ'], ['battle', '', '激しい戦いの曲'], ['throne', '', '重く不気味な曲'], ['study', '', '落ち着いて学ぶ曲'], ['review', '', '静かに振り返る曲'], ['none', 'なし', 'BGMを流さない']];
    const p = modal(`<h2>音楽と声</h2><h3>BGM</h3><div class="sk songs">${songs.map(([k, n, d]) => `<label><input type="radio" id="bgm-${k}" name="bgm" value="${k}" ${cfg.bgm === k ? 'checked' : ''}><span><b>${n || BGM.name(k)}</b>${d}</span></label>`).join('')}</div>
      ${radio('bgmv', 'BGMの音量', [['1', 'ふつう'], ['2', '小さめ']])}${radio('voice', '声', [['1', '読み上げ'], ['2', 'ピコピコ音'], ['0', 'なし']])}${radio('sound', '効果音', [['1', 'ふつう'], ['2', '小さめ'], ['0', 'なし']])}
      <p class="note">${VOICE.ready ? '読み上げは、この端末に入っている日本語の声を使います。' : 'この端末では日本語の読み上げが見つからないため、声はピコピコ音になります。'}</p><button type="button" class="go" data-go="ok">決定</button>`);
    $('modal').querySelector('.box').addEventListener('change', e => { if (e.target.name === 'voice') setTimeout(() => voice(0, 'start')); });
    return p;
  }
  // ---- キャラクター ----
  async function castBox() {
    const card = (k, on, act) => `<button type="button" class="card" data-c="${act}" data-k="${k}" aria-pressed="${on}">${CAST.pic(k)}<b>${CAST.list[k].name}</b><small>${CAST.list[k].title}</small></button>`;
    const html = () => { const f = cfg.foes.split(','); return `<h3>あなた</h3><div class="cards">${CAST.keys.map(k => card(k, k === cfg.me, 'me')).join('')}</div>
      <h3>対戦相手（3人）</h3><div class="cards five">${CAST.keys.filter(k => k !== cfg.me).map(k => card(k, f.includes(k), 'foe')).join('')}</div><dl class="plays">${f.map(k => `<dt>${CAST.list[k].name}</dt><dd>${CAST.list[k].play}</dd>`).join('')}</dl>`; };
    const p = modal(`<h2>キャラクター</h2><p>選ぶと声を聞けます。相手は、新しく選ぶと先に選んだ人と入れ替わります。</p><div id="castBody">${html()}</div><button type="button" class="go" data-go="ok">決定</button>`);
    $('castBody').addEventListener('click', e => {
      const b = e.target.closest('[data-c]'); if (!b) return;
      const k = b.dataset.k, f = cfg.foes.split(',');
      if (b.dataset.c === 'me') { const i = f.indexOf(k); if (i >= 0) f[i] = cfg.me; cfg.me = k; }
      else if (!f.includes(k)) { f.shift(); f.push(k); }
      cfg.foes = f.join(','); store.set('cfg', cfg); CAST.set(castCfg());
      const c = b.dataset.c; $('castBody').innerHTML = html(); $('castBody').querySelector(`[data-c="${c}"][data-k="${k}"]`).focus({ preventScroll: true });
      snd('click'); VOICE.say(k, CAST.pick(k, 'start'));
    });
    return p;
  }
  // 学ぶ画面の間だけ学びの曲にして、閉じたら元の曲に戻す
  const studyBox = async o => { const was = scene; music('study'); try { return await STUDY.open({ modal, tile, meld, snd, esc, ...o }); } finally { music(was); } };
  // ---- 終了 ----
  // 音を止めて画面を閉じる。ブラウザが閉じさせないときは、終了の画面を出す。ログインと対局の続きは残る
  async function quit() {
    g = null; pending = null; VOICE.stop(); BGM.play(null); try { SOUND.context().suspend(); } catch { }
    await ACCOUNT.release(); window.close(); await sleep(400);
    await modal(`<h2>終了しました</h2><p>音楽と対局を止めました。このタブ（ウィンドウ）は閉じて大丈夫です。</p><p>ログインしたままなので、次に開くとすぐに遊べます。</p><button type="button" class="go" data-go="again">もう一度遊ぶ</button>`);
    location.reload(); await new Promise(() => { });
  }

  async function menu() {
    for (;;) {
      const a = await modal(`<h2>メニュー</h2>${radio('speed', '進む速さ', [['1', 'ふつう'], ['0', '速い']])}${radio('timer', '持ち時間', [['0', 'なし'], ['1', '5+20秒']])}${radio('fx', '演出', [['1', '派手'], ['0', 'ひかえめ']])}
        <button type="button" class="go" data-go="ok">対局に戻る</button><div class="two"><button type="button" class="go sub" data-go="study">学ぶ</button><button type="button" class="go sub" data-go="audio">音楽と声</button><button type="button" class="go sub" data-go="skins">着せ替え</button><button type="button" class="go sub" data-go="rules">ルールと役</button></div><button type="button" class="go sub" data-go="home">対局をやめて最初の画面へ</button><button type="button" class="go sub quit" data-go="quit">アプリを終了する<small>次はこの局の最初から再開できます</small></button>`);
      if (a === 'quit') return quit();
      if (a === 'rules') { await rules(); continue; }
      if (a === 'study') { await studyBox(); continue; }
      if (a === 'skins') { await skinBox(); continue; }
      if (a === 'audio') { await audioBox(); continue; }
      if (a === 'home') return home();
      if (pending) { drawActs(pending.sub); startClock(); }
      return;
    }
  }
  // ---- トップ条件 ----
  function condHtml() {
    const c = COND.make(g), name = p => ART.names[p], ts = w => w.pay.child === w.pay.parent || g.dealer === 0 ? `${w.pay.child}オール` : `${w.pay.child}・${w.pay.parent}`;
    const cell = (x, t) => `<div${x.need ? '' : ' class="no"'}><span>${x.from === null ? 'ツモ' : name(x.from) + 'から'}</span>${x.need ? `<b>${x.from === null ? ts(x.need) : x.need.pts + '点'}</b><small>${x.need.name}${t === 1 && x.s[0] < 30000 ? '※' : ''}</small>` : '<b>届かない</b>'}</div>`;
    const short = c.rows.some(r => r.target === 1 && r.list.some(x => x.need && x.s[0] < 30000));
    const gap = `<ol class="cdg">${c.gaps.map((x, i) => `<li class="${x.p ? '' : 'me'}"><i>${i + 1}位</i><span>${name(x.p)}</span><b>${x.score}</b><em>${x.p ? (x.diff > 0 ? '+' : x.diff < 0 ? '−' : '±') + Math.abs(x.diff) : ''}</em></li>`).join('')}</ol>`;
    const up = c.rows.map(r => `<h3>${r.target}位になる和了</h3><div class="cdr">${r.list.map(x => cell(x, r.target)).join('')}</div>`).reverse().join('');
    const own = c.now === 1 ? `<h3>いまトップです。抜かれる和了</h3><div class="cdk">${c.chase.map(x => `<div><b>${name(x.p)}</b><span>${x.mine ? `あなたが振り込むと <strong>${x.mine.pts}点</strong>から` : '振り込んでも抜かれません'}</span><span>${x.tsumo ? `ツモなら <strong>${x.p === g.dealer ? x.tsumo.pay.child + 'オール' : x.tsumo.pay.child + '・' + x.tsumo.pay.parent}</strong>から` : 'ツモでは抜かれません'}</span></div>`).join('')}</div>` : '';
    return `<h2>トップ条件</h2><p class="note">${g.roundName}${g.honba ? ` ${g.honba}本場` : ''}・供託${g.sticks}本。本場と供託も数えて、よく出る形の中でいちばん小さい和了を出しています。自分のリーチ棒は、和了れば戻るので数えていません。</p>${gap}${up}${own}
      ${short ? '<p class="note">※ トップになっても30000点に届かないので、対局は続きます。</p>' : ''}${c.dealer ? '<p class="note">あなたは親です。和了ってトップで30000点以上なら終わり、そうでなければ連荘します。</p>' : ''}<button type="button" class="go" data-go="ok">閉じる</button>`;
  }
  $('cdBtn').onclick = () => { if (!$('modal').hidden || !g || !g.ps) return; if (rp) play(false); snd('click'); modal(condHtml()); };
  $('menuBtn').onclick = () => { if (!$('modal').hidden) return; if (rp) home(true); else menu(); };

  // ---- 戦績 ----
  let statLevel = "all";
  const esc = s => String(s).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
  const LV = ["やさしい", "ふつう", "つよい"];
  function statsHtml() {
    const x = STATS.summary(statLevel), s = x.s, pc = (a, b) => b ? (100 * a / b).toFixed(1) + "%" : "–", av = (a, b) => b ? Math.round(a / b) + "点" : "–";
    if (!x.n) return `<p class="none">まだ記録がありません。対局を最後まで打つと、ここに結果が残ります。</p>`;
    const big = [["対局数", x.n], ["平均順位", x.avg.toFixed(2)], ["通算ポイント", signed(+x.pt.toFixed(1))]];
    const small = [["和了率", pc(s.win, s.h)], ["放銃率", pc(s.deal, s.h)], ["立直率", pc(s.riichi, s.h)], ["副露率", pc(s.call, s.h)], ["ツモ率", pc(s.tsumo, s.win)], ["平均打点", av(s.wp, s.win)], ["平均放銃", av(s.dp, s.deal)], ["最高打点", s.best ? `${s.best}点 ${esc(s.bestName)}` : "–"]];
    return `<div class="big">${big.map(b => `<div><b>${b[1]}</b><span>${b[0]}</span></div>`).join("")}</div>
      <h3>順位の割合</h3><div class="bars">${x.ranks.map((n, i) => `<span>${i + 1}位</span><div><i style="width:${100 * n / x.n}%"></i></div><b>${pc(n, x.n)}（${n}回）</b>`).join("")}</div>
      <h3>打ち方（全${s.h}局）</h3><dl class="nums">${small.map(b => `<div><dt>${b[0]}</dt><dd>${b[1]}</dd></div>`).join("")}</dl>
      <h3>最近の対局</h3><ol class="recent">${x.recent.map(r => { const d = new Date(+r.at); return `<li><span>${d.getMonth() + 1}/${d.getDate()}</span><span>${+r.rounds === 8 ? "半荘" : "東風"}・${LV[+r.level] || ""}</span><b>${+r.rank}位</b><span>${+r.score}点</span><span class="${cls(+r.pt)}">${signed(+r.pt)}</span></li>`; }).join("")}</ol>`;
  }
  async function statsBox() {
    const paint = () => { const b = $("statBody"); if (b) { b.innerHTML = statsHtml(); $("statSync").textContent = STATS.state === "synced" ? "あなただけが見られる場所に保存しています。ほかの端末でも見られます。" : "この端末のブラウザに保存しています。"; } };
    const p = modal(`<h2>戦績</h2><fieldset><legend>CPU</legend>${[["all", "すべて"], ["0", LV[0]], ["1", LV[1]], ["2", LV[2]]].map(([v, t]) => `<label><input type="radio" name="statLevel" id="statLevel-${v}" value="${v}" ${statLevel === v ? "checked" : ""}><span>${t}</span></label>`).join("")}</fieldset><div id="statBody"></div><p id="statSync"></p><button type="button" class="go" data-go="ok">閉じる</button>`);
    STATS.onChange = paint; paint();
    await p; STATS.onChange = () => { };
  }
  $("modal").addEventListener("change", e => { if (e.target.name === "statLevel") { statLevel = e.target.value; $("statBody").innerHTML = statsHtml(); } });

  const CASTLE = `<svg class="castle" viewBox="0 0 600 260" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path d="M0 260V190Q90 130 180 176T360 160T600 150V260Z" fill="#5b4a86"/><path d="M210 260V120H222V108H234V120H246V108H258V70L252 70L274 28L296 70H290V120H310V52L303 52L330 4L357 52H350V120H366V84H360L380 50L400 84H394V120H406V108H418V260Z" fill="#3b2f63"/><path d="M274 28V14L290 19L274 24ZM330 4V-10L348 -4L330 2Z" fill="#e2442f"/><path d="M268 88H280V104H268ZM324 72H336V92H324ZM374 96H386V110H374ZM300 170Q315 150 330 170V210H300Z" fill="#ffd978"/><path d="M0 260V222Q120 180 260 216T600 200V260Z" fill="#2c2450"/></svg>`;

  // ---- 牌譜 ----
  let rp = null; // 再生中: { rec, n(局), steps, k(場面), open, timer }
  const handName = s => '東南西北'[(s.round >> 2) % 4] + (s.round % 4 + 1) + '局' + (s.honba ? ` ${s.honba}本場` : '');
  const resultText = r => r.type === 'win' ? r.wins.map(w => `${CAST.name(w.p)} ${w.tsumo ? 'ツモ' : 'ロン'} ${w.gain}点`).join('、') : r.reason;
  async function logBox() {
    let more = false, last = Infinity, note = '', wait = false, shut = false; const far = new Map(); // far: アカウントにだけある対局の見出し
    const row = r => {
      const d = new Date(+r.at), fin = Array.isArray(r.final) && r.final.length === 4 ? r.final : null, me = fin && fin.findIndex(x => !x[0]), y = d.getFullYear() === new Date().getFullYear() ? '' : d.getFullYear() + '/';
      return `<button type="button" class="logrow" data-go="log-${esc(r.id)}"><b>${y}${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}</b><span>${r.rounds === 8 ? '半荘' : '東風'}・${LV[r.level] || ''}</span><strong>${fin ? `${me + 1}位 ${+fin[me][1]}点` : `途中（${r.hands ? r.hands.length : +r.n || 0}局）`}</strong><small>${(r.cast || []).slice(1).map(k => CAST.list[k] ? CAST.list[k].name : '').join('・')}</small></button>`;
    };
    const paint = () => {
      const e = $('logBody'); if (!e || shut) return;
      const l = [...LOG.list.filter(r => r.hands.length), ...[...far.values()].filter(r => !LOG.get(r.id))].sort((x, y) => y.at - x.at);
      const where = LOG.state === 'synced' ? '牌譜はアカウントに保存しています。新しい1000対局まで残り、ほかの端末でも見られます。' : LOG.state === 'error' ? '今はアカウントに保存できていません。この端末には残っていて、つながったときに保存します。' : '新しい50対局まで、この端末のブラウザに残ります。';
      e.innerHTML = l.length ? `<p>見たい対局を選んでください。開いた画面の「AI検討」で、損をした手をまとめて見られます。</p><p class="note">${where}</p><div class="logs">${l.map(row).join('')}</div>${note ? `<p class="note" role="status">${note}</p>` : ''}${more ? `<button type="button" class="go sub" id="logMore" ${wait ? 'disabled' : ''}>${wait ? '読み込んでいます…' : 'さらに前の対局を見る'}</button>` : ''}` : wait ? '<p class="none" role="status">読み込んでいます…</p>' : `<p class="none">${note || 'まだ牌譜がありません。1局打ち終わるごとに、自動で残ります。'}</p>`;
      if ($('logMore')) $('logMore').onclick = read;
    };
    async function read() {
      wait = true; note = ''; paint();
      try { const r = await LOG.page(last === Infinity ? 9e15 : last); if (r) { for (const x of r.list) { far.set(x.id, x); last = Math.min(last, x.at); } more = r.more; } }
      catch { note = 'アカウントの牌譜を読み込めませんでした。接続を確認して、開き直してください。'; }
      wait = false; paint();
    }
    const p = modal('<h2>牌譜</h2><div id="logBody"></div><button type="button" class="go" data-go="ok">閉じる</button>');
    paint(); LOG.push().then(read);
    const a = await p; shut = true;
    if (!a.startsWith('log-')) return null;
    const id = a.slice(4); if (LOG.get(id)) return LOG.get(id);
    modal('<h2>牌譜</h2><p role="status">牌譜を読み込んでいます…</p>');
    let rec = null; try { rec = await Promise.race([LOG.fetch(id), sleep(12000)]); } catch { }
    $('modal').hidden = true; $('modal').onclick = null;
    if (rec) return rec;
    await modal('<h2>牌譜</h2><p>この牌譜を読み込めませんでした。接続を確認して、もう一度お試しください。</p><button type="button" class="go" data-go="ok">一覧に戻る</button>');
    return logBox();
  }
  async function replay(rec) {
    pending = null; sel = null; riichiMode = false; $('acts').innerHTML = ''; $('fx').innerHTML = '';
    CAST.set(rec.cast.length === 4 && rec.cast.every(k => CAST.list[k]) ? rec.cast : castCfg());
    rp = { rec, n: -1, steps: [], k: 0, timer: 0 };
    document.body.classList.add('replay'); $('rbar').hidden = false; $('menuBtn').textContent = '牌譜を閉じる'; g = null; layout();
    $('rpHand').innerHTML = rec.hands.map((h, i) => `<option value="${i}">${handName(h.s)}　${esc(h.x)}</option>`).join('');
    await openHand(0);
  }
  function closeReplay() {
    if (!rp) return;
    clearTimeout(rp.timer); rp = null; $('yomi').hidden = true; document.body.classList.remove('replay'); $('rbar').hidden = true; $('menuBtn').textContent = 'メニュー'; layout();
  }
  async function openHand(n, last) {
    const me = rp; if (!me || n < 0 || n >= me.rec.hands.length) return;
    let steps;
    try { steps = await LOG.expand(me.rec, n); } catch { play(false); await modal('<h2>牌譜</h2><p>この局は、ゲームの更新で進行が変わったため再生できません。</p><button type="button" class="go" data-go="ok">閉じる</button>'); if (rp === me) $('rpHand').value = Math.max(0, me.n); return; }
    if (rp !== me) return;
    me.n = n; me.steps = steps; yo.p = 0; $('rpHand').value = n; g = null; goStep(last ? steps.length - 1 : 0); music('review');
  }
  // 場面 k を出す。1つ進めたときだけ、牌の動きと音をつける
  function goStep(k) {
    const n = rp.steps.length; k = Math.max(0, Math.min(n - 1, k));
    const one = k === rp.k + 1 && g === rp.steps[rp.k].g, prev = one && rp.steps[rp.k], s = rp.steps[k];
    rp.k = k; g = s.g; if (!g.wall) return; sel = null; highlight(null); $('fx').innerHTML = ''; yo.stage = 0;
    rp.adv = null; rp.wait = false;
    if (s.ask && cfg.adv === '1' && !g.ps[0].riichi) {
      if (!CPU.looks(g, 2)) rp.adv = CPU.advise(g, 0, s.ask);
      else { rp.wait = true; BRAIN.advise(g, 0, s.ask).then(a => { if (rp && rp.steps[rp.k] === s) { rp.adv = a; rp.wait = false; renderHand(); } }); }
    }
    if (one && s.type === 'discard') {
      drew = prev.type === 'draw'; takeOff(s.i); fly.idx = prev.g.tilesOf(s.i.p).indexOf(s.i.t); lastNew = s.i.t;
      const r = g.ps[s.i.p].river; snd(r[r.length - 1].riichi ? 'riichi' : 'tile'); render(); lastNew = fly = null; drew = false;
      if (r[r.length - 1].riichi) say(s.i.p, 'リーチ');
    } else {
      render();
      if (one && s.type === 'call') { snd(s.i.name === 'カン' ? 'kan' : 'call'); say(s.i.p, s.i.name, true); } else if (one && s.type === 'draw' && !s.i.p) snd('draw');
    }
    showYomi();
    $('rpTurn').textContent = s.type === 'result' ? '結果' : s.turn ? s.turn + '巡目' : '配牌';
    $('rpPos').max = n - 1; $('rpPos').value = k;
    $('rpPrevHand').disabled = rp.n < 1; $('rpNextHand').disabled = rp.n >= rp.rec.hands.length - 1;
    $('rpBack').disabled = $('rpPrev').disabled = !k; $('rpNext').disabled = $('rpFwd').disabled = k === n - 1; $('rpScore').hidden = s.type !== 'result';
    if (one && s.type === 'result') showScore();
  }
  // 自分のツモ番(自分が鳴いた場面を含む)へ移る
  const jump = d => { const s = rp.steps; let k = rp.k + d; while (k > 0 && k < s.length - 1 && !((s[k].type === 'draw' || s[k].type === 'call') && !s[k].i.p)) k += d; const far = k !== rp.k + 1; goStep(k); if (far && d > 0 && k === s.length - 1) showScore(); };
  function play(on) {
    if (!rp) return;
    clearTimeout(rp.timer); rp.timer = 0; $('rpPlay').textContent = on ? '停止' : '再生'; $('rpPlay').setAttribute('aria-pressed', on);
    if (!on) return;
    if (rp.k === rp.steps.length - 1) goStep(0);
    const tick = () => { rp.timer = setTimeout(() => { if (!rp) return; if ($('modal').hidden) goStep(rp.k + 1); if (rp && rp.k < rp.steps.length - 1) tick(); else play(false); }, (rp.steps[rp.k].type === 'draw' ? 550 : 850) * (cfg.speed === '1' ? 1 : .5)); };
    tick();
  }
  async function showScore() {
    const me = rp, n = me.n, r = me.steps[me.steps.length - 1].i, more = n < me.rec.hands.length - 1;
    play(false);
    if (r.type === 'win') for (const w of r.wins) { await winBox(w); if (rp !== me) return; }
    const f = me.rec.final && !more;
    const a = await modal(`<h2>${r.type === 'win' ? '点数の移動' : r.reason}</h2>${rankList(g.ranking(), p => `<span class="x ${cls(r.deltas[p])}">${r.deltas[p] ? signed(r.deltas[p]) : ''}</span><span class="s">${g.scores[p]}</span>`)}${f ? `<p>終局　${me.rec.final.map((x, i) => `${i + 1}位 ${ART.names[x[0]]}（${signed(x[2])}）`).join('　')}</p>` : ''}${more ? '<button type="button" class="go" data-go="next">次の局へ</button>' : ''}<button type="button" class="go ${more ? 'sub' : ''}" data-go="ok">場面に戻る</button>`);
    if (a === 'next' && rp === me) openHand(n + 1);
  }
  const ctl = { rpPrevHand: () => openHand(rp.n - 1), rpNextHand: () => openHand(rp.n + 1), rpBack: () => jump(-1), rpPrev: () => goStep(rp.k - 1), rpNext: () => goStep(rp.k + 1), rpFwd: () => jump(1), rpScore: showScore, rpReview: () => reviewBox(rp.rec) };
  for (const id in ctl) $(id).onclick = () => { if (!rp) return; play(false); ctl[id](); };
  $('rpPlay').onclick = () => play(!rp.timer);
  $('rpHand').onchange = e => { play(false); openHand(+e.target.value); };
  $('rpPos').oninput = e => { play(false); goStep(+e.target.value); };
  $('tgOpen').onclick = () => { cfg.rpOpen = cfg.rpOpen === '1' ? '0' : '1'; store.set('cfg', cfg); $('tgOpen').setAttribute('aria-pressed', cfg.rpOpen === '1'); if (rp) render(); };
  $('tgOpen').setAttribute('aria-pressed', cfg.rpOpen === '1');
  addEventListener('keydown', e => {
    if (!rp || !$('modal').hidden || /^(SELECT|INPUT)$/.test(e.target.tagName)) return;
    const id = { ArrowLeft: 'rpPrev', ArrowRight: 'rpNext', ArrowUp: 'rpBack', ArrowDown: 'rpFwd' }[e.key];
    if (id) { e.preventDefault(); if (!$(id).disabled) $(id).click(); }
  });
  // 押し続けると連続で動かす。＜ ＞ ≪ ≫ はそのボタンの動き、ほかのボタンや欄でない場所は「＞」
  const HOLD = { rpBack: 320, rpPrev: 150, rpNext: 150, rpFwd: 320 }; let hold = null, held = false;
  function holdEnd() { if (!hold) return; clearTimeout(hold.timer); hold = null; }
  addEventListener('pointerdown', e => {
    held = false;
    if (hold) return holdEnd(); // 2本目の指が触れたら止める(拡大の操作)
    if (!rp || !$('modal').hidden || e.button || !e.isPrimary) return;
    const b = e.target.closest('button,a,select,input,summary,[role=button],#yomi,#study'), id = !b || b.closest('#hand') ? 'rpNext' : HOLD[b.id] ? b.id : null;
    if (!id) return;
    const me = hold = { id: e.pointerId, x: e.clientX, y: e.clientY, mouse: e.pointerType === 'mouse' };
    const step = () => {
      if (hold !== me) return;
      if (!rp || !$('modal').hidden || $(id).disabled) return holdEnd();
      if (!held) { held = true; play(false); try { document.documentElement.setPointerCapture(me.id); } catch { } } // 押した牌が描き直されても、離したことが分かるようにする
      ctl[id](); me.timer = setTimeout(step, HOLD[id] * (cfg.speed === '1' ? 1 : .7));
    };
    me.timer = setTimeout(step, 400);
  }, true);
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (hold && e.pointerId === hold.id) holdEnd(); }, true);
  addEventListener('pointermove', e => { if (!hold || held || hold.mouse || e.pointerId !== hold.id) return; if (Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 12) holdEnd(); }, true);
  addEventListener('blur', holdEnd); document.addEventListener('visibilitychange', holdEnd);
  addEventListener('click', e => { if (held) { held = false; e.preventDefault(); e.stopPropagation(); } }, true); // 離したときに、もう1手動かないようにする
  // ---- 残り牌 ----
  // 全部の牌(34種×4枚)を並べ、自分から見えている牌を、持ち主の色で塗る。鳴いた牌は、鳴いた人の色にする
  const restOn = () => !!rp && cfg.rest === '1' && !$('study').hidden;
  function showRest() {
    const box = $('rest'), on = restOn(); box.hidden = !on; $('study').classList.toggle('rest', on);
    for (const b of $('studyTab').children) b.setAttribute('aria-pressed', b.dataset.r === cfg.rest);
    if (!on || !g || !g.ps) return;
    const own = new Map(), put = (t, p) => { if (!own.has(t)) own.set(t, p); };
    g.ps.forEach((q, p) => { for (const m of q.melds) for (const t of m.tiles) put(t, p); for (const r of q.river) if (!r.called) put(r.t, p); });
    for (const t of g.tilesOf(0)) put(t, 0);
    for (const t of g.doraInd) put(t, 4);
    const kind = k => {
      const l = [0, 1, 2, 3].map(i => k * 4 + i), at = t => own.has(t) ? own.get(t) : 9, n = l.filter(t => !own.has(t)).length;
      return `<div class="zk${n ? '' : ' no'}" role="img" aria-label="${MJ.NAMES[k]} 残り${n}枚">${l.sort((a, b) => at(a) - at(b) || a - b).map(t => tile(t, own.has(t) ? 'f f' + own.get(t) : '')).join('')}<b class="zn">${n}</b></div>`;
    };
    box.innerHTML = `<div class="zl">${[0, 1, 2, 3].map(p => `<span><i class="f${p}"></i>${['自分', '下家', '対面', '上家'][p]}</span>`).join('')}<span><i class="f4"></i>ドラ表示</span></div>`
      + [0, 9, 18, 27].map(a => `<div class="zs">${Array.from({ length: a < 27 ? 9 : 7 }, (_, i) => kind(a + i)).join('')}</div>`).join('');
    g.ps.forEach((q, p) => box.style.setProperty('--r' + p, CAST.of(p).rim));
    // 欄に全部が収まる大きさにする
    const b = $('studyBody'), h = b.clientHeight - 24 - box.firstChild.offsetHeight - 4 * 8 - 4 * (16 + 4 * 2);
    box.style.setProperty('--w', Math.max(17, Math.min((b.clientWidth - 24 - 8 * 3) / 9, h / 16 / 1.36)).toFixed(2) + 'px');
  }
  $('studyTab').onclick = e => { const b = e.target.closest('button'); if (!b) return; snd('click'); cfg.rest = b.dataset.r; store.set('cfg', cfg); if (rp) { highlight(null); render(); showYomi(); } };
  // ---- 読みヒント ----
  // 牌譜の見直し中だけ使う。どこを見るか → 読み → 答え合わせ、の3段階で見せる(法則そのものは yomi.js)
  const REL = ['', '下家', '対面', '上家'], yomiOff = () => cfg.yomiOff.split(',').filter(Boolean);
  function yomiMode() { $('tgYomi').setAttribute('aria-pressed', cfg.yomi === '1'); document.body.classList.toggle('yomi', cfg.yomi === '1'); }
  function markTiles(marks) {
    highlight(null);
    for (const m of marks) for (const at of m.in ? [m.in] : ['river', 'melds']) for (const p of m.p === undefined ? [0, 1, 2, 3] : [m.p])
      for (const e of document.querySelectorAll(`.q.${at}.p${p}[data-k="${m.k}"],.seat.s${p} .${at} .t[data-k="${m.k}"]`)) e.classList.add('hl');
  }
  function showYomi() {
    const box = $('yomi'); if (!rp || restOn() || cfg.yomi !== '1' || !g || !g.ps) { box.hidden = true; return; }
    const s = rp.steps[rp.k]; box.hidden = false;
    if (s.type === 'start' || s.type === 'result') { box.innerHTML = `<p>${s.type === 'start' ? '「≫」で自分の番へ進むと、ヒントが出ます。' : 'この局は終わりです。'}</p>`; return; }
    const p = yo.p || YOMI.focus(g), l = YOMI.hints(rp.steps, rp.k, p, { off: yomiOff() }), T = yo.stage > 1 ? YOMI.truth(rp.steps, rp.k, p) : null, ks = a => a.map(k => tile(k * 4 + 1)).join('');
    const ans = T && (T.waits.length ? `<div class="ya"><b>聴牌</b><span>待ち</span>${ks(T.waits)}${T.furiten ? '<em>フリテン</em>' : ''}</div>` : `<div class="ya"><b>${T.ready ? `まだ${T.shanten}向聴` : 'まだ切っていません'}</b><span>待ちがないので、当たり外れはつけません。</span></div>`);
    const mark = h => { const r = T && YOMI.judge(h.rule, h, T); return !T || r === null ? '' : `<em class="${r ? 'ok' : 'ng'}">${r ? '当たり' : '外れ'}</em>`; };
    const rd = YOMI.ready(g, p), rl = `<div class="yr"><p><b>聴牌の見込み</b>${yo.stage ? `<strong>${rd.pct ? '約' + rd.pct + '%' : 'ほぼなし'}</strong>` : ''}</p>${yo.stage ? `<i><s style="width:${rd.pct}%"></s></i><p class="yt">${rd.why}</p>` : '<p>鳴きの数、巡目、ツモ切りの続き方から考えてみましょう。</p>'}</div>`;
    box.innerHTML = `<div class="yh" role="group" aria-label="読む相手">${[1, 2, 3].map(i => `<button type="button" data-p="${i}" aria-pressed="${i === p}">${REL[i]}${g.ps[i].riichi ? '<i>立直</i>' : ''}</button>`).join('')}<button type="button" data-y="list" class="yl">法則</button></div>` + rl
      + (l.length ? l.map(h => `<div class="yi"><p><b>${h.rule.name}</b><small>${h.rule.strong}</small>${mark(h)}</p>${yo.stage ? `<div>${ks(h.kinds)}<span>${h.rule.group === 'safe' ? h.rule.strong === '確定' ? 'は安全' : 'は比較的安全' : 'のあたりが待ちの候補'}</span></div><p class="yt">${h.text}</p>` : `<p>${h.rule.look}</p>`}</div>`).join('') : '<p>この場面で当てはまる法則はありません。</p>')
      + (ans || '') + (yo.stage < 2 ? `<button type="button" class="yn" data-y="next">${yo.stage || !l.length ? '相手の手牌を見る' : '読みを見る'}</button>` : '');
    markTiles(yo.stage ? l.flatMap(h => h.marks) : []);
  }
  $('yomi').onclick = e => {
    const b = e.target.closest('button'); if (!b || !rp) return; snd('click'); play(false);
    if (b.dataset.y === 'list') return void yomiBox();
    if (b.dataset.p) { yo.p = +b.dataset.p; yo.stage = 0; }
    else yo.stage = yo.stage || !$('yomi').querySelector('.yi') ? 2 : 1;
    render(); showYomi();
  };
  $('tgYomi').onclick = () => { cfg.yomi = cfg.yomi === '1' ? '0' : '1'; store.set('cfg', cfg); yomiMode(); yo.stage = 0; if (rp) { highlight(null); render(); showYomi(); } };
  yomiMode();
  // 法則の一覧。使う法則を選び、自分の牌譜での当たり率を調べる
  async function yomiBox() {
    let live = true, res = null;
    const paint = () => { $('ymList').innerHTML = YOMI.RULES.map(r => { const o = res && res.S[r.id]; return `<label class="ym"><input type="checkbox" data-id="${r.id}" ${yomiOff().includes(r.id) ? '' : 'checked'}><span><b>${r.name}</b><small>${r.strong}</small><br>${r.text}${o ? `<br><strong>${o.n ? `当たり ${(100 * o.hit / o.n).toFixed(0)}%　目安 ${(100 * o.base / o.n).toFixed(0)}%（${o.n}${r.group === 'safe' ? '牌' : '回'}）` : 'まだ当てはまる場面がありません'}</strong>` : ''}</span></label>`; }).join(''); };
    const p = modal(`<h2>読みの法則</h2><p>チェックを外した法則は、ヒントに出ません。</p><div id="ymList"></div><progress id="ymBar" max="1" value="0" aria-label="調べている進み" hidden></progress><p class="note" id="ymNote"></p><button type="button" class="go" id="ymRun">残っている牌譜で当たり率を調べる</button><button type="button" class="go sub" data-go="ok">閉じる</button>`);
    paint();
    $('ymList').onchange = e => { const off = new Set(yomiOff()); e.target.checked ? off.delete(e.target.dataset.id) : off.add(e.target.dataset.id); cfg.yomiOff = [...off].join(','); store.set('cfg', cfg); };
    $('ymRun').onclick = async () => {
      $('ymRun').hidden = true; $('ymBar').hidden = false;
      const r = await YOMI.measure(LOG.list, x => { if (live) $('ymBar').value = x; return live; });
      if (!r || !live) return;
      res = r; paint(); $('ymBar').hidden = true;
      $('ymNote').textContent = `${r.hands}局のうち、自分の番で相手が聴牌していた場面だけを数えました。「目安」は、法則を使わずに同じ数の牌を選んだときの当たり率です。目安より高いほど、役に立つ法則です。`;
    };
    await p; live = false; showYomi();
  }
  // ---- AI検討 ----
  const reviews = new Map(), GRADE = [[800, '大きな損', 'g3'], [300, '損', 'g2'], [100, '小さな差', 'g1']];
  const gradeOf = x => x.loss === null ? ['', '好みの差', 'g0'] : GRADE.find(v => x.loss >= v[0]);
  let rvAll = false, rvTab = 'all';
  const RVT = [['all', 'まとめ'], ['eff', '牌効率'], ['push', '押し引き'], ['open', '序盤'], ['call', '鳴き・リーチ']], shName = n => n < 0 ? '和了' : n ? n + '向聴' : '聴牌';
  const RVN = {
    eff: '相手の攻めがない場面で、手をいちばん早く、高く進められたかを見ます。序盤（6巡目まで）は「序盤」に分けています。',
    push: '相手のリーチや、聴牌していそうな鳴きがある場面で、攻めるか守るかの選び方を見ます。',
    open: '6巡目までの、聴牌する前の牌の整理を見ます。',
    call: '鳴く・鳴かない、リーチする・しない、和了る・見逃すの選び方を見ます。鳴きの違いは点数で比べにくいので、「好みの差」とすることがあります。'
  };
  function reviewHtml(rec, v) {
    const all = rvTab === 'all', th = all ? null : v.themes[rvTab], mineOf = all ? v.items : v.items.filter(x => x.theme === rvTab);
    const big = x => x.loss !== null && x.loss >= 300, l = mineOf.filter(x => rvAll || big(x)), rest = mineOf.length - mineOf.filter(big).length, n = k => mineOf.filter(x => gradeOf(x)[2] === k).length;
    const pic = a => a.tile !== undefined ? tile(a.tile) : '', pct = (a, b) => b ? Math.round(100 * a / b) + '%' : '–', P = REVIEW.PATS;
    const num = (c, hot) => `<u>${shName(c.s)}${c.s >= 0 && !(hot && c.s > 2) ? `・受け入れ${c.uke}枚` : ''}${hot ? `・危険度 ${(c.d * 100).toFixed(c.d && c.d < .01 ? 1 : 0)}%` : ''}</u>`;
    const why = x => { const c = x.cmp; return c.mine && c.mine.role !== c.best.role && x.did.type !== 'pass' ? `実際に切ったのは「${c.mine.role}」、AIが選んだのは「${c.best.role}」。` : ''; };
    const row = x => { const gr = gradeOf(x), c = x.cmp, hot = c.theme === 'push'; return `<button type="button" class="rv" data-go="rv-${v.items.indexOf(x)}"><em class="${gr[2]}">${gr[1]}</em><span>${handName(rec.hands[x.n].s)} ${x.turn}巡目</span><strong>${x.loss === null ? '' : '−' + x.loss}</strong><div><i>実際</i>${pic(x.did)}<b>${didText(x.did)}</b>${c.mine ? num(c.mine, hot) : ''}</div><div><i>AI</i>${pic(x.act)}<b>${didText(x.act)}</b>${c.best ? num(c.best, hot) : ''}</div><small>${x.why}${x.why ? '。' : ''}${why(x)}</small></button>`; };
    // 癖: 損をした理由を多い順に
    const pats = {}; for (const k of all ? REVIEW.THEMES : [rvTab]) for (const q in v.themes[k].pats) { const t = pats[q] ||= { n: 0, loss: 0 }; t.n += v.themes[k].pats[q].n; t.loss += v.themes[k].pats[q].loss; }
    const pl = Object.entries(pats).sort((x, y) => y[1].loss - x[1].loss).slice(0, all ? 2 : 3);
    const tips = pl.length ? `<h3>${all ? 'まず直したいところ' : '損をした理由'}</h3><ul class="tips">${pl.map(([k, t]) => `<li><b>${P[k][0]}</b><span>${t.n}回・合計${t.loss}点</span><p>${P[k][1]}</p></li>`).join('')}</ul>` : '';
    let head;
    if (all) head = `<div class="big"><div><b>${v.score}</b><span>100点満点の採点</span></div><div><b>${pct(v.same, v.n)}</b><span>AIとの一致</span></div><div><b>${n('g3')}</b><span>大きな損</span></div></div>
      <div class="rvs">${RVT.slice(1).map(([k, t]) => { const q = v.themes[k]; return `<button type="button" data-tab="${k}"><span>${t}</span><b>${q.score === null ? '–' : q.score + '点'}</b><i><s style="width:${q.score || 0}%"></s></i><small>${q.n}回の判断</small></button>`; }).join('')}</div>
      <p class="note">見えている情報だけで「つよい」のAIが選ぶ手と比べた目安です。オーラスは、終わりまで打ち比べた結果で測ります。${v.n}回の判断のうち、損${n('g2')}回、小さな差${n('g1')}回、鳴きなどの好みの差${n('g0')}回。${v.bad ? `ゲームの更新で再生できない${v.bad}局は除きました。` : ''}</p>${tips}
      <h3>局ごとの損</h3><div class="bars">${v.hands.map(h => `<span>${handName(rec.hands[h.n].s)}</span><div><i style="width:${Math.min(100, 100 * h.loss / Math.max(3000, ...v.hands.map(x => x.loss)))}%"></i></div><b>${h.loss}点</b>`).join('')}</div>`;
    else {
      head = `<div class="big"><div><b>${th.score === null ? '–' : th.score}</b><span>100点満点の採点</span></div><div><b>${pct(th.same, th.n)}</b><span>AIとの一致</span></div>${rvTab === 'push' ? `<div><b>${th.over}・${th.under}</b><span>押しすぎ・降りすぎ</span></div>` : `<div><b>${th.n}</b><span>判断の数</span></div>`}</div><p class="note">${RVN[rvTab]}</p>${th.n ? '' : '<p class="none">この対局には、あてはまる場面がありませんでした。</p>'}`;
      if (rvTab === 'push' && th.n) head += `<p>${th.over + th.under === 0 ? '攻めるか守るかの選び方は、AIと同じでした。' : th.overLoss > th.underLoss * 1.5 ? `<b>押しすぎ</b>の傾向があります。AIが守った場面で攻めた手が${th.over}回ありました。` : th.underLoss > th.overLoss * 1.5 ? `<b>降りすぎ</b>の傾向があります。AIが攻めた場面で守った手が${th.under}回ありました。` : '押しすぎと降りすぎは、同じくらいです。'}</p>`;
      head += tips;
      if (rvTab === 'open') head += `<h3>局ごとの序盤</h3><div class="opl">${v.hands.filter(h => h.open.aims).map(h => { const o = h.open; return `<div><b>${handName(rec.hands[h.n].s)}</b><strong>${shName(o.from)}${o.to === null ? '' : ` → ${shName(o.to)}`}</strong><small>AIとの一致 ${o.same}/${o.n}　ドラ${o.aims.dora}枚</small><p>${o.aims.list.join('。')}。</p></div>`; }).join('')}</div><p class="note">左は1巡目にツモったとき、右は6巡目まで（または聴牌や和了まで）の手の近さです。ねらいは、1巡目の手だけから挙げた候補です。</p>`;
    }
    const what = rvAll ? '違う手を選んだ場面' : '見直したい場面';
    return `<div class="rvt" role="tablist">${RVT.map(([k, t]) => `<button type="button" role="tab" aria-selected="${k === rvTab}" data-tab="${k}">${t}</button>`).join('')}</div>${head}
      ${!all && !th.n ? '' : `<h3>${what}</h3>${l.length ? `<p class="note">押すと、その場面を開きます。</p><div class="logs">${l.map(row).join('')}</div>` : '<p class="none">大きく損をした場面はありませんでした。</p>'}`}
      ${rest ? `<button type="button" class="go sub" id="rvMore">${rvAll ? '損の大きい場面だけにする' : `小さな差も見る（あと${rest}件）`}</button>` : ''}`;
  }
  async function reviewBox(rec) {
    const id = rec.id + '/' + rec.hands.length; let live = true, v = reviews.get(id); rvAll = false; if (!v) rvTab = 'all';
    const p = modal(`<h2>AI検討</h2><div id="rvBody"><p>全部の判断をAIと比べています。</p><progress id="rvBar" max="1" value="0" aria-label="検討の進み"></progress></div><button type="button" class="go ${v ? 'sub' : ''}" data-go="ok">閉じる</button>`);
    const paint = () => { const b = $('rvBody'); if (!b) return; b.innerHTML = reviewHtml(rec, v); if ($('rvMore')) $('rvMore').onclick = () => { rvAll = !rvAll; paint(); }; };
    $('rvBody').onclick = e => { const t = e.target.closest('[data-tab]'); if (t && v) { rvTab = t.dataset.tab; rvAll = false; paint(); $('modal').scrollTop = 0; } };
    if (v) paint(); else REVIEW.run(rec, x => { if (live && $('rvBar')) $('rvBar').value = x; return live; }).then(r => { if (!r) return; reviews.set(id, v = r); if (live) paint(); });
    const a = await p; live = false;
    if (!a.startsWith('rv-')) return false;
    const x = v.items[+a.slice(3)];
    cfg.adv = '1'; store.set('cfg', cfg); $('tgAdv').setAttribute('aria-pressed', true);
    if (!rp || rp.rec !== rec) await replay(rec);
    await openHand(x.n); goStep(x.k);
    return true;
  }

  // ---- AI同士の自動対戦 ----
  const AIS = [['2', 'つよい'], ['2f', 'つよい（先読みなし）'], ['2o', 'つよい（改良前）'], ['1', 'ふつう'], ['0', 'やさしい']];
  const seatOf = s => { const [lv, k] = s.split(':'), c = CAST.list[k]; return { level: +lv[0], style: { ...(c ? c.style : {}), ...(lv[1] === 'o' ? { old: 1 } : lv[1] === 'f' ? { flat: 1 } : {}) }, name: AIS.find(x => x[0] === lv)[1] + (c ? '・' + c.name : '') }; };
  function arenaHtml(names, S, n) {
    const m = new Map(); names.forEach((k, i) => m.set(k, ARENA.add(m.get(k) || ARENA.blank(), S[i])));
    const l = [...m].map(([k, s]) => ({ k, s, a: ARENA.avg(s), e: ARENA.err(s) })).sort((a, b) => a.a - b.a), pc = (a, b) => b ? (100 * a / b).toFixed(1) + '%' : '–', av = (a, b) => b ? Math.round(a / b) + '点' : '–';
    const gap = l.length > 1 ? l[1].a - l[0].a : 0, sure = l.length > 1 && n >= 100 && gap > l[0].e + l[1].e;
    return `<h3>${n}対局の結果</h3><p><b>${l.length < 2 ? '4人とも同じ設定です。' : sure ? `「${l[0].k}」がいちばん強い結果です（平均順位の差 ${gap.toFixed(2)}）。` : `上位2つの差（${gap.toFixed(2)}）はまだ誤差の範囲です。対局数を増やすとはっきりします。`}</b></p>
      ${l.map(({ k, s, a, e }) => `<section class="ai"><h4>${k}</h4><strong>${a.toFixed(2)}位<small>±${e.toFixed(2)}</small></strong><div class="rk" role="img" aria-label="1位から4位の割合 ${s.ranks.map(x => pc(x, s.n)).join('、')}">${s.ranks.map((x, i) => `<i class="k${i}" style="flex:${x}">${x / s.n > .12 ? `${i + 1}位 ${Math.round(100 * x / s.n)}%` : ''}</i>`).join('')}</div><dl class="nums">${[['平均ポイント', signed(+(s.pt / s.n).toFixed(1))], ['和了率', pc(s.win, s.h)], ['放銃率', pc(s.deal, s.h)], ['立直率', pc(s.riichi, s.h)], ['副露率', pc(s.call, s.h)], ['平均打点', av(s.wp, s.win)]].map(x => `<div><dt>${x[0]}</dt><dd>${x[1]}</dd></div>`).join('')}</dl></section>`).join('')}
      <p class="note">同じ牌山で席を入れ替えながら打たせています。同じ設定の席は1つにまとめ、±は95%の誤差の目安です。</p>`;
  }
  async function arenaBox() {
    const c = Object.assign({ s: ['2f:', '1:', '2f:', '1:'], r: '4', n: '40' }, store.get('arena')); let job = null;
    const opt = (l, v) => l.map(([k, t]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${t}</option>`).join('');
    const pick = (name, label, l) => `<fieldset><legend>${label}</legend>${l.map(([v, t]) => `<label><input type="radio" id="${name}-${v}" name="${name}" value="${v}" ${c[name.slice(2)] === v ? 'checked' : ''}><span>${t}</span></label>`).join('')}</fieldset>`;
    const p = modal(`<h2>AI対戦</h2><p>AI4人だけで何度も対局させ、どの打ち方が強いかを比べます。「つよい」はオーラスで先読みをするため、ほかより時間がかかります。</p><div class="ais">${c.s.map((s, i) => { const [a, b] = s.split(':'); return `<label for="aiL${i}">${i + 1}人目</label><select id="aiL${i}">${opt(AIS, a)}</select><select id="aiC${i}" aria-label="${i + 1}人目の打ち方">${opt([['', 'くせなし'], ...CAST.keys.map(k => [k, CAST.list[k].name])], b)}</select>`; }).join('')}</div>
      ${pick('arr', '対局', [['4', '東風戦'], ['8', '半荘戦']])}${pick('arn', '回数', [['40', '40'], ['200', '200'], ['1000', '1000']])}
      <button type="button" class="go" id="aiGo">始める</button><progress id="aiBar" max="1" value="0" aria-label="自動対戦の進み" hidden></progress><div id="aiOut" aria-live="polite"></div><button type="button" class="go sub" data-go="ok">閉じる</button>`);
    const get = n => document.querySelector(`[name="${n}"]:checked`).value;
    $('aiGo').onclick = async () => {
      if (job) return job.stop();
      c.s = [0, 1, 2, 3].map(i => $('aiL' + i).value + ':' + $('aiC' + i).value); c.r = get('arr'); c.n = get('arn'); store.set('arena', c);
      const seats = c.s.map(seatOf), names = seats.map(s => s.name); let last = 0;
      $('aiGo').textContent = '止める'; $('aiBar').hidden = false; $('aiBar').value = 0; $('aiOut').innerHTML = '<p>対局中です。画面を閉じずにお待ちください。</p>';
      const me = job = BATTLE.run(seats.map(({ level, style }) => ({ level, style })), +c.r, +c.n, (S, n) => { if (job !== me && job) return; if (!$('aiBar')) return; $('aiBar').value = n / +c.n; if (n && performance.now() - last > 900) { last = performance.now(); $('aiOut').innerHTML = arenaHtml(names, S, n); } });
      const { S, n } = await me.done; job = null;
      if (!$('aiGo')) return;
      $('aiGo').textContent = 'もう一度'; $('aiBar').hidden = true; $('aiOut').innerHTML = n ? arenaHtml(names, S, n) : '<p>まだ1局も終わっていません。</p>';
    };
    await p; if (job) job.stop();
  }

  // 実際に選んだ手の言い方
  function didText(d, t) {
    const n = { tsumo: 'ツモ和了', ron: 'ロン和了', pass: '鳴かずに進めた', pon: 'ポン', chi: 'チー', kan: 'カン', kyushu: '九種九牌' }[d.type];
    return d.type === 'riichi' ? `リーチして${tname(d.tile)}切り` : d.type === 'discard' ? tname(d.tile) + '切り' : d.use ? d.use.map(tname).join('') + 'で' + n : n;
  }

  // ---- 対局 ----
  function start(saved, practice) {
    closeReplay(); lesson = !!practice;
    pending = null; sel = null; riichiMode = false; $('acts').innerHTML = ''; $('fx').innerHTML = '';
    const level = saved ? saved.level ?? 1 : +cfg.level;
    if (saved && Array.isArray(saved.cast)) CAST.set(saved.cast);
    const stat = saved && saved.stat || STATS.blank();
    const log = LOG.open(saved && saved.log, { level, rounds: saved ? saved.rounds : +cfg.rounds, cast: [...CAST.seat] });
    const alive = async () => { if (g !== me) await new Promise(() => { }); while (!$('modal').hidden) { await sleep(150); if (g !== me) await new Promise(() => { }); } };
    const pace = n => sleep(cfg.speed === '1' ? n : n * .4);
    let greeted = false;
    const me = new Game({
      rounds: saved ? saved.rounds : +cfg.rounds, saved: saved && saved.game,
      async ask(p, o) {
        const done = log.slot();
        await alive();
        if (!p) { const a = await human(o); await alive(); done(a); return a; }
        const think = BRAIN.act(me, p, o, level, CAST.of(p).style); // 間を置くあいだに考える
        if (o.type === 'self') await pace(450 + Math.random() * 350);
        const a = await think; await alive(); done(a); return a;
      },
      async show(type, i) {
        await alive();
        if (type === 'start') {
          log.begin(me);
          store.set('game', { level, stat, log: log.rec.id, cast: [...CAST.seat], rounds: me.rounds, game: me.save() });
          bank = 20; auto.tgCut = auto.tgCall = false; for (const id in auto) $(id).setAttribute('aria-pressed', auto[id]);
          music('play'); snd('shuffle'); render(); if (!greeted) { greeted = true; talk(1 + Math.random() * 3 | 0, 'start'); } banner((me.round || me.honba ? '' : kindName(me.rounds) + '　') + me.roundName + (me.honba ? ` ${me.honba}本場` : '')); await pace(1200);
        } else if (type === 'draw') { drew = true; render(); if (!i.p) snd('draw'); }
        else if (type === 'discard') { takeOff(i); lastNew = i.t; snd(isDora(i.t) ? 'dora' : 'tile'); render(); lastNew = fly = null; drew = false; await pace(360); }
        else if (type === 'call') { snd(i.riichi ? 'riichi' : i.name === 'カン' ? 'kan' : 'call'); if (i.riichi) { music('riichi'); cutin(i.p, '立直', 1, 1300, voice(i.p, 'riichi')); await sleep(calm() ? 750 : 1250); } else { render(); say(i.p, i.name, true); voice(i.p, { ポン: 'pon', チー: 'chi', カン: 'kan' }[i.name] || 'kan'); await pace(750); } }
        else if (type === 'stick') render();
        else if (type === 'result') { log.commit(me, i, resultText(i)); STATS.addHand(stat, i, me.ps); await onResult(i); }
        else if (type === 'end') {
          store.set('game', null); log.finish(i); me.turn = -1; render(); snd(i[0].p ? 'lose' : 'big');
          const mine = i.findIndex(x => !x.p);
          STATS.add({ level, rounds: me.rounds, rank: mine + 1, score: i[mine].score, pt: +i[mine].pt.toFixed(1), s: stat });
          const next = await modal(`<h2>終局 ${i[0].p === 0 ? 'おめでとうございます、1位です' : `あなたは${i.findIndex(x => !x.p) + 1}位`}</h2>${quote(i[0].p, 'first')}${quote(i[3].p, 'last', false)}${rankList(i.map(x => x.p), (p, n) => `<span class="s">${i[n].score}</span><span class="x ${cls(i[n].pt)}">${signed(+i[n].pt.toFixed(1))}</span>`)}<button type="button" class="go" data-go="review">AI検討を見る</button><button type="button" class="go sub" data-go="ok">最初の画面へ</button><div class="two"><button type="button" class="go sub" data-go="log">この対局の牌譜</button><button type="button" class="go sub" data-go="stats">戦績を見る</button></div>`);
          if (next === 'review') { if (await reviewBox(log.rec)) return; }
          if (next === 'log') return void replay(log.rec);
          if (next === 'stats') await statsBox();
          home();
        }
      }
    });
    g = me; me.play();
  }
  const cover = () => `<div class="cover">${CASTLE}<div class="row">${['mush', 'mage', 'hero', 'warrior', 'maou', 'dragon'].map(k => CAST.pic(k, false)).join('')}</div><div class="edge"></div><div class="ts">${[0, 16, 72, 108, 112, 116, 120, 124, 128, 132].map(t => tile(t)).join('')}</div></div>`;
  async function home(toLog) {
    closeReplay(); g = null; VOICE.stop(); CAST.set(castCfg()); music('home'); pending = null; $('acts').innerHTML = ''; $('waits').hidden = true;
    for (const id of ['seats', 'core', 'people', 'hand', 'info']) $(id).innerHTML = '';
    for (;;) {
      await ACCOUNT.gate({ modal, esc, cover: cover() });
      const s = store.get('game');
      const a = toLog === true ? 'log' : await modal(`${cover()}
        <div class="in"><h1>冒険者の雀卓</h1><p>勇者も魔王も、今夜は同じ卓。CPU3人と打つ四人打ち麻雀です。</p><button type="button" class="acbtn" id="acBtn" data-go="account">${ACCOUNT.label()}</button>
        ${radio('rounds', '対局', [['4', '東風戦'], ['8', '半荘戦']])}${radio('level', 'CPUの強さ', [['0', 'やさしい'], ['1', 'ふつう'], ['2', 'つよい']])}${radio('timer', '持ち時間', [['0', 'なし'], ['1', '5+20秒']])}${radio('speed', '進む速さ', [['1', 'ふつう'], ['0', '速い']])}
        ${s ? `<button type="button" class="go" data-go="cont">続きから(この局の最初から)</button>` : ''}<button type="button" class="go ${s ? 'sub' : ''}" data-go="new">新しく対局する</button><button type="button" class="go learn" data-go="study">学ぶ<small>ルール・点数計算・問題・学習履歴</small></button><div class="two six"><button type="button" class="go sub" data-go="cast">キャラクター</button><button type="button" class="go sub" data-go="audio">音楽と声</button><button type="button" class="go sub" data-go="skins">着せ替え</button><button type="button" class="go sub" data-go="stats">戦績</button><button type="button" class="go sub" data-go="log">牌譜</button><button type="button" class="go sub" data-go="arena">AI対戦</button><button type="button" class="go sub" data-go="rules">ルールと役</button></div><button type="button" class="go sub quit" data-go="quit">アプリを終了する</button></div>`, 'home');
      toLog = false;
      if (a === 'quit') return quit();
      if (a === 'account') { await ACCOUNT.open({ modal, esc, cover: cover() }); continue; }
      if (a === 'log') { const r = await logBox(); if (r) { snd('click'); return replay(r); } continue; }
      if (a === 'arena') { await arenaBox(); continue; }
      if (a === 'study') {
        if (await studyBox({ play: true, saved: !!s }) !== 'tryout') continue;
        Object.assign(cfg, { level: '0', rounds: '4' }); store.set('cfg', cfg);
        return start(null, true);
      }
      if (a === 'stats') { await statsBox(); continue; }
      if (a === 'cast') { await castBox(); continue; }
      if (a === 'audio') { await audioBox(); continue; }
      if (a === 'skins') { await skinBox(); continue; }
      if (a === 'rules') { await rules(); continue; }
      snd('click');
      return start(a === 'cont' ? s : null);
    }
  }
  new ResizeObserver(layout).observe($('app')); addEventListener('resize', layout);
  ACCOUNT.onChange = () => { if ($('acBtn')) $('acBtn').innerHTML = ACCOUNT.label(); };
  layout(); home(); STATS.connect(); STUDY.connect(); LOG.connect();
  window.KEMONO = { get g() { return g; }, get pending() { return pending; }, answer, start, layout };
})();
