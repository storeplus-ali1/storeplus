// Store Plus admin panel
const app = $('#app');
const ADMIN_EMAIL = 'scary01099283934+admin@gmail.com'; // login username "Ali Henish" maps to this
let ME = null, CATS = [], SVCS = [], PKGS = [], NB = { orders: 0, tickets: 0 };
const TYPES = { new_offer: 'عرض جديد', new_service: 'خدمة جديدة', discount: 'خصم', important: 'تنبيه مهم' };
const ACTS = { order_created: 'إنشاء الطلب', proof_submitted: 'رفع إثبات الدفع', payment_confirmed: 'تأكيد الدفع', payment_rejected: 'رفض إثبات الدفع', status_in_progress: 'بدء التنفيذ', status_completed: 'إكمال الطلب', status_cancelled: 'إلغاء الطلب', order_deleted: 'حذف طلب', broadcast_deleted: 'حذف إشعار', service_deleted: 'حذف خدمة', notifications_cleared: 'مسح كل الإشعارات', customer_banned: 'حظر عميل', customer_unbanned: 'إلغاء حظر عميل', customer_deleted: 'حذف عميل', customer_password_reset: 'تغيير كلمة مرور عميل', customer_created: 'إنشاء حساب عميل', customer_discount_set: 'تعديل خصم عميل' };
const B2_PRESETS = [['none', 'بدون خلفية'], ['wa', 'غامق إلى أخضر'], ['blue', 'أزرق نيون'], ['navy', 'كحلي'], ['violet', 'بنفسجي'], ['teal', 'تركواز'], ['orange', 'برتقالي'], ['rose', 'وردي'], ['gold', 'ذهبي'], ['black', 'أسود']];
async function refreshAdminBadges() {
  if (!ME) return;
  try {
    const { data } = await SB.from('notifications').select('id,url,read,type').eq('user_id', ME.id).eq('read', false).limit(200);
    const rows = data || [];
    NB.orders = rows.filter((n) => /^#\/order/.test(n.url || '') || ['admin_new_order', 'admin_receipt', 'admin_order_msg'].indexOf(n.type) > -1).length;
    NB.tickets = rows.filter((n) => /^#\/ticket/.test(n.url || '') || n.type === 'admin_ticket').length;
  } catch (e) {}
  const cur = (location.hash || '').replace(/^#\//, '').split('/')[0] || 'dash';
  nav(cur);
}
async function markRead(prefix, id) {
  try {
    const q = SB.from('notifications').update({ read: true }).eq('user_id', ME.id).eq('read', false);
    if (prefix === '#/order/') await q.or('order_id.eq.' + id + ',url.like.%' + id + '%');
    else await q.like('url', '%' + id + '%');
  } catch (e) {}
  refreshAdminBadges();
}
// clear a whole section when its screen is opened: only rows already there when he walked in
async function markSectionSeen(kind) {
  if (!ME) return;
  try {
    let q = SB.from('notifications').select('id').eq('user_id', ME.id).eq('read', false).limit(500);
    if (kind === 'orders') q = q.or('type.in.(admin_new_order,admin_receipt,admin_order_msg),order_id.not.is.null');
    else if (kind === 'tickets') q = q.eq('type', 'admin_ticket');
    const { data } = await q;
    const ids = (data || []).map((r) => r.id);
    if (ids.length) await SB.from('notifications').update({ read: true }).in('id', ids);
  } catch (e) {}
  refreshAdminBadges();
}
function nav(a) {
  const t = [['dash', 'الرئيسية', 'chart'], ['orders', 'الطلبات', 'orders'], ['tickets', 'الشكاوى', 'support'], ['services', 'الخدمات', 'tag'], ['cats', 'القوائم', 'orders'], ['customers', 'العملاء', 'users'], ['notify', 'الإشعارات', 'bell'], ['settings', 'الإعدادات', 'gear']];
  $('#nav').hidden = !ME;
  $('#nav').innerHTML = t.map(([k, l, i]) => {
    const n = k === 'orders' ? NB.orders : k === 'tickets' ? NB.tickets : 0;
    return `<a href="#/${k}" class="${a === k ? 'on' : ''}">${ic(i)}<span>${l}</span>${n > 0 ? `<i class="nbadge2">${n > 99 ? '99+' : n}</i>` : ''}</a>`;
  }).join('');
}
const head = (t, back) => `<div class="hd">${back ? `<a class="ib" href="${back}">${ic('back')}</a>` : ''}<h1>${t}</h1></div>`;
const FN = SUPABASE_URL + '/functions/v1/push-flush';
async function flushPush() {
  try { const { data: { session } } = await SB.auth.getSession(); const r = await fetch(FN, { method: 'POST', headers: { Authorization: 'Bearer ' + session.access_token, apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, body: '{}' }); return r.ok; } catch { return false; }
}
const loading = () => (app.innerHTML = '<div class="empty">جاري التحميل...</div>');

function viewLogin() {
  $('#nav').hidden = true;
  app.innerHTML = `<div class="auth"><img class="logo" src="logo.png"><h1>لوحة إدارة متجر بلس</h1><p class="sub">دخول المشرف فقط</p>
  <form id="f" style="margin-top:18px"><label class="lbl">اسم المستخدم</label><input class="in" name="u" value="Ali Henish" autocomplete="username">
  <label class="lbl">كلمة المرور</label><input class="in ltr" type="password" name="p" autocomplete="current-password">
  <button class="btn" style="width:100%;margin-top:18px">دخول</button></form></div>`;
  $('#f').onsubmit = async (e) => {
    e.preventDefault();
    const email = e.target.u.value.trim() === 'Ali Henish' ? ADMIN_EMAIL : e.target.u.value.trim();
    const key = email.toLowerCase();
    const lockMsg = (secs) => { const s = Number(secs || 0); return 'محاولات دخول كتير، جرّب تاني بعد ' + (s >= 60 ? Math.ceil(s / 60) + ' دقيقة' : s + ' ثانية'); };
    try { const { data: chk } = await SB.rpc('login_check', { p_phone: key }); if (chk && chk.locked) return toast(lockMsg(chk.retry_after), true); } catch (e1) {}
    const { error } = await SB.auth.signInWithPassword({ email, password: e.target.p.value });
    if (error) {
      try { const { data: f } = await SB.rpc('login_fail', { p_phone: key }); if (f && f.locked) return toast(lockMsg(f.retry_after), true); } catch (e2) {}
      return toast('بيانات الدخول غير صحيحة', true);
    }
    try { await SB.rpc('login_ok', { p_phone: key }); } catch (e3) {}
    boot();
  };
}
let PROFITS = {};
async function loadProfits() { try { const { data } = await SB.rpc('admin_package_profits'); PROFITS = Object.fromEntries((data || []).map((r) => [r.package_id, Number(r.profit)])); } catch (e) { PROFITS = {}; } }
async function loadCat() {
  const [c, s, p] = await Promise.all([SB.from('categories').select('*').order('sort'), SB.from('services').select('*').order('id'), SB.from('packages').select('*').order('sort')]);
  CATS = c.data || []; SVCS = s.data || []; PKGS = p.data || []; await loadProfits();
}
async function needMFA() {
  try {
    const aal = await SB.auth.mfa.getAuthenticatorAssuranceLevel();
    if (!aal.data || aal.data.currentLevel === 'aal2') return null;
    const lv = await SB.auth.mfa.listFactors();
    const verified = ((lv.data && lv.data.all) || []).filter((f) => f.status === 'verified' && f.factor_type === 'totp');
    return verified.length ? verified[0].id : null;
  } catch (e) { return null; }
}
function viewMFA(factorId) {
  $('#nav').hidden = true;
  app.innerHTML = `<div class="auth"><img class="logo" src="logo.png"><h1>رمز التحقق</h1><p class="sub">اكتب الرمز المكوّن من 6 أرقام من تطبيق المصادقة</p>
  <form id="mf" style="margin-top:18px"><input class="in ltr" name="c" inputmode="numeric" maxlength="6" autocomplete="one-time-code" required>
  <button class="btn" style="width:100%;margin-top:18px">تحقق</button></form>
  <button class="btn o s" id="mout" style="width:100%;margin-top:10px">خروج</button></div>`;
  $('#mout').onclick = async () => { await SB.auth.signOut(); viewLogin(); };
  $('#mf').onsubmit = async (e) => {
    e.preventDefault();
    const r = await SB.auth.mfa.challengeAndVerify({ factorId, code: e.target.c.value.trim() });
    if (r.error) return toast('الرمز غير صحيح', true);
    boot();
  };
}
async function boot() {
  const p = await myProfile();
  if (!p) return viewLogin();
  if (p.role !== 'admin') { await SB.auth.signOut(); viewLogin(); return toast('هذا الحساب ليس حساب مشرف', true); }
  const mfaFactor = await needMFA();
  if (mfaFactor) return viewMFA(mfaFactor);
  ME = p; await loadCat(); ensureSearch(); mountAssistant(); watchAdminLive(); route(); refreshAdminBadges();
  if (window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform()) enablePush(true).catch(() => {});
}

async function vDash() {
  nav('dash'); loading();
  const { data: o } = await SB.from('orders').select('id,order_no,status,total,created_at,service_name_ar,package_name_ar,package_id,qty,qty_label,videos').order('created_at', { ascending: false });
  const { count: cu } = await SB.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'customer');
  const L = o || [], today = new Date().toDateString();
  const c = (f) => L.filter(f).length;
  const paid = L.filter((x) => ['payment_confirmed', 'in_progress', 'completed'].includes(x.status));
  const rev = paid.reduce((a, x) => a + Number(x.total), 0);
  const profitOf = (x) => (PROFITS[x.package_id] != null ? Number(PROFITS[x.package_id]) : null);
  const profitKnown = paid.filter((x) => profitOf(x) != null).reduce((a, x) => a + profitOf(x), 0);
  const unknownCount = paid.filter((x) => profitOf(x) == null).length;
  app.innerHTML = `<div class="top"><button class="ib" id="out">${ic('out')}</button><img class="logo" src="logo.png"></div><h1>لوحة التحكم</h1><p class="sub">أهلاً ${esc(ME.full_name)}</p>
  <div class="sec"><b>نظرة سريعة</b></div>
  <div class="stats" style="margin-top:6px">
  <a class="st" href="#/orders/today"><small>طلبات اليوم</small><b>${num(c((x) => new Date(x.created_at).toDateString() === today))}</b></a>
  <a class="st w" href="#/orders/proof_submitted"><small>تنتظر مراجعة الدفع</small><b>${num(c((x) => x.status === 'proof_submitted'))}</b></a>
  <a class="st" href="#/orders/in_progress"><small>جاري التنفيذ</small><b>${num(c((x) => ['payment_confirmed', 'in_progress'].includes(x.status)))}</b></a>
  <a class="st g" href="#/orders/completed"><small>مكتملة</small><b>${num(c((x) => x.status === 'completed'))}</b></a>
  <a class="st w" href="#/orders/unfulfilled"><small>لسه متسلّمتش</small><b>${num(c((x) => ['awaiting_payment', 'proof_submitted', 'payment_confirmed', 'in_progress'].includes(x.status)))}</b></a>
  <a class="st" href="#/orders"><small>إجمالي المبيعات المؤكدة</small><b style="font-size:16px">${money(rev)}</b></a>
  <a class="st g" href="#/orders"><small>صافي الربح</small><b style="font-size:16px">${money(profitKnown)}</b></a>
  <a class="st r" href="#/orders/canceled"><small>المبالغ المرتجعة</small><b style="font-size:16px">${money(L.filter((x) => ['canceled', 'rejected', 'refunded'].includes(x.status)).reduce((a, x) => a + Number(x.total), 0))}</b><small style="color:#ff8f8f">فلوس خارجة</small></a>
  ${unknownCount ? `<div class="st" style="grid-column:1/-1"><small>${num(unknownCount)} طلب من غير ربح محدّد — صافي الربح محسوب على الطلبات اللي ليها ربح فقط</small><b style="font-size:13px;color:#8fa6d4">غير معروف</b></div>` : ''}
  <a class="st" href="#/customers"><small>العملاء</small><b>${num(cu || 0)}</b></a></div>
  <div class="sec"><b>أحدث الطلبات</b><a href="#/orders">عرض الكل</a></div>
  ${L.slice(0, 5).map(orderRow).join('') || '<div class="empty">لا توجد طلبات بعد</div>'}
  <div class="sec"><b>سجل العمليات</b><a href="#/audit">عرض الكل</a></div>`;
  $('#out').onclick = async () => { await SB.auth.signOut(); ME = null; viewLogin(); };
}
const orderRow = (o) => `<a class="row" href="#/order/${o.id}"><div class="t"><b>${num(o.order_no)}</b><em>${esc(o.service_name_ar)} - ${esc(o.package_name_ar)}${o.videos > 1 ? ' · ' + num(o.videos) + ' فيديو × ' + num(o.qty) + ' دقيقة' : o.qty > 1 ? ' · ' + num(o.qty) + ' ' + esc(o.qty_label || '') : ''}</em></div><div class="p">${money(o.total)}<br>${badge(o.status)}</div></a>`;


function mountAssistant() {
  if (document.getElementById('asstBtn')) return;
  const btn = document.createElement('button');
  btn.id = 'asstBtn'; btn.type = 'button'; btn.setAttribute('aria-label', 'مساعد متجر بلس');
  btn.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 4.8L19 9.6l-5.1 1.7L12 16.5l-1.9-5.2L5 9.6l5.1-1.8z"/></svg>';
  document.body.appendChild(btn);
  document.body.classList.add('has-asst');
  const panel = document.createElement('div');
  panel.id = 'asstPanel'; panel.hidden = true;
  panel.innerHTML = '<div class="asst-h"><b>مساعد متجر بلس</b><button type="button" id="asstX" aria-label="إغلاق">✕</button></div><div class="asst-msgs" id="asstMsgs"><div class="asst-m bot">أهلاً! اسألني عن الطلبات، العملاء، الخدمات والأسعار، أو خليني أغيّر حاجة.</div></div><div class="asst-in"><input id="asstIn" placeholder="اكتب سؤالك…" autocomplete="off"><button type="button" id="asstSend">إرسال</button></div>';
  document.body.appendChild(panel);
  const hist = [];
  const box = () => document.getElementById('asstMsgs');
  const add = (who, text) => { const d = document.createElement('div'); d.className = 'asst-m ' + who; d.textContent = text; box().appendChild(d); box().scrollTop = box().scrollHeight; return d; };
  btn.onclick = () => { panel.hidden = !panel.hidden; if (!panel.hidden) document.getElementById('asstIn').focus(); };
  document.getElementById('asstX').onclick = () => { panel.hidden = true; };
  const call = async (body) => {
    const { data: { session } } = await SB.auth.getSession();
    const r = await fetch(SUPABASE_URL + '/functions/v1/admin-assistant', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token, apikey: SUPABASE_KEY }, body: JSON.stringify(body) });
    return await r.json();
  };
  const send = async () => {
    const el = document.getElementById('asstIn'); const v = el.value.trim(); if (!v) return;
    el.value = ''; add('me', v); hist.push({ role: 'user', text: v });
    const wait = add('bot', '…');
    try {
      const j = await call({ messages: hist.slice(-10) });
      wait.textContent = j.reply || (j.error ? 'حصلت مشكلة، جرب تاني' : '…');
      if (j.reply) hist.push({ role: 'assistant', text: j.reply });
      if (j.pending) {
        const card = document.createElement('div'); card.className = 'asst-card';
        const t = document.createElement('div'); t.textContent = j.pending.label; card.appendChild(t);
        const acts = document.createElement('div'); acts.className = 'asst-acts';
        const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'ok'; ok.textContent = 'تأكيد';
        const no = document.createElement('button'); no.type = 'button'; no.className = 'no'; no.textContent = 'إلغاء';
        acts.appendChild(ok); acts.appendChild(no); card.appendChild(acts); box().appendChild(card); box().scrollTop = box().scrollHeight;
        ok.onclick = async () => {
          ok.disabled = true; no.disabled = true;
          const res = await call({ confirm: { name: j.pending.name, args: j.pending.args } });
          if (res && res.done) { try { await SB.from('assistant_log').insert({ action: j.pending.name, payload: j.pending.args, result: { reply: res.reply } }); } catch (e) {} }
          add('bot', res.reply || 'تم'); card.remove();
        };
        no.onclick = () => { card.remove(); add('bot', 'تمام، لغيت العملية.'); };
      }
    } catch (e) { wait.textContent = 'مش قادر أوصل للسيرفر، جرب تاني'; }
  };
  document.getElementById('asstSend').onclick = send;
  document.getElementById('asstIn').onkeydown = (e) => { if (e.key === 'Enter') send(); };
}

let OFILT = 'all';

async function mountAssign(orderId, current) {
  try {
    const { data: admins } = await SB.from('profiles').select('id,full_name').eq('role', 'admin');
    if (!admins || !admins.length) return;
    const card = document.createElement('div');
    card.className = 'card';
    const lbl = document.createElement('div');
    lbl.className = 'lbl';
    lbl.textContent = 'الموظف المسؤول عن الطلب';
    const sel = document.createElement('select');
    sel.className = 'in';
    const none = document.createElement('option');
    none.value = ''; none.textContent = 'غير مسند — يظهر لكل المشرفين';
    sel.appendChild(none);
    admins.forEach((a) => { const o = document.createElement('option'); o.value = a.id; o.textContent = a.full_name || a.id; if (a.id === current) o.selected = true; sel.appendChild(o); });
    sel.onchange = async () => {
      sel.disabled = true;
      const { error } = await SB.rpc('admin_assign_order', { p_order: orderId, p_admin: sel.value || null });
      sel.disabled = false;
      toast(error ? error.message : 'تم تحديث المسؤول', !!error);
    };
    card.appendChild(lbl); card.appendChild(sel);
    const host = document.getElementById('app');
    if (host) host.appendChild(card);
  } catch (e) { console.error(e); }
}

async function vOrders(f) { if (f) OFILT = f;
  nav('orders'); markSectionSeen('orders'); loading();
  const { data } = await SB.from('orders').select('id,order_no,status,total,created_at,service_name_ar,package_name_ar,qty,qty_label,videos').order('created_at', { ascending: false });
  const fl = [['all', 'الكل'], ['proof_submitted', 'مراجعة الدفع'], ['awaiting_payment', 'بانتظار الدفع'], ['payment_confirmed', 'تم تأكيد الدفع'], ['in_progress', 'جاري التنفيذ'], ['completed', 'مكتمل'], ['cancelled', 'ملغي']];
  let UNR = {};
  try { const { data: ur } = await SB.rpc('order_msg_unread_admin'); (ur || []).forEach((r) => (UNR[r.order_id] = Number(r.unread))); } catch (e) {}
  const draw = () => {
    const today = new Date().toDateString();
    const L = (data || []).filter((o) => OFILT === 'all' ? true : OFILT === 'today' ? new Date(o.created_at).toDateString() === today : OFILT === 'unfulfilled' ? ['awaiting_payment', 'proof_submitted', 'payment_confirmed', 'in_progress'].includes(o.status) : o.status === OFILT);
    $('#ol').innerHTML = L.map((o) => orderRow(o).replace('</div></a>', (UNR[o.id] ? '<span class="msgdot" title="رسائل غير مقروءة"></span>' : '') + '</div></a>')).join('') || '<div class="empty">لا توجد طلبات</div>';
  };
  app.innerHTML = `${head('الطلبات')}<div class="search">${ic('search', 18)}<input id="q" placeholder="ابحث برقم الطلب"></div><div class="flt">${fl.map(([k, l]) => `<button data-k="${k}" class="${OFILT === k ? 'on' : ''}">${l}</button>`).join('')}</div><div id="ol"></div>`;
  $$('.flt button').forEach((b) => (b.onclick = () => { OFILT = b.dataset.k; $$('.flt button').forEach((x) => x.classList.toggle('on', x === b)); draw(); }));
  $('#q').oninput = (e) => { const v = e.target.value.trim().toLowerCase(); $('#ol').innerHTML = (data || []).filter((o) => o.order_no.toLowerCase().includes(v)).map(orderRow).join('') || '<div class="empty">لا نتائج</div>'; };
  draw();
}
const arQty = (n, one, two, few) => (Number(n) === 1 ? one : Number(n) === 2 ? one : Number(n) >= 3 && Number(n) <= 10 ? few : one);
const withTimeout = (pr, ms) => Promise.race([pr, new Promise((r) => setTimeout(() => r(null), ms))]);
async function vOrder(id) {
  nav('orders'); loading();
  markRead('#/order/', id);
  const oRes = await withTimeout(SB.from('orders').select('*').eq('id', id).single(), 10000);
  const o = oRes && oRes.data;
  if (!o) { app.innerHTML = `${head('تفاصيل الطلب', '#/orders')}<div class="card"><b>تعذر تحميل الطلب</b><div class="sub" style="margin-top:6px">الشبكة بطيئة. جرّب تحديث الصفحة.</div><button class="btn" id="oretry" type="button" style="margin-top:10px">إعادة المحاولة</button></div>`; const rb = $('#oretry'); if (rb) rb.onclick = () => vOrder(id); return; }
  const [uRes, lgRes] = await Promise.all([
    withTimeout(SB.from('profiles').select('full_name,phone,email').eq('id', o.user_id).single(), 8000),
    withTimeout(SB.from('audit_log').select('*').eq('order_id', id).order('created_at', { ascending: false }), 8000)
  ]);
  const u = uRes && uRes.data; const lg = lgRes && lgRes.data;
  let rurl = '';
  if (o.receipt_path) { try { const r = await withTimeout(SB.storage.from('receipts').createSignedUrl(o.receipt_path, 3600), 6000); rurl = (r && r.data && r.data.signedUrl) || ''; } catch (e) { rurl = ''; } }
  const SVO = SVCS.find((x) => x.id == o.service_id);
  const LBL = Object.fromEntries(((SVO && SVO.fields) || []).map((x) => [x.key, x.label_ar]));
  const fv = Object.entries(o.field_values || {}).map(([k, v]) => [LBL[k] || k, v]);
  const BAL = Math.max(0, Number(o.total) - Number(o.paid_amount || 0));
  const act = [];
  if (o.status === 'proof_submitted') act.push(`<div class="sw"><button class="btn" id="ok">تأكيد الدفع</button><button class="btn r" id="no">رفض الإثبات</button></div>`);
  if (BAL > 0) act.push(o.receipt_path && o.status === 'proof_submitted' && !Number(o.paid_amount) ? `<div class="card"><b style="color:#ffb020">العميل رفع إيصال ${money(o.total)} — أكّده من فوق</b><div class="sub" style="margin-top:6px">بعد تأكيد الإيصال يتحول المبلغ للمدفوع، وتقدر تحدد السعر النهائي وتحصّل الباقي.</div></div>` : `<div class="card"><b style="color:#ffb020">متبقي على العميل ${money(BAL)}</b><div class="sub" style="margin-top:6px">لا يمكن بدء التنفيذ أو تسليم الطلب قبل سداد المتبقي وتأكيد الإيصال.</div></div>`);
  else {
    if (o.status === 'payment_confirmed') act.push(`<button class="btn" id="st1" data-s="in_progress">بدء التنفيذ</button>`);
    if (['payment_confirmed', 'in_progress'].includes(o.status)) act.push(`<button class="btn" id="st2" data-s="completed" style="margin-top:8px">تم التنفيذ</button>`);
  }
  if (!['completed', 'cancelled'].includes(o.status)) act.push(`<button class="btn r" id="st3" data-s="cancelled" style="margin-top:8px">إلغاء الطلب</button>`);
  let DL = null; try { const { data: dv } = await SB.rpc('order_delivery', { p_order: id }); DL = dv && dv[0]; } catch (e) {}
  app.innerHTML = `${head('تفاصيل الطلب', '#/orders')}
  <div class="card"><div class="kv"><span>رقم الطلب</span><span>${num(o.order_no)}</span></div><div class="kv"><span>الحالة</span><span>${badge(o.status)}</span></div>
  <div class="kv"><span>الخدمة</span><span>${esc(o.service_name_ar)}</span></div><div class="kv"><span>الباقة</span><span>${esc(o.package_name_ar)}</span></div>
  ${o.videos > 1 ? `<div class="kv"><span>عدد الفيديوهات</span><span>${num(o.videos)} ${arQty(o.videos, 'فيديو', 'فيديوهان', 'فيديوهات')}</span></div><div class="kv"><span>عدد الدقائق لكل فيديو</span><span>${num(o.qty)} ${arQty(o.qty, 'دقيقة', 'دقيقتان', 'دقائق')}</span></div>` : o.qty > 1 ? `<div class="kv"><span>الكمية</span><span>${num(o.qty)} ${o.qty_label === 'دقيقة' ? arQty(o.qty, 'دقيقة', 'دقيقتان', 'دقائق') : esc(o.qty_label || '')}</span></div>` : ''}
  ${Number(o.discount) > 0 ? `<div class="kv"><span>السعر قبل الكود</span><span>${money(o.price)}</span></div><div class="kv"><span>${o.discount_source === 'account' ? 'خصم الحساب' : 'كود الخصم ' + esc(o.promo_code)}</span><span>- ${money(o.discount)}</span></div>` : ''}<div class="kv"><span>الإجمالي</span><span>${money(o.total)}${o.quote_pending ? ' <span class="badge w">سعر مبدئي</span>' : ''}</span></div>${Number(o.paid_amount) > 0 ? `<div class="kv"><span>المدفوع</span><span style="color:#37e08f">${money(o.paid_amount)}</span></div><div class="kv"><span>المتبقي</span><span style="color:${BAL > 0 ? '#ffb020' : '#37e08f'}">${money(BAL)}</span></div>` : ''}<div class="kv"><span>تاريخ الطلب</span><span>${num(dt(o.created_at))}</span></div>
  ${o.due_at ? `<div class="kv"><span>موعد التنفيذ المتوقع</span><span>${num(dt(o.due_at))}</span></div>` : ''}</div>
  <div class="card"><b>العميل</b><div class="kv"><span>الاسم</span><span>${esc(u?.full_name)}</span></div><div class="kv"><span>الهاتف</span><span>${num(u?.phone)}</span></div><div class="kv"><span>البريد</span><span class="ltr">${esc(u?.email)}</span></div></div>
  ${fv.length ? `<div class="card"><b>بيانات الطلب</b>${fv.map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><span class="ltr">${esc(v)}</span></div>`).join('')}</div>` : ''}
  <div class="card"><b>إثبات الدفع</b>${o.receipt_path ? (rurl ? `<a href="${esc(rurl)}" target="_blank"><img class="recv" src="${esc(rurl)}" style="margin-top:8px"></a><div class="sub" style="margin-top:6px"><a href="${esc(rurl)}" target="_blank" rel="noopener">افتح صورة الإيصال في نافذة جديدة</a></div>` : `<div class="sub" style="margin-top:6px">الإيصال مرفوع بس مش قادر أعرض الصورة دلوقتي.</div><button class="btn s o" id="rlink" type="button">تحديث رابط الإيصال</button>`) + `<div class="kv"><span>رقم العملية</span><span>${num(o.payment_ref || '-')}</span></div>` : '<div class="empty">لم يرفع العميل إثبات الدفع بعد</div>'}</div>
  ${(SVCS.find((x) => x.id == o.service_id) || {}).delivery_required ? `<div class="card"><b>بيانات التسليم للعميل</b>${DL ? `<div class="kv"><span>المحفوظ الآن</span><span class="ltr">${esc(DL.account)} / ${esc(DL.password)}</span></div>` : '<div class="sub">لم تُحفظ بيانات تسليم بعد</div>'}
  <input class="in ltr" id="dacc" placeholder="الحساب أو الإيميل المسلَّم" value="${DL ? esc(DL.account) : ''}">
  <input class="in ltr" id="dpw" placeholder="كلمة المرور المسلَّمة" value="${DL ? esc(DL.password) : ''}">
  <button class="btn" id="dsave">حفظ بيانات التسليم</button>
  <div class="sub" style="margin-top:8px">تظهر للعميل داخل طلباتي فقط. لا يمكن لأي زائر أو مستخدم آخر قراءتها.</div></div>` : ''}
  <div class="card"><b>تسليم الطلب</b>${o.delivery_url ? `<div class="kv"><span>الرابط</span><span class="ltr"><a href="${esc(o.delivery_url)}" target="_blank" rel="noopener">فتح الرابط</a></span></div>${o.delivered_at ? `<div class="kv"><span>تاريخ التسليم</span><span>${num(dt(o.delivered_at))}</span></div>` : ''}${o.delivery_note ? `<div class="sub" style="margin-top:6px">ملاحظة العميل: ${esc(o.delivery_note)}</div>` : ''}` : ''}${BAL > 0 ? `<div class="sub" style="color:#ffb020;margin-top:8px">التسليم يتاح بعد سداد المتبقي (${money(BAL)}).</div>` : `<div class="sub" style="margin:4px 0 8px">ارفع الفيديو على يوتيوب كـ «غير مدرج» والصق الرابط. الحفظ يعلّم الطلب «تم التنفيذ» ويفتح الرابط للعميل.</div><input class="in ltr" id="dlurl" placeholder="رابط الفيديو" value="${o.delivery_url ? esc(o.delivery_url) : ''}"><textarea class="in" id="dlnote" rows="2" placeholder="ملاحظة للعميل (اختياري)" style="margin-top:8px;min-height:60px">${o.delivery_note ? esc(o.delivery_note) : ''}</textarea><button class="btn" id="dlsave" type="button">حفظ التسليم وتم التنفيذ</button>`}</div>
  <div class="card"><b>محادثة الطلب</b><div class="sub" style="margin:4px 0 6px">رسائل مع العميل حول هذا الطلب. تُغلق بعد 7 أيام من التنفيذ.</div>
  <div id="msgs" class="msgs"><div class="sub">جارٍ التحميل…</div></div>
  <div class="sw" style="margin-top:10px"><input class="in" id="mbody" placeholder="اكتب رسالة للعميل…" autocomplete="off"><button class="btn s" id="msend" type="button">إرسال</button></div>
  <div class="sw" style="margin-top:8px;flex-wrap:wrap;gap:6px">${['الطلب ناقص بيانات','الخدمة مش متاحة دلوقتي','تم التنفيذ','محتاج صورة إيصال أوضح'].map((q) => `<button class="btn s o qr" type="button" data-q="${q}">${q}</button>`).join('')}</div></div>
  <div class="card"><b>سجل الطلب</b>${(lg || []).map((l) => `<div class="kv"><span>${ACTS[l.action] || l.action}</span><span>${num(dt(l.created_at))}</span></div>`).join('') || '<div class="empty">لا توجد عمليات</div>'}</div>
  <div class="card"><b>تعديل إجمالي الطلب</b><div class="sub" style="margin:4px 0 8px">للطلبات اللي سعرها لسه متحددش (زي المونتاج). العميل يشوف السعر الجديد في طلباته ويدفع.</div>
  <div class="sw"><input class="in ltr" id="ntot" type="number" min="0" step="any" placeholder="الإجمالي بالجنيه" value="${Number(o.total) > 0 ? o.total : ''}"><button class="btn s" id="nsave" type="button">حفظ السعر</button></div></div>
  ${act.join('')}<button class="btn r" id="odel" style="margin-top:8px">حذف الطلب نهائياً</button>`;
  $('#odel').onclick = async () => { if (!confirm('حذف الطلب ' + o.order_no + ' نهائياً مع إشعاراته وإثبات الدفع؟ لا يمكن التراجع.')) return; const { data: rp, error } = await SB.rpc('admin_delete_order', { p_id: id }); if (error) return toast(error.message, true); if (rp) await SB.storage.from('receipts').remove([rp]); toast('تم حذف الطلب'); location.hash = '#/orders'; };
  const run = async (fn, m) => { const { error } = await fn(); if (error) { const em = String(error.message || ''); return toast(/no_delivery/.test(em) ? 'ارفع رابط التسليم الأول' : /balance_due/.test(em) ? 'فيه مبلغ متبقي على العميل' : /url_required/.test(em) ? 'الصق رابط التسليم' : em, true); } toast(m); flushPush(); vOrder(id); };
  const loadMsgs = async () => { const { data } = await SB.rpc('order_msg_list', { p_order: id }); const box = $('#msgs'); if (!box) return; box.innerHTML = (data || []).map((m) => `<div class="msg ${m.sender_role === 'admin' ? 'me' : ''}"><b class="mwho">${esc(m.sender_name || (m.sender_role === 'admin' ? 'ادمن متجر بلس' : 'العميل'))}</b>${esc(m.body)}<small>${num(dt(m.created_at))}</small></div>`).join('') || '<div class="sub">لا توجد رسائل بعد</div>'; box.scrollTop = box.scrollHeight; };
  loadMsgs();
  window.__chatReload = loadMsgs;
  mountAssign(id, o.assigned_admin);
  const sendMsg = async () => { const v = $('#mbody').value.trim(); if (!v) return; $('#msend').disabled = true; const { error } = await SB.rpc('order_msg_send', { p_order: id, p_body: v }); $('#msend').disabled = false; if (error) return toast(/thread_closed/.test(error.message) ? 'انتهت مدة المحادثة' : 'تعذر الإرسال', true); $('#mbody').value = ''; loadMsgs(); };
  if ($('#msend')) $('#msend').onclick = sendMsg;
  $$('.qr').forEach((b) => (b.onclick = () => { $('#mbody').value = b.dataset.q; sendMsg(); }));
  if ($('#dsave')) $('#dsave').onclick = async () => { const ac = $('#dacc').value.trim(), pw = $('#dpw').value; if (!ac || !pw) return toast('اكتب الحساب وكلمة المرور', true); await run(() => SB.rpc('admin_set_delivery', { p_order: id, p_account: ac, p_password: pw }), 'تم حفظ بيانات التسليم'); };
  if ($('#rlink')) $('#rlink').onclick = async () => { const r = await SB.storage.from('receipts').createSignedUrl(o.receipt_path, 3600); const u2 = r && r.data && r.data.signedUrl; if (u2) window.open(u2, '_blank'); else toast('تعذر فتح الإيصال، جرّب تاني', true); };
  if ($('#nsave')) $('#nsave').onclick = () => { const v = Number($('#ntot').value); if (!(v >= 0)) return toast('اكتب مبلغ صحيح', true); run(() => SB.rpc('admin_set_total', { p_order: id, p_price: v }), 'تم تحديث إجمالي الطلب'); };
  if ($('#dlsave')) $('#dlsave').onclick = () => { const u = $('#dlurl').value.trim(); if (!u) return toast('الصق رابط التسليم', true); run(() => SB.rpc('admin_set_delivery_link', { p_order: id, p_url: u, p_note: $('#dlnote').value }), 'تم حفظ التسليم وتم التنفيذ'); };
  if ($('#ok')) $('#ok').onclick = () => confirm('تأكيد استلام المبلغ وبدء مدة الـ 24 ساعة؟') && run(() => SB.rpc('admin_confirm_payment', { p_order: id }), 'تم تأكيد الدفع');
  if ($('#no')) $('#no').onclick = () => { const n = prompt('سبب الرفض (يظهر للعميل)'); if (n !== null) run(() => SB.rpc('admin_reject_payment', { p_order: id, p_note: n }), 'تم رفض الإثبات'); };
  ['st1', 'st2', 'st3'].forEach((k) => $('#' + k) && ($('#' + k).onclick = () => confirm('تأكيد تغيير الحالة؟') && run(() => SB.rpc('admin_set_status', { p_order: id, p_status: $('#' + k).dataset.s }), 'تم تحديث الحالة')));
}

async function vTickets() {
  markSectionSeen('tickets');
  nav('tickets'); loading();
  const { data } = await SB.rpc('admin_tickets');
  app.innerHTML = `${head('الشكاوى والاستفسارات')}` + ((data || []).map((t) => `<a class="row" href="#/ticket/${t.id}"><div class="t"><b>${esc(t.name || 'عميل')}${Number(t.unread) > 0 ? '<span class="msgdot"></span>' : ''}</b><em>${esc((t.last_body || '').slice(0, 60))}</em><span class="sub">${num(t.phone)} · ${num(dt(t.updated_at))}</span></div></a>`).join('') || '<div class="empty">لا توجد شكاوى</div>');
}
async function vTicket(id) {
  nav('tickets');
  markRead('#/ticket/', id);
  const { data } = await SB.rpc('ticket_msgs', { p_ticket: id });
  app.innerHTML = `${head('الشكوى', '#/tickets')}<div class="card"><div id="msgs" class="msgs">${(data || []).map((m) => `<div class="msg ${m.sender_role === 'admin' ? 'me' : ''}">${esc(m.body)}<small>${num(dt(m.created_at))}</small></div>`).join('') || '<div class="sub">لا توجد رسائل</div>'}</div>
  <div class="sw" style="margin-top:10px"><input class="in" id="tb" placeholder="اكتب ردك للعميل…" autocomplete="off"><button class="btn s" id="ts" type="button">إرسال</button></div></div>`;
  const b = $('#ts'); if (b) b.onclick = async () => { const v = $('#tb').value.trim(); if (!v) return; b.disabled = true; const { error } = await SB.rpc('admin_ticket_reply', { p_ticket: id, p_body: v }); b.disabled = false; if (error) return toast('تعذر الإرسال', true); flushPush(); vTicket(id); };
}
async function vServices() {
  nav('services'); await loadCat();
  app.innerHTML = `${head('الخدمات والباقات')}<button class="btn s" id="addS" style="margin-bottom:12px">${ic('plus', 18)} خدمة جديدة</button>` + SVCS.map((s) => `<a class="row" href="#/svc/${s.id}"><img src="${esc(s.image || 'logo.png')}"><div class="t"><b>${esc(s.name_ar)}</b><em>${esc(s.name_en)} - ${num(PKGS.filter((p) => p.service_id === s.id).length)} باقات</em></div><div class="p">${s.active ? '<span class="badge g">ظاهرة</span>' : '<span class="badge r">مخفية</span>'}</div></a>`).join('');
  $('#addS').onclick = async () => { const n = prompt('اسم الخدمة بالعربي'); if (!n) return; const e = prompt('الاسم بالإنجليزي') || n; const { data, error } = await SB.from('services').insert({ name_ar: n, name_en: e, category_id: CATS[0]?.id, active: false }).select().single(); if (error) return toast(error.message, true); location.hash = '#/svc/' + data.id; };
}
async function vSvc(id) {
  nav('services'); await loadCat();
  const s = SVCS.find((x) => x.id == id); if (!s) return (location.hash = '#/services');
  const ps = PKGS.filter((p) => p.service_id == id);
  app.innerHTML = `${head(esc(s.name_ar), '#/services')}
  <div class="card"><label class="lbl">صورة الخدمة</label><img id="simg" src="${esc(s.image || 'logo.png')}" style="width:100%;max-height:180px;object-fit:cover;border-radius:12px;margin:6px 0"><label class="btn o" style="display:block;text-align:center;cursor:pointer">اختيار صورة جديدة<input type="file" id="sfile" accept="image/*" hidden></label><div class="sub" id="smsg"></div></div>
  <div class="card"><label class="lbl">الاسم بالعربي</label><input class="in" id="na" value="${esc(s.name_ar)}"><label class="lbl">الاسم بالإنجليزي</label><input class="in ltr" id="ne" value="${esc(s.name_en)}">
  <label class="lbl">الوصف</label><textarea class="in" id="ds">${esc(s.description_ar)}</textarea>
  <label class="lbl">القسم</label><select class="in" id="ct">${CATS.map((c) => `<option value="${c.id}" ${c.id === s.category_id ? 'selected' : ''}>${esc(c.name_ar)}</option>`).join('')}</select>
  <label class="chk"><input type="checkbox" id="ac" ${s.active ? 'checked' : ''}> الخدمة ظاهرة للعملاء</label>
  <label class="chk"><input type="checkbox" id="ft" ${s.featured ? 'checked' : ''}> ضمن العروض المميزة</label>
  <label class="chk"><input type="checkbox" id="dv" ${s.delivery_required ? 'checked' : ''}> تسليم حساب وباسورد (يظهر للعميل بعد التنفيذ)</label>
  <button class="btn" id="sv" style="margin-top:12px">حفظ</button></div>
  <div class="card" id="fcard"><b style="font-size:14px">بيانات يطلبها المتجر من العميل عند الطلب</b><div class="sub" style="margin:4px 0 8px">مثل البريد أو رقم الخط. تظهر في التطبيق والموقع.</div><div id="flist"></div><button class="btn s o" id="addF" type="button">${ic('plus', 18)} إضافة حقل</button><button class="btn" id="svF" type="button" style="margin-top:12px">حفظ الحقول</button></div>
  <div class="sec"><b>الباقات</b></div>
  ${ps.map((p) => `<div class="card" data-p="${p.id}"><input class="in" value="${esc(p.name_ar)}" data-f="name_ar"><input class="in ltr" placeholder="English name" value="${esc(p.name_en || '')}" data-f="name_en" style="margin-top:8px"><input class="in ltr" type="number" placeholder="الترتيب" value="${p.sort ?? ''}" data-f="sort" style="margin-top:8px"><div class="sw" style="margin-top:8px"><input class="in ltr" type="number" value="${p.price}" data-f="price"><input class="in ltr" type="number" placeholder="السعر القديم" value="${p.old_price ?? ''}" data-f="old_price"></div>
  <div class="sw" style="margin-top:8px"><input class="in ltr" type="number" placeholder="الربح لكل عملية بيع (اختياري)" value="${(PROFITS[p.id] ?? '')}" data-pf="profit"><span class="sub" style="align-self:center">يظهر في لوحة التحكم فقط</span></div>
  <label class="chk"><input type="checkbox" data-f="active" ${p.active ? 'checked' : ''}> ظاهرة</label><button class="btn s o psv">حفظ الباقة</button><button class="btn s r pdk" style="margin-inline-start:8px">حذف الباقة</button></div>`).join('')}
  <button class="btn o" id="addP">${ic('plus', 18)} باقة جديدة</button><button class="btn r" id="sdel" style="margin-top:24px">حذف الخدمة نهائياً</button>`;
  $('#sdel').onclick = async () => { if (!confirm('حذف خدمة ' + s.name_ar + ' وكل باقاتها نهائياً؟ الطلبات القديمة تبقى محفوظة بأسمائها.')) return; const { data, error } = await SB.rpc('admin_delete_service', { p_id: +id }); if (error) return toast(error.message, true); toast('تم حذف الخدمة وباقاتها' + (data ? ' (الطلبات المرتبطة: ' + data + ')' : '')); location.hash = '#/services'; };
  $('#sfile').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    if (!/^image\//.test(f.type)) return toast('اختر ملف صورة', true);
    $('#smsg').textContent = 'جاري رفع الصورة...';
    try {
      const bm = await createImageBitmap(f), k = Math.min(1, 900 / Math.max(bm.width, bm.height)), c = document.createElement('canvas');
      c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k); c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height);
      const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85));
      const path = `svc-${id}-${Date.now()}.jpg`;
      const u = await SB.storage.from('service-images').upload(path, blob, { contentType: 'image/jpeg' });
      if (u.error) throw u.error;
      const url = SB.storage.from('service-images').getPublicUrl(path).data.publicUrl;
      const { error } = await SB.from('services').update({ image: url }).eq('id', id); if (error) throw error;
      $('#simg').src = url; $('#smsg').textContent = ''; toast('تم تغيير الصورة');
    } catch (err) { $('#smsg').textContent = ''; toast('تعذر رفع الصورة: ' + (err.message || err), true); }
  };
  let FL = (s.fields || []).map((f) => ({ ...f }));
  const drawF = () => { $('#flist').innerHTML = FL.map((f, i) => `<div class="card" data-i="${i}" style="margin:6px 0"><input class="in" placeholder="اسم الحقل (يراه العميل)" value="${esc(f.label_ar)}" data-g="label_ar"><div class="sw" style="margin-top:8px"><select class="in" data-g="type"><option value="text" ${f.type === 'text' ? 'selected' : ''}>نص</option><option value="email" ${f.type === 'email' ? 'selected' : ''}>بريد إلكتروني</option><option value="tel" ${f.type === 'tel' ? 'selected' : ''}>رقم هاتف</option></select><label class="chk"><input type="checkbox" data-g="required" ${f.required ? 'checked' : ''}> مطلوب</label></div><div class="sw" style="margin-top:8px"><button class="btn s o fup" type="button">أعلى</button><button class="btn s o fdn" type="button">أسفل</button><button class="btn s r fdl" type="button">حذف</button></div></div>`).join('') || '<div class="sub">لا توجد حقول. الطلب لن يطلب أي بيانات.</div>';
    const rd = () => $$('#flist [data-i]').forEach((c) => { const f = FL[+c.dataset.i]; $$('[data-g]', c).forEach((x) => (f[x.dataset.g] = x.type === 'checkbox' ? x.checked : x.value)); });
    $$('#flist .fup').forEach((b) => (b.onclick = () => { rd(); const i = +b.closest('[data-i]').dataset.i; if (i > 0) { [FL[i - 1], FL[i]] = [FL[i], FL[i - 1]]; drawF(); } }));
    $$('#flist .fdn').forEach((b) => (b.onclick = () => { rd(); const i = +b.closest('[data-i]').dataset.i; if (i < FL.length - 1) { [FL[i + 1], FL[i]] = [FL[i], FL[i + 1]]; drawF(); } }));
    $$('#flist .fdl').forEach((b) => (b.onclick = () => { rd(); FL.splice(+b.closest('[data-i]').dataset.i, 1); drawF(); }));
    drawF.rd = rd; };
  drawF();
  $('#addF').onclick = () => { drawF.rd(); FL.push({ key: 'f' + Date.now().toString(36), type: 'text', label_ar: '', required: true }); drawF(); };
  $('#svF').onclick = async () => { drawF.rd(); if (FL.some((f) => !String(f.label_ar).trim())) return toast('اكتب اسم لكل حقل', true); const out = FL.map((f) => ({ key: f.key, type: f.type, label_ar: String(f.label_ar).trim(), required: !!f.required })); const { error } = await SB.from('services').update({ fields: out }).eq('id', id); toast(error ? error.message : 'تم حفظ الحقول', !!error); };
  $('#sv').onclick = async () => { const { error } = await SB.from('services').update({ name_ar: $('#na').value, name_en: $('#ne').value, description_ar: $('#ds').value, category_id: +$('#ct').value, active: $('#ac').checked, featured: $('#ft').checked, delivery_required: $('#dv').checked }).eq('id', id); toast(error ? error.message : 'تم الحفظ', !!error); };
  $$('.psv').forEach((b) => (b.onclick = async () => { const c = b.closest('[data-p]'), v = {}; $$('[data-f]', c).forEach((i) => (v[i.dataset.f] = i.type === 'checkbox' ? i.checked : (i.dataset.f === 'name_ar' || i.dataset.f === 'name_en') ? i.value : i.value === '' ? null : +i.value)); const { error } = await SB.from('packages').update(v).eq('id', c.dataset.p); if (error) return toast(error.message, true); const pf = c.querySelector('[data-pf]'); const pv = pf && pf.value !== '' ? +pf.value : null; const { error: e2 } = await SB.rpc('admin_set_profit', { p_package: +c.dataset.p, p_profit: pv }); if (e2) return toast(e2.message, true); PROFITS[c.dataset.p] = pv; toast('تم حفظ الباقة'); }));
  $$('.pdk').forEach((b) => (b.onclick = async () => { const c = b.closest('[data-p]'); if (!confirm('حذف هذه الباقة نهائياً؟ لو عليها طلبات قديمة اخفِها بدل الحذف.')) return; const { error } = await SB.from('packages').delete().eq('id', c.dataset.p); if (error) return toast('تعذر الحذف (عليها طلبات). اخفِ الباقة بدلاً من ذلك', true); toast('تم حذف الباقة'); vSvc(id); }));
  $('#addP').onclick = async () => { const n = prompt('اسم الباقة'); const pr = +prompt('السعر بالجنيه المصري'); if (!n || !(pr >= 0)) return; const { error } = await SB.from('packages').insert({ service_id: +id, name_ar: n, price: pr }); if (error) return toast(error.message, true); vSvc(id); };
}

async function admFn(name, body) {
  const { data: { session } } = await SB.auth.getSession();
  const r = await fetch(SUPABASE_URL + '/functions/v1/' + name, { method: 'POST', headers: { Authorization: 'Bearer ' + session.access_token, apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  let j = {}; try { j = await r.json(); } catch (e) {} return { ok: r.ok, j };
}
async function vCustomers() {
  nav('customers'); loading();
  const { data } = await SB.from('profiles').select('*').eq('role', 'customer').order('created_at', { ascending: false });
  app.innerHTML = `${head('العملاء')}<div class="card"><h2>إنشاء حساب عميل</h2><label class="lbl">الاسم</label><input class="in" id="ncn"><label class="lbl">رقم الهاتف</label><input class="in ltr" id="ncp" inputmode="numeric" placeholder="01XXXXXXXXX"><label class="lbl">كلمة المرور (8 أحرف على الأقل)</label><input class="in ltr" id="ncw" autocomplete="off"><label class="lbl">خصم دائم على الحساب % (اختياري)</label><input class="in ltr" id="ncd" type="number" min="0" max="100" step="any" inputmode="decimal"><div style="height:12px"></div><button class="btn" id="ncb">إنشاء الحساب</button></div><div class="card"><h2>بحث برقم الهاتف</h2><input class="in ltr" id="sp" inputmode="numeric" placeholder="01XXXXXXXXX"><div style="height:12px"></div><button class="btn" id="sb">بحث</button></div><div id="cres"></div>` + ((data || []).map((u) => `<div class="row" data-ph="${esc(u.phone)}" style="cursor:pointer"><div class="t"><b>${esc(u.full_name)}</b><em><span class="ltr">${num(u.phone)}</span></em></div><div class="p">${num(dt(u.created_at).slice(0, 10))}</div></div>`).join('') || '<div class="empty">لا يوجد عملاء</div>');
  const find = async (ph) => {
    if (ph.replace(/\D/g, '').length < 10) return toast('أدخل رقم هاتف صحيح', true);
    $('#cres').innerHTML = '<div class="empty">جاري البحث...</div>';
    const { ok, j } = await admFn('admin-customer', { action: 'search', phone: ph });
    if (!ok) { $('#cres').innerHTML = ''; return toast(j.error === 'not_found' ? 'لا يوجد عميل بهذا الرقم' : 'تعذر البحث', true); }
    const p = j.profile; const { data: cd } = await SB.from('customer_discounts').select('percent').eq('user_id', p.id).maybeSingle(); const ST = { awaiting_payment: 'بانتظار الدفع', proof_submitted: 'تم رفع الإثبات', payment_confirmed: 'تم تأكيد الدفع', in_progress: 'قيد التنفيذ', completed: 'تم التسليم', rejected: 'مرفوض', cancelled: 'ملغي' };
    $('#cres').innerHTML = `<div class="card"><h2>${esc(p.full_name)} <span class="badge ${p.banned ? 'r' : 'g'}">${p.banned ? 'محظور' : 'نشط'}</span></h2>
    <div class="kv"><span>رقم الهاتف</span><span>${num(p.phone)}</span></div><div class="kv"><span>تاريخ التسجيل</span><span>${num(dt(p.created_at))}</span></div><div class="kv"><span>آخر دخول</span><span>${p.last_sign_in_at ? num(dt(p.last_sign_in_at)) : 'لم يدخل'}</span></div><div class="kv"><span>الأجهزة المفعّلة للإشعارات</span><span>${num(p.devices)}</span></div><div class="kv"><span>عدد الطلبات</span><span>${num(j.orders.length)}</span></div><div class="kv"><span>إجمالي المشتريات المسلّمة</span><span>${num(j.spent)} جنيه مصري</span></div>
    <p class="sub">المتجر يعمل بالدفع اليدوي عبر فودافون كاش لكل طلب، فلا توجد محفظة رصيد. كل المدفوعات ظاهرة في الطلبات.</p>
    <div style="height:10px"></div><button class="btn ${p.banned ? '' : 'r'}" id="bn">${p.banned ? 'إلغاء الحظر' : 'حظر العميل'}</button><div style="height:8px"></div><button class="btn r" id="dl">حذف الحساب نهائياً</button></div>
    <div class="card"><h2>خصم الحساب</h2><p class="sub">نسبة تُطبَّق تلقائيًا على كل طلبات هذا العميل. لو العميل أدخل كود خصم، يُطبَّق الأكبر فقط. اكتب 0 للإلغاء.</p><label class="lbl">نسبة الخصم %</label><input class="in ltr" id="dpc" type="number" min="0" max="100" step="any" inputmode="decimal" value="${cd ? Number(cd.percent) : 0}"><div style="height:12px"></div><button class="btn" id="dsv">حفظ الخصم</button></div><div class="card"><h2>تغيير كلمة المرور</h2><label class="lbl">كلمة المرور الجديدة (8 أحرف على الأقل)</label><input class="in ltr" id="rw" minlength="8"><div style="height:12px"></div><button class="btn" id="rb">حفظ كلمة المرور الجديدة</button></div>
    <div class="sec"><b>الطلبات</b></div>${j.orders.map((o) => `<a class="row" href="#/order/${o.id}"><div class="t"><b>${num(o.order_no)}</b><em>${esc(o.service_name_ar)} - ${esc(o.package_name_ar)}</em></div><div class="p">${num(o.total)} جنيه مصري<br><span class="sub">${ST[o.status] || o.status}</span></div></a>`).join('') || '<div class="empty">لا توجد طلبات</div>'}
    <div class="sec"><b>آخر الإشعارات</b></div>${j.notifications.map((n) => `<div class="card"><b>${esc(n.title)}</b><p class="sub">${esc(n.body)}</p><div class="sub">${num(dt(n.created_at))}</div></div>`).join('') || '<div class="empty">لا توجد إشعارات</div>'}`;
    $('#bn').onclick = async () => { const act = p.banned ? 'unban' : 'ban'; if (!confirm((p.banned ? 'إلغاء حظر ' : 'حظر ') + 'العميل صاحب الرقم ' + p.phone + '؟')) return; const r = await admFn('admin-customer', { action: act, phone: p.phone }); toast(r.ok ? (p.banned ? 'تم إلغاء الحظر' : 'تم حظر العميل') : 'تعذر التنفيذ', !r.ok); if (r.ok) find(p.phone); };
    $('#dl').onclick = async () => { if (!confirm('حذف حساب ' + p.full_name + ' وكل طلباته وإشعاراته نهائياً؟ لا يمكن التراجع.')) return; if (prompt('اكتب رقم الهاتف للتأكيد') !== p.phone) return toast('الرقم غير مطابق، لم يتم الحذف', true); const r = await admFn('admin-customer', { action: 'delete', phone: p.phone }); toast(r.ok ? 'تم حذف الحساب' : 'تعذر الحذف', !r.ok); if (r.ok) vCustomers(); };
    $('#rb').onclick = async () => { const pw = $('#rw').value; if (pw.length < 8) return toast('كلمة المرور 8 أحرف على الأقل', true); if (!confirm('تغيير كلمة مرور العميل صاحب الرقم ' + p.phone + '؟')) return; try { const r = await admFn('admin-set-password', { phone: p.phone, password: pw }); if (!r.ok) return toast('تعذر تغيير كلمة المرور', true); $('#rw').value = ''; toast('تم تغيير كلمة المرور. أبلغ العميل بها'); } catch (e) { toast('تعذر الاتصال', true); } };
    $('#dsv').onclick = async () => { const v = +$('#dpc').value || 0; if (v < 0 || v > 100) return toast('النسبة من 0 إلى 100', true); if (!confirm(v ? `تطبيق خصم ${v}% على كل طلبات ${p.full_name}؟` : 'إلغاء خصم الحساب؟')) return; const { error } = await SB.rpc('admin_set_discount', { p_user: p.id, p_percent: v }); toast(error ? error.message : 'تم حفظ الخصم', !!error); };
    $('#cres').scrollIntoView();
  };
  $('#sb').onclick = () => find($('#sp').value.trim());
  $('#ncb').onclick = async () => {
    const name = $('#ncn').value.trim(), ph = $('#ncp').value.trim(), pw = $('#ncw').value, dc = +$('#ncd').value || 0;
    if (name.length < 2) return toast('اكتب اسم العميل', true);
    if (!/^01[0-9]{9}$/.test(ph.replace(/\D/g, '').replace(/^20/, '0'))) return toast('رقم الهاتف غير صحيح', true);
    if (pw.length < 8) return toast('كلمة المرور 8 أحرف على الأقل', true);
    if (dc < 0 || dc > 100) return toast('نسبة الخصم من 0 إلى 100', true);
    if (!confirm(`إنشاء حساب للعميل ${name} برقم ${ph}${dc ? ' بخصم ' + dc + '%' : ''}؟`)) return;
    $('#ncb').disabled = true;
    const { ok, j } = await admFn('admin-create-customer', { full_name: name, phone: ph.replace(/\D/g, '').replace(/^20/, '0'), password: pw, discount: dc });
    $('#ncb').disabled = false;
    if (!ok) return toast(j.error === 'exists' ? 'الرقم مسجل بالفعل' : 'تعذر إنشاء الحساب', true);
    $('#ncw').value = ''; $('#ncn').value = ''; toast('تم إنشاء الحساب. سلّم الرقم وكلمة المرور للعميل.'); $('#sp').value = ph; $('#sb').onclick();
  };
  $$('[data-ph]').forEach((r) => (r.onclick = () => { $('#sp').value = r.dataset.ph; find(r.dataset.ph); }));
}

async function vNotify() {
  nav('notify'); markSectionSeen('all');
  const [{ data: logs }, { data: cs }] = await Promise.all([SB.from('broadcasts').select('*').order('created_at', { ascending: false }).limit(30), SB.from('profiles').select('id,full_name,phone').eq('role', 'customer').order('full_name')]);
  app.innerHTML = `${head('مركز الإشعارات')}
  <div class="card"><h2>إرسال إشعار جديد</h2>
  <label class="lbl">عنوان الإشعار</label><input class="in" id="t" maxlength="60">
  <label class="lbl">نص الإشعار</label><textarea class="in" id="b" maxlength="200"></textarea>
  <label class="lbl">نوع الإشعار</label><select class="in" id="ty">${Object.entries(TYPES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
  <label class="lbl">المستلمون</label><select class="in" id="rc"><option value="all">كل العملاء</option><option value="sel">عملاء محددون</option></select>
  <div id="pick" hidden style="max-height:180px;overflow:auto;margin-top:8px">${(cs || []).map((c) => `<label class="chk"><input type="checkbox" value="${c.id}"> ${esc(c.full_name)} <span class="sub">${num(c.phone)}</span></label>`).join('') || '<div class="empty">لا يوجد عملاء</div>'}</div>
  <label class="lbl">الصفحة التي تفتح عند الضغط</label><select class="in" id="ur"><option value="#/">الرئيسية</option><option value="#/notifications">الإشعارات</option><option value="#/orders">طلباتي</option>${SVCS.filter((s) => s.active).map((s) => `<option value="#/service/${s.id}">خدمة: ${esc(s.name_ar)}</option>`).join('')}</select>
  <label class="lbl">معاينة</label><div class="pv"><img src="icons/icon-192.png"><div><b id="pt">عنوان الإشعار</b><p id="pb">نص الإشعار</p></div></div>
  <button class="btn" id="go" style="margin-top:14px">${ic('send', 18)} مراجعة وإرسال</button></div>
  <div class="sec"><b>سجل الإشعارات المرسلة</b>${(logs || []).length ? '<button class="btn s r" id="clr">مسح الكل</button>' : ''}</div>
  ${(logs || []).map((l) => `<div class="card"><b>${esc(l.title)}</b><p class="sub">${esc(l.body)}</p><button class="btn s r bdel" data-b="${l.id}" style="margin:6px 0">حذف هذا الإشعار</button><div class="kv"><span>النوع</span><span>${TYPES[l.type] || l.type}</span></div><div class="kv"><span>التاريخ</span><span>${num(dt(l.created_at))}</span></div><div class="kv"><span>عدد المستلمين</span><span>${num(l.recipients)}</span></div><div class="kv"><span>الحالة</span><span><span class="badge ${l.push_status === 'failed' ? 'r' : 'g'}">${l.push_status === 'failed' ? 'فشل (لا توجد أجهزة مفعّلة أو رُفضت)' : l.push_status === 'accepted' ? 'قبلتها خدمة الإشعارات (' + l.push_ok + ' جهاز، فشل ' + l.push_failed + ')' : 'تم الحفظ - بانتظار الإرسال'}</span></span></div></div>`).join('') || '<div class="empty">لم يتم إرسال إشعارات بعد</div>'}
  <p class="sub">ملاحظة: الحالة تعني أن خدمة الإشعارات قبلت الرسالة أو رفضتها، ولا تعني أن العميل فتحها. على الآيفون تصل الإشعارات فقط بعد إضافة التطبيق للشاشة الرئيسية.</p>`;
  $('#t').oninput = () => ($('#pt').textContent = $('#t').value || 'عنوان الإشعار');
  $('#b').oninput = () => ($('#pb').textContent = $('#b').value || 'نص الإشعار');
  $('#rc').onchange = () => ($('#pick').hidden = $('#rc').value !== 'sel');
  if ($('#clr')) $('#clr').onclick = async () => { if (!confirm('مسح كل الإشعارات المرسلة وسجلها من كل العملاء؟ لا يمكن التراجع.')) return; const { error } = await SB.rpc('admin_clear_notifications'); if (error) return toast(error.message, true); toast('تم مسح كل الإشعارات'); vNotify(); };
  $$('.bdel').forEach((b) => (b.onclick = async () => { if (!confirm('حذف هذا الإشعار من سجل الإرسال ومن إشعارات العملاء؟')) return; const { error } = await SB.rpc('admin_delete_broadcast', { p_id: +b.dataset.b }); if (error) return toast(error.message, true); toast('تم حذف الإشعار'); vNotify(); }));
  $('#go').onclick = async () => {
    const t = $('#t').value.trim(), b = $('#b').value.trim(); if (!t || !b) return toast('اكتب العنوان والنص', true);
    const users = $('#rc').value === 'sel' ? $$('#pick input:checked').map((i) => i.value) : null;
    if (users && !users.length) return toast('اختر عميلًا واحدًا على الأقل', true);
    if (!confirm(`سيتم إرسال "${t}" إلى ${users ? users.length + ' عميل' : 'كل العملاء'}. تأكيد الإرسال؟`)) return;
    const { error } = await SB.rpc('admin_broadcast', { p_title: t, p_body: b, p_type: $('#ty').value, p_users: users, p_url: $('#ur').value });
    if (error) return toast(error.message, true); toast('جاري إرسال الإشعار...'); await flushPush(); toast('تم إرسال الإشعار'); vNotify();
  };
}

async function mfaState() {
  try {
    const lv = await SB.auth.mfa.listFactors();
    const all = (lv.data && lv.data.all) || [];
    return { verified: all.filter((f) => f.status === 'verified' && f.factor_type === 'totp'), unverified: all.filter((f) => f.status !== 'verified') };
  } catch (e) { return { verified: [], unverified: [] }; }
}
async function qrDataURL(text) {
  try {
    if (!window.qrcode) {
      await new Promise((res, rej) => {
        const s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js';
        s.onload = res; s.onerror = rej;
        document.head.appendChild(s);
        setTimeout(() => rej(new Error('timeout')), 6000);
      });
    }
    const q = window.qrcode(0, 'M'); q.addData(text); q.make();
    return q.createDataURL(6, 8);
  } catch (e) { return null; }
}
async function v2FA() {
  nav('settings'); loading();
  const st = await mfaState();
  for (const f of st.unverified) { try { await SB.auth.mfa.unenroll({ factorId: f.id }); } catch (e) {} }
  const en = await SB.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Store Plus' });
  if (en.error) {
    app.innerHTML = `${head('التحقق بخطوتين', '#/settings')}<div class="card"><div class="sub">${esc(en.error.message)}</div><a class="btn o" href="#/settings" style="margin-top:10px">رجوع</a></div>`;
    return;
  }
  const qr = en.data.totp.qr_code;
  const secret = en.data.totp.secret;
  app.innerHTML = `${head('التحقق بخطوتين', '#/settings')}
  <div class="card"><b>١) امسح الكود بتطبيق المصادقة</b>
  <div style="display:flex;justify-content:center;margin:14px 0"><img id="qr2" alt="" style="width:200px;height:200px;background:#fff;padding:8px;border-radius:14px"></div>
  <div class="sub">لو التطبيق مش قادر يمسحه، اكتب المفتاح ده يدويًا:</div>
  <div class="ltr" style="font-family:monospace;word-break:break-all;background:#0c1d44;padding:10px;border-radius:10px;margin:8px 0;font-size:12px">${esc(secret)}</div>
  <b>٢) اكتب الرمز المكوّن من 6 أرقام</b>
  <input class="in ltr" id="c6" inputmode="numeric" maxlength="6" autocomplete="one-time-code" style="margin-top:8px">
  <button class="btn" id="ok6" style="margin-top:12px">تأكيد وتفعيل</button>
  <div class="sub" style="margin-top:10px">المفتاح ده يفضل في تطبيق المصادقة بس. متبعتوش في رسالة ولا تحفظه في ملف.</div></div>`;
  const issuer = 'متجر بلس';
  const label = issuer + ':' + ((ME && ME.email) || 'admin');
  const ownUri = 'otpauth://totp/' + encodeURIComponent(label) + '?secret=' + encodeURIComponent(secret) + '&issuer=' + encodeURIComponent(issuer) + '&algorithm=SHA1&digits=6&period=30';
  const ownQr = await qrDataURL(ownUri);
  const q2 = $('#qr2'); if (q2) q2.src = ownQr || qr;
  $('#ok6').onclick = async () => {
    const code = ($('#c6').value || '').trim();
    if (!code) return toast('اكتب الرمز الأول', true);
    const r = await SB.auth.mfa.challengeAndVerify({ factorId: en.data.id, code });
    if (r.error) return toast('الرمز غير صحيح، جرّب الرمز اللي ظاهر في التطبيق دلوقتي', true);
    toast('تم تفعيل التحقق بخطوتين');
    vSettings();
  };
}
async function vSettings() {
  nav('settings'); const S = await getSettings();
  const mst = await mfaState();
  const f = [['wallet_number', 'رقم محفظة فودافون كاش'], ['support_whatsapp', 'رقم واتساب خدمة العملاء (بالصيغة الدولية)'], ['execution_hours', 'مدة التنفيذ بالساعات']];
  const w = [['site_hero_title', 'عنوان الصفحة الرئيسية للموقع'], ['site_hero_text', 'الوصف تحت العنوان'], ['site_steps', 'خطوات الطلب في الموقع (كل خطوة في سطر)']];
  app.innerHTML = `${head('الإعدادات')}<div class="card">${f.map(([k, l]) => `<label class="lbl">${l}</label><input class="in ltr" data-k="${k}" value="${esc(S[k])}">`).join('')}<div class="sec"><b>نصوص موقع المتجر</b></div>${w.map(([k, l]) => `<label class="lbl">${l}</label><textarea class="in" rows="${k === 'site_steps' ? 4 : 2}" data-k="${k}">${esc(S[k] || '')}</textarea>`).join('')}<div class="sub" style="margin-top:6px">لو تركتها فارغة يظهر النص الافتراضي.</div>
  <div class="sec"><b>بانرات أعلى الموقع</b></div>
  ${[1, 2].map((i) => `<div class="card" style="margin-bottom:12px"><b style="font-size:13px">بانر ${i === 1 ? 'الأول (قناة واتساب)' : 'الثاني'}</b>
  <label class="lbl">الحالة</label><select class="in" data-k="banner${i}_on"><option value="1" ${String(S['banner' + i + '_on'] ?? (i === 1 ? '1' : '0')) !== '0' ? 'selected' : ''}>مفعّل</option><option value="0" ${String(S['banner' + i + '_on'] ?? (i === 1 ? '1' : '0')) === '0' ? 'selected' : ''}>متوقف</option></select>
  <label class="lbl">النص الرئيسي</label><input class="in" data-k="banner${i}_title" value="${esc(S['banner' + i + '_title'] || (i === 1 ? 'قناة واتساب متجر بلس' : ''))}">
  <label class="lbl">السطر الثاني</label><input class="in" data-k="banner${i}_sub" value="${esc(S['banner' + i + '_sub'] || (i === 1 ? 'العروض وأكواد الخصم أول بأول' : ''))}">
  <label class="lbl">الرابط (اختياري)</label><input class="in ltr" data-k="banner${i}_url" value="${esc(S['banner' + i + '_url'] || (i === 1 ? 'https://whatsapp.com/channel/0029VbFCRAcGufIto4tiC33L' : ''))}">
  <label class="lbl">رابط صورة (اختياري)</label><input class="in ltr" data-k="banner${i}_img" placeholder="اتركه فارغًا لعدم عرض صورة" value="${esc(S['banner' + i + '_img'] || '')}">
  <label class="lbl">لون الأيقونة والزر</label><input class="in ltr" type="color" data-k="banner${i}_color" value="${esc(S['banner' + i + '_color'] || (i === 1 ? '#25d366' : '#38d9ff'))}" style="height:44px;padding:4px">
  ${i === 2 ? `<label class="lbl">خلفية البانر (جاهزة)</label><select class="in" id="b2preset">${B2_PRESETS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}<option value="custom">صورة مرفوعة</option></select>
  <label class="lbl">أو ارفع صورة خلفية من جهازك</label><input class="in ltr" type="file" id="b2file" accept="image/*">
  <input type="hidden" data-k="banner2_bg" value="${esc(S.banner2_bg || 'none')}">
  <label class="lbl">سكريم خلف النص (لو الخلفية فاتحة)</label><select class="in" data-k="banner2_scrim"><option value="1" ${String(S.banner2_scrim || '1') !== '0' ? 'selected' : ''}>مفعّل</option><option value="0" ${String(S.banner2_scrim || '1') === '0' ? 'selected' : ''}>متوقف</option></select>` : ''}
  <label class="lbl">معاينة</label><div class="banpv" data-pv="${i}" style="margin-bottom:8px"></div></div>`).join('')}
  <button class="btn" id="sv" style="margin-top:14px">حفظ الإعدادات</button></div>
  <div class="card"><b>الأمان — التحقق بخطوتين</b><div class="sub" style="margin-top:6px">${mst.verified.length ? 'مفعّل على هذا الحساب. بعد كلمة المرور هيُطلب رمز 6 أرقام من تطبيق المصادقة.' : 'غير مفعّل. فعّله عشان حد ما يقدرش يدخل اللوحة بكلمة المرور لوحدها.'}</div>${mst.verified.length ? '' : '<button class="btn" id="en2fa" style="margin-top:10px">تفعيل التحقق بخطوتين</button>'}</div>
  <a class="btn o" href="#/promos" style="margin-bottom:10px">أكواد الخصم</a><a class="btn o" href="#/update" style="margin-bottom:10px">تنبيه تحديث التطبيق</a><a class="btn o" href="#/audit" style="margin-bottom:10px">سجل العمليات</a><button class="btn r" id="out">تسجيل الخروج</button>`;
  const paintBans = () => {
    const V = {}; $$('[data-k]').forEach((el) => { if (el.dataset.k.indexOf('banner') === 0) V[el.dataset.k] = el.value; });
    $$('[data-pv]').forEach((box) => { box.innerHTML = bannerHTML(+box.dataset.pv, V) || '<div class="sub">البانر لا يظهر (متوقف أو بدون نص)</div>'; });
  };
  paintBans(); $$('[data-k^="banner"]').forEach((el) => el.addEventListener('input', paintBans));
  const b2p = $('#b2preset'), b2h = document.querySelector('[data-k="banner2_bg"]'), b2f = $('#b2file');
  if (b2p && b2h) {
    const setP = () => { b2p.value = /^(data:|https?:)/.test(b2h.value) ? 'custom' : (b2h.value || 'none'); };
    setP();
    b2p.onchange = () => { b2h.value = b2p.value === 'custom' ? (b2h.value || '') : b2p.value; paintBans(); };
    if (b2f) b2f.onchange = () => {
      const f = b2f.files && b2f.files[0]; if (!f) return;
      const rd = new FileReader();
      rd.onload = () => {
        const im = new Image();
        im.onload = () => {
          const k = Math.min(1, 1400 / Math.max(im.width, im.height));
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
          c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
          let q = 0.78, d = c.toDataURL('image/jpeg', q);
          while (d.length > 400000 && q > 0.4) { q -= 0.1; d = c.toDataURL('image/jpeg', q); }
          b2h.value = d; setP(); paintBans(); toast('الصورة جاهزة — اضغط حفظ الإعدادات');
        };
        im.src = rd.result;
      };
      rd.readAsDataURL(f);
    };
  }
  $('#sv').onclick = async () => { for (const i of $$('[data-k]')) { const { error } = await SB.from('settings').upsert({ key: i.dataset.k, value: i.value.trim(), updated_at: new Date().toISOString() }); if (error) return toast(error.message, true); } toast('تم حفظ الإعدادات'); };
  $('#out').onclick = async () => { await SB.auth.signOut(); ME = null; viewLogin(); };
  const en2 = $('#en2fa'); if (en2) en2.onclick = () => { location.hash = '#/2fa'; };
}
async function vCats() {
  nav('cats'); loading(); await loadCat();
  const cnt = (id) => SVCS.filter((s) => s.category_id === id).length;
  app.innerHTML = `${head('القوائم (الأقسام)')}
  <div class="card"><h2>قائمة جديدة</h2><label class="lbl">الاسم بالعربي</label><input class="in" id="cna"><label class="lbl">الاسم بالإنجليزي (اختياري)</label><input class="in ltr" id="cne"><button class="btn" id="cadd" style="margin-top:10px">إضافة القائمة</button></div>
  <div class="sec"><b>القوائم الحالية</b></div>
  ${CATS.map((c) => `<div class="card" data-c="${c.id}"><label class="lbl">صورة القائمة</label><div style="display:flex;align-items:center;gap:12px;margin:6px 0"><div style="width:64px;height:64px;border-radius:14px;overflow:hidden;background:#0c1d44;display:flex;align-items:center;justify-content:center">${c.image ? `<img src="${esc(c.image)}" alt="" style="width:64px;height:64px;object-fit:cover">` : `<span class="sub">بدون</span>`}</div><label class="btn s o" style="cursor:pointer;margin:0">${c.image ? 'تغيير الصورة' : 'رفع صورة'}<input type="file" class="cfile" accept="image/*" hidden></label>${c.image ? '<button class="btn s r crm">حذف الصورة</button>' : ''}</div><label class="lbl">الاسم بالعربي</label><input class="in" data-f="name_ar" value="${esc(c.name_ar)}"><label class="lbl">الاسم بالإنجليزي</label><input class="in ltr" data-f="name_en" value="${esc(c.name_en || '')}">
  <label class="lbl">الترتيب (رقم أصغر يظهر أولًا)</label><input class="in ltr" type="number" data-f="sort" value="${c.sort ?? 0}">
  <label class="chk"><input type="checkbox" data-f="active" ${c.active ? 'checked' : ''}> ظاهرة للعملاء</label>
  <div class="sw" style="margin-top:8px"><button class="btn s csv">حفظ</button><button class="btn s r cdl">حذف</button></div></div>`).join('') || '<div class="empty">لا توجد قوائم</div>'}`;
  $('#cadd').onclick = async () => {
    const n = $('#cna').value.trim(); if (!n) return toast('اكتب اسم القائمة', true);
    const mx = CATS.reduce((m, c) => Math.max(m, c.sort || 0), 0);
    const { error } = await SB.from('categories').insert({ name_ar: n, name_en: $('#cne').value.trim() || n, sort: mx + 1, active: true }); if (error) return toast(error.message, true);
    toast('تمت إضافة القائمة'); vCats();
  };
  $$('.csv').forEach((b) => (b.onclick = async () => { const d = b.closest('[data-c]'), row = {}; d.querySelectorAll('[data-f]').forEach((i) => (row[i.dataset.f] = i.type === 'checkbox' ? i.checked : i.type === 'number' ? +i.value || 0 : i.value.trim())); if (!row.name_ar) return toast('الاسم مطلوب', true); const { error } = await SB.from('categories').update(row).eq('id', +d.dataset.c); if (error) return toast(error.message, true); toast('تم الحفظ'); vCats(); }));
  $$('.cdl').forEach((b) => (b.onclick = async () => { const d = b.closest('[data-c]'), id = +d.dataset.c, c = CATS.find((x) => x.id === id); if (cnt(id)) return toast('انقل أو احذف خدمات هذه القائمة أولًا (' + cnt(id) + ' خدمة)', true); if (!confirm('حذف القائمة ' + c.name_ar + '؟')) return; const { error } = await SB.from('categories').delete().eq('id', id); if (error) return toast(error.message, true); toast('تم الحذف'); vCats(); }));
  $$('.cfile').forEach((inp) => (inp.onchange = async (e) => {
    const f = e.target.files[0], id = +inp.closest('[data-c]').dataset.c; if (!f) return;
    if (!/^image\//.test(f.type)) return toast('اختر ملف صورة', true);
    toast('جاري رفع الصورة...');
    try {
      const bm = await createImageBitmap(f), k = Math.min(1, 600 / Math.max(bm.width, bm.height)), c = document.createElement('canvas');
      c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k); c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height);
      const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85));
      const path = `cat-${id}-${Date.now()}.jpg`;
      const u = await SB.storage.from('service-images').upload(path, blob, { contentType: 'image/jpeg' });
      if (u.error) throw u.error;
      const url = SB.storage.from('service-images').getPublicUrl(path).data.publicUrl;
      const { error } = await SB.from('categories').update({ image: url }).eq('id', id); if (error) throw error;
      toast('تم تغيير صورة القائمة'); vCats();
    } catch (err) { toast('تعذر رفع الصورة: ' + (err.message || err), true); }
  }));
  $$('.crm').forEach((b) => (b.onclick = async () => { const id = +b.closest('[data-c]').dataset.c; if (!confirm('حذف صورة القائمة؟')) return; const { error } = await SB.from('categories').update({ image: null }).eq('id', id); if (error) return toast(error.message, true); toast('تم حذف الصورة'); vCats(); }));
}
async function vPromos() {
  nav('settings'); loading(); await loadCat();
  const chk = (cls, sel) => (SVCS || []).map((s) => `<label style="display:flex;gap:8px;align-items:center;padding:6px 0"><input type="checkbox" class="${cls}" value="${s.id}" ${sel && sel.includes(s.id) ? 'checked' : ''}> ${esc(s.name_ar)}</label>`).join('');
  const pick = (cls) => { const all = $$('.' + cls), on = [...all].filter((x) => x.checked).map((x) => +x.value); return on.length === 0 || on.length === all.length ? null : on; };
  const [{ data: cs }, { data: os }] = await Promise.all([SB.from('promo_codes').select('*').order('created_at', { ascending: false }), SB.from('orders').select('promo_code,status').not('promo_code', 'is', null)]);
  const used = {}; (os || []).filter((o) => !['cancelled', 'rejected'].includes(o.status)).forEach((o) => (used[o.promo_code] = (used[o.promo_code] || 0) + 1));
  const val = (c) => (c.kind === 'percent' ? num(Number(c.value) + '%') : money(c.value));
  app.innerHTML = `${head('أكواد الخصم', '#/settings')}
  <div class="card"><h2>كود جديد</h2>
  <label class="lbl">الكود (حروف إنجليزية وأرقام)</label><input class="in ltr" id="pcode" maxlength="32" autocapitalize="characters" style="text-transform:uppercase">
  <label class="lbl">نوع الخصم</label><select class="in" id="pk"><option value="percent">نسبة مئوية %</option><option value="fixed">مبلغ ثابت بالجنيه</option></select>
  <label class="lbl">قيمة الخصم</label><input class="in ltr" id="pv" type="number" min="1" step="any" inputmode="decimal">
  <label class="lbl">أقصى عدد استخدامات (اتركه فارغًا لغير محدود)</label><input class="in ltr" id="pm" type="number" min="1" inputmode="numeric">
  <label class="lbl">عدد مرات الاستخدام لكل عميل</label><input class="in ltr" id="pu" type="number" min="1" value="1" inputmode="numeric">
  <label class="lbl">أقل سعر باقة (اختياري)</label><input class="in ltr" id="pn" type="number" min="0" inputmode="decimal">
  <label class="lbl">تاريخ الانتهاء (اختياري)</label><input class="in ltr" id="pe" type="date">
  <label class="lbl">الخدمات المشمولة (بدون تحديد أو تحديد الكل = كل الخدمات)</label><div class="card" style="padding:8px 12px">${chk('psv', [])}</div>
  <button class="btn" id="padd" style="margin-top:12px">إضافة الكود</button></div>
  <div class="sec"><b>الأكواد الحالية</b></div>
  ${(cs || []).map((c) => `<div class="card"><b class="ltr">${esc(c.code)}</b> <span class="badge ${c.active ? 'g' : 'r'}">${c.active ? 'مفعّل' : 'متوقف'}</span>
  <div class="kv"><span>الخصم</span><span>${val(c)}</span></div><div class="kv"><span>الاستخدامات</span><span>${num(used[c.code] || 0)}${c.max_uses ? ' / ' + num(c.max_uses) : ''}</span></div>
  <div class="kv"><span>الخدمات</span><span>${c.service_ids && c.service_ids.length ? esc(c.service_ids.map((i) => ((SVCS || []).find((s) => s.id === i) || {}).name_ar || i).join('، ')) : 'كل الخدمات'}</span></div>
  <div class="kv"><span>لكل عميل</span><span>${num(c.per_user_limit)}</span></div>${Number(c.min_total) > 0 ? `<div class="kv"><span>أقل سعر باقة</span><span>${money(c.min_total)}</span></div>` : ''}${c.expires_at ? `<div class="kv"><span>ينتهي</span><span>${num(dt(c.expires_at))}</span></div>` : ''}
  <div class="sw" style="margin-top:8px"><button class="btn s o ptg" data-i="${c.id}" data-a="${c.active}">${c.active ? 'إيقاف' : 'تفعيل'}</button><button class="btn s o psb" data-i="${c.id}">الخدمات</button><button class="btn s r pdl" data-i="${c.id}" data-c="${esc(c.code)}">حذف</button></div><div class="card" id="pp${c.id}" style="display:none;margin-top:8px;padding:8px 12px">${chk('pse' + c.id, c.service_ids || [])}<button class="btn s pss" data-i="${c.id}" style="margin-top:8px">حفظ الخدمات</button></div></div>`).join('') || '<div class="empty">لا توجد أكواد بعد</div>'}`;
  $('#padd').onclick = async () => {
    const code = $('#pcode').value.trim().toUpperCase(), v = +$('#pv').value, k = $('#pk').value;
    if (!/^[A-Z0-9_-]{2,32}$/.test(code)) return toast('الكود حروف إنجليزية وأرقام فقط', true);
    if (!(v > 0) || (k === 'percent' && v > 100)) return toast('قيمة الخصم غير صحيحة', true);
    const row = { code, kind: k, value: v, per_user_limit: +$('#pu').value || 1, min_total: +$('#pn').value || 0, service_ids: pick('psv'), max_uses: $('#pm').value ? +$('#pm').value : null, expires_at: $('#pe').value ? new Date($('#pe').value + 'T23:59:59').toISOString() : null };
    if (!confirm(`إضافة الكود ${code} بخصم ${k === 'percent' ? v + '%' : v + ' جنيه'}${row.service_ids ? ' على ' + num(row.service_ids.length) + ' خدمة فقط' : ' على كل الخدمات'}؟`)) return;
    const { error } = await SB.from('promo_codes').insert(row); if (error) return toast(/duplicate|unique/.test(error.message) ? 'الكود موجود بالفعل' : error.message, true);
    toast('تمت إضافة الكود'); vPromos();
  };
  $$('.psb').forEach((b) => (b.onclick = () => { const e = $('#pp' + b.dataset.i); e.style.display = e.style.display === 'none' ? 'block' : 'none'; }));
  $$('.pss').forEach((b) => (b.onclick = async () => { const ids = pick('pse' + b.dataset.i); const { error } = await SB.from('promo_codes').update({ service_ids: ids }).eq('id', +b.dataset.i); if (error) return toast(error.message, true); toast(ids ? 'تم حفظ الخدمات' : 'الكود يشمل كل الخدمات'); vPromos(); }));
  $$('.ptg').forEach((b) => (b.onclick = async () => { const { error } = await SB.from('promo_codes').update({ active: b.dataset.a !== 'true' }).eq('id', +b.dataset.i); if (error) return toast(error.message, true); vPromos(); }));
  $$('.pdl').forEach((b) => (b.onclick = async () => { if (!confirm('حذف الكود ' + b.dataset.c + '؟ الطلبات القديمة تبقى كما هي.')) return; const { error } = await SB.from('promo_codes').delete().eq('id', +b.dataset.i); if (error) return toast(error.message, true); vPromos(); }));
}

async function vUpdate() {
  nav('settings'); const S = await getSettings();
  app.innerHTML = `${head('تنبيه تحديث التطبيق', '#/settings')}<div class="card">
  <p class="sub">بعد نشر نسخة جديدة، اكتب رقمها هنا. العملاء اللي نسختهم أقدم هتظهر لهم نافذة التحديث على الشاشة الرئيسية. لإيقاف التنبيه اكتب 0.</p>
  <label class="lbl">رقم النسخة الجديدة</label><input class="in ltr" id="ub" type="number" min="0" inputmode="numeric" value="${esc(S.update_build || 0)}">
  <label class="lbl">عنوان النافذة</label><input class="in" id="ut" maxlength="60" value="${esc(S.update_title || 'يتوفر تحديث جديد')}">
  <label class="lbl">نص النافذة</label><textarea class="in" id="ux" maxlength="300">${esc(S.update_text || '')}</textarea>
  <label class="lbl">رابط التحديث (المتجر أو رابط التحميل)</label><input class="in ltr" id="ul" value="${esc(S.update_url || '')}">
  <button class="btn" id="usv" style="margin-top:14px">حفظ ونشر التنبيه</button></div>`;
  $('#usv').onclick = async () => {
    const b = Math.max(0, parseInt($('#ub').value, 10) || 0), u = $('#ul').value.trim();
    if (b > 0 && !/^https:\/\//.test(u)) return toast('الرابط لازم يبدأ بـ https://', true);
    if (!confirm(b ? `نشر تنبيه التحديث للنسخة ${b}؟ هيظهر للعملاء اللي نسختهم أقدم.` : 'إيقاف تنبيه التحديث؟')) return;
    for (const [k, v] of [['update_build', String(b)], ['update_title', $('#ut').value.trim()], ['update_text', $('#ux').value.trim()], ['update_url', u]]) { const { error } = await SB.from('settings').upsert({ key: k, value: v, updated_at: new Date().toISOString() }); if (error) return toast(error.message, true); }
    toast('تم الحفظ');
  };
}

async function vAudit() {
  nav('settings'); loading();
  const { data } = await SB.from('audit_log').select('*').order('created_at', { ascending: false }).limit(100);
  const ids = [...new Set((data || []).map((x) => x.order_id).filter(Boolean))];
  const { data: os } = ids.length ? await SB.from('orders').select('id,order_no').in('id', ids) : { data: [] };
  const m = Object.fromEntries((os || []).map((o) => [o.id, o.order_no]));
  app.innerHTML = `${head('سجل العمليات', '#/settings')}` + ((data || []).map((l) => `<div class="card"><b>${ACTS[l.action] || l.action}</b><div class="kv"><span>الطلب</span><span>${num(m[l.order_id] || '-')}</span></div><div class="kv"><span>الوقت</span><span>${num(dt(l.created_at))}</span></div></div>`).join('') || '<div class="empty">لا توجد عمليات بعد</div>');
}

// ---------- global search ----------
const STATIC_PAGES = [['#/orders', 'الطلبات', 'orders'], ['#/services', 'الخدمات والباقات', 'tag'], ['#/customers', 'العملاء', 'users'], ['#/settings', 'الإعدادات والبانرات', 'gear'], ['#/promos', 'أكواد الخصم', 'tag'], ['#/audit', 'سجل العمليات', 'chart'], ['#/notify', 'الإشعارات', 'bell'], ['#/update', 'تنبيه تحديث التطبيق', 'bell'], ['#/cats', 'القوائم والأقسام', 'orders'], ['#/dash', 'الرئيسية', 'chart']];
function ensureSearch() {
  if (document.getElementById('admsearch')) { document.getElementById('asbtn') && (document.getElementById('asbtn').hidden = false); return; }
  const d = document.createElement('div'); d.id = 'admsearch';
  d.innerHTML = `<div class="as-in"><span class="as-ic">${ic('search', 18)}</span><input id="asq" placeholder="ابحث عن طلب، خدمة، عميل، أو إعداد…" autocomplete="off"><button type="button" id="asx" class="as-x" aria-label="إغلاق البحث">✕</button></div><div id="asr" class="as-res" hidden></div>`;
  document.body.appendChild(d);
  const q = d.querySelector('#asq'), r = d.querySelector('#asr');
  let t = null;
  q.oninput = () => { clearTimeout(t); const v = q.value.trim(); if (!v) { r.hidden = true; r.innerHTML = ''; return; } t = setTimeout(() => doSearch(v, r), 220); };
  q.onfocus = () => { if (q.value.trim()) r.hidden = false; };
  d.querySelector('#asx').onclick = () => { q.value = ''; r.hidden = true; r.innerHTML = ''; q.blur(); d.hidden = true; };
  d.hidden = true;
  const sb = document.createElement('button');
  sb.id = 'asbtn'; sb.type = 'button'; sb.setAttribute('aria-label', 'بحث');
  sb.innerHTML = ic('search', 22);
  sb.onclick = () => { d.hidden = !d.hidden; if (!d.hidden) q.focus(); else { r.hidden = true; r.innerHTML = ''; } };
  document.body.appendChild(sb);
}
async function doSearch(v, r) {
  const out = [];
  STATIC_PAGES.filter(([, l]) => l.includes(v)).forEach(([h, l, i]) => out.push({ h, l, s: 'صفحة', i }));
  try {
    const [o, s, c] = await Promise.all([
      SB.from('orders').select('id,order_no,service_name_ar,status').or(`order_no.ilike.%${v}%,service_name_ar.ilike.%${v}%`).limit(6),
      SB.from('services').select('id,name_ar,name_en').or(`name_ar.ilike.%${v}%,name_en.ilike.%${v}%`).limit(5),
      SB.from('profiles').select('id,full_name,phone').eq('role', 'customer').or(`full_name.ilike.%${v}%,phone.ilike.%${v}%`).limit(5)
    ]);
    (o.data || []).forEach((x) => out.push({ h: '#/order/' + x.id, l: x.order_no + ' — ' + (x.service_name_ar || ''), s: 'طلب', i: 'orders' }));
    (s.data || []).forEach((x) => out.push({ h: '#/svc/' + x.id, l: x.name_ar, s: 'خدمة', i: 'tag' }));
    (c.data || []).forEach((x) => out.push({ h: '#/customers', l: (x.full_name || '') + ' — ' + (x.phone || ''), s: 'عميل', i: 'users' }));
  } catch (e) {}
  r.hidden = false;
  r.innerHTML = out.length ? out.slice(0, 12).map((x) => `<a class="as-row" href="${x.h}"><span class="as-t">${ic(x.i, 16)}</span><span class="as-l">${esc(x.l)}</span><span class="as-s">${x.s}</span></a>`).join('') : '<div class="empty">لا توجد نتائج</div>';
  r.querySelectorAll('a').forEach((a) => (a.onclick = () => { r.hidden = true; const q = document.getElementById('asq'); if (q) q.value = ''; }));
}
function route() {
  if (!ME) return viewLogin();
  const p = (location.hash.replace(/^#/, '') || '/dash').split('/').filter(Boolean);
  const k = p[0] || 'dash';
  ({ dash: vDash, orders: () => vOrders(p[1]), order: () => vOrder(p[1]), tickets: vTickets, ticket: () => vTicket(p[1]), services: vServices, cats: vCats, svc: () => vSvc(p[1]), customers: vCustomers, notify: vNotify, settings: vSettings, '2fa': v2FA, promos: vPromos, update: vUpdate, audit: vAudit }[k] || vDash)();
}

let ADM_CH = null;
function watchAdminLive() {
  if (ADM_CH) return;
  try {
    ADM_CH = SB.channel('adm-live')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'order_messages' }, () => { if (window.__chatReload) window.__chatReload(); })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'orders' }, () => adminSoft())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'ticket_messages' }, () => adminSoft())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'tickets' }, () => adminSoft())
      .subscribe();
  } catch (e) { console.error(e); }
}
function adminSoft() {
  const k = (location.hash.replace(/^#/, '') || '/dash').split('/').filter(Boolean)[0];
  if (['dash', 'orders', 'tickets', 'ticket'].indexOf(k) > -1) route();
}
window.addEventListener('hashchange', route);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
boot();
