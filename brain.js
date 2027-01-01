// 先読みのような重い判断を別スレッドに任せる。使えないときは、その場で計算する
const BRAIN = (() => {
  let w = null, dead = false, id = 0; const wait = new Map();
  const ver = typeof document !== 'undefined' && document.currentScript ? (document.currentScript.src.match(/\?.*$/) || [''])[0] : ''; // 古い版のファイルと混ざらないようにする
  const pack = g => { const { ask, show, rand, ...d } = g; return d; };
  function worker() {
    if (w || dead) return w;
    try {
      w = new Worker('brain-worker.js' + ver);
      w.onmessage = e => { const x = wait.get(e.data.id); if (x) { wait.delete(e.data.id); x.ok(e.data.r); } };
      w.onerror = e => { e.preventDefault(); stop(); };
    } catch { dead = true; }
    return w;
  }
  function stop() { dead = true; if (w) w.terminate(); w = null; for (const x of wait.values()) x.ok(x.here()); wait.clear(); }
  // kind: act / advise / grade。g は送った時点の写しになる
  function send(kind, g, args) {
    const here = () => CPU[kind](g, ...args), k = worker(); if (!k) return Promise.resolve(here());
    return new Promise(ok => {
      const n = ++id; wait.set(n, { ok, here });
      setTimeout(() => { if (wait.has(n)) stop(); }, 15000);
      try { k.postMessage({ id: n, kind, g: pack(g), args }); } catch { wait.delete(n); ok(here()); }
    });
  }
  return {
    act: (g, p, o, level, style) => CPU.looks(g, level, style) ? send('act', g, [p, o, level, style]) : CPU.act(g, p, o, level, style),
    advise: (g, p, o) => send('advise', g, [p, o]),
    grade: (g, p, o, did) => CPU.looks(g, 2) ? send('grade', g, [p, o, did]) : CPU.grade(g, p, o, did)
  };
})();
