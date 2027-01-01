// 効果音: すべてその場で合成する(音声ファイルなし)
const SOUND = (() => {
  let ac = null, out = null, wet = null, noise = null, level = 1;
  function init() {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      const comp = ac.createDynamicsCompressor(); comp.connect(ac.destination);
      out = ac.createGain(); out.connect(comp);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      // 部屋の響き
      const ir = ac.createBuffer(2, ac.sampleRate * 1.3, ac.sampleRate);
      for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length) ** 3; }
      wet = ac.createConvolver(); wet.buffer = ir; const w = ac.createGain(); w.gain.value = .22; wet.connect(w).connect(out);
    }
    if (ac.state === 'suspended') ac.resume();
    out.gain.value = level;
    return ac.currentTime + .005;
  }
  const env = (t, vol, len, att = .003) => { const g = ac.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(.0001, t + att + len); g.connect(out); return g; };
  function tone(t, f, len, vol, type = 'sine', echo = 0, to = 0) {
    const o = ac.createOscillator(), g = env(t, vol, len); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    o.connect(g); if (echo) g.connect(wet); o.start(t); o.stop(t + len + .05);
  }
  function hiss(t, f, q, len, vol, type = 'bandpass', echo = 0, to = 0) {
    const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = env(t, vol, len); s.buffer = noise; s.loop = true; b.type = type; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + len); b.Q.value = q;
    s.connect(b).connect(g); if (echo) g.connect(wet); s.start(t, Math.random() * .5); s.stop(t + len + .05);
  }
  const clack = (t, v = 1, p = 1) => { v *= 2.6; hiss(t, 3100 * p, 2.5, .03, .5 * v); hiss(t, 1250 * p, 5, .05, .6 * v); tone(t, 430 * p, .05, .22 * v, 'triangle'); };
  // 琴のような弦
  const koto = (t, f, len = .9, vol = .2) => { tone(t, f, len, vol, 'triangle', 1); tone(t, f * 2, len * .5, vol * .35, 'sine', 1); tone(t, f * 3.01, len * .2, vol * .16, 'sine'); hiss(t, f * 4, 3, .02, vol * .5); };
  const drum = (t, v = 1) => { tone(t, 150, .4, .7 * v, 'sine', 1, 48); hiss(t, 320, 1, .07, .35 * v); };
  const fanfare = (t, l) => { for (const [f, d, len] of l) { tone(t + d, f, len + .12, .1, 'sawtooth', 1); tone(t + d, f * 1.5, len + .1, .05, 'sawtooth', 1); tone(t + d, f / 2, len + .12, .1, 'triangle'); } };
  const S = {
    tile: t => clack(t, 1, .94 + Math.random() * .12),
    dora: t => { clack(t, 1.1); [1319, 1760, 2637].forEach((f, i) => tone(t + .04 + i * .05, f, .4, .06, 'sine', 1)); },
    draw: t => hiss(t, 2300, 3, .025, .5),
    shuffle: t => { for (let i = 0; i < 16; i++) clack(t + i * .045 + Math.random() * .03, .25 + Math.random() * .35, .8 + Math.random() * .5); },
    call: t => { drum(t, .5); clack(t + .05, 1); clack(t + .13, .9, 1.1); koto(t, 587, .4, .14); },
    kan: t => { drum(t, .9); [0, .07, .14, .21].forEach((d, i) => clack(t + d, 1, .9 + i * .08)); koto(t + .1, 440, .7, .16); },
    riichi: t => { hiss(t, 500, 1, .3, .22, 'bandpass', 1, 4200); drum(t + .26, 1.1); clack(t + .27, 1.2); [440, 587, 880, 1175].forEach((f, i) => koto(t + .32 + i * .075, f, 1, .16)); },
    win: t => { drum(t, 1); fanfare(t + .05, [[523, 0, .12], [659, .14, .12], [784, .28, .5]]); [784, 1047, 1319].forEach((f, i) => koto(t + .33 + i * .07, f, .9, .1)); },
    big: t => { drum(t, 1.2); drum(t + .2, .8); drum(t + .4, 1.2); fanfare(t + .1, [[392, 0, .12], [392, .14, .12], [392, .28, .12], [523, .42, .3], [659, .74, .2], [784, .96, .8]]); [523, 659, 784, 1047, 1319].forEach((f, i) => koto(t + .96 + i * .06, f, 1.2, .1)); hiss(t + .96, 6000, .7, .9, .08, 'highpass', 1); },
    yakuman: t => { for (let i = 0; i < 9; i++) drum(t + i * .13 * (1 - i * .035), .35 + i * .09); [523, 659, 784, 1047, 1319, 1568, 2093].forEach((f, i) => koto(t + 1 + i * .09, f, 1.8, .17)); [262, 392, 523].forEach(f => tone(t + 1.65, f, 2, .09, 'sawtooth', 1)); hiss(t + 1.6, 5000, .6, 1.5, .15, 'highpass', 1); },
    lose: t => { [440, 392, 330].forEach((f, i) => koto(t + i * .16, f, .9, .13)); },
    yaku: t => { clack(t, .5, 1.2); koto(t, 784, .3, .09); },
    count: t => tone(t, 1250, .03, .09, 'triangle'),
    stamp: t => { drum(t, 1); clack(t, .8, .7); },
    ask: t => { tone(t, 1047, .18, .08, 'sine', 1); tone(t + .08, 1397, .25, .08, 'sine', 1); },
    flow: t => { [587, 523, 440].forEach((f, i) => koto(t + i * .13, f, .8, .12)); },
    hurry: t => tone(t, 1760, .06, .08, 'square'),
    click: t => clack(t, .35, 1.35)
  };
  // 声の代わりの短い音。人物ごとに高さが違う
  function blips(f, n, v = 1) { if (!v) return; try { const t = init(); for (let i = 0; i < n; i++) if (i % 5 !== 4) tone(t + i * .062, f * (1 + ((i * 7) % 5 - 2) * .045), .045, .11 * v, "square"); } catch { } }
  const context = () => { try { init(); return ac; } catch { return null; } };
  addEventListener("visibilitychange", () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); }, true);
  const play = k => { if (!level) return; try { S[k](init()); } catch { } };
  return { play, blips, context, set level(v) { level = v; }, keys: Object.keys(S) };
})();
