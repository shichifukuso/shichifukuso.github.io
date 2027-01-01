// BGM: すべてオリジナルの曲。楽譜をその場で演奏して1周ぶんの音を作り、つなぎ目なく繰り返す
const BGM = (() => {
  // 楽譜の書き方: 音名+オクターブ/長さ(8分音符いくつ分か)。r は休み。和音は小節ごと
  const SONGS = {
    kingdom: { name: '王国の朝', bpm: 108, bar: 8, lead: 'brass', style: 'march',
      ch: 'C C F G C Am F G Am F C G F G C C | F F C C Dm G C C7 F Fm C Am Dm G C G',
      m: `c5/3 g4/1 c5/2 e5/2 g5/4 e5/2 c5/2 a5/3 g5/1 f5/2 a5/2 g5/6 r/2 e5/3 f5/1 g5/2 c6/2 b5/2 a5/2 e5/4 f5/3 e5/1 d5/2 f5/2 g5/4 d5/4
          c5/3 d5/1 e5/2 a5/2 a5/3 g5/1 f5/4 e5/3 f5/1 g5/2 e5/2 d5/6 g4/2 a4/2 c5/2 f5/2 e5/2 d5/2 e5/2 f5/2 b4/2 c5/6 e5/2 c5/6 r/2
          a5/4 c6/4 a5/3 g5/1 f5/4 g5/4 e5/4 g5/3 f5/1 e5/4 f5/4 a5/4 g5/2 f5/2 d5/2 b4/2 c5/4 e5/4 g5/6 a5/1 b5/1
          c6/4 a5/4 g#5/4 f5/4 g5/3 e5/1 c5/2 e5/2 a5/4 e5/4 f5/2 e5/2 d5/2 a5/2 g5/4 b5/4 c6/6 g5/2 g5/4 d5/4` },
    tavern: { name: '冒険者の酒場', bpm: 176, bar: 6, lead: 'fiddle', style: 'jig',
      ch: 'D D G A D D A D D D G A Bm G A D | G G D D G D Em A G G D Bm Em A D D',
      m: `a4/1 d5/1 f#5/1 a5/2 f#5/1 g5/1 f#5/1 e5/1 f#5/2 d5/1 b4/1 d5/1 g5/1 b5/2 g5/1 a5/1 g5/1 f#5/1 e5/2 a4/1
          a4/1 d5/1 f#5/1 a5/2 f#5/1 b5/1 a5/1 f#5/1 a5/2 f#5/1 e5/1 f#5/1 g5/1 f#5/1 e5/1 c#5/1 d5/3 d5/2 r/1
          f#5/1 f#5/1 e5/1 f#5/2 a5/1 d6/1 c#6/1 b5/1 a5/2 f#5/1 g5/1 a5/1 b5/1 d6/2 b5/1 a5/1 b5/1 a5/1 e5/2 g5/1
          f#5/1 e5/1 d5/1 b4/2 d5/1 g5/1 f#5/1 e5/1 d5/2 b4/1 c#5/1 e5/1 a5/1 g5/1 e5/1 c#5/1 d5/3 d5/3
          b5/2 b5/1 d6/2 b5/1 a5/1 g5/1 a5/1 b5/3 a5/2 a5/1 f#5/2 d5/1 e5/1 f#5/1 g5/1 a5/3 b5/2 b5/1 d6/2 b5/1 a5/1 f#5/1 d5/1 f#5/3
          g5/1 f#5/1 e5/1 b5/2 g5/1 e5/3 c#5/3 b5/2 b5/1 d6/2 b5/1 g5/1 a5/1 b5/1 d6/3 a5/1 f#5/1 d5/1 a5/2 f#5/1 d5/1 f#5/1 b5/1 f#5/3
          e5/1 g5/1 b5/1 e6/2 b5/1 a5/1 g5/1 e5/1 c#5/2 e5/1 d5/1 f#5/1 a5/1 d6/2 a5/1 d5/3 r/3` },
    meadow: { name: '草原の旅路', bpm: 92, bar: 8, lead: 'flute', style: 'arp',
      ch: 'F C Dm Bb F C Bb C F C Dm Am Bb F Gm C | Bb C Am Dm Bb C F F7 Bb C Am Dm Gm C F C',
      m: `c5/3 f5/1 a5/4 g5/3 f5/1 e5/2 g5/2 f5/3 e5/1 d5/2 f5/2 d5/6 r/2 c5/3 f5/1 a5/2 c6/2 g5/6 e5/2 f5/2 d5/2 bb4/2 d5/2 c5/6 r/2
          c6/3 a5/1 f5/4 g5/2 a5/2 g5/2 e5/2 f5/2 a5/2 d6/4 c6/6 a5/2 bb5/3 a5/1 g5/2 f5/2 a5/4 f5/4 g5/3 a5/1 bb5/2 g5/2 c5/6 r/2
          d6/4 bb5/4 c6/4 g5/4 a5/3 g5/1 e5/2 c5/2 f5/6 a5/2 bb5/4 f5/4 g5/3 a5/1 bb5/2 g5/2 a5/6 g5/2 f5/6 r/2
          d6/3 c6/1 bb5/4 c6/3 bb5/1 g5/4 a5/2 c6/2 e5/2 g5/2 f5/6 d5/2 g5/3 a5/1 bb5/2 d6/2 c6/2 g5/2 e5/2 g5/2 f5/6 a5/2 g5/4 e5/4` },
    castle: { name: '月夜の古城', bpm: 132, bar: 6, lead: 'box', style: 'waltz',
      ch: 'Am Am Dm Dm E E Am Am F F C C Dm E Am E | F F G G C C Am Am Dm Dm Am Am B7 B7 E E',
      m: `e5/4 a5/2 g#5/2 a5/2 b5/2 c6/4 a5/2 f5/6 b5/4 g#5/2 e5/6 c5/2 b4/2 c5/2 a4/6 a5/4 c6/2 f5/2 g5/2 a5/2 g5/4 e5/2 c5/6
          d5/2 f5/2 a5/2 g#5/2 b5/2 e5/2 a5/6 e5/6 c6/4 a5/2 f5/2 a5/2 c6/2 b5/4 g5/2 d5/6 e5/2 g5/2 c6/2 b5/2 c6/2 g5/2 a5/6 e5/6
          f5/2 a5/2 d6/2 c6/4 a5/2 e5/2 a5/2 c6/2 b5/4 a5/2 d#5/2 f#5/2 a5/2 b5/4 f#5/2 g#5/6 r/2 e5/2 e5/2` },
    battle: { name: '決戦のとき', bpm: 152, bar: 8, lead: 'brass', style: 'drive',
      ch: 'Em Em C D Em Em C B Em G C D Am C B B | C D Em Em C D G B Am Em C G Am C B B',
      m: `e5/3 b4/1 e5/2 g5/2 f#5/3 e5/1 b4/4 c5/2 e5/2 g5/2 e5/2 f#5/3 e5/1 d5/4 e5/3 b4/1 e5/2 g5/2 b5/3 a5/1 g5/4 a5/2 g5/2 e5/2 c5/2 d#5/6 r/2
          b5/3 g5/1 e5/2 g5/2 d6/4 b5/4 c6/2 b5/2 g5/2 e5/2 a5/3 f#5/1 d5/4 c6/2 a5/2 e5/2 a5/2 g5/2 e5/2 c5/2 e5/2 f#5/4 d#5/4 b4/2 d#5/2 f#5/2 a5/2
          g5/4 e5/2 g5/2 a5/4 f#5/2 a5/2 b5/6 g5/2 e5/6 r/2 g5/2 e5/2 c5/2 g5/2 a5/2 f#5/2 d5/2 a5/2 b5/4 d6/4 d#6/4 b5/4
          c6/3 b5/1 a5/4 b5/3 a5/1 g5/4 g5/2 a5/2 b5/2 c6/2 d6/4 b5/4 c6/2 a5/2 e5/2 a5/2 g5/2 e5/2 g5/2 c6/2 b5/6 a5/2 f#5/2 d#5/2 b4/4` },
    throne: { name: '魔王の玉座', bpm: 76, bar: 8, lead: 'organ', style: 'dark',
      ch: 'Cm Cm Ab G Cm Fm Ab G Cm Bb Ab Fm Db Cm G G | Fm Fm Cm Cm Ab Bb Eb G Fm Cm Db Ab Fm G Cm G',
      m: `c5/4 eb5/2 d5/2 g5/6 f5/2 eb5/4 c5/4 d5/4 b4/4 c5/4 g5/4 ab5/4 f5/4 eb5/2 c5/2 ab4/4 b4/6 r/2
          g5/4 c6/2 b5/2 bb5/4 f5/4 ab5/4 eb5/4 f5/2 g5/2 ab5/4 f5/4 db5/4 eb5/4 c5/4 d5/4 g5/4 b4/6 r/2
          ab5/4 f5/2 ab5/2 c6/6 ab5/2 g5/4 eb5/4 c5/6 g5/2 ab5/2 g5/2 eb5/2 c5/2 d5/4 f5/4 g5/4 bb5/4 b5/4 g5/4
          c6/4 ab5/4 g5/4 eb5/4 f5/4 ab5/4 eb5/4 c5/4 ab5/2 g5/2 f5/2 ab5/2 g5/4 d5/4 c5/6 r/2 b4/4 d5/4` }
  };
  const SEMI = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
  const midi = s => { const x = /^([a-g])([#b]?)(\d)$/.exec(s); if (!x) throw Error('音名 ' + s); return SEMI[x[1]] + (x[2] === '#' ? 1 : x[2] === 'b' ? -1 : 0) + 12 * (+x[3] + 1); };
  const hz = m => 440 * 2 ** ((m - 69) / 12);
  const chord = s => { const x = /^([A-G])([#b]?)(m?)(7?)$/.exec(s), r = (SEMI[x[1].toLowerCase()] + (x[2] === '#' ? 1 : x[2] === 'b' ? -1 : 0) + 12) % 12; return { r, t: [0, x[3] ? 3 : 4, 7, ...(x[4] ? [10] : [])] }; };
  // 楽譜 → 旋律[開始,長さ,音] と 小節ごとの和音(単位は8分音符)
  function score(k) {
    const s = SONGS[k], bars = s.ch.split(/[\s|]+/).filter(Boolean).map(chord), notes = []; let at = 0;
    for (const w of s.m.trim().split(/\s+/)) { const [n, l] = w.split('/'); if (n !== 'r') notes.push([at, +l, midi(n)]); at += +l; }
    return { ...s, bars, notes, len: bars.length * s.bar, mlen: at };
  }
  const RATE = 32000, TAIL = 2.5;
  async function build(k) {
    const s = score(k), u = 30 / s.bpm, dur = s.len * u, OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const N = Math.round(dur * RATE), c = new OAC(2, N + Math.ceil(TAIL * RATE), RATE);
    const dry = c.createGain(), wet = c.createConvolver(), wg = c.createGain(); dry.connect(c.destination);
    const ir = c.createBuffer(2, RATE * 1.8, RATE); for (let q = 0; q < 2; q++) { const x = ir.getChannelData(q); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length) ** 3.2; }
    wet.buffer = ir; wg.gain.value = s.style === 'dark' || s.style === 'waltz' ? .5 : .3; wet.connect(wg).connect(c.destination);
    const nb = c.createBuffer(1, RATE, RATE); { const x = nb.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; }
    const pan = v => { const p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); if (p.pan) p.pan.value = v; p.connect(dry); p.connect(wet); return p; };
    const P = { l: pan(-.35), r: pan(.35), m: pan(0) };
    // type/倍音, 音量, 立ち上がり, 減衰の仕方
    function voice(t, m, len, vol, o) {
      const g = c.createGain(), f = c.createBiquadFilter(), end = t + len; f.type = 'lowpass'; f.frequency.value = o.cut || 4000; g.connect(f); f.connect(P[o.to || 'm']);
      g.gain.setValueAtTime(.0001, t);
      if (o.pluck) { g.gain.linearRampToValueAtTime(vol, t + .005); g.gain.exponentialRampToValueAtTime(.0004, t + o.pluck); }
      else { const a = Math.min(o.att || .03, len * .4); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.setValueAtTime(vol, Math.max(t + a, end - .05)); g.gain.linearRampToValueAtTime(.0001, end + (o.rel || .08)); }
      const stop = o.pluck ? t + o.pluck : end + (o.rel || .08);
      for (const [ty, mul, v, det] of o.w) { const x = c.createOscillator(), h = c.createGain(); x.type = ty; x.frequency.value = hz(m) * mul; x.detune.value = det || 0; h.gain.value = v; x.connect(h).connect(g);
        if (o.vib && len > .3) { const l = c.createOscillator(), d = c.createGain(); l.frequency.value = 5.2; d.gain.setValueAtTime(0, t); d.gain.linearRampToValueAtTime(o.vib, t + .35); l.connect(d).connect(x.detune); l.start(t); l.stop(stop); }
        x.start(t); x.stop(stop); }
    }
    const I = {
      brass: { w: [['sawtooth', 1, .5, 0], ['sawtooth', 1, .4, 6], ['sine', 1, .4, 0]], cut: 2100, att: .035, vib: 8, vol: .17 },
      fiddle: { w: [['sawtooth', 1, .5, 0], ['triangle', 1, .5, 0]], cut: 3000, att: .02, vib: 12, vol: .16 },
      flute: { w: [['sine', 1, .8, 0], ['triangle', 1, .25, 0], ['sine', 2, .1, 0]], cut: 4500, att: .06, vib: 14, rel: .14, vol: .24 },
      box: { w: [['sine', 1, .8, 0], ['sine', 4, .16, 0], ['triangle', 2, .16, 0]], cut: 7000, pluck: 1.5, vol: .26 },
      organ: { w: [['square', .5, .2, 0], ['sawtooth', 1, .35, 0], ['sine', 2, .25, 0]], cut: 1500, att: .05, rel: .2, vol: .17 },
      lute: { w: [['triangle', 1, .8, 0], ['sawtooth', 1, .2, 0]], cut: 2600, pluck: .5 },
      harp: { w: [['triangle', 1, .8, 0], ['sine', 2, .25, 0]], cut: 4200, pluck: 1.1 },
      strings: { w: [['sawtooth', 1, .4, -7], ['sawtooth', 1, .4, 7]], cut: 1100, att: .18, rel: .3 },
      bass: { w: [['triangle', 1, .8, 0], ['sine', 1, .4, 0]], cut: 900, att: .012, rel: .06 }
    };
    const play = (i, at, len, m, vol, to) => voice(at * u, m, len * u, vol ?? I[i].vol, to ? { ...I[i], to } : I[i]);
    const hit = (at, f, q, len, vol, type = 'bandpass', to = 'm') => { const t = at * u, x = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); x.buffer = nb; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0004, t + len); x.connect(b).connect(g).connect(P[to]); x.start(t, (at * .37) % .6); x.stop(t + len); };
    const drum = (at, vol, f = 120) => { const t = at * u, x = c.createOscillator(), g = c.createGain(); x.frequency.setValueAtTime(f, t); x.frequency.exponentialRampToValueAtTime(f * .4, t + .16); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0004, t + .28); x.connect(g).connect(P.m); x.start(t); x.stop(t + .3); };
    const near = (pc, lo) => lo + ((pc - lo) % 12 + 12) % 12;
    for (const [at, l, m] of s.notes) play(s.lead, at, l * .94, m);
    s.bars.forEach((b, i) => {
      const at = i * s.bar, bs = near(b.r, 36), ch = b.t.map(x => near(b.r + x, 55)).sort((x, y) => x - y), half = i >= s.bars.length / 2;
      if (s.style === 'march') {
        play('bass', at, 1.6, bs, .3); play('bass', at + 4, 1.6, near(b.r + 7, 36), .26);
        ch.forEach(n => play('strings', at, 7.6, n, .05, 'l')); [2, 6].forEach(q => ch.forEach(n => play('lute', at + q, 1, n + 12, .05, 'r')));
        drum(at, .3); drum(at + 4, .22); [2, 6, 7].forEach(q => hit(at + q, 1900, .8, .09, q === 7 ? .05 : .09, 'bandpass', 'r'));
      } else if (s.style === 'jig') {
        play('bass', at, 1.7, bs, .3); play('bass', at + 3, 1.7, near(b.r + 7, 36), .24);
        [1, 2, 4, 5].forEach(q => ch.forEach(n => play('lute', at + q, 1, n, q % 3 === 2 ? .085 : .06, 'l')));
        drum(at, .3, 95); drum(at + 3, .2, 95); [2, 5].forEach(q => hit(at + q, 5200, 1.2, .05, .06, 'bandpass', 'r'));
      } else if (s.style === 'arp') {
        play('bass', at, 7.4, bs, .2); [0, 1, 2, 3, 2, 1, 2, 1].forEach((q, j) => play('harp', at + j, 1, q > 2 ? ch[0] + 12 : ch[q], .12, j % 2 ? 'r' : 'l'));
        if (half) ch.forEach(n => play('strings', at, 7.8, n, .04, 'r'));
      } else if (s.style === 'waltz') {
        play('bass', at, 5.4, bs, .2); [2, 4].forEach(q => ch.forEach(n => play('harp', at + q, 1, n, .075, q === 2 ? 'l' : 'r')));
        if (half) ch.forEach(n => play('strings', at, 5.8, n, .035, 'l'));
      } else if (s.style === 'drive') {
        [0, 1, 2, 3, 4, 5, 6, 7].forEach(q => play('bass', at + q, .8, q === 3 || q === 7 ? bs + 12 : bs, q % 4 ? .2 : .29));
        ch.forEach(n => play('strings', at, 7.6, n, .055, 'l')); [0, 3, 6].forEach(q => ch.forEach(n => play('lute', at + q, 1, n + 12, .055, 'r')));
        drum(at, .4); drum(at + 3, .28); drum(at + 4, .34); [2, 6].forEach(q => hit(at + q, 1700, .7, .13, .2)); [1, 3, 5, 7].forEach(q => hit(at + q, 7000, 1, .035, .05, 'highpass', 'r'));
      } else {
        play('bass', at, 7.6, bs, .27); play('bass', at, 7.6, bs + 7, .08); ch.forEach(n => play('strings', at, 8, n, .065, 'l'));
        [0, 1, 2, 1].forEach((q, j) => play('harp', at + j * 2, 1, ch[q] - (q ? 0 : 12), .09, 'r')); drum(at, .42, 80); if (i % 2) { drum(at + 6, .2, 80); drum(at + 7, .28, 80); }
      }
    });
    const raw = await new Promise((ok, ng) => { const p = c.startRendering(); if (p && p.then) p.then(ok, ng); else c.oncomplete = e => ok(e.renderedBuffer); });
    // 終わりの響きを頭に重ねて、つなぎ目をなくす。音量もここでそろえる
    const ch2 = [0, 1].map(q => { const x = raw.getChannelData(q), y = x.slice(0, N); for (let i = N; i < x.length; i++) y[i - N] += x[i]; return y; });
    let e = 0, pk = 0; for (const y of ch2) for (let i = 0; i < N; i++) { e += y[i] * y[i]; const a = Math.abs(y[i]); if (a > pk) pk = a; }
    const gain = Math.min(.13 / Math.sqrt(e / N / 2), .92 / pk);
    for (const y of ch2) for (let i = 0; i < N; i++) y[i] *= gain;
    return { data: ch2, N, dur };
  }
  // ---- 再生 ----
  const cache = new Map(); let now = null, want = null, vol = .5, master = null, ac = null, ducked = 0, dt = 0;
  async function load(k) {
    if (cache.has(k)) { const p = cache.get(k); cache.delete(k); cache.set(k, p); return p; }
    const p = build(k); cache.set(k, p); p.catch(() => cache.delete(k));
    while (cache.size > 4) cache.delete(cache.keys().next().value);
    return p;
  }
  const target = () => vol * (ducked ? .35 : 1);
  function fade() { if (master) { const t = ac.currentTime; master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(target(), t, .12); } }
  function halt(x, s = .5) { const t = ac.currentTime; x.g.gain.cancelScheduledValues(t); x.g.gain.setTargetAtTime(0, t, s / 3); x.s.stop(t + s * 2); }
  async function play(k) {
    if (want === k) return; want = k;
    if (!k || !vol) { if (now) { halt(now); now = null; } return; }
    try {
      const b = await load(k);
      if (want !== k) return;
      ac = SOUND.context(); if (!ac) { want = null; return; }
      if (!master) { master = ac.createGain(); master.gain.value = target(); master.connect(ac.destination); }
      if (now) { halt(now); now = null; }
      const buf = ac.createBuffer(2, b.N, RATE); b.data.forEach((d, q) => buf.copyToChannel(d, q));
      const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf; s.loop = true; s.connect(g).connect(master);
      g.gain.setValueAtTime(0, ac.currentTime); g.gain.linearRampToValueAtTime(1, ac.currentTime + .4); s.start(); now = { k, s, g };
    } catch { want = null; }
  }
  // 声が出ている間は音量を下げる
  function duck(sec) { clearTimeout(dt); ducked = sec > 0; fade(); if (sec > 0) dt = setTimeout(() => { ducked = false; fade(); }, sec * 1000); }
  return { SONGS, score, build, play, duck, preload: k => { if (k) load(k).catch(() => { }); }, set volume(v) { const was = vol; vol = v; if (!v && now) { halt(now); now = null; want = null; } if (!was && v) want = null; fade(); }, get playing() { return now && now.k; } };
})();
