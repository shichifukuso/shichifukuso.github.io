// 起動の見張り: うまく始まらないときに、理由と端末の情報を画面に出す。URLの最後に ?check を付けると、いつでも出る
(function () {
  var errs = [], ask = /[?&]check\b/.test(location.search);
  addEventListener('error', function (e) {
    var t = e.target;
    errs.push(t && t !== window && (t.src || t.href) ? '読み込めません: ' + String(t.src || t.href).split('/').pop() : (e.message || 'エラー') + ' (' + String(e.filename || '').split('/').pop() + ':' + e.lineno + ')');
  }, true);
  addEventListener('unhandledrejection', function (e) { errs.push('処理の失敗: ' + String(e.reason && e.reason.message || e.reason)); });
  function rect(s) { var q = document.querySelector(s); if (!q) return 'なし'; q = q.getBoundingClientRect(); return [q.left, q.top, q.width, q.height].map(Math.round).join(', '); }
  function show(title) {
    if (document.getElementById('chk')) return;
    var ua = navigator.userAgent, v = (ua.match(/Version\/([\d.]+)/) || [])[1] || '不明', d = document.createElement('div');
    var lines = ['Safari: ' + v, '画面: ' + innerWidth + ' x ' + innerHeight + ' (端末 ' + screen.width + ' x ' + screen.height + ')', 'タイトルの枠: ' + rect('#modal .box'), '卓: ' + rect('#table'), 'エラー: ' + (errs.length ? errs.slice(0, 4).join(' / ') : 'なし')];
    d.id = 'chk'; d.setAttribute('role', 'alert');
    d.style.cssText = 'position:fixed;left:10px;right:10px;bottom:10px;z-index:99;padding:14px 16px;border-radius:12px;background:#fff8ec;color:#2b1524;font:15px/1.6 sans-serif;box-shadow:0 6px 24px #000;-webkit-user-select:text;user-select:text;overflow-wrap:anywhere';
    var b = document.createElement('b'); b.textContent = title; d.appendChild(b);
    lines.forEach(function (x) { var p = document.createElement('div'); p.textContent = x; d.appendChild(p); });
    [['読み込み直す', function () { location.replace(location.pathname + '?r=' + Date.now()); }], ['閉じる', function () { d.remove(); }]].forEach(function (x) {
      var k = document.createElement('button'); k.type = 'button'; k.textContent = x[0]; k.onclick = x[1]; k.style.cssText = 'margin:10px 10px 0 0;min-height:44px;padding:0 18px;border:0;border-radius:10px;background:#17697a;color:#fff;font:700 15px sans-serif'; d.appendChild(k);
    });
    document.body.appendChild(d);
  }
  addEventListener('load', function () {
    if (ask) setTimeout(function () { show('端末の情報'); }, 2500);
    else setTimeout(function () { if (!document.querySelector('#modal .box') && !(window.KEMONO && window.KEMONO.g)) show('うまく始められませんでした。この画面の写真を運営者に送ってください。'); }, 9000);
  });
})();
