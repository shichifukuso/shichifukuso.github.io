// BGM: assets/music/ の録音した曲をつなぎ目なく繰り返す。ファイルが読めないときは、楽譜をその場で演奏して1周ぶんの音を作る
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
  // ---- 録音した曲（assets/music/bgm_<キー>.mp3）----
  // ファイルがあればこちらを流し、読めないときは上の楽譜の曲を流す。ファイルは頭から最後までで1周になっている
  // n: 1周の長さ(44.1kHzのサンプル数)  g: 曲ごとの音量  fp: 0.1秒目からの波形。ブラウザが頭に無音を足しても、これで本当の始まりを探す
  const FILES = {
    kingdom: { n: 3192840, g: 0.923, fp: [0.099,0.105,0.117,0.116,0.101,0.086,0.06,0.018,0.004,0.042,0.092,0.11,0.099,0.085,0.079,0.076,0.066,0.05,0.038,0.029,0.015,0.002,0.002,0.008,0.024,0.056,0.086,0.088,0.058,0.009,-0.036,-0.067,-0.09,-0.11,-0.125,-0.127,-0.114,-0.088,-0.053,-0.02,0.006,0.02,-0.006,-0.067,-0.102,-0.089,-0.054,-0.012,0.022,0.036,0.058,0.095,0.103,0.061,0.017,0.027,0.079,0.1,0.055,0.001,0.005,0.057,0.09,0.071,0.024,-0.014,-0.032,-0.037,-0.034,-0.029,-0.032,-0.041,-0.036,-0.009,0.02,0.031,0.034,0.045,0.051,0.029,-0.007,-0.029,-0.034,-0.034,-0.039,-0.054,-0.063,-0.046,-0.014,0.001,-0.018,-0.047,-0.055,-0.041,-0.022,-0.004,0.014,0.017,-0.002,-0.009,0.018,0.038,0.025,0.009,0.008,-0.007,-0.054,-0.106,-0.116,-0.074,-0.028,-0.021,-0.04,-0.041,-0.021,-0.015,-0.028,-0.059,-0.107,-0.132,-0.102,-0.053,-0.038,-0.065,-0.107,-0.144,-0.171,-0.173] },
    tavern: { n: 2972340, g: 0.989, fp: [-0.263,-0.242,-0.22,-0.207,-0.198,-0.187,-0.168,-0.152,-0.134,-0.11,-0.11,-0.113,-0.091,-0.08,-0.09,-0.1,-0.109,-0.108,-0.093,-0.079,-0.07,-0.061,-0.045,-0.035,-0.045,-0.047,-0.043,-0.055,-0.043,-0.011,-0.008,-0.006,0.01,0.022,0.036,0.049,0.058,0.068,0.056,0.046,0.073,0.081,0.05,0.029,0.033,0.053,0.07,0.079,0.1,0.124,0.132,0.138,0.137,0.124,0.109,0.096,0.093,0.092,0.063,0.043,0.061,0.076,0.065,0.047,0.042,0.047,0.031,-0.001,-0.014,-0.016,-0.035,-0.053,-0.049,-0.043,-0.048,-0.047,-0.025,0.001,0.01,0.006,0.018,0.052,0.069,0.051,0.038,0.05,0.059,0.042,0.024,0.041,0.068,0.058,0.043,0.057,0.069,0.074,0.073,0.052,0.04,0.047,0.037,0.029,0.045,0.051,0.048,0.061,0.065,0.051,0.053,0.076,0.083,0.06,0.049,0.064,0.058,0.032,0.031,0.043,0.047,0.055,0.073,0.094,0.112,0.125,0.142,0.146,0.108,0.074] },
    meadow: { n: 2751840, g: 1, fp: [-0.009,-0.002,0.005,0.01,0.009,0.005,0.002,0,0.002,0.01,0.018,0.028,0.041,0.056,0.069,0.08,0.089,0.098,0.099,0.098,0.108,0.122,0.131,0.141,0.154,0.167,0.172,0.168,0.164,0.168,0.175,0.184,0.194,0.199,0.197,0.194,0.187,0.178,0.161,0.136,0.113,0.09,0.07,0.06,0.06,0.061,0.066,0.076,0.085,0.086,0.081,0.068,0.051,0.04,0.031,0.02,0.012,0.005,-0.011,-0.033,-0.052,-0.067,-0.08,-0.093,-0.103,-0.11,-0.121,-0.132,-0.138,-0.143,-0.152,-0.167,-0.184,-0.196,-0.21,-0.228,-0.242,-0.253,-0.262,-0.266,-0.264,-0.259,-0.251,-0.243,-0.23,-0.212,-0.202,-0.202,-0.203,-0.202,-0.203,-0.205,-0.202,-0.195,-0.192,-0.189,-0.186,-0.189,-0.206,-0.236,-0.271,-0.297,-0.312,-0.324,-0.331,-0.33,-0.324,-0.317,-0.313,-0.315,-0.321,-0.328,-0.334,-0.338,-0.334,-0.324,-0.317,-0.313,-0.309,-0.302,-0.291,-0.28,-0.269,-0.257,-0.242,-0.233,-0.231,-0.228] },
    castle: { n: 2848860, g: 0.933, fp: [-0.056,-0.055,-0.051,-0.044,-0.034,-0.023,-0.01,0.003,0.013,0.019,0.025,0.03,0.033,0.034,0.037,0.041,0.048,0.054,0.06,0.066,0.073,0.082,0.089,0.096,0.103,0.111,0.117,0.12,0.124,0.125,0.124,0.121,0.118,0.115,0.114,0.113,0.112,0.111,0.11,0.107,0.104,0.101,0.099,0.096,0.094,0.093,0.092,0.093,0.096,0.099,0.104,0.111,0.117,0.12,0.122,0.125,0.126,0.126,0.126,0.123,0.119,0.113,0.107,0.102,0.097,0.092,0.088,0.087,0.085,0.082,0.079,0.076,0.074,0.072,0.068,0.064,0.059,0.054,0.048,0.038,0.027,0.017,0.005,-0.011,-0.027,-0.041,-0.052,-0.062,-0.071,-0.077,-0.082,-0.086,-0.09,-0.092,-0.096,-0.098,-0.097,-0.097,-0.096,-0.095,-0.096,-0.094,-0.089,-0.083,-0.076,-0.069,-0.06,-0.049,-0.038,-0.026,-0.015,-0.002,0.012,0.026,0.039,0.051,0.062,0.074,0.086,0.098,0.11,0.122,0.133,0.143,0.15,0.154,0.156,0.156] },
    throne: { n: 3333960, g: 0.832, fp: [-0.435,-0.453,-0.474,-0.489,-0.495,-0.498,-0.499,-0.498,-0.495,-0.488,-0.481,-0.477,-0.468,-0.453,-0.43,-0.399,-0.364,-0.331,-0.298,-0.271,-0.25,-0.229,-0.207,-0.187,-0.173,-0.168,-0.171,-0.178,-0.186,-0.196,-0.21,-0.231,-0.253,-0.274,-0.296,-0.318,-0.339,-0.362,-0.379,-0.387,-0.385,-0.377,-0.364,-0.351,-0.342,-0.334,-0.328,-0.325,-0.328,-0.333,-0.328,-0.312,-0.296,-0.284,-0.272,-0.257,-0.241,-0.23,-0.232,-0.24,-0.251,-0.256,-0.243,-0.214,-0.182,-0.155,-0.132,-0.114,-0.095,-0.078,-0.065,-0.049,-0.032,-0.018,-0.009,-0.002,0.007,0.014,0.018,0.021,0.031,0.049,0.07,0.087,0.096,0.095,0.082,0.066,0.046,0.025,0.013,0.008,0.005,0.008,0.02,0.036,0.049,0.048,0.036,0.031,0.04,0.061,0.088,0.112,0.131,0.148,0.158,0.157,0.15,0.139,0.128,0.123,0.119,0.113,0.103,0.094,0.09,0.086,0.082,0.087,0.101,0.111,0.117,0.117,0.109,0.093,0.071,0.048] },
    battle: { n: 2928240, g: 1, fp: [-0.076,-0.074,-0.053,-0.029,-0.029,-0.035,-0.018,0.019,0.042,0.04,0.038,0.052,0.083,0.113,0.104,0.074,0.072,0.088,0.087,0.081,0.126,0.193,0.188,0.154,0.171,0.209,0.235,0.248,0.23,0.197,0.191,0.191,0.157,0.115,0.106,0.134,0.184,0.198,0.169,0.164,0.171,0.151,0.125,0.113,0.125,0.132,0.093,0.065,0.091,0.106,0.066,-0.007,-0.074,-0.102,-0.117,-0.164,-0.2,-0.176,-0.142,-0.132,-0.104,-0.059,-0.036,-0.021,0,0.013,0.016,0.029,0.03,-0.007,-0.03,-0.023,-0.029,-0.019,0.035,0.069,0.057,0.04,0.051,0.078,0.08,0.066,0.071,0.084,0.073,0.051,0.044,0.045,0.059,0.09,0.105,0.098,0.095,0.09,0.094,0.119,0.144,0.162,0.16,0.13,0.112,0.124,0.145,0.167,0.18,0.169,0.146,0.149,0.183,0.195,0.149,0.078,0.04,0.033,0.013,0.01,0.065,0.111,0.115,0.117,0.12,0.111,0.103,0.094,0.078,0.076,0.085,0.077] },
    study: { n: 5397840, g: 0.966, fp: [0.057,0.053,0.051,0.048,0.043,0.039,0.035,0.032,0.027,0.023,0.02,0.016,0.013,0.011,0.009,0.007,0.005,0.003,0.001,-0,-0.002,-0.002,-0.002,-0.002,-0.001,0,0.002,0.005,0.008,0.011,0.015,0.019,0.023,0.026,0.029,0.032,0.035,0.037,0.04,0.042,0.044,0.047,0.049,0.05,0.051,0.051,0.052,0.052,0.052,0.052,0.051,0.051,0.05,0.05,0.05,0.051,0.053,0.054,0.055,0.054,0.054,0.054,0.055,0.057,0.059,0.061,0.064,0.068,0.071,0.074,0.076,0.079,0.08,0.08,0.081,0.082,0.082,0.081,0.081,0.08,0.078,0.075,0.072,0.07,0.067,0.064,0.06,0.058,0.054,0.051,0.048,0.044,0.039,0.033,0.028,0.022,0.017,0.011,0.004,-0.002,-0.007,-0.012,-0.015,-0.018,-0.02,-0.021,-0.022,-0.021,-0.02,-0.018,-0.016,-0.014,-0.012,-0.01,-0.008,-0.006,-0.004,-0.003,-0.001,0,0.002,0.004,0.006,0.008,0.009,0.01,0.011,0.011] },
    review: { n: 5415481, g: 0.989, fp: [0.157,0.151,0.144,0.133,0.122,0.112,0.101,0.093,0.089,0.085,0.079,0.067,0.051,0.031,0.007,-0.018,-0.041,-0.062,-0.079,-0.089,-0.091,-0.091,-0.093,-0.098,-0.102,-0.101,-0.093,-0.082,-0.069,-0.055,-0.04,-0.024,-0.009,0.005,0.02,0.034,0.044,0.053,0.064,0.075,0.084,0.087,0.086,0.089,0.097,0.103,0.108,0.115,0.122,0.13,0.138,0.148,0.162,0.181,0.204,0.226,0.246,0.257,0.26,0.258,0.25,0.238,0.224,0.21,0.198,0.186,0.176,0.171,0.169,0.168,0.165,0.16,0.155,0.153,0.151,0.146,0.138,0.127,0.117,0.106,0.096,0.089,0.082,0.072,0.055,0.035,0.012,-0.011,-0.031,-0.047,-0.062,-0.075,-0.083,-0.088,-0.092,-0.097,-0.102,-0.109,-0.12,-0.131,-0.137,-0.137,-0.133,-0.125,-0.114,-0.103,-0.094,-0.083,-0.073,-0.067,-0.065,-0.061,-0.052,-0.041,-0.029,-0.014,0.002,0.018,0.032,0.045,0.059,0.075,0.09,0.103,0.112,0.121,0.13,0.14] }
  };
  const NAMES = { study: '学びの書斎', review: '振り返りの灯' }, ALT = { study: 'meadow', review: 'castle' };
  const FR = 44100, AT = 4410, VER = 1, raws = new Map();
  function fetchRaw(k) {
    if (!raws.has(k)) { const p = fetch(`assets/music/bgm_${k}.mp3?v=${VER}`).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }); raws.set(k, p); p.catch(() => raws.delete(k)); }
    return raws.get(k);
  }
  let dc = null;
  const decode = buf => new Promise((ok, ng) => {
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!dc) dc = new OAC(2, FR, FR);
    const p = dc.decodeAudioData(buf, ok, ng); if (p && p.catch) p.catch(ng);
  });
  // 覚えておいた波形といちばん合う位置 = 本当の始まり
  function align(b, fp) {
    const L = b.getChannelData(0), R = b.numberOfChannels > 1 ? b.getChannelData(1) : L; let best = 0, low = Infinity;
    for (let o = 0; o <= 3000 && AT + o + fp.length <= b.length; o++) {
      let e = 0; for (let i = 0; i < fp.length && e < low; i++) { const d = (L[AT + o + i] + R[AT + o + i]) / 2 - fp[i]; e += d * d; }
      if (e < low) { low = e; best = o; }
    }
    return best;
  }
  async function fromFile(k) {
    const f = FILES[k], buf = await decode((await fetchRaw(k)).slice(0)), r = buf.sampleRate / FR;
    const o = r === 1 ? align(buf, f.fp) : 0, end = Math.min(buf.length, o + Math.round(f.n * r));
    if (end - o < buf.sampleRate * 5) throw Error('短すぎる');
    return { buf, a: o / buf.sampleRate, b: end / buf.sampleRate, g: f.g };
  }
  async function get(k) {
    if (FILES[k]) try { return await fromFile(k); } catch { }
    const s = await build(SONGS[k] ? k : ALT[k]); return { ...s, g: 1 };
  }
  // ---- 再生 ----
  const cache = new Map(); let now = null, want = null, vol = .5, master = null, ac = null, ducked = 0, dt = 0;
  async function load(k) {
    if (cache.has(k)) { const p = cache.get(k); cache.delete(k); cache.set(k, p); return p; }
    const p = get(k); cache.set(k, p); p.catch(() => cache.delete(k));
    while (cache.size > 3) cache.delete(cache.keys().next().value);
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
      let buf = b.buf, a = b.a || 0, e = b.b;
      if (!buf) { buf = ac.createBuffer(2, b.N, RATE); b.data.forEach((d, q) => buf.copyToChannel(d, q)); e = b.N / RATE; }
      const s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime; s.buffer = buf; s.loop = true; s.loopStart = a; s.loopEnd = e; s.connect(g).connect(master);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(b.g, t + .4); s.start(t, a); now = { k, s, g };
    } catch { want = null; }
  }
  // 声が出ている間は音量を下げる
  function duck(sec) { clearTimeout(dt); ducked = sec > 0; fade(); if (sec > 0) dt = setTimeout(() => { ducked = false; fade(); }, sec * 1000); }
  return { SONGS, score, build, play, duck, has: k => !!(SONGS[k] || FILES[k]), name: k => SONGS[k] ? SONGS[k].name : NAMES[k] || k, preload: k => { if (k) load(k).catch(() => { }); }, set volume(v) { const was = vol; vol = v; if (!v && now) { halt(now); now = null; want = null; } if (!was && v) want = null; fade(); }, get playing() { return now && now.k; } };
})();
