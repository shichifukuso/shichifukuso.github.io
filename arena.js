// AI同士の自動対戦: 画面なしで対局を重ねて、打ち方ごとの成績をまとめる。画面には依存しない(ワーカーでも動く)
const ARENA = (() => {
  // 種(seed)から決まる乱数。同じ種なら同じ配牌になる
  function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const blank = () => ({ n: 0, ranks: [0, 0, 0, 0], pt: 0, h: 0, win: 0, deal: 0, riichi: 0, call: 0, wp: 0, dp: 0 });
  // seats: [{level, style}] 4人。i 番目の対局。4局ごとに同じ牌山で席を1つずつ回し、運の差を小さくする
  async function one(seats, rounds, seed, i, cpu = CPU) {
    const turn = i % 4, who = p => (p + turn) % 4, wall = rng(seed + (i >> 2) * 7919), dice = rng(seed + i * 104729 + 1), S = seats.map(blank);
    const g = new Game({
      rounds, rand: wall,
      async ask(p, o) { const s = seats[who(p)]; g.rand = dice; const a = (s.cpu || cpu).act(g, p, o, s.level, s.style); g.rand = wall; return a; },
      async show(type, r) {
        if (type === 'result') for (let p = 0; p < 4; p++) {
          const s = S[who(p)], q = g.ps[p]; s.h++;
          if (q.riichi) s.riichi++;
          if (q.melds.some(m => m.type !== 'ankan')) s.call++;
          if (r.type === 'win') for (const w of r.wins) { if (w.p === p) { s.win++; s.wp += w.gain; } else if (!w.tsumo && w.from === p) { s.deal++; s.dp += w.gain; } }
        }
        else if (type === 'end') r.forEach((x, k) => { const s = S[who(x.p)]; s.n++; s.ranks[k]++; s.pt += x.pt; });
      }
    });
    await g.play();
    return S;
  }
  const add = (a, b) => { for (const k in b) if (k === 'ranks') b.ranks.forEach((n, i) => { a.ranks[i] += n; }); else a[k] += b[k]; return a; };
  const avg = s => s.n ? s.ranks.reduce((a, n, i) => a + n * (i + 1), 0) / s.n : 0;
  // 平均順位の誤差(95%)。1対局の順位のばらつきから見積もる
  const err = s => { if (s.n < 2) return 9; const m = avg(s), v = s.ranks.reduce((a, n, i) => a + n * (i + 1 - m) ** 2, 0) / (s.n - 1); return 1.96 * Math.sqrt(v / s.n); };
  return { rng, blank, one, add, avg, err };
})();

// 画面側から使う実行役。別スレッドで動かし、使えないときは画面の合間に少しずつ進める
const BATTLE = {
  run(seats, rounds, total, tick) {
    const S = seats.map(ARENA.blank), seed = Math.random() * 1e9 | 0, workers = []; let n = 0, next = 0, over = false, end;
    const done = new Promise(r => { end = () => { if (over) return; over = true; for (const w of workers) w.terminate(); r({ S, n }); }; });
    const take = r => { if (over) return; r.forEach((x, i) => ARENA.add(S[i], x)); n++; tick(S, n); if (n >= total) end(); };
    const local = async list => { for (const i of list) { if (over) return; const r = await ARENA.one(seats, rounds, seed, i); await new Promise(z => setTimeout(z, 0)); take(r); } };
    const count = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));
    const give = w => { if (next < total) { w.job = next++; w.postMessage({ seats, rounds, seed, i: w.job }); } else w.job = null; };
    const fail = w => { if (w.dead) return; w.dead = true; w.terminate(); const list = w.job === null ? [] : [w.job]; if (workers.every(x => x.dead)) while (next < total) list.push(next++); local(list); };
    for (let k = 0; k < count; k++) try {
      const w = new Worker('arena-worker.js'); workers.push(w);
      w.onmessage = e => { take(e.data); if (!over) give(w); }; w.onerror = e => { e.preventDefault(); fail(w); }; give(w);
    } catch { break; }
    if (!workers.length) local([...Array(total).keys()]);
    return { done, stop: end };
  }
};
