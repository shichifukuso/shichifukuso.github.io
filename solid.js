// 牌の立体表示。画像は足さず、カメラの位置から見える面を計算して1枚のSVGに描く。
// 長さは卓の一辺を100とした単位。卓の面に投影した形で描くので、卓ごと傾ければ正しい遠近になる。
const SOLID = (() => {
  const f = n => n.toFixed(2);
  let F = { x: 50, y: 155, z: 182 }; // カメラの真下の点と高さ
  const lift = (x, y, h) => { const k = F.z / (F.z - h); return [F.x + (x - F.x) * k, F.y + (y - F.y) * k]; };
  const poly = (c, ps) => `<path class="${c}" d="M${ps.map(p => f(p[0]) + ' ' + f(p[1])).join('L')}Z"/>`;
  // 席から見た長方形を卓の向きへ回す(0:自分 1:右 2:向かい 3:左)
  function turn(p, x, y, w, d) {
    if (p === 1) return [y, 100 - x - w, y + d, 100 - x];
    if (p === 2) return [100 - x - w, 100 - y - d, 100 - x, 100 - y];
    if (p === 3) return [100 - y - d, x, 100 - y, x + w];
    return [x, y, x + w, y + d];
  }
  // 角を丸めた長方形の点(時計回り)。whole の角と重なる角だけ丸める
  const near = (a, b) => Math.abs(a - b) < .001, STEP = 3;
  function round([x0, y0, x1, y1], r, W) {
    const out = [];
    for (const [x, y, sx, sy, a] of [[x0, y0, 1, 1, 180], [x1, y0, -1, 1, 270], [x1, y1, -1, -1, 0], [x0, y1, 1, -1, 90]]) {
      if (W && !((near(x, W[0]) || near(x, W[2])) && (near(y, W[1]) || near(y, W[3])))) { out.push([x, y]); continue; }
      for (let i = 0; i <= STEP; i++) { const t = (a + 90 * i / STEP) * Math.PI / 180; out.push([x + sx * r + Math.cos(t) * r, y + sy * r + Math.sin(t) * r]); }
    }
    return out;
  }
  // 横の面を、向きごとに明るさの違う細い面に分けて描く。0:左向き(明るい) 4:手前 8:右向き(暗い)
  function walls(ps, a, b, m) {
    let s = '';
    ps.forEach((p, i) => {
      const q = ps[(i + 1) % ps.length], nx = q[1] - p[1], ny = p[0] - q[0];
      if ((F.x - (p[0] + q[0]) / 2) * nx + (F.y - (p[1] + q[1]) / 2) * ny <= 0) return;
      const n = Math.max(0, Math.min(8, Math.round(Math.atan2(nx, ny) * 180 / Math.PI / 22.5) + 4));
      s += poly(m + n, [lift(...p, b), lift(...q, b), lift(...q, a), lift(...p, a)]);
    });
    return s;
  }
  const lid = (ps, h, c) => poly(c, ps.map(p => lift(...p, h)));
  function rect([x0, y0, x1, y1], h, c, pad, r) {
    const a = lift(x0, y0, h), b = lift(x1, y1, h);
    return `<rect class="${c}" x="${f(a[0] + pad)}" y="${f(a[1] + pad)}" width="${f(b[0] - a[0] - pad * 2)}" height="${f(b[1] - a[1] - pad * 2)}" rx="${f(r)}"/>`;
  }
  const THICK = .82, PART = .25, TALL = 1.5;
  // 寝ている牌
  function flat(o, art, motif) {
    const h = o.w * THICK, [low, up] = o.t === null ? ['i', 'k'] : ['k', 'i'], cut = h * (o.t === null ? 1 - PART : PART), R = o.box, e = o.w * .055, ps = round(R, o.w * .13);
    const [cx, cy] = lift((R[0] + R[2]) / 2, (R[1] + R[3]) / 2, h), k = F.z / (F.z - h), a = [0, -90, 180, 90][o.p] + (o.side ? 90 : 0), H = o.w * 1.36;
    const face = o.t === null ? motif(-o.w * .4, -H * .4, o.w * .8, H * .8) : art(o.t, -o.w / 2, -H / 2, o.w, H);
    return walls(ps, 0, cut, low) + walls(ps, cut, h - e, up) + lid(ps, h - e, up + 'r') + rect(R, h, up + 't', e, o.w * .1)
      + `<g transform="translate(${f(cx)} ${f(cy)}) rotate(${a}) scale(${k.toFixed(4)})">${face}</g>`
      + (o.last ? rect(R, h, 'mark', .2, o.w * .1) : '');
  }
  // 立っている牌。背が卓の中央を向く
  function stand(o, motif) {
    const H = o.w * TALL, d = o.d, c = d * .5, e = o.w * .07, O = o.box, back = turn(o.p, o.x, o.y, o.w, c), face = turn(o.p, o.x, o.y + c, o.w, d - c), I = [O[0] + e, O[1] + e, O[2] - e, O[3] - e];
    const slab = (r, m) => { const ps = round(r, o.w * .13, O); return walls(ps, 0, H - e, m) + lid(ps, H - e, m + 'r') + lid(round([Math.max(r[0], I[0]), Math.max(r[1], I[1]), Math.min(r[2], I[2]), Math.min(r[3], I[3])], o.w * .08, I), H, m + 'u'); };
    const [x0, y0, x1, y1] = back, T = H - e;
    // 背の面の左上、右上、左下
    const q = o.p === 2 ? [[x0, y1, T], [x1, y1, T], [x0, y1, 0]] : o.p === 1 ? [[x0, y0, T], [x0, y1, T], [x0, y0, 0]] : [[x1, y1, T], [x1, y0, T], [x1, y1, 0]];
    const [A, B, C] = q.map(v => lift(...v)), pic = `<g transform="matrix(${[B[0] - A[0], B[1] - A[1], C[0] - A[0], C[1] - A[1], A[0], A[1]].map(n => n.toFixed(3)).join(' ')})"><rect class="glow" x=".1" width=".8" height="1"/>${motif(.14, .14, .72, .72)}</g>`;
    return slab(face, 'i') + slab(back, 'k') + pic;
  }
  // 影: 同じ形を、縁を太らせながら薄く重ねてぼかす
  function shade(list) {
    const d = list.map(o => { const [a, b, c, e] = o.box, s = o.h * .2; return `M${f(a)} ${f(b)}H${f(c)}L${f(c + s)} ${f(b + s)}V${f(e + s)}H${f(a + s)}L${f(a)} ${f(e)}Z`; }).join('');
    return [2.6, 1.9, 1.25, .7, .25].map(n => `<path class="sh" d="${d}" style="stroke-width:${n}"/>`).join('');
  }

  /* 牌の一覧を描く。{p, x, y, w, t, side, up, d, last, cut, isNew, kind}
     x,y は席から見た左上。up は立てる牌。art と motif は絵柄を返す関数 */
  function draw(list, foot, art, motif, start) {
    F = foot;
    for (const o of list) {
      const H = o.w * 1.36;
      o.box = o.up ? turn(o.p, o.x, o.y, o.w, o.d) : o.side ? turn(o.p, o.x, o.y, H, o.w) : turn(o.p, o.x, o.y, o.w, H);
      o.h = o.up ? o.w * TALL : o.w * THICK;
      o.far = Math.hypot((o.box[0] + o.box[2]) / 2 - F.x, (o.box[1] + o.box[3]) / 2 - F.y);
    }
    const sorted = [...list].sort((a, b) => b.far - a.far), from = o => start ? [start[0] - (o.box[0] + o.box[2]) / 2, start[1] - (o.box[1] + o.box[3]) / 2] : [[0, 6], [6, 0], [0, -6], [-6, 0]][o.p];
    return `<svg class="solid" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="gFace" x2="1" y2="1"><stop class="g1"/><stop offset="1" class="g2"/></linearGradient><linearGradient id="gBack" x2="1" y2="1"><stop class="g3"/><stop offset="1" class="g4"/></linearGradient><linearGradient id="gGlow" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".2"/><stop offset=".45" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-opacity=".26"/></linearGradient></defs>`
      + shade(list.filter(o => !o.isNew))
      + sorted.map(o => `<g class="q ${o.kind} p${o.p}${o.isNew ? ' new' : ''}${o.cut ? ' cut' : ''}"${o.t === null ? '' : ` data-k="${o.t >> 2}"`}${o.isNew ? ` style="--dx:${f(from(o)[0])}px;--dy:${f(from(o)[1])}px"` : ''}>${o.isNew ? shade([o]) : ""}${o.up ? stand(o, motif) : flat(o, art, motif)}</g>`).join('') + '</svg>';
  }
  return { draw, turn };
})();
