// 声: ブラウザの読み上げ機能を使う。日本語の声がない端末では、文字送りのような短い音で代える
const VOICE = (() => {
  const syn = window.speechSynthesis, ok = !!(syn && window.SpeechSynthesisUtterance);
  let mode = '1', vol = 1, ja = [];
  const load = () => { try { ja = syn.getVoices().filter(v => /^ja/i.test(v.lang)); } catch { ja = []; } };
  if (ok) { load(); try { syn.addEventListener('voiceschanged', load); } catch { } }
  function voiceFor(v) {
    for (const w of v.want) { const x = ja.find(j => j.name.startsWith(w)); if (x) return [x, true]; }
    const near = ja.find(j => (v.male ? /otoya|ichiro|keita|hattori|男/i : /kyoko|haruka|ayumi|nanami|sayaka|女/i).test(j.name));
    return [near || ja.find(j => j.localService) || ja[0], false];
  }
  function blips(v, text) { SOUND.blips(v.blip, Math.min(14, Math.ceil(text.length * .8)), vol); BGM.duck(Math.min(1.2, text.length * .07)); }
  // force: 今の声を止めてすぐ話す。それ以外は順番に話す
  function say(id, text, force = true) {
    if (mode === '0' || !text) return;
    const v = CAST.list[id].voice;
    if (ok && !ja.length) load();
    if (mode === '2' || !ok || !ja.length) return blips(v, text);
    try {
      if (force && (syn.speaking || syn.pending)) syn.cancel();
      if (!force && syn.pending) return;
      const u = new SpeechSynthesisUtterance(text.replace(/…/g, '、')), [x] = voiceFor(v);
      u.voice = x; u.lang = 'ja-JP'; u.pitch = v.pitch; u.rate = v.rate; u.volume = vol;
      BGM.duck(Math.min(6, 1 + u.text.length * .22)); u.onend = u.onerror = () => { if (keep === u) BGM.duck(0); };
      keep = u; syn.speak(u);
    } catch { blips(v, text); }
  }
  let keep = null; // 話し終える前に片付けられないよう持っておく
  const stop = () => { try { if (ok) syn.cancel(); } catch { } };
  return { say, stop, voiceFor, set mode(m) { mode = m; if (m !== '1') stop(); }, get ready() { return ok && ja.length > 0; } };
})();
