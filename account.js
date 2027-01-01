// 公開サイト版の会員機能: メールに届くコードで登録・ログインし、12桁の会員番号を受け取る
// 戦績と学習履歴は、claude.ai 版と同じ呼び方(claude.use)のまま Supabase に保存する
const ACCOUNT = (() => {
  const ready = typeof SITE !== 'undefined' && /^https?:\/\//.test(SITE.url) && !!SITE.key && typeof supabase !== 'undefined';
  const sb = ready ? supabase.createClient(SITE.url, SITE.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } }) : null;
  const KEPT = ready ? `sb-${new URL(SITE.url).hostname.split('.')[0]}-auth-token` : '', OWNER = 'kacct-owner', WAIT = 60, mem = {};
  const ls = { get(k) { try { return localStorage.getItem(k); } catch { return mem[k] ?? null; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch { mem[k] = v; return false; } }, del(k) { delete mem[k]; try { localStorage.removeItem(k); } catch { } } };
  let user = null, pid = '', leaving = false, onChange = () => { };

  // ---- 端末の中のデータを、使う人ごとに入れ替える ----
  const keys = pre => { try { return Object.keys(localStorage).filter(k => k.startsWith(pre)); } catch { return []; } };
  const list = s => { try { const l = JSON.parse(s); return Array.isArray(l) ? l : []; } catch { return []; } };
  function enter(id) { // ログインした人のデータにする。登録前の記録は、その人に引き継ぐ
    if (ls.get(OWNER) === id) return;
    if (ls.get(OWNER)) leave();
    const pre = `kacct-${id}-`;
    for (const k of keys(pre)) {
      const name = k.slice(pre.length), mine = ls.get(k), now = ls.get(name); let v = mine;
      if (now && /-(hist|study|log)$/.test(name)) { const m = new Map([...list(mine), ...list(now)].map(r => [r.id, r])); v = JSON.stringify([...m.values()].sort((a, b) => a.at - b.at)); }
      ls.del(k); if (!ls.set(name, v)) ls.set(name, mine);
    }
    ls.set(OWNER, id);
  }
  function leave() { // ログアウト: その人の記録をしまい、画面の設定だけ残す
    const id = ls.get(OWNER); if (!id) return;
    for (const k of keys('kemono-')) { const v = ls.get(k); if (k !== 'kemono-cfg' && k !== 'kemono-studycfg') ls.del(k); ls.set(`kacct-${id}-${k}`, v); }
    ls.del(OWNER);
  }
  function wipe() { const id = ls.get(OWNER); for (const k of [...keys('kemono-'), ...keys(`kacct-${id}-`)]) if (k !== 'kemono-cfg') ls.del(k); ls.del(OWNER); }

  // 入れ替えたデータを、各画面に読み直させる
  const refresh = () => { for (const m of [LOG, TUTOR, STATS, STUDY]) m.reload(); onChange(); };
  function signedOut(erase) { user = null; pid = ''; ls.del('kacct-pid'); erase ? wipe() : leave(); refresh(); }

  // ---- 接続 ----
  const boot = (async () => {
    if (!sb) return;
    if (document.readyState === 'loading') await new Promise(r => addEventListener('DOMContentLoaded', r, { once: true }));
    const { data, error } = await Promise.race([sb.auth.getSession(), new Promise(r => setTimeout(r, 6000, { data: {}, error: { name: 'AuthRetryableFetchError' } }))]); user = data.session ? data.session.user : null;
    // 通信できないだけで、ログインは残っているとき。前回のログインのまま遊べるようにする
    if (!user && error && error.name === 'AuthRetryableFetchError') try { const u = JSON.parse(ls.get(KEPT)).user; if (u && u.id === ls.get(OWNER)) user = u; } catch { }
    if (user) { if (ls.get(OWNER) !== user.id) { ls.del('kacct-pid'); enter(user.id); refresh(); } pid = ls.get('kacct-pid') || ''; getPid(); }
    else if (ls.get(OWNER)) signedOut();
    sb.auth.onAuthStateChange(e => { if (e === 'SIGNED_OUT' && user && !leaving) signedOut(); });
    onChange();
  })().catch(() => { });
  async function getPid() {
    const { data, error } = await sb.rpc('my_player_id');
    if (!error && /^\d{12}$/.test(data)) { pid = data; ls.set('kacct-pid', pid); onChange(); }
    return error || (pid ? null : { message: 'id' });
  }
  // uid: 途中で使う人が替わったとき、前の人のデータを混ぜない
  const table = (kind, uid, same = () => { if (!user || user.id !== uid) throw Error('account changed'); }) => ({
    doc: id => ({ async set(d) { same(); const { error } = await sb.from('records').upsert({ user_id: uid, kind, id, at: d.at, data: d }, { onConflict: 'user_id,kind,id' }); if (error) throw error; } }),
    orderBy: () => ({ limit: n => ({ async get() { const { data, error } = await sb.from('records').select('id,data').eq('kind', kind).order('at', { ascending: false }).limit(n); if (error) throw error; same(); return { docs: data.map(r => ({ id: r.id, data: () => r.data })) }; } }) })
  });
  if (!window.claude) window.claude = {
    async use(name) {
      await boot; if (!user) return null;
      return name === 'user' ? { id: async () => user && user.id } : name === 'db' ? { collection: p => table(p.endsWith('/lists/study') ? 'study' : 'stats', p.split('/')[2]) } : null;
    }
  };

  // ---- 画面 ----
  const show = id => id.replace(/(\d{4})(?=\d)/g, '$1 ');
  function why(e) {
    const c = e && (e.code || ''), s = e && e.status, m = String(e && e.message || '');
    if (c === 'over_email_send_rate_limit' || c === 'over_request_rate_limit' || s === 429) return '送信の回数が上限に達しました。少し時間をおいてから、もう一度お試しください。';
    if (c === 'email_address_not_authorized') return 'このアドレスにはまだ送れません。サイトの管理者がメール送信の設定を終えるまでお待ちください。';
    if (c === 'email_address_invalid' || c === 'validation_failed') return 'メールアドレスを確認してください。';
    if (c === 'otp_expired' || c === 'invalid_credentials' || s === 403) return 'コードが違うか、期限が切れています。最新のメールのコードを確認してください。';
    if (/fetch|network|load failed/i.test(m)) return '通信できませんでした。接続を確認して、もう一度お試しください。';
    const info = ` [${[s, c, m].filter(Boolean).join(' / ').slice(0, 160)}]`;
    if (/sending .*(email|mail|link|otp)/i.test(m)) return 'メールを送れませんでした。サイト側のメール送信の設定に問題があります。' + info;
    return 'うまくいきませんでした。少し時間をおいて、もう一度お試しください。' + info;
  }
  // よくあるメールの打ち間違い(gmil.com など)に気づけるようにする。1文字の違い・抜け・入れ替わりを見る
  const KNOWN = ['gmail.com', 'yahoo.co.jp', 'icloud.com', 'outlook.jp', 'outlook.com', 'hotmail.com', 'docomo.ne.jp', 'ezweb.ne.jp', 'softbank.ne.jp'];
  const near = (a, b) => { // 1回の直しで同じになるか
    if (a === b) return false; let i = 0, j = 0; while (i < a.length && a[i] === b[i]) i++;
    while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
    const x = a.slice(i, a.length - j), y = b.slice(i, b.length - j);
    return x.length < 2 && y.length < 2 || x.length === 2 && x === y[1] + y[0];
  };
  const typo = mail => { const d = mail.split('@')[1]; return KNOWN.includes(d) || d === 'mail.com' || d === 'ymail.com' ? '' : KNOWN.find(k => near(d, k)) || ''; };
  const PEND = 'kacct-pending'; // 確認のためメールのアプリへ移っても、コードの入力から続けられるようにする
  function pending() { try { const p = JSON.parse(sessionStorage.getItem(PEND)); return p && Date.now() - p.at < 36e5 ? p : null; } catch { return null; } }
  const setPending = p => { try { p ? sessionStorage.setItem(PEND, JSON.stringify(p)) : sessionStorage.removeItem(PEND); } catch { } };

  // ui: { modal, esc }。戻り値は閉じたときに解決する
  function open(ui) {
    const { esc } = ui, $ = id => document.getElementById(id); let step = user ? 'me' : 'mail', p = pending(), msg = '', busy = false, sure = false, tick = 0, asked = '';
    if (!user && p) step = 'code';
    const m = () => `<p class="acmsg" role="alert">${esc(msg)}</p>`, off = () => busy ? 'disabled' : '';
    const idCard = () => `<div class="acid"><small>あなたのID</small><b>${pid ? show(pid) : '取得しています…'}</b>${pid ? '<button type="button" data-c="copy">コピー</button>' : ''}</div>`;
    const V = {
      none: () => `<h2>ログイン</h2><p>ログイン機能の設定がまだ終わっていません。ログインしなくても、対局と学習はすべて使えます。</p><button type="button" class="go" data-go="ok">閉じる</button>`,
      mail: () => `<h2>ログイン・新規登録</h2><p>メールアドレスに、ログイン用のコードを送ります。初めての人は、コードを入力すると登録が完了し、12桁のIDが自動で発行されます。パスワードはありません。</p>
        <form id="acForm" novalidate><label for="acMail">メールアドレス</label><input id="acMail" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" maxlength="254" value="${esc(p ? p.mail : '')}">${m()}<button class="go" ${off()}>${busy ? '送っています…' : 'コードを送る'}</button></form>
        <p class="note">この端末の戦績と学習履歴は、アカウントに引き継ぎます。登録すると、<a href="privacy.html" target="_blank" rel="noopener">個人情報の取り扱い</a>に同意したことになります。</p>`,
      code: () => `<h2>コードを入力</h2><p><b>${esc(p.mail)}</b> にコードを送りました。メールに書かれた数字を入力してください。</p>
        <form id="acForm" novalidate><label for="acCode">ログインコード</label><input id="acCode" class="code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="12" placeholder="メールの数字">${m()}<button class="go" ${off()}>${busy ? '確認しています…' : 'ログインする'}</button></form>
        <p class="note">届かないときは、迷惑メールのフォルダも確認してください。</p><div class="two"><button type="button" class="go sub" data-c="again" id="acAgain">コードを送り直す</button><button type="button" class="go sub" data-c="back">アドレスを変える</button></div>`,
      done: () => `<h2>ログインしました</h2>${idCard()}<p>IDはいつでも、最初の画面から確認できます。次回からも、同じメールアドレスに届くコードでログインします。</p><button type="button" class="go" data-go="ok">はじめる</button>`,
      bye: () => `<h2>退会しました</h2><p>登録していた情報と記録を消しました。もう一度遊ぶときは、新しく登録してください。</p><button type="button" class="go" data-go="ok">閉じる</button>`,
      me: () => `<h2>アカウント</h2>${idCard()}<p>${esc(user.email || '')}</p><p class="note">戦績と学習履歴は、同じアカウントでログインしたほかの端末でも見られます。牌譜と着せ替えなどの設定は、この端末だけに残ります。</p>${m()}
        <button type="button" class="go" data-go="ok">閉じる</button><button type="button" class="go sub" data-c="out" ${off()}>ログアウト</button>
        ${sure ? `<div class="stk"><b>本当に退会しますか？</b><br>ID、戦績、学習履歴と、この端末の牌譜がすべて消え、元に戻せません。<button type="button" class="go" data-c="kill" ${off()}>${busy ? '消しています…' : 'すべて消して退会する'}</button><button type="button" class="go sub" data-c="keep">やめる</button></div>` : '<button type="button" class="aclink" data-c="ask">退会する</button>'}`
    };
    const paint = focus => {
      const b = $('acBody'); if (!b) return; const old = $('acMail') || $('acCode'), v = old && old.value, id = old && old.id;
      b.innerHTML = V[step](); const i = $('acMail') || $('acCode'); if (i && i.id === id && v) i.value = v; if (i && focus) i.focus(); wait();
    };
    function wait() { // 送り直しは60秒あける
      clearInterval(tick); const f = () => { const b = $('acAgain'); if (!b) return clearInterval(tick); const r = Math.ceil(WAIT - (Date.now() - p.at) / 1000); b.disabled = r > 0 || busy; b.textContent = r > 0 ? `送り直す（${r}秒後）` : 'コードを送り直す'; if (r <= 0) clearInterval(tick); };
      if (step === 'code') { f(); tick = setInterval(f, 1000); }
    }
    async function send(mail) {
      busy = true; msg = ''; paint();
      let error; try { ({ error } = await sb.auth.signInWithOtp({ email: mail })); } catch (e) { error = e; }
      busy = false;
      if (error) msg = why(error); else { p = { mail, at: Date.now() }; setPending(p); step = 'code'; }
      paint(true);
    }
    async function check(code) {
      busy = true; msg = ''; paint();
      let data, error; try { ({ data, error } = await sb.auth.verifyOtp({ email: p.mail, token: code, type: 'email' })); } catch (e) { error = e; }
      if (error || !data.user) { busy = false; msg = why(error); const i = $('acCode'); if (i) i.value = ''; return paint(true); }
      user = data.user; setPending(null); enter(user.id); refresh(); await getPid();
      busy = false; step = 'done'; paint();
    }
    async function act(c) {
      if (c === 'copy') { try { await navigator.clipboard.writeText(pid); event2('コピーしました'); } catch { event2('コピーできませんでした'); } }
      else if (c === 'back') { step = 'mail'; msg = ''; paint(true); }
      else if (c === 'again') send(p.mail);
      else if (c === 'ask' || c === 'keep') { sure = c === 'ask'; paint(); }
      else if (c === 'out') { leaving = true; busy = true; paint(); try { await sb.auth.signOut({ scope: 'local' }); } catch { } signedOut(); leaving = busy = false; p = null; step = 'mail'; paint(); }
      else if (c === 'kill') {
        busy = true; msg = ''; paint(); const { error } = await sb.rpc('delete_my_account');
        if (error) { busy = false; msg = '退会できませんでした。' + why(error); return paint(); }
        leaving = true; try { await sb.auth.signOut({ scope: 'local' }); } catch { } signedOut(true); leaving = busy = sure = false; p = null; step = 'bye'; paint();
      }
    }
    const event2 = t => { const b = document.querySelector('#acBody [data-c=copy]'); if (b) b.textContent = t; };
    if (!sb) step = 'none';
    const r = ui.modal(`${user ? '' : ui.cover || ''}<div id="acBody"></div>`, user ? 'account' : 'account gate'); paint(true);
    $('acBody').addEventListener('submit', e => {
      e.preventDefault(); if (busy) return;
      if (step === 'mail') { const v = $('acMail').value.normalize('NFKC').trim().toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { msg = 'メールアドレスを確認してください。'; return paint(true); } if (typo(v) && asked !== v) { asked = v; msg = `「@${v.split('@')[1]}」は「@${typo(v)}」の間違いではありませんか？ このままでよければ、もう一度ボタンを押してください。`; return paint(true); } if (p && p.mail === v && Date.now() - p.at < WAIT * 1000) { step = 'code'; msg = ''; return paint(true); } send(v); }
      else { const v = $('acCode').value.normalize('NFKC').replace(/\D/g, ''); if (v.length < 6) { msg = 'メールに書かれた数字を、すべて入力してください。'; return paint(true); } check(v); }
    });
    $('acBody').addEventListener('input', e => { // コードの欄には数字だけを残す
      if (e.target.id !== 'acCode' || e.isComposing) return;
      const t = e.target.value.normalize('NFKC'), n = t.replace(/\D/g, ''); if (e.target.value !== n) e.target.value = n;
      document.querySelector('#acBody .acmsg').textContent = /[a-z@]/i.test(t) ? 'ここには、メールに届いた数字を入れてください。アドレスを直すときは「アドレスを変える」を押してください。' : '';
    });
    $('acBody').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b && !b.disabled) act(b.dataset.c); });
    const prev = onChange; onChange = () => { prev(); if (step === 'me' && !busy) paint(); };
    return r.then(() => { onChange = prev; clearInterval(tick); });
  }
  // 最初の画面の前に通す。ログインが済むまで戻らない
  async function gate(ui) {
    if (!sb) return;
    let on = true; const t = setTimeout(() => { if (on) ui.modal(`${ui.cover || ''}<div id="acBody"><p role="status">ログインを確認しています…</p></div>`, 'account gate'); }, 300);
    await boot; on = false; clearTimeout(t);
    while (!user) await open(ui);
  }
  return { open, gate, label: () => user ? `ID ${pid ? show(pid) : '…'}` : 'ログイン・新規登録', set onChange(f) { onChange = f; } };
})();
