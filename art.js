// 牌の絵柄(オリジナルのSVG)。人物は cast.js
const ART = (() => {
  const B = '#1b4a86', R = '#c4242b', G = '#1b7445', K = '#1c1a22';
  const kanji = (s, y, size, col) => `<text x="30" y="${y}" font-size="${size}" fill="${col}" text-anchor="middle" font-weight="800">${s}</text>`;
  const ring = (x, y, r, col) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${col}"/><circle cx="${x}" cy="${y}" r="${r * .7}" fill="#fffdf4"/><circle cx="${x}" cy="${y}" r="${r * .42}" fill="${col}"/>`;
  const stick = (x, y, h, col, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot})" fill="${col}"><rect x="-3.6" y="${-h / 2}" width="7.2" height="${h / 2 - .8}" rx="3"/><rect x="-3.6" y=".8" width="7.2" height="${h / 2 - .8}" rx="3"/><path d="M0 ${-h / 2 + 3}V${h / 2 - 3}" stroke="#fff" stroke-opacity=".55" stroke-width="1.3"/></g>`;
  const pin = (n, red) => {
    const c = red ? [R, R, R] : [B, R, G];
    if (n === 1) return `<circle cx="30" cy="40" r="23" fill="${G}"/><circle cx="30" cy="40" r="18.5" fill="#fffdf4"/>${[...Array(8)].map((_, i) => `<ellipse cx="30" cy="28" rx="3.6" ry="6" fill="${B}" transform="rotate(${i * 45} 30 40)"/>`).join('')}<circle cx="30" cy="40" r="7" fill="${R}"/><circle cx="30" cy="40" r="2.6" fill="#fffdf4"/>`;
    const L = {
      2: [[30, 21, 14, 2], [30, 59, 14, 0]], 3: [[15, 17, 11, 0], [30, 40, 11, 1], [45, 63, 11, 2]],
      4: [[17, 21, 12, 0], [43, 21, 12, 2], [17, 59, 12, 2], [43, 59, 12, 0]],
      5: [[15, 17, 10.5, 0], [45, 17, 10.5, 2], [30, 40, 10.5, 1], [15, 63, 10.5, 2], [45, 63, 10.5, 0]],
      6: [[18, 16, 10, 2], [42, 16, 10, 2], [18, 42, 10, 1], [42, 42, 10, 1], [18, 65, 10, 1], [42, 65, 10, 1]],
      7: [[13, 12, 8, 2], [30, 20, 8, 2], [47, 28, 8, 2], [19, 47, 9, 1], [41, 47, 9, 1], [19, 67, 9, 1], [41, 67, 9, 1]],
      8: [0, 1, 2, 3].flatMap(i => [[19, 13 + i * 18, 8.4, 0], [41, 13 + i * 18, 8.4, 0]]),
      9: [2, 1, 0].flatMap((q, i) => [12, 30, 48].map(x => [x, 15 + i * 25, 8.4, q]))
    };
    return L[n].map(a => ring(a[0], a[1], a[2], c[a[3]])).join('');
  };
  const bird = `<path d="M12 58Q8 34 26 26Q30 12 42 14Q50 16 48 25L55 28L47 31Q50 48 36 58Z" fill="${G}"/><path d="M15 55Q18 38 34 37Q38 50 26 58Z" fill="${R}"/><path d="M20 53Q23 43 33 41" stroke="#fffdf4" stroke-width="2" fill="none"/><path d="M12 58L6 72M17 59L14 74M23 59L23 74" stroke="${B}" stroke-width="4" stroke-linecap="round"/><path d="M33 58V72M39 56V72M29 73H44" stroke="${R}" stroke-width="2.6" stroke-linecap="round"/><circle cx="41" cy="21" r="2.6" fill="#fff"/><circle cx="41.5" cy="21" r="1.3" fill="${K}"/><path d="M36 14Q33 7 38 5M41 13Q41 6 46 5" stroke="${R}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
  const sou = (n, red) => {
    if (n === 1) return bird;
    const c = red ? [R, R, R] : [G, R, B];
    const row = (y, xs, cs, h) => xs.map((x, i) => stick(x, y, h, c[cs[i]])).join('');
    return {
      2: () => row(22, [30], [0], 31) + row(58, [30], [2], 31),
      3: () => row(22, [30], [0], 31) + row(58, [18, 42], [0, 0], 31),
      4: () => row(22, [18, 42], [0, 2], 31) + row(58, [18, 42], [2, 0], 31),
      5: () => row(22, [13, 47], [0, 2], 30) + row(58, [13, 47], [2, 0], 30) + stick(30, 40, 32, c[1]),
      6: () => row(22, [13, 30, 47], [0, 0, 0], 31) + row(58, [13, 30, 47], [2, 2, 2], 31),
      7: () => stick(30, 14, 21, c[1]) + row(39, [13, 30, 47], [0, 2, 0], 22) + row(65, [13, 30, 47], [0, 2, 0], 22),
      8: () => row(22, [10, 50], [0, 0], 31) + stick(23, 21, 25, c[0], 38) + stick(37, 21, 25, c[0], -38) + row(58, [10, 50], [2, 2], 31) + stick(23, 59, 25, c[2], -38) + stick(37, 59, 25, c[2], 38),
      9: () => [15, 40, 65].map(y => row(y, [13, 30, 47], [0, 1, 2], 22)).join('')
    }[n]();
  };
  const face = (k, red) => {
    const n = k % 9 + 1;
    if (k < 9) return kanji('一二三四五六七八九'[k], 36, 34, red ? R : K) + kanji('萬', 72, 33, R);
    if (k < 18) return pin(n, red);
    if (k < 27) return sou(n, red);
    if (k === 31) return `<rect x="9" y="11" width="42" height="58" rx="3" fill="none" stroke="${B}" stroke-width="3"/><rect x="14" y="16" width="32" height="48" rx="1" fill="none" stroke="${B}" stroke-width="1.4"/>`;
    return kanji('東南西北白發中'[k - 27], 58, 50, k === 32 ? G : k === 33 ? R : K);
  };
  const defs = () => '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
    [...Array(34).keys()].map(k => `<symbol id="f${k}" viewBox="0 0 60 80">${face(k)}</symbol>`).join('') +
    [4, 13, 22].map(k => `<symbol id="f${k}r" viewBox="0 0 60 80">${face(k, true)}</symbol>`).join('') + '</defs></svg>';

  return { defs, avatar: (p, bg = true) => CAST.pic(CAST.seat[p], bg), names: { get 0() { return CAST.name(0).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`); }, get 1() { return CAST.name(1); }, get 2() { return CAST.name(2); }, get 3() { return CAST.name(3); } } };
})();
