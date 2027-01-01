// Claudeの解説: 牌譜の1場面を、決まった形の数字と記号にまとめてサーバーに送り、説明の文章を受け取る
// config.js の SITE.coach が true のときだけ使う
const COACH = (() => {
  const on = () => typeof SITE !== 'undefined' && SITE.coach === true;
  const KEY = 'kemono-coach', MAX = 60;
  // 牌の並びを「123m0p7z」の形にする。0 は赤五
  function mpsz(ts) {
    const g = ['', '', '', '']; for (const t of ts) { const k = t >> 2, s = Math.min(3, k / 9 | 0); g[s] += MJ.isRed(t) ? '0' : String(s === 3 ? k - 26 : k % 9 + 1); }
    return g.map((x, i) => x && x + 'mpsz'[i]).join('');
  }
  const seq = ts => ts.map(t => mpsz([t])).join('').replace(/([mpsz])(?=[0-9]+\1)/g, ''); // 捨てた順のまま
  const act = (a, c) => ({ type: a.type, ...(a.tile !== undefined ? { tile: mpsz([a.tile]) } : {}), ...(a.use ? { use: mpsz(a.use) } : {}), ...(c ? { c: { s: Math.max(0, c.s), uke: c.uke, d: c.d, role: c.role, dora: !!c.dora } } : {}) });
  // step: LOG.expand の場面。r: CPU.grade の結果
  function facts(step, r, pat) {
    const g = step.g, c = r.cmp || {};
    return {
      round: g.round, rounds: g.rounds, honba: g.honba, sticks: g.sticks, turn: step.turn, left: g.left, last: g.round >= g.rounds - 1,
      dora: mpsz(g.doraInd.map(t => MJ.doraOf(t >> 2) * 4 + 1)), hand: mpsz([...g.tilesOf(0)].sort((a, b) => a - b)), ...(step.ask.type !== 'self' ? { offer: mpsz([step.ask.tile]) } : {}),
      seats: [0, 1, 2, 3].map(i => ({ wind: g.seatWind(i) - 27, score: g.scores[i], riichi: !!g.ps[i].riichi, melds: seq(g.ps[i].melds.flatMap(m => m.tiles)), river: seq(g.ps[i].river.map(x => x.t)) })),
      did: act(step.did, c.mine), ai: act(r.act, c.best), theme: c.theme || 'eff', loss: r.loss, ...(pat ? { pat } : {})
    };
  }
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const saved = id => read()[id] || null;
  function save(id, text) { const o = read(); delete o[id]; o[id] = text; const ks = Object.keys(o); while (ks.length > MAX) delete o[ks.shift()]; try { localStorage.setItem(KEY, JSON.stringify(o)); } catch { } }
  const SAY = { mine: '今日の回数を使い切りました。日本時間の0時に、また使えるようになります。', all: '今日は、みんなで使える回数を使い切りました。明日またお試しください。', login: 'ログインを確認できませんでした。開き直してから、もう一度お試しください。', setup: 'この機能は準備中です。', input: 'この場面は説明できませんでした。', claude: 'Claudeから返事をもらえませんでした。少し時間をおいて、もう一度お試しください。' };
  // { text, left } か { error } を返す
  async function ask(id, f) {
    let r; try { r = await ACCOUNT.call('coach', f); } catch { return { error: '通信できませんでした。接続を確認して、もう一度お試しください。' }; }
    if (r.data && typeof r.data.text === 'string' && r.data.text) { save(id, r.data.text); return { text: r.data.text, left: r.data.left }; }
    return { error: r.status === 404 ? SAY.setup : SAY[r.data && r.data.error] || SAY.claude };
  }
  return { on, facts, ask, saved, mpsz };
})();
