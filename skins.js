// 着せ替え: 牌の背、牌の表、卓。選んだ色と模様をCSS変数に流し込む
const SKINS = (() => {
  const url = (w, h, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`)}")`;
  const line = (d, o) => `<path d="${d}" fill="none" stroke="#fff" stroke-opacity="${o}" stroke-width="1.6"/>`;
  const P = {
    none: () => 'none',
    wave: o => url(40, 20, [[0, 20], [40, 20], [20, 10], [0, 0], [40, 0]].map(([x, y]) => [18, 12, 6].map(r => `<circle cx="${x}" cy="${y + 10}" r="${r}" fill="none" stroke="#fff" stroke-opacity="${o}" stroke-width="1.5"/>`).join('')).join('')),
    check: o => url(32, 32, `<path d="M0 0H16V16H0ZM16 16H32V32H16Z" fill="#fff" fill-opacity="${o * .6}"/>`),
    hemp: o => url(36, 62, line('M18 0V62M0 10.4L36 51.6M36 10.4L0 51.6M0 10.4L18 0L36 10.4M0 51.6L18 62L36 51.6M0 10.4V51.6M0 31H36', o)),
    petal: o => url(60, 60, [[14, 16, 0], [44, 40, 36]].map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a})" fill="#fff" fill-opacity="${o}">${[0, 72, 144, 216, 288].map(r => `<path d="M0 0Q-5 -6 -2 -11L0 -9L2 -11Q5 -6 0 0Z" transform="rotate(${r})"/>`).join('')}</g>`).join('')),
    stone: o => url(64, 48, line("M0 0H64M0 24H64M16 0V24M48 24V48M0 48H64", o)),
    scale: o => url(32, 32, line("M0 0Q0 16 16 16Q32 16 32 0M-16 16Q-16 32 0 32Q16 32 16 16M16 16Q16 32 32 32Q48 32 48 16", o)),
    leaf: o => url(60, 60, [[16, 18, 20], [44, 42, 200]].map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M0 -12Q9 -3 0 12Q-9 -3 0 -12Z" fill="#fff" fill-opacity="${o}"/><path d="M0 -6V16" stroke="#fff" stroke-opacity="${o}" stroke-width="1.4"/></g>`).join("")),
    rune: o => url(80, 80, `<g fill="none" stroke="#fff" stroke-opacity="${o}" stroke-width="1.6"><circle cx="40" cy="40" r="30"/><circle cx="40" cy="40" r="24"/><path d="M40 16L60.8 52H19.2ZM40 64L19.2 28H60.8Z"/></g>`),
    crest: o => url(44, 52, `<path d="M22 8L36 13V26Q36 38 22 45Q8 38 8 26V13Z" fill="none" stroke="#fff" stroke-opacity="${o}" stroke-width="2"/><path d="M22 15V38M14 23H30" stroke="#fff" stroke-opacity="${o}" stroke-width="2.4"/>`),
    paw: o => url(44, 44, [[12, 14], [34, 36]].map(([x, y]) => `<g transform="translate(${x} ${y})" fill="#fff" fill-opacity="${o}"><ellipse cy="3" rx="5.4" ry="4.4"/><circle cx="-6" cy="-2.5" r="2.2"/><circle cx="-2.2" cy="-5.6" r="2.3"/><circle cx="2.2" cy="-5.6" r="2.3"/><circle cx="6" cy="-2.5" r="2.2"/></g>`).join(''))
  };
  const back = { crest: ["勇者の紋章", "#27518f", "#3f74bd", "crest"], scale: ["竜のうろこ", "#a83a2c", "#cf5b42", "scale"], rune: ["魔法陣", "#523a86", "#7759b0", "rune"], plain: ['無地の青', '#27518f', '#3f74bd', 'none'], moss: ['無地の緑', '#2c6b52', '#43926f', 'none'], orange: ['だいだい', '#e0922f', '#f3ad4e', 'none'], indigo: ['藍の波', '#2c5a9c', '#4a7fc4', 'wave'], crimson: ['紅市松', '#b3303c', '#d8535c', 'check'], black: ['黒麻の葉', '#2b2830', '#4b4653', 'hemp'], pink: ['肉球', '#d9708c', '#f09cb2', 'paw'], purple: ['藤桜', '#7350a0', '#9a78c6', 'petal'] };
  const face = { natural: ['自然な白', '#f6f6f4', '#e4e5e6', '#b7b9bf'], ivory: ['象牙', '#fffef8', '#f3ead8', '#cdbfa6'], white: ['純白', '#ffffff', '#eef1f4', '#b9c0c8'], pink: ['さくら', '#fff8f9', '#fbdde3', '#d9a9b4'], mint: ['うす水色', '#f8feff', '#d5edf1', '#9dbfc6'] };
  const table = {
    tavern: ["冒険者の酒場", "#4c8a5c", "#2f6b46", "#1e4c33", "#7a4a26", "#2a1a12", "#5a3820", "crest"],
    castle: ["王国の城", "#6f86a8", "#4d6489", "#334663", "#8f8a80", "#1b2234", "#3b4a68", "stone"],
    forest: ["精霊の森", "#6a9a4a", "#477536", "#2d5228", "#5b4023", "#13241a", "#27482f", "leaf"],
    lair: ["竜のすみか", "#b0573a", "#863a2a", "#59231d", "#3a3034", "#221012", "#54241c", "scale"],
    throne: ["魔王の間", "#6b4a94", "#472d6d", "#2b1a48", "#26202e", "#120b1c", "#3a1a48", "rune"],
    teal: ['青磁', '#2a8a99', '#17697a', '#0f4f60', '#6d3429', '#2b1524', '#4a2036', 'none'],
    indigo: ['藍の海', '#3766a8', '#234a85', '#173562', '#8a5a34', '#1c1a33', '#33305c', 'wave'],
    red: ['紅座敷', '#a9434f', '#86303f', '#5f1f2d', '#3b2a26', '#271a1a', '#4d302a', 'check'],
    purple: ['夜桜', '#7a62ae', '#594589', '#3d2e64', '#2c2238', '#1e1430', '#4b2a5e', 'petal'],
    black: ['墨', '#55535c', '#3a3841', '#26242c', '#8d2a2a', '#141217', '#33262c', 'hemp'],
    pink: ['桃の節句', '#dd93a5', '#c26f86', '#9c4d66', '#6b8a4a', '#4a2438', '#7d3d5c', 'paw']
  };
  // 牌の側面などの混ぜた色は、ここで計算して渡す(古いiPadは CSS の color-mix が使えず、真っ黒になるため)
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const mix = (a, b, p) => { const x = hex(a), y = hex(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * p / 100).toString(16).padStart(2, '0')).join(''); };
  const shades = (n, c, to, l) => Object.fromEntries(l.map((p, i) => [`--${n}${i}`, mix(c, to, p)]));
  const vars = {
    skBack: k => { const b = back[k] || back.crest; return { '--back': b[1], '--back2': b[2], '--bpat': P[b[3]](.42), ...shades('k', b[1], '#05060f', [0, 2, 4, 7, 10, 17, 25, 33, 40]), '--kr': mix(b[1], '#ffffff', 12), '--ku': mix(b[2], '#ffffff', 16), '--hb': mix(b[2], '#ffffff', 18) }; },
    skFace: k => { const f = face[k] || face.ivory; return { '--face1': f[1], '--face2': f[2], '--edge': f[3], ...shades('i', mix(f[2], f[3], 38), '#23222e', [2, 4, 8, 12, 16, 21, 27, 33, 38]), '--ir': mix(f[2], f[3], 22), '--hf': mix(f[2], f[3], 60) }; },
    skTable: k => { const t = table[k] || table.tavern; return { '--felt0': t[1], '--felt': t[2], '--felt2': t[3], '--wood': t[4], '--room': t[5], '--room2': t[6], '--tpat': P[t[7]](.11) }; }
  };
  const apply = cfg => { for (const k in vars) for (const [n, v] of Object.entries(vars[k](cfg[k]))) document.documentElement.style.setProperty(n, v); };
  const style = (kind, key) => Object.entries(vars[kind](key)).map(([n, v]) => `${n}:${v}`).join(';').replace(/"/g, '&quot;');
  const motif = k => { const v = vars.skBack(k)["--bpat"]; return v === "none" ? "" : v.slice(5, -2); };
  return { motif, lists: { skTable: table, skBack: back, skFace: face }, apply, style };
})();
