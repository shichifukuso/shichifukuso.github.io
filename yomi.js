// 読みヒント: 捨て牌と鳴きから相手の手を読む法則を、牌譜の場面に当てはめる。画面には依存しない。
// 法則を足すときは、下の RULES に1つ書き足すだけでよい(一覧・表示・答え合わせ・当たり率は自動でそろう)
const YOMI = (() => {
  const isNum = k => k >= 0 && k < 27, num = k => k % 9 + 1, uniq = l => [...new Set(l)];
  const STRONG = ['確定', '強', '中', '弱'];

  /* 法則に渡す場面。自分(席0)から見えている情報だけを入れ、相手の手牌や待ちは入れない。
     hand: 自分の手牌の種類  left[k]: 自分から見えていない枚数  p: 読む相手の席
     seats[席]: { river: [{ k, t, tsumogiri, riichi, called, n(全体で何番目か), meld(鳴いた直後の打牌なら、その副露) }], melds, riichi, own(捨てた種類) }
     me: 読む相手の seats、turn, dora, round, wind */
  function view(steps, k, p) {
    const g = steps[k].g, count = [0, 0, 0, 0], extra = [[], [], [], []]; let n = 0;
    for (let j = 0; j <= k; j++) {
      const s = steps[j]; if (s.type !== 'discard') continue;
      const q = s.i.p, b = steps[j - 1], call = b && b.type === 'call' && b.i.p === q && b.i.name !== 'カン', m = call && s.g.ps[q].melds.slice(-1)[0];
      extra[q][count[q]++] = { n: n++, meld: m ? { type: m.type, tiles: m.tiles.slice(), got: m.got, from: m.from } : null };
    }
    const seats = g.ps.map((q, i) => ({
      river: q.river.map((r, j) => ({ ...r, k: r.t >> 2, ...extra[i][j] })), own: uniq(q.river.map(r => r.t >> 2)),
      melds: q.melds.map(m => ({ ...m, tiles: m.tiles.slice() })), riichi: q.riichi
    }));
    return { p, hand: uniq(g.tilesOf(0).map(t => t >> 2)), left: g.unseen(0), seats, me: seats[p], turn: steps[k].turn, dora: g.doraInd.map(t => MJ.doraOf(t >> 2)), round: g.roundWind, wind: g.seatWind(p) };
  }

  // 答え合わせに使う本当の手。まだ聴牌していなければ waits は空
  function truth(steps, k, p) {
    const g = steps[k].g, q = g.ps[p], ok = q.hand.length % 3 === 1, waits = ok ? g.waitsOf(p) : [];
    return { ready: ok, waits, furiten: waits.length > 0 && g.furiten(p), shanten: MJ.shanten(MJ.countsOf(q.hand), q.melds.length) };
  }

  // 切った牌 c のまわりで、待ちになりやすい牌を3つまで
  function near(v, c, mark, skip = []) {
    const base = c - c % 9, own = v.me.own, score = new Map(), add = (k, x) => { if (k >= base && k < base + 9 && v.left[k] > 0 && !own.includes(k)) score.set(k, (score.get(k) || 0) + x); };
    for (let a = base; a < base + 9; a++) {
      if (a !== c && !skip.includes(a) && Math.abs(a - c) <= 2) add(a, v.left[a] * (v.left[a] - 1) / 2);
      for (const b of [a + 1, a + 2]) {
        if (b >= base + 9 || Math.min(Math.abs(a - c), Math.abs(b - c)) > 2) continue;
        const l = [a, b, c].sort((x, y) => x - y); if (l[0] + 1 === l[1] && l[1] + 1 === l[2]) continue;
        const w = (b === a + 1 ? [a - 1, b + 1] : [a + 1]).filter(k => k >= base && k < base + 9); if (w.some(k => own.includes(k))) continue;
        for (const k of w) add(k, v.left[a] * v.left[b]);
      }
    }
    const kinds = [...score].filter(x => x[1] > 0).sort((a, b) => b[1] - a[1] || Math.abs(a[0] - c) - Math.abs(b[0] - c)).slice(0, 3).map(x => x[0]).sort((a, b) => a - b);
    return kinds.length ? { kinds, marks: [mark] } : null;
  }
  // 染め手らしいときの色。1色と字牌だけで2つ以上鳴き、その色を1枚も切らず、ほかの色を5枚以上切っている
  function suitOf(v) {
    const m = v.me.melds.filter(x => x.type !== 'ankan'); if (m.length < 2) return null;
    const ks = v.me.melds.flatMap(x => x.tiles.map(t => t >> 2)), suits = uniq(ks.filter(isNum).map(k => k / 9 | 0)); if (suits.length !== 1) return null;
    const s = suits[0], nums = v.me.river.filter(r => isNum(r.k)); if (nums.some(r => (r.k / 9 | 0) === s) || nums.length < 5) return null;
    return { s, marks: uniq(ks).map(k => ({ k, p: v.p, in: 'melds' })) };
  }
  // その牌で待っていそうな度合い(両面・カンチャン・シャンポンの組み合わせの数)
  function score(v, k) {
    const L = v.left; let x = L[k] * (L[k] - 1) / 2 + L[k] * .5; if (!isNum(k)) return x * 1.3; const n = num(k);
    if (n >= 4 && !v.me.own.includes(k - 3)) x += L[k - 1] * L[k - 2]; if (n <= 6 && !v.me.own.includes(k + 3)) x += L[k + 1] * L[k + 2]; if (n > 1 && n < 9) x += L[k - 1] * L[k + 1] * .6; return x;
  }

  /* 法則
     group: 'safe'(挙げた牌は当たらない) / 'wait'(挙げた牌が待ちの候補)
     look : 最初に出す「どこを見るか」  text: 読み
     check(v) は { kinds: 読みの対象の牌, marks: [{ k, p?, in? }] 根拠として光らせる牌, text? } か null を返す
              marks の p は席(なければ全員)、in は 'river' か 'melds'(なければ両方) */
  const RULES = [
    {
      id: 'A1', name: '現物', strong: '確定', group: 'safe',
      look: '相手の河に、自分の手牌と同じ牌がありませんか？',
      text: '相手が自分で捨てた牌です。フリテンになるので、ロンされません。',
      check(v) { const kinds = v.hand.filter(k => v.me.own.includes(k)); return kinds.length ? { kinds, marks: kinds.map(k => ({ k, p: v.p, in: 'river' })) } : null; }
    },
    {
      id: 'A5', name: 'ノーチャンス', strong: '強', group: 'safe',
      look: '4枚とも見えている牌はありませんか？ 自分の手牌も数えます。',
      text: '両面待ちに必要な牌が4枚とも見えています。残るのは単騎・シャンポン・カンチャンなどだけです。',
      check(v) {
        const marks = [], kinds = v.hand.filter(k => {
          if (!isNum(k) || v.me.own.includes(k)) return false;
          const n = num(k), shapes = []; // この牌で和了る両面の形
          if (n >= 4) shapes.push([k - 2, k - 1]);
          if (n <= 6) shapes.push([k + 1, k + 2]);
          const walls = shapes.map(s => s.filter(x => v.left[x] === 0));
          if (!walls.every(w => w.length)) return false;
          marks.push(...walls.flat()); return true;
        });
        return kinds.length ? { kinds, marks: uniq(marks).map(k => ({ k })) } : null;
      }
    },
    {
      id: 'A7', name: '筋', strong: '中', group: 'safe',
      look: '相手の河の 4・5・6 と、その3つ隣の牌に注目します。',
      text: '相手の捨て牌の筋です。両面待ちには当たりません。カンチャン・ペンチャン・シャンポン・単騎は残ります。',
      check(v) {
        const marks = [], kinds = v.hand.filter(k => {
          if (!isNum(k) || v.me.own.includes(k)) return false;
          const need = [num(k) > 3 && k - 3, num(k) < 7 && k + 3].filter(x => x !== false); // 4・5・6は両側がそろったとき(中筋)だけ
          if (!need.every(x => v.me.own.includes(x))) return false;
          marks.push(...need); return true;
        });
        return kinds.length ? { kinds, marks: uniq(marks).map(k => ({ k, p: v.p, in: 'river' })) } : null;
      }
    },
    {
      id: 'C1', name: 'チー出し', strong: '中', group: 'wait',
      look: 'チーした直後に、何を切りましたか？',
      text: 'チーの直後に切った牌は、最後まで残していた形の余りです。聴牌なら、その近くが待ちになりやすいと読みます。',
      check(v) {
        const r = [...v.me.river].reverse().find(x => !x.tsumogiri); // あとで別の手出しがあれば、そちらが新しい情報
        if (!r || !r.meld || r.meld.type !== 'chi' || !isNum(r.k)) return null;
        const c = r.k, base = c - c % 9, score = new Map(), own = v.me.own;
        const add = (k, x) => { if (k >= base && k < base + 9 && v.left[k] > 0 && !own.includes(k)) score.set(k, (score.get(k) || 0) + x); };
        const setOf = l => { const [a, b, d] = l.sort((x, y) => x - y); return a + 1 === b && b + 1 === d; };
        for (let a = base; a < base + 9; a++) {
          if (a !== c && Math.abs(a - c) <= 2) add(a, v.left[a] * (v.left[a] - 1) / 2); // 対子が残る(シャンポン)
          for (const b of [a + 1, a + 2]) {
            // 切った牌とつながらない形、切った牌と合わせて順子になる形は除く
            if (b >= base + 9 || Math.min(Math.abs(a - c), Math.abs(b - c)) > 2 || setOf([a, b, c])) continue;
            const w = (b === a + 1 ? [a - 1, b + 1] : [a + 1]).filter(k => k >= base && k < base + 9);
            if (w.some(k => own.includes(k))) continue; // フリテンになる形
            for (const k of w) add(k, v.left[a] * v.left[b]);
          }
        }
        const kinds = [...score].filter(x => x[1] > 0).sort((a, b) => b[1] - a[1] || Math.abs(a[0] - c) - Math.abs(b[0] - c)).slice(0, 3).map(x => x[0]).sort((a, b) => a - b);
        return kinds.length ? { kinds, marks: [{ k: c, p: v.p, in: 'river' }, ...uniq(r.meld.tiles.map(t => t >> 2)).map(k => ({ k, p: v.p, in: 'melds' }))] } : null;
      }
    },
    {
      id: 'A2', name: '見えている字牌', strong: '強', group: 'safe', pool: () => true,
      look: '3枚見えている字牌はありませんか？ 自分の手牌も数えます。',
      text: '残りが1枚以下の字牌です。当たるのは単騎待ち（または国士無双）だけです。',
      check(v) { const kinds = v.hand.filter(k => k >= 27 && !v.me.own.includes(k) && v.left[k] <= 1); return kinds.length ? { kinds, marks: kinds.map(k => ({ k })) } : null; }
    },
    {
      id: 'A3', name: 'ワンチャンス', strong: '弱', group: 'safe',
      look: '3枚見えている牌の、外側の牌に注目します。',
      text: '両面待ちに必要な牌が、残り1枚しかありません。両面で当たることは少なめです。',
      check(v) {
        const marks = [], kinds = v.hand.filter(k => {
          if (!isNum(k) || v.me.own.includes(k)) return false;
          const n = num(k), shapes = [];
          if (n >= 4) shapes.push([k - 2, k - 1]);
          if (n <= 6) shapes.push([k + 1, k + 2]);
          const walls = shapes.map(s => s.filter(x => v.left[x] <= 1));
          if (!walls.every(w => w.length) || shapes.every(s => s.some(x => v.left[x] === 0))) return false; // 全部0枚ならノーチャンス
          marks.push(...walls.flat()); return true;
        });
        return kinds.length ? { kinds, marks: uniq(marks).map(k => ({ k })) } : null;
      }
    },
    {
      id: 'A4', name: '早い外側', strong: '中', group: 'safe',
      look: '相手が5巡目までに、手の中から切った 3〜7 の牌に注目します。',
      text: '早く切った牌の外側です。その近くの形を持っていなかったと読めるので、外側は当たりにくくなります。',
      check(v) {
        const marks = [], kinds = v.hand.filter(k => {
          if (!isNum(k) || v.me.own.includes(k)) return false;
          const n = num(k), src = v.me.river.slice(0, 5).filter(r => isNum(r.k) && !r.tsumogiri && !r.riichi && (r.k / 9 | 0) === (k / 9 | 0)).find(r => { const m = num(r.k); return (m >= 3 && m <= 5 && n < m) || (m >= 5 && m <= 7 && n > m); });
          if (!src) return false; marks.push(src.k); return true;
        });
        return kinds.length ? { kinds, marks: uniq(marks).map(k => ({ k, p: v.p, in: 'river' })) } : null;
      }
    },
    {
      id: 'B3', name: '残っている筋', strong: '中', group: 'wait',
      look: '相手の河と見えている牌から、まだ両面で当たる組み合わせを数えます。',
      text: '両面待ちのうち、まだ否定されていない組み合わせから、残り枚数の多いものを選んでいます。通った筋が増えるほど、ここに絞られます。',
      check(v) {
        const l = []; let all = 0;
        for (let s = 0; s < 27; s += 9) for (let n = 0; n < 6; n++) { const a = s + n, b = a + 3, x = a + 1, y = a + 2; if (v.me.own.includes(a) || v.me.own.includes(b)) continue; const w = v.left[x] * v.left[y] * (v.left[a] + v.left[b] ? 1 : 0); if (w) { all++; l.push({ a, b, w: w * (v.left[a] + v.left[b]) }); } }
        if (!v.me.riichi || !all || all > 9) return null;
        l.sort((p, q) => q.w - p.w); const kinds = uniq(l.slice(0, 2).flatMap(o => [o.a, o.b])).filter(k => v.left[k]).sort((a, b) => a - b);
        return { kinds, marks: [], text: `両面待ちは18通りのうち、残り${all}通りまで絞られています。残り枚数の多いものを挙げました。` };
      }
    },
    {
      id: 'C2', name: 'ポン出し', strong: '弱', group: 'wait',
      look: 'ポンした直後に、何を切りましたか？',
      text: 'ポンの直後に切った牌は、最後まで残していた形の余りです。聴牌なら、その近くに注意します。',
      check(v) {
        const r = [...v.me.river].reverse().find(x => !x.tsumogiri);
        if (!r || !r.meld || r.meld.type !== 'pon' || !isNum(r.k)) return null;
        return near(v, r.k, { k: r.k, p: v.p, in: 'river' }, r.meld.tiles.map(t => t >> 2));
      }
    },
    {
      id: 'C3', name: '染め手', strong: '弱', group: 'wait',
      look: '鳴いた牌は、1つの色と字牌だけになっていませんか？ その色は河に出ていますか？',
      text: '1つの色と字牌だけで鳴き、その色を1枚も切っていません。染め手なら、待ちはその色か字牌です。見せかけのこともあります。',
      check(v) {
        const c = suitOf(v); if (!c) return null;
        const kinds = [...Array(34).keys()].filter(k => (k >= 27 || (k / 9 | 0) === c.s) && v.left[k] && !v.me.own.includes(k)).sort((a, b) => score(v, b) - score(v, a)).slice(0, 5).sort((a, b) => a - b);
        return kinds.length ? { kinds, marks: c.marks } : null;
      }
    },
    {
      id: 'C5', name: 'タンヤオの鳴き', strong: '中', group: 'safe', pool: () => true,
      look: '鳴いた牌は、2〜8だけになっていませんか？ 役牌の鳴きはありませんか？',
      text: '2〜8の牌だけで鳴いていて、役牌がありません。タンヤオなら、1・9・字牌では和了れません。',
      check(v) {
        const m = v.me.melds.filter(x => x.type !== 'ankan'), ks = v.me.melds.flatMap(x => x.tiles.map(t => t >> 2));
        if (m.length < 1 || ks.some(k => MJ.isYao(k))) return null;
        const kinds = v.hand.filter(k => MJ.isYao(k) && !v.me.own.includes(k)); return kinds.length ? { kinds, marks: uniq(ks).map(k => ({ k, p: v.p, in: 'melds' })) } : null;
      }
    }
  ];

  // 当たり true / 外れ false / 判定できない null
  function judge(rule, h, t) {
    if (!t.waits.length) return null;
    if (rule.judge) return rule.judge(h, t);
    return rule.group === 'safe' ? t.furiten || !h.kinds.some(k => t.waits.includes(k)) : h.kinds.some(k => t.waits.includes(k));
  }

  // 場面 k で席 p を読むヒント。強い順。ただし「安全な牌」と「待ち」の両方があれば、どちらも必ず入れる
  function hints(steps, k, p, { off = [], max = 4 } = {}) {
    const v = view(steps, k, p), l = RULES.filter(r => !off.includes(r.id)).map(rule => { const h = rule.check(v); return h && { rule, text: rule.text, ...h }; }).filter(Boolean)
      .sort((a, b) => STRONG.indexOf(a.rule.strong) - STRONG.indexOf(b.rule.strong));
    const first = l.filter((h, i) => l.findIndex(x => x.rule.group === h.rule.group) === i);
    return [...first, ...l.filter(h => !first.includes(h))].slice(0, max).sort((a, b) => l.indexOf(a) - l.indexOf(b));
  }

  // 最初に読む相手: リーチ者、なければ鳴きの多い人、なければ下家
  function focus(g) { const w = q => q.riichi ? 9 : q.melds.filter(m => m.type !== 'ankan').length; return [1, 2, 3].reduce((a, b) => w(g.ps[b]) > w(g.ps[a]) ? b : a); }

  // 法則ごとの当たり率。自分のツモ番で、相手が聴牌していた場面だけを数える。base は、法則を使わず同じ数だけ牌を選んだときの当たり率
  const blank = () => Object.fromEntries(RULES.map(r => [r.id, { n: 0, hit: 0, base: 0 }]));
  function tally(steps, S = blank()) {
    steps.forEach((s, k) => {
      if (s.type !== 'draw' || s.i.p) return;
      for (const p of [1, 2, 3]) {
        const t = truth(steps, k, p); if (!t.waits.length) continue;
        const v = view(steps, k, p), rest = v.left.map((n, x) => x).filter(x => !v.me.own.includes(x) && (v.left[x] || v.hand.includes(x)));
        for (const rule of RULES) {
          const h = rule.check(v); if (!h) continue;
          const o = S[rule.id] ||= { n: 0, hit: 0, base: 0 };
          if (rule.group === 'safe') { // 1牌ずつ数える
            const pool = rest.filter(rule.pool || isNum), ok = x => t.furiten || !t.waits.includes(x);
            for (const x of h.kinds) { o.n++; o.hit += ok(x); o.base += pool.length ? pool.filter(ok).length / pool.length : 1; }
          } else {
            const w = rest.filter(x => t.waits.includes(x)).length; let miss = 1;
            for (let i = 0; i < h.kinds.length; i++) miss *= Math.max(0, rest.length - w - i) / (rest.length - i);
            o.n++; o.hit += judge(rule, h, t); o.base += 1 - miss;
          }
        }
      }
    });
    return S;
  }
  // 牌譜をまとめて調べる。tick(進み 0〜1) が false を返したらやめる
  async function measure(recs, tick = () => true) {
    const S = blank(), all = recs.flatMap(r => r.hands.map((h, n) => [r, n])); let t = performance.now(), hands = 0;
    for (let i = 0; i < all.length; i++) {
      if (performance.now() - t > 40) { if (!tick(i / all.length)) return null; await new Promise(r => setTimeout(r, 0)); t = performance.now(); }
      try { tally(await LOG.expand(...all[i]), S); hands++; } catch { }
    }
    return { S, hands };
  }
  /* 聴牌の見込み(百分率)。AIどうしの対局 2094 局で、自分の番に相手が本当に聴牌していた割合。
     TEN[鳴きの数-1][直前のツモ切りの続き: なし / 1〜2回 / 3回以上][捨て牌の枚数: 1-3, 4-6, 7-9, 10-12, 13-15, 16-] */
  const TEN = [[[2, 11, 23, 30, 38, 28], [0, 18, 35, 49, 55, 57], [0, 8, 42, 63, 76, 86]], [[3, 25, 47, 58, 60, 47], [3, 32, 61, 73, 78, 77], [3, 32, 65, 85, 85, 92]], [[71, 71, 80, 87, 87, 69], [71, 71, 78, 91, 88, 88], [71, 71, 78, 93, 97, 97]]];
  function ready(g, p) {
    const q = g.ps[p], n = q.river.length, m = q.melds.filter(x => x.type !== 'ankan').length; let run = 0;
    for (let j = n - 1; j >= 0 && q.river[j].tsumogiri; j--) run++;
    if (q.riichi) return { pct: 100, why: 'リーチしています。' };
    if (!m || !n) return { pct: 0, why: '鳴きもリーチもありません。このアプリの相手は、鳴かずに聴牌すると、ほとんどリーチします。' };
    return { pct: TEN[Math.min(3, m) - 1][run >= 3 ? 2 : run ? 1 : 0][Math.min(5, (n - 1) / 3 | 0)], why: `${m}つ鳴き・捨て牌${n}枚・${run ? `ツモ切りが${run}回続いている` : '直前は手の中から切った'}。AIどうしの対局2094局を調べた割合です。` };
  }
  return { ready, RULES, view, truth, judge, hints, focus, tally, blank, measure };
})();
