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
    }
  ];

  // 当たり true / 外れ false / 判定できない null
  function judge(rule, h, t) {
    if (!t.waits.length) return null;
    if (rule.judge) return rule.judge(h, t);
    return rule.group === 'safe' ? t.furiten || !h.kinds.some(k => t.waits.includes(k)) : h.kinds.some(k => t.waits.includes(k));
  }

  // 場面 k で席 p を読むヒント。強い順。ただし「安全な牌」と「待ち」の両方があれば、どちらも必ず入れる
  function hints(steps, k, p, { off = [], max = 3 } = {}) {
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
            const pool = rest.filter(isNum), ok = x => t.furiten || !t.waits.includes(x);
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
  return { RULES, view, truth, judge, hints, focus, tally, blank, measure };
})();
