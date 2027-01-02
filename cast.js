// 登場人物: 絵(オリジナルのSVG)、セリフ、打ち方のくせ
const CAST = (() => {
  const INK = '#2a1a22';
  const eyes = (y, dx, col, ry = 5.4) => [50 - dx, 50 + dx].map(x => `<ellipse cx="${x}" cy="${y}" rx="4" ry="${ry}" fill="${INK}"/><ellipse cx="${x}" cy="${y + 1.2}" rx="2.7" ry="${ry * .62}" fill="${col}"/><circle cx="${x - 1.4}" cy="${y - 2}" r="1.5" fill="#fff"/>`).join('');
  const line = (d, w = 2.2, c = INK) => `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  const list = {
    hero: {
      name: 'アルト', title: '見習い勇者', bg: '#7fbfa5', rim: '#1fa873', play: 'まっすぐ攻める。危ない牌でも押してくる',
      style: { guard: .6, call: 0 }, voice: { want: ['Reed', 'Eddy', 'Otoya'], male: 1, pitch: 1.2, rate: 1.12, blip: 420 },
      svg: `<path d="M8 104Q12 80 36 76H64Q88 80 92 104Z" fill="#94603a"/><path d="M64 76Q88 80 92 104H72Z" fill="#6d4226"/><path d="M8 104Q10 84 28 78L34 104Z" fill="#b9c4cc"/><path d="M92 104Q90 84 72 78L66 104Z" fill="#8b98a3"/>
        <path d="M18 60Q10 18 50 14Q90 18 82 60Q74 72 70 62H30Q26 72 18 60Z" fill="#b9822c"/><path d="M42 66H58V82H42Z" fill="#dba67c"/>
        <path d="M27 44Q26 74 50 77Q74 74 73 44Q70 26 50 26Q30 26 27 44Z" fill="#f8d3ac"/><path d="M62 28Q74 34 73 46Q73 72 54 77Q70 62 62 28Z" fill="#e5ac80" opacity=".6"/>
        <path d="M20 52Q14 12 48 9Q56 5 66 11Q90 18 80 54L73 42L69 50L62 33L55 45L47 31L38 46L33 36L28 50Z" fill="#edbb4e"/><path d="M66 11Q90 18 80 54L73 42L69 50L63 34Q74 26 66 11Z" fill="#c98f30"/>
        ${eyes(54, 11, '#2f7fa8')}${line('M33 45L44 46M67 45L56 46', 2.8, '#9a6a20')}${line('M43 66Q50 73 58 65')}
        <path d="M27 62L37 58L39 62L29 66Z" fill="#fff4dd"/><circle cx="33" cy="62" r="1" fill="#c99"/>
        <path d="M26 76Q50 92 74 76L78 86Q50 101 22 86Z" fill="#d2473c"/><path d="M60 88L78 86L86 104H68Z" fill="#a8302b"/>`,
      say: { start: ['よろしくお願いします!', '今日こそ、一位になります!'], riichi: ['ここで決める! リーチ!', '勇気を出して、リーチ!'], pon: 'ポン!', chi: 'チー!', kan: 'カン!', ron: ['ロン! やった!', 'そこだ! ロン!'], tsumo: ['ツモ! 引けた!'], big: ['これが、ぼくの全力だ!'], hurt: ['うわっ、やられた…', 'まだ、あきらめない!'], first: ['やった! ぼくが一位だ!'], last: ['修行して、出直します…'] }
    },
    mage: {
      name: 'グラン', title: '老魔法使い', bg: '#8f9fd8', rim: '#4a58e6', play: '守りが堅い。危ないと見ればすぐ引く',
      style: { guard: 1.7, call: 0 }, voice: { want: ['Grandpa', 'Otoya', 'Rocko'], male: 1, pitch: .85, rate: .95, blip: 190 },
      svg: `<path d="M6 104Q12 78 38 76H62Q88 78 94 104Z" fill="#4a3f94"/><path d="M62 76Q88 78 94 104H72Z" fill="#332a70"/>
        <path d="M28 44Q26 68 50 72Q74 68 72 44Z" fill="#efc7a0"/><path d="M62 42H72Q74 66 54 72Q68 60 62 42Z" fill="#d39c74" opacity=".6"/>
        <path d="M24 46Q20 80 40 94Q50 104 58 94Q80 80 76 46Q72 62 60 61Q50 56 40 61Q28 62 24 46Z" fill="#f4f1ea"/><path d="M76 46Q80 80 58 94Q53 101 48 100Q68 84 68 60Q74 56 76 46Z" fill="#cfcbd6"/>
        <path d="M50 60Q38 57 32 68Q44 70 50 64Q56 70 68 68Q62 57 50 60Z" fill="#fff"/>${line('M46 72Q50 75 54 72', 2, '#a0605a')}
        <ellipse cx="50" cy="55" rx="5.4" ry="4.6" fill="#e0a57e"/>${line('M35 50Q39 46 43 50M57 50Q61 46 65 50', 2.8)}
        <path d="M30 44Q37 38 46 44L44 47Q37 43 31 48ZM70 44Q63 38 54 44L56 47Q63 43 69 48Z" fill="#fff"/>
        <path d="M22 36Q34 22 40 4Q46 -2 62 4L74 13L62 13Q68 26 78 36Z" fill="#5a4db0"/><path d="M62 13Q68 26 78 36H60Q56 20 52 8Z" fill="#3e3488"/><path d="M4 40Q50 24 96 40Q90 47 50 43Q10 47 4 40Z" fill="#6d5fc6"/><path d="M60 35Q86 35 96 40Q90 47 56 43Z" fill="#4a3f94"/><path d="M26 32Q50 26 74 32L76 36Q50 30 23 36Z" fill="#f0c24b"/>
        <path d="M44 14L46 19L51 19L47 22L49 27L44 24L39 27L41 22L37 19L42 19Z" fill="#ffe08a"/>`,
      say: { start: ['ほっほ、お手柔らかにのう。', 'どれ、一局うつとしようか。'], riichi: ['ほっほ、読めたわい。リーチじゃ。', '星が告げておる。リーチじゃ。'], pon: 'ポンじゃ。', chi: 'チーじゃ。', kan: 'カンじゃ。', ron: ['それじゃ。ロン。', 'ロン。見えておったわい。'], tsumo: ['ツモ。計算どおりじゃ。'], big: ['これぞ、大魔法よ!'], hurt: ['むむ、読みちがえたか。', 'ほう、やりおるのう。'], first: ['年の功、というやつじゃな。'], last: ['やれやれ、腰にこたえるわい。'] }
    },
    warrior: {
      name: 'ベルダ', title: '女戦士', bg: '#e0a267', rim: '#e8731f', play: '高い手をねらう。めったに鳴かない',
      style: { guard: .85, call: -1, dora: 1.7 }, voice: { want: ['Sandy', 'Kyoko', 'O-ren'], male: 0, pitch: .88, rate: 1.1, blip: 300 },
      svg: `<path d="M70 26Q98 30 90 78Q86 92 78 94Q86 66 66 44Z" fill="#8e2424"/><path d="M14 104Q16 82 38 77H62Q84 82 86 104Z" fill="#5d3a34"/>
        <path d="M2 104Q2 80 26 76Q38 80 36 104Z" fill="#c3ccd4"/><path d="M98 104Q98 80 74 76Q62 80 64 104Z" fill="#8a97a3"/>${line('M8 96Q12 86 26 84M92 96Q88 86 74 84', 2.4, '#eef3f6')}
        <path d="M41 64H59V84Q50 90 41 84Z" fill="#c98d64"/><path d="M27 42Q26 70 50 76Q74 70 73 42Q70 24 50 24Q30 24 27 42Z" fill="#e8b084"/><path d="M62 26Q74 32 73 44Q72 70 53 76Q70 60 62 26Z" fill="#c4835a" opacity=".6"/>
        <path d="M19 58Q12 10 50 9Q88 10 81 58L74 40Q60 38 54 24Q44 40 26 41Z" fill="#cf3b30"/><path d="M58 10Q88 14 81 58L74 40Q62 38 57 27Q64 20 58 10Z" fill="#a02a26"/>
        <path d="M23 34Q50 22 77 34L78 41Q50 29 22 41Z" fill="#f0c24b"/><path d="M50 25L55 31L50 38L45 31Z" fill="#3aa0a8"/>
        ${eyes(52, 11, '#4e8a3e', 4.8)}${line('M32 46L45 49M68 46L55 49', 3, '#7c1e1c')}${line('M42 65Q52 70 60 62', 2.4)}${line('M66 54L62 66', 2, '#a05544')}
        <circle cx="25" cy="62" r="3" fill="#f0c24b"/><circle cx="75" cy="62" r="3" fill="#d29c2c"/>`,
      say: { start: ['さあ、かかってきな!', '手加減はしないよ!'], riichi: ['力で押し切る! リーチ!', '覚悟しな! リーチ!'], pon: 'ポン!', chi: 'チー!', kan: 'カンだ!', ron: ['もらった! ロン!', 'ロン! 甘いね!'], tsumo: ['ツモ! どうだい!'], big: ['まとめて、なぎ払うよ!'], hurt: ['ちっ、いい一撃だ。', 'かすり傷さ!'], first: ['あたしの勝ちだね!'], last: ['負けは負けだ。次は勝つよ。'] }
    },
    dragon: {
      name: 'ピコル', title: 'ちびドラゴン', bg: '#8cc9d9', rim: '#22b8dd', play: '気まぐれ。ポンやチーをよくする',
      style: { guard: .9, call: 1 }, voice: { want: ['Flo', 'Shelley', 'Kyoko'], male: 0, pitch: 1.75, rate: 1.15, blip: 760 },
      svg: `<path d="M24 82Q2 80 2 52Q14 56 18 64Q22 60 30 66ZM76 82Q98 80 98 52Q86 56 82 64Q78 60 70 66Z" fill="#e8923e"/>
        <path d="M22 104Q22 78 50 76Q78 78 78 104Z" fill="#df5f45"/><path d="M34 104Q34 82 50 82Q66 82 66 104Z" fill="#ffe6b0"/>${line('M36 92H64M35 99H65', 1.8, '#e0b270')}
        <path d="M28 28Q20 12 30 4Q32 16 42 22ZM72 28Q80 12 70 4Q68 16 58 22Z" fill="#fff0cf"/><path d="M14 40Q4 34 6 24Q18 24 24 34ZM86 40Q96 34 94 24Q82 24 76 34Z" fill="#c74a36"/>
        <path d="M50 16Q84 18 84 48Q86 76 50 80Q14 76 16 48Q16 18 50 16Z" fill="#ec7054"/><path d="M62 18Q84 24 84 48Q86 76 54 80Q80 60 62 18Z" fill="#c74a36" opacity=".55"/>
        <path d="M50 10L56 20H44ZM41 14L47 22L38 23ZM59 14L62 23L53 22Z" fill="#ffc94f"/>
        <ellipse cx="50" cy="64" rx="23" ry="14" fill="#ffe6b0"/><path d="M60 52Q73 56 73 64Q72 76 54 78Q70 68 60 52Z" fill="#e0b270" opacity=".5"/><ellipse cx="44" cy="58" rx="1.8" ry="2.4" fill="#a8432f"/><ellipse cx="56" cy="58" rx="1.8" ry="2.4" fill="#a8432f"/>
        ${[33, 67].map(x => `<ellipse cx="${x}" cy="44" rx="8" ry="9.6" fill="#fff"/><ellipse cx="${x + (x < 50 ? 1 : -1)}" cy="45.5" rx="5" ry="6.8" fill="${INK}"/><circle cx="${x - 1}" cy="42" r="2.2" fill="#fff"/>`).join('')}
        <path d="M37 65Q50 77 63 65Q60 76 50 76Q40 76 37 65Z" fill="#8e2430"/><path d="M41 67.5L44 73L47 69.6ZM59 67.5L56 73L53 69.6Z" fill="#fff"/><circle cx="24" cy="58" r="4" fill="#ff9d84"/><circle cx="76" cy="58" r="4" fill="#ff9d84"/>`,
      say: { start: ['わーい! あそぼ、あそぼ!', 'ピコル、まけないもん!'], riichi: ['がおー! リーチ!', 'ひをふくぞー! リーチ!'], pon: 'ポンだもん!', chi: 'チーだもん!', kan: 'カンだもん!', ron: ['ロン! がおーっ!', 'みーつけた! ロン!'], tsumo: ['ツモ! じぶんでとれた!'], big: ['ひっさつ、ドラゴンブレス!'], hurt: ['ふえーん、いたいよう。', 'むー! つぎはかつもん!'], first: ['ピコルが、いちばん!'], last: ['おなかすいて、まけちゃった。'] }
    },
    mush: {
      name: 'モコ', title: 'きのこの魔物', bg: '#a9c77a', rim: '#b4cc22', play: 'のんびり穏やか。無理をしない',
      style: { guard: 1.3, call: -.5 }, voice: { want: ['Shelley', 'Eddy', 'Kyoko'], male: 0, pitch: 1.3, rate: .82, blip: 540 },
      svg: `<path d="M26 104Q28 90 22 72Q50 60 78 72Q72 90 74 104Z" fill="#f7e8cc"/><path d="M62 68L78 72Q72 90 74 104H60Q68 84 62 68Z" fill="#dcc39c"/>
        <path d="M24 84Q12 84 12 94Q18 98 27 92ZM76 84Q88 84 88 94Q82 98 73 92Z" fill="#f0dcb8"/><path d="M28 46Q24 80 50 84Q76 80 72 46Z" fill="#fdf2dc"/><path d="M62 46H72Q76 80 54 84Q72 70 62 46Z" fill="#dcc39c" opacity=".6"/>
        <path d="M4 48Q4 8 50 6Q96 8 96 48Q92 58 74 53Q50 45 26 53Q8 58 4 48Z" fill="#7d58ad"/><path d="M60 7Q96 12 96 48Q92 58 74 53L62 50Q84 36 60 7Z" fill="#583a86"/>
        <circle cx="30" cy="25" r="8" fill="#ffd978"/><circle cx="58" cy="17" r="5" fill="#ffd978"/><circle cx="52" cy="36" r="6" fill="#ffd978"/><ellipse cx="80" cy="36" rx="6" ry="8" fill="#e2b24e"/><circle cx="14" cy="44" r="4.4" fill="#ffd978"/>
        ${line('M33 63Q38 67 43 63M57 63Q62 67 67 63', 2.8)}<ellipse cx="33" cy="71" rx="4.6" ry="2.8" fill="#f2a58e"/><ellipse cx="67" cy="71" rx="4.6" ry="2.8" fill="#f2a58e"/><ellipse cx="50" cy="73" rx="3" ry="3.6" fill="#8b4a4a"/>`,
      say: { start: ['のこのこ… きましたよ。', 'ゆっくり、やりましょうねえ。'], riichi: ['のこのこ… リーチですよ。', 'そろそろ、リーチしますねえ。'], pon: 'ポンですよ。', chi: 'チーですよ。', kan: 'カンですよ。', ron: ['あらあら、ロンですよ。', 'それ、いただきますねえ。ロン。'], tsumo: ['ツモ。はえてきました。'], big: ['ほうし、まんかいです。'], hurt: ['しおしお… しぼみます。', 'あらら、とられちゃった。'], first: ['いちばん、のびました。'], last: ['じめじめしてきます…'] }
    },
    maou: {
      name: 'ゼルガ', title: '魔王', bg: '#7b4a8c', rim: '#b04fd0', play: '攻めも守りも手ごわい。CPUの強さが一段上がる（「つよい」では同じ）',
      style: { guard: 1, call: 0, up: 1 }, voice: { want: ['Rocko', 'Otoya', 'Hattori', 'Grandpa'], male: 1, pitch: .45, rate: .92, blip: 110 },
      svg: `<path d="M4 104L10 62Q26 70 34 84H66Q74 70 90 62L96 104Z" fill="#8c1c38"/><path d="M66 84Q74 70 90 62L96 104H70Z" fill="#5c1028"/><path d="M34 84L50 100L66 84L70 104H30Z" fill="#2c1a34"/>
        <path d="M22 40Q14 84 30 88L34 60ZM78 40Q86 84 70 88L66 60Z" fill="#241a33"/>
        <path d="M27 42Q27 66 50 82Q73 66 73 42Q70 22 50 22Q30 22 27 42Z" fill="#b5b0d8"/><path d="M62 24Q73 30 73 42Q73 66 52 81Q70 60 62 24Z" fill="#8781b4" opacity=".7"/>
        <path d="M24 34Q2 30 6 2Q14 18 34 20ZM76 34Q98 30 94 2Q86 18 66 20Z" fill="#e9dcc0"/><path d="M76 34Q98 30 94 2Q92 22 72 27Z" fill="#b9a683"/>
        <path d="M22 50Q18 16 50 14Q82 16 78 50L71 36L50 44L29 36Z" fill="#33264a"/><path d="M31 25L30 10L40 17L50 5L60 17L70 10L69 25Q50 19 31 25Z" fill="#f0c24b"/><path d="M58 15L60 17L70 10L69 25L58 22Z" fill="#c4902a"/><circle cx="50" cy="16" r="3" fill="#d0392a"/>
        <path d="M31 51L46 56Q42 61 35 59ZM69 51L54 56Q58 61 65 59Z" fill="#ffd34a"/><circle cx="40.5" cy="56.4" r="2" fill="#a01428"/><circle cx="59.5" cy="56.4" r="2" fill="#a01428"/>${line('M29 46L46 53M71 46L54 53', 3.2, '#241a33')}
        ${line('M40 68Q50 72 61 66', 2.4)}<path d="M43 69L45 74L47 70ZM57 68L55.6 73L53.4 70Z" fill="#fff"/>`,
      say: { start: ['よくぞ来た。相手をしてやろう。', '退屈しのぎに、なるがよい。'], riichi: ['ひれ伏すがよい。リーチ。', '終わりの時だ。リーチ。'], pon: 'ポン。', chi: 'チー。', kan: 'カン。', ron: ['ロン。無駄なあがきよ。', 'その牌、いただこう。ロン。'], tsumo: ['ツモ。すべては我が手に。'], big: ['闇の力、思い知れ!'], hurt: ['ぬう、小癪な。', 'ほう、我に傷をつけるか。'], first: ['当然の結果だ。'], last: ['ばかな。この我が…'] }
    }
  };
  const keys = Object.keys(list);
  // 席順: 0 があなた、1〜3 が相手
  const seat = ['hero', 'mage', 'warrior', 'dragon'];
  const set = ids => { ids.forEach((k, i) => { if (list[k]) seat[i] = k; }); };
  const pic = (k, bg = true) => `<svg viewBox="0 0 100 100" aria-hidden="true">${bg ? `<rect width="100" height="100" fill="${list[k].bg}"/><path d="M0 0H70L20 100H0Z" fill="#fff" opacity=".16"/>` : ''}${list[k].svg}</svg>`;
  const pick = (k, type) => { const l = list[k].say[type]; return Array.isArray(l) ? l[Math.random() * l.length | 0] : l; };
  return { list, keys, seat, set, pic, pick, of: p => list[seat[p]], name: p => p ? list[seat[p]].name : typeof ACCOUNT !== 'undefined' && ACCOUNT.name || 'あなた' };
})();
