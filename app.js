// Store Plus customer app
const app = $('#app');
let ME = null, SETTINGS = {}, CATS = [], SERVICES = [], PKGS = [], UNREAD = 0, OUNREAD = 0, TUNREAD = 0;
let SUPPORT_CTX = '';
const WA_ICO = '<svg viewBox="0 0 32 32" width="30" height="30" fill="#fff"><path d="M16 3C9 3 3.4 8.6 3.4 15.5c0 2.4.7 4.7 1.9 6.6L3.2 29l7.1-2.1c1.8 1 3.8 1.5 5.7 1.5 7 0 12.6-5.6 12.6-12.5S23 3 16 3zm0 22.8c-1.8 0-3.600-.5-5.100-1.400l-.4-.2-4.200 1.200 1.300-4-.3-.4a10 10 0 0 1-1.600-5.400C5.700 9.900 10.300 5.400 16 5.400s10.300 4.500 10.300 10.100S21.700 25.800 16 25.800zm5.700-7.500c-.3-.2-1.900-.9-2.200-1s-.5-.2-.7.200-.8 1-1 1.200-.4.200-.7.100a8.300 8.300 0 0 1-4.100-3.600c-.3-.6.300-.5.900-1.700.1-.2 0-.4 0-.5l-1-2.300c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.100-.8.400s-1 1-1 2.400 1 2.800 1.200 3c.1.200 2.100 3.200 5.100 4.500 1.900.8 2.600.9 3.500.7.600-.1 1.900-.8 2.100-1.500s.3-1.400.2-1.500-.3-.2-.6-.3z"/></svg>';

let NEXT = null; // page to open after sign-in
const goAuth = (hash, mode) => { NEXT = hash || null; viewAuth(mode || 'login'); };
const arQty = (n, one, two, few) => (Number(n) === 1 ? one : Number(n) === 2 ? one : Number(n) >= 3 && Number(n) <= 10 ? few : one);
const logoTop = () => `<header class="hdr2"><a class="hdr2-logo" href="#/"><img src="logo.png" alt="متجر بلس"></a><nav class="hdr2-nav"><a href="#/">الرئيسية</a><a href="#/orders">طلباتي</a></nav><div class="hdr2-act"><a class="btn2 ghost hdr-orders" href="#/orders">طلباتي</a>${ME ? `<a class="btn2 ghost hdr-tickets" href="#/tickets">الشكاوى</a><a class="btn2 ghost" href="#/account">حسابي</a>` : `<a class="btn2" id="glogin" href="javascript:goAuth(null,'login')">تسجيل الدخول</a>`}</div></header>`;
const minPrice = (sid) => { const p = PKGS.filter((x) => x.service_id === sid); return p.length ? Math.min(...p.map((x) => Number(x.price))) : null; };
const svcCard = (s) => {
  const lo = minPrice(s.id); const cc = (CATS.find((c) => c.id === s.category_id) || {}).name_ar || '';
  const np = PKGS.filter((p) => p.service_id === s.id).length;
  return `<a class="svc2" href="#/service/${s.id}">
    <div class="svc2-media"><img src="${esc(s.image || 'logo.png')}" alt="${esc(s.name_ar)}" loading="lazy"><span class="svc2-badge ${s.featured ? 'hot' : ''}">${svcBadge(s)}</span></div>
    <div class="svc2-body">
      <b>${esc(s.name_ar)}</b>
      <em>${esc(cc)}</em>
      <div class="svc2-meta"><span>${np === 1 ? 'باقة واحدة' : num(np) + ' باقات'}</span><span>تنفيذ خلال ${execHours()} ساعة</span></div>
      <div class="svc2-foot"><span class="svc2-pr">${lo != null ? `يبدأ من <b>${money(lo)}</b>` : 'حسب الطلب'}</span><span class="svc2-go">${ic('back', 16)}</span></div>
    </div></a>`;
};

function navBar(active) {
  const wa = waLink();
  const nv = $('#nav'); if (nv) { nv.hidden = true; nv.innerHTML = ''; nv.style.display = 'none'; }
  paintUnread();
  setTimeout(paintUnread, 60); setTimeout(paintUnread, 500);
}
function paintUnread() {
  const put = (sel, n) => $$(sel).forEach((b) => { if (n > 0) { b.hidden = false; b.textContent = n > 99 ? '99+' : String(n); } else { b.hidden = true; b.textContent = ''; } });
  put('.nbadge', UNREAD);
  put('.obadge', OUNREAD);
  $$('.tdot').forEach((d) => { d.hidden = !(TUNREAD > 0); });
}
function supportFab(show) {
  let f = document.getElementById('sfab');
  if (!f) { f = document.createElement('a'); f.id = 'sfab'; f.target = '_blank'; f.rel = 'noopener'; f.setAttribute('aria-label', 'خدمة العملاء'); f.innerHTML = WA_ICO + '<span class="fab-lbl">خدمة العملاء</span>'; document.body.appendChild(f); }
  f.href = waLink(); f.style.display = show ? 'flex' : 'none';
}
function waLink(orderNo) {
  const n = (SETTINGS.support_whatsapp || '201064774759').replace(/\D/g, '');
  const msg = orderNo ? `مرحبًا، أريد الاستفسار عن الطلب رقم ${orderNo}` : 'مرحبًا، أحتاج مساعدة في متجر بلس';
  return `https://wa.me/${n}?text=${encodeURIComponent(msg)}`;
}

async function loadCatalog() {
  const [c, s, p] = await Promise.all([
    SB.from('categories').select('*').eq('active', true).order('sort'),
    SB.from('services').select('*').eq('active', true).order('id', { ascending: false }),
    SB.from('packages').select('*').eq('active', true).order('sort'),
  ]);
  CATS = c.data || []; SERVICES = s.data || []; PKGS = p.data || [];
}
async function refreshUnread() {
  if (!ME) return;
  const { data } = await SB.from('notifications').select('id,kind,order_id,url,read').eq('user_id', ME.id).eq('read', false).limit(200);
  const rows = data || [];
  UNREAD = rows.length;
  OUNREAD = rows.filter((n) => !!n.order_id).length;
  TUNREAD = rows.filter((n) => n.kind === 'ticket').length;
  paintUnread();
}
function watchNotifs() {
  if (!ME) return;
  try {
    SB.channel('nbadge-' + ME.id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: 'user_id=eq.' + ME.id }, () => refreshUnread())
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'orders', filter: 'user_id=eq.' + ME.id }, () => softRefresh())
      .subscribe();
  } catch (e) { console.error(e); }
}
function softRefresh() {
  const p = (location.hash.replace(/^#/, '') || '/').split('/').filter(Boolean);
  if (!p.length) return;
  if (p[0] === 'orders' || p[0] === 'order' || p[0] === 'notifications') route();
}
function watchOrderLive(id, reload) {
  try {
    if (window.__ordCh) { SB.removeChannel(window.__ordCh); window.__ordCh = null; }
    window.__ordCh = SB.channel('ord-' + id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'order_messages' }, () => reload())
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'orders', filter: 'id=eq.' + id }, () => route())
      .subscribe();
  } catch (e) { console.error(e); }
}

// ---------- auth ----------
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent), isStandalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
// ---- country dial codes (libphonenumber-js metadata + Arabic names) ----
const CC=[["EG","20",8,10,"مصر"],["IS","354",7,9,"آيسلندا"],["AZ","994",9,9,"أذربيجان"],["AM","374",8,8,"أرمينيا"],["AW","297",7,7,"أروبا"],["AU","61",5,12,"أستراليا"],["AC","247",5,6,"أسنسيون"],["AF","93",9,9,"أفغانستان"],["AL","355",6,9,"ألبانيا"],["DE","49",4,15,"ألمانيا"],["AG","1",10,10,"أنتيغوا وبربودا"],["AD","376",6,9,"أندورا"],["AO","244",9,9,"أنغولا"],["AI","1",10,10,"أنغويلا"],["UY","598",6,13,"أورغواي"],["UZ","998",9,9,"أوزبكستان"],["UG","256",9,9,"أوغندا"],["UA","380",9,10,"أوكرانيا"],["IE","353",7,10,"أيرلندا"],["ET","251",9,9,"إثيوبيا"],["ER","291",7,7,"إريتريا"],["ES","34",9,9,"إسبانيا"],["EE","372",7,10,"إستونيا"],["IL","972",7,12,"إسرائيل"],["SZ","268",8,9,"إسواتيني"],["ID","62",7,17,"إندونيسيا"],["IR","98",4,10,"إيران"],["IT","39",6,12,"إيطاليا"],["PS","970",8,10,"الأراضي الفلسطينية"],["AR","54",10,11,"الأرجنتين"],["JO","962",8,9,"الأردن"],["IO","246",7,7,"الإقليم البريطاني في المحيط الهندي"],["EC","593",8,11,"الإكوادور"],["AE","971",5,12,"الإمارات العربية المتحدة"],["BH","973",8,8,"البحرين"],["BR","55",8,11,"البرازيل"],["PT","351",9,9,"البرتغال"],["BA","387",8,9,"البوسنة والهرسك"],["CZ","420",9,12,"التشيك"],["ME","382",8,9,"الجبل الأسود"],["DZ","213",8,9,"الجزائر"],["DK","45",8,8,"الدانمرك"],["CV","238",7,7,"الرأس الأخضر"],["SV","503",7,11,"السلفادور"],["SN","221",9,9,"السنغال"],["SD","249",9,9,"السودان"],["SE","46",6,12,"السويد"],["EH","212",9,9,"الصحراء الغربية"],["SO","252",6,9,"الصومال"],["CN","86",7,12,"الصين"],["IQ","964",8,10,"العراق"],["GA","241",7,8,"الغابون"],["VA","39",6,12,"الفاتيكان"],["PH","63",6,13,"الفلبين"],["CM","237",8,9,"الكاميرون"],["CG","242",9,9,"الكونغو - برازافيل"],["CD","243",7,10,"الكونغو - كينشاسا"],["KW","965",7,8,"الكويت"],["MA","212",9,9,"المغرب"],["MX","52",10,10,"المكسيك"],["SA","966",9,10,"المملكة العربية السعودية"],["GB","44",7,10,"المملكة المتحدة"],["NO","47",5,8,"النرويج"],["AT","43",4,13,"النمسا"],["NE","227",8,8,"النيجر"],["IN","91",8,13,"الهند"],["US","1",10,10,"الولايات المتحدة"],["JP","81",8,17,"اليابان"],["YE","967",7,9,"اليمن"],["GR","30",10,12,"اليونان"],["PG","675",7,8,"بابوا غينيا الجديدة"],["PY","595",6,11,"باراغواي"],["PK","92",8,12,"باكستان"],["PW","680",7,7,"بالاو"],["BB","1",10,10,"بربادوس"],["BM","1",10,10,"برمودا"],["BN","673",7,7,"بروناي"],["BE","32",8,9,"بلجيكا"],["BG","359",6,12,"بلغاريا"],["BZ","501",7,11,"بليز"],["BD","880",6,10,"بنغلاديش"],["PA","507",7,11,"بنما"],["BJ","229",8,10,"بنين"],["BT","975",7,8,"بوتان"],["BW","267",7,10,"بوتسوانا"],["PR","1",10,10,"بورتوريكو"],["BF","226",8,8,"بوركينا فاسو"],["BI","257",8,8,"بوروندي"],["PL","48",6,10,"بولندا"],["BO","591",8,9,"بوليفيا"],["PF","689",6,9,"بولينيزيا الفرنسية"],["PE","51",8,9,"بيرو"],["BY","375",6,11,"بيلاروس"],["TH","66",8,13,"تايلاند"],["TW","886",7,11,"تايوان"],["TM","993",8,8,"تركمانستان"],["TR","90",7,13,"تركيا"],["TA","290",4,4,"تريستان دا كونها"],["TT","1",10,10,"ترينيداد وتوباغو"],["TD","235",8,8,"تشاد"],["CL","56",9,11,"تشيلي"],["TZ","255",9,9,"تنزانيا"],["TG","228",8,8,"توغو"],["TV","688",5,7,"توفالو"],["TK","690",4,7,"توكيلو"],["TN","216",8,8,"تونس"],["TO","676",5,7,"تونغا"],["TL","670",7,8,"تيمور - ليشتي"],["JM","1",10,10,"جامايكا"],["GI","350",8,8,"جبل طارق"],["AX","358",5,12,"جزر آلاند"],["BS","1",10,10,"جزر البهاما"],["KM","269",7,7,"جزر القمر"],["MQ","596",9,9,"جزر المارتينيك"],["MV","960",7,10,"جزر المالديف"],["TC","1",10,10,"جزر توركس وكايكوس"],["SB","677",5,7,"جزر سليمان"],["FO","298",6,6,"جزر فارو"],["FK","500",5,5,"جزر فوكلاند"],["VG","1",10,10,"جزر فيرجن البريطانية"],["VI","1",10,10,"جزر فيرجن التابعة للولايات المتحدة"],["KY","1",10,10,"جزر كايمان"],["CK","682",5,5,"جزر كوك"],["CC","61",6,12,"جزر كوكوس (كيلينغ)"],["MH","692",7,7,"جزر مارشال"],["MP","1",10,10,"جزر ماريانا الشمالية"],["WF","681",6,9,"جزر والس وفوتونا"],["CX","61",6,12,"جزيرة كريسماس"],["IM","44",10,10,"جزيرة مان"],["NF","672",6,6,"جزيرة نورفولك"],["CF","236",8,8,"جمهورية أفريقيا الوسطى"],["DO","1",10,10,"جمهورية الدومينيكان"],["ZA","27",5,10,"جنوب أفريقيا"],["SS","211",9,9,"جنوب السودان"],["GE","995",9,9,"جورجيا"],["DJ","253",8,8,"جيبوتي"],["JE","44",10,10,"جيرسي"],["DM","1",10,10,"دومينيكا"],["RW","250",8,9,"رواندا"],["RU","7",10,14,"روسيا"],["RO","40",6,9,"رومانيا"],["RE","262",9,9,"روينيون"],["ZM","260",9,9,"زامبيا"],["ZW","263",5,10,"زيمبابوي"],["CI","225",10,10,"ساحل العاج"],["WS","685",5,10,"ساموا"],["AS","1",10,10,"ساموا الأمريكية"],["BL","590",9,9,"سان بارتليمي"],["PM","508",6,9,"سان بيير ومكويلون"],["MF","590",9,9,"سان مارتن"],["SM","378",8,10,"سان مارينو"],["VC","1",10,10,"سانت فنسنت وجزر غرينادين"],["KN","1",10,10,"سانت كيتس ونيفيس"],["LC","1",10,10,"سانت لوسيا"],["SX","1",10,10,"سانت مارتن"],["SH","290",4,5,"سانت هيلينا"],["ST","239",7,7,"ساو تومي وبرينسيبي"],["LK","94",9,9,"سريلانكا"],["SJ","47",5,8,"سفالبارد وجان ماين"],["SK","421",6,9,"سلوفاكيا"],["SI","386",5,8,"سلوفينيا"],["SG","65",8,11,"سنغافورة"],["SY","963",8,9,"سوريا"],["SR","597",6,7,"سورينام"],["CH","41",9,12,"سويسرا"],["SL","232",8,8,"سيراليون"],["SC","248",7,7,"سيشل"],["RS","381",6,12,"صربيا"],["TJ","992",9,9,"طاجيكستان"],["OM","968",7,9,"عُمان"],["GM","220",7,7,"غامبيا"],["GH","233",8,9,"غانا"],["GD","1",10,10,"غرينادا"],["GL","299",6,6,"غرينلاند"],["GT","502",8,11,"غواتيمالا"],["GP","590",9,9,"غوادلوب"],["GU","1",10,10,"غوام"],["GF","594",9,9,"غويانا الفرنسية"],["GY","592",7,7,"غيانا"],["GG","44",7,10,"غيرنزي"],["GN","224",8,9,"غينيا"],["GQ","240",9,9,"غينيا الاستوائية"],["GW","245",7,9,"غينيا بيساو"],["VU","678",5,7,"فانواتو"],["FR","33",9,9,"فرنسا"],["VE","58",10,10,"فنزويلا"],["FI","358",5,12,"فنلندا"],["VN","84",7,10,"فيتنام"],["FJ","679",7,11,"فيجي"],["CY","357",8,8,"قبرص"],["QA","974",7,11,"قطر"],["KG","996",9,10,"قيرغيزستان"],["KZ","7",10,14,"كازاخستان"],["NC","687",6,6,"كاليدونيا الجديدة"],["HR","385",6,9,"كرواتيا"],["KH","855",8,10,"كمبوديا"],["CA","1",7,10,"كندا"],["CU","53",6,10,"كوبا"],["CW","599",7,8,"كوراساو"],["KR","82",5,14,"كوريا الجنوبية"],["KP","850",8,10,"كوريا الشمالية"],["CR","506",8,10,"كوستاريكا"],["XK","383",8,12,"كوسوفو"],["CO","57",8,11,"كولومبيا"],["KI","686",5,8,"كيريباتي"],["KE","254",7,10,"كينيا"],["LV","371",8,8,"لاتفيا"],["LA","856",8,10,"لاوس"],["LB","961",7,8,"لبنان"],["LU","352",4,11,"لوكسمبورغ"],["LY","218",9,9,"ليبيا"],["LR","231",7,9,"ليبيريا"],["LT","370",8,8,"ليتوانيا"],["LI","423",7,9,"ليختنشتاين"],["LS","266",8,8,"ليسوتو"],["MT","356",8,8,"مالطا"],["ML","223",8,8,"مالي"],["MY","60",8,10,"ماليزيا"],["YT","262",9,9,"مايوت"],["MG","261",9,9,"مدغشقر"],["MK","389",8,8,"مقدونيا الشمالية"],["MW","265",7,9,"ملاوي"],["MO","853",7,8,"منطقة ماكاو الإدارية الخاصة"],["MN","976",8,10,"منغوليا"],["MR","222",8,8,"موريتانيا"],["MU","230",7,10,"موريشيوس"],["MZ","258",8,9,"موزمبيق"],["MD","373",8,8,"مولدوفا"],["MC","377",8,9,"موناكو"],["MS","1",10,10,"مونتسرات"],["MM","95",6,10,"ميانمار (بورما)"],["FM","691",7,7,"ميكرونيزيا"],["NA","264",8,9,"ناميبيا"],["NR","674",7,7,"ناورو"],["NP","977",8,11,"نيبال"],["NG","234",8,14,"نيجيريا"],["NI","505",8,8,"نيكاراغوا"],["NZ","64",5,10,"نيوزيلندا"],["NU","683",4,7,"نيوي"],["HT","509",8,8,"هايتي"],["HN","504",8,11,"هندوراس"],["HU","36",8,9,"هنغاريا"],["NL","31",5,11,"هولندا"],["BQ","599",7,7,"هولندا الكاريبية"],["HK","852",5,11,"هونغ كونغ الصينية (منطقة إدارية خاصة)"]];
const CC_BY = {}; CC.forEach(c => { CC_BY[c[0]] = c; });
let ccIso = (function(){ try { return localStorage.getItem('sp_cc') || 'EG'; } catch(e) { return 'EG'; } })();
if (!CC_BY[ccIso]) ccIso = 'EG';
function ccFlag(iso) { try { return iso.replace(/./g, ch => String.fromCodePoint(127397 + ch.charCodeAt(0))); } catch(e) { return ''; } }
function ccOf(iso) { return CC_BY[iso] || CC_BY['EG']; }
function ccPh(iso) { const c = ccOf(iso); return 'X'.repeat(c[2]); }
function checkSignupName(v) {
  const nm = String(v || '').trim();
  if (!nm) return 'اكتب اسمك الثلاثي';
  if (/[A-Za-z]/.test(nm)) return 'الاسم لازم يكون بالحروف العربية فقط، من غير حروف إنجليزية';
  if (/[0-9\u0660-\u0669]/.test(nm)) return 'الاسم من غير أرقام';
  if (nm.split(/\s+/).filter(Boolean).length < 3) return 'اكتب الاسم ثلاثي: ثلاث كلمات على الأقل';
  return '';
}
function parsePhone(raw) {
  const s0 = String(raw || '').trim();
  if (!s0) return { err: 'اكتب رقم هاتفك' };
  if (/[A-Za-z\u0621-\u064A]/.test(s0)) return { err: 'رقم الهاتف لازم يكون أرقام فقط، من غير حروف' };
  let digits = s0.replace(/[^0-9]/g, '');
  if (!digits) return { err: 'رقم الهاتف لازم يكون أرقام فقط، من غير حروف' };
  const intlIn = /^(\+|00)/.test(s0);
  let iso = ccIso;
  if (intlIn) {
    digits = digits.replace(/^00/, '');
    let best = null;
    CC.forEach(c => { if (digits.indexOf(c[1]) === 0 && (!best || c[1].length > best[1].length)) best = c; });
    if (!best) return { err: 'كود الدولة مش معروف، راجع الرقم' };
    iso = best[0]; digits = digits.slice(best[1].length);
  } else {
    const c0 = ccOf(iso);
    if (digits.length > c0[3] && digits.charAt(0) === '0') digits = digits.replace(/^0+/, '');
    else if (digits.length > c0[3] && digits.indexOf(c0[1]) === 0) digits = digits.slice(c0[1].length);
  }
  const c = ccOf(iso);
  if (!digits) return { err: 'اكتب رقم الموبايل' };
  if (digits.length < c[2] || digits.length > c[3]) return { err: 'رقم الهاتف لازم يكون ' + (c[2] === c[3] ? c[2] : c[2] + ' إلى ' + c[3]) + ' رقم في ' + c[4] + '، راجع الرقم' };
  return { iso: iso, dial: c[1], nat: digits, intl: '+' + c[1] + digits };
}
function normPhone(v) { const r = parsePhone(v); return r.err ? String(v || '').trim() : r.intl; }
function checkSignupPhone(v) { return parsePhone(v).err || ''; }
function checkSignupPw(v) {
  const pw = String(v || '');
  if (pw.length < 8) return 'كلمة المرور لازم تكون 8 أحرف على الأقل';
  if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) return 'كلمة المرور لازم تحتوي حروف وأرقام مع بعض';
  return '';
}
function ccMount() {
  const b = $('#ccbtn'), sh = $('#ccsheet'), q = $('#ccq'), list = $('#cclist'), inp = $('#phIn');
  if (!b || !sh) return;
  const hintText = 'اختار الدولة واكتب رقم الموبايل من غير كود الدولة.';
  const paint = (term) => {
    const t = String(term || '').trim().toLowerCase();
    const rows = CC.filter(c => !t || c[4].indexOf(t) > -1 || ('+' + c[1]).indexOf(t) === 0 || c[0].toLowerCase() === t);
    list.innerHTML = rows.slice(0, 60).map(c => `<button type="button" class="ccopt${c[0] === ccIso ? ' on' : ''}" data-iso="${c[0]}"><span class="ccflag">${ccFlag(c[0])}</span><span class="ccnm">${c[4]}</span><span class="ccdl">+${c[1]}</span></button>`).join('') || '<div class="ccnone">مفيش دولة بالاسم دا</div>';
  };
  const close = () => { sh.hidden = true; document.body.classList.remove('ccopen'); };
  b.onclick = () => { paint(''); q.value = ''; sh.hidden = false; document.body.classList.add('ccopen'); setTimeout(() => { try { q.focus(); } catch(e) {} }, 60); };
  $('#ccclose').onclick = close;
  sh.onclick = (e) => { if (e.target === sh) close(); };
  q.oninput = () => paint(q.value);
  list.onclick = (e) => {
    const t = e.target.closest ? e.target.closest('.ccopt') : null; if (!t) return;
    ccIso = t.getAttribute('data-iso'); try { localStorage.setItem('sp_cc', ccIso); } catch(e) {}
    const c = ccOf(ccIso);
    $('#ccflag').textContent = ccFlag(ccIso); $('#ccdial').textContent = '+' + c[1]; inp.placeholder = ccPh(ccIso);
    const hp = $('#hintPhone'); if (hp) { hp.className = 'hint'; hp.textContent = hintText; }
    close(); inp.focus();
  };
}
function viewAuth(mode = (location.hash === '#/signup' ? 'signup' : 'login')) {
  supportFab(true);
  $('#nav').hidden = true;
  app.innerHTML = `<div class="auth"><div class="hero"><img class="logo" src="logo.png" alt=""><h1>أهلاً بك في متجر بلس</h1><div class="sub">خدماتك الرقمية بأفضل الأسعار، وتتبع طلبك لحظة بلحظة</div>
  <div class="mq"><div class="tr"><div class="lc" style="--c:#e50914" title="Netflix"><span><img class="" src="brands/netflix.svg" alt=""></span></div><div class="lc" style="--c:#00a8e1" title="Prime"><span><img class="" src="brands/primevideo.svg" alt=""></span></div><div class="lc" style="--c:#00c389" title="Shahid"><span><img class="" src="brands/shahid.png" alt=""></span></div><div class="lc" style="--c:#7b61ff" title="Gemini"><span><img class="" src="brands/googlegemini.svg" alt=""></span></div><div class="lc" style="--c:#9fb0d8" title="CapCut"><span><img class="" src="brands/capcut.png" alt=""></span></div><div class="lc w" style="--c:#fff" title="Canva"><span><img class="fc" src="brands/c-canva.svg" alt=""></span></div><div class="lc w" style="--c:#fff" title="WE"><span><img class="fc" src="brands/c-we.svg" alt=""></span></div><div class="lc" style="--c:#e60000" title="Vodafone"><span><img class="" src="brands/vodafone.svg" alt=""></span></div><div class="lc w" style="--c:#fff" title="Orange"><span><img class="fc" src="brands/c-orange.svg" alt=""></span></div><div class="lc w" style="--c:#fff" title="Etisalat"><span><img class="fc" src="brands/c-etisalat.svg" alt=""></span></div><div class="lc" style="--c:#f2a900" title="PUBG"><span><img class="" src="brands/pubg.svg" alt=""></span></div><div class="lc" style="--c:#2f7bff" title="eFootball"><span><img class="" src="brands/konami.svg" alt=""></span></div><div class="lc" style="--c:#00d2ff" title="EA FC"><span><img class="" src="brands/ea.svg" alt=""></span></div><div class="lc" style="--c:#ff6a00" title="Free Fire"><span><img class="" src="brands/freefire.png" alt=""></span></div><div class="lc" style="--c:#8aa0b8" title="CoD M"><span><img class="" src="brands/codm.png" alt=""></span></div><div class="lc" style="--c:#e50914" title="Netflix"><span><img class="" src="brands/netflix.svg" alt=""></span></div><div class="lc" style="--c:#00a8e1" title="Prime"><span><img class="" src="brands/primevideo.svg" alt=""></span></div><div class="lc" style="--c:#00c389" title="Shahid"><span><img class="" src="brands/shahid.png" alt=""></span></div><div class="lc" style="--c:#7b61ff" title="Gemini"><span><img class="" src="brands/googlegemini.svg" alt=""></span></div><div class="lc" style="--c:#9fb0d8" title="CapCut"><span><img class="" src="brands/capcut.png" alt=""></span></div><div class="lc w" style="--c:#fff" title="Canva"><span><img class="fc" src="brands/c-canva.svg" alt=""></span></div><div class="lc w" style="--c:#fff" title="WE"><span><img class="fc" src="brands/c-we.svg" alt=""></span></div><div class="lc" style="--c:#e60000" title="Vodafone"><span><img class="" src="brands/vodafone.svg" alt=""></span></div><div class="lc w" style="--c:#fff" title="Orange"><span><img class="fc" src="brands/c-orange.svg" alt=""></span></div><div class="lc w" style="--c:#fff" title="Etisalat"><span><img class="fc" src="brands/c-etisalat.svg" alt=""></span></div><div class="lc" style="--c:#f2a900" title="PUBG"><span><img class="" src="brands/pubg.svg" alt=""></span></div><div class="lc" style="--c:#2f7bff" title="eFootball"><span><img class="" src="brands/konami.svg" alt=""></span></div><div class="lc" style="--c:#00d2ff" title="EA FC"><span><img class="" src="brands/ea.svg" alt=""></span></div><div class="lc" style="--c:#ff6a00" title="Free Fire"><span><img class="" src="brands/freefire.png" alt=""></span></div><div class="lc" style="--c:#8aa0b8" title="CoD M"><span><img class="" src="brands/codm.png" alt=""></span></div></div></div>
  <div class="chips"><span>${ic('bell', 16)} إشعارات فورية</span><span>${ic('check', 16)} تأكيد الدفع</span><span>${ic('clock', 16)} تنفيذ خلال 24 ساعة</span></div></div>
  <div class="tabs" style="margin-top:18px"><button class="${mode === 'login' ? 'on' : ''}" id="t1">تسجيل الدخول</button><button class="${mode === 'signup' ? 'on' : ''}" id="t2">حساب جديد</button></div>
  <form id="f">
  ${mode === 'signup' ? `<label class="lbl">رقم الهاتف</label><div class="ccrow"><button type="button" class="ccbtn" id="ccbtn"><span class="ccflag" id="ccflag">${ccFlag(ccIso)}</span><span class="ccdial" id="ccdial">+${ccOf(ccIso)[1]}</span><span class="cccar">▾</span></button><input class="in ltr" id="phIn" name="phone" required type="tel" inputmode="tel" placeholder="${ccPh(ccIso)}" autocomplete="tel"></div><div class="hint" id="hintPhone">اختار الدولة واكتب رقم الموبايل من غير كود الدولة.</div>
  <label class="lbl">الاسم الثلاثي</label><input class="in" name="name" required autocomplete="name" placeholder="مثال: محمد أحمد علي"><div class="hint" id="hintName">اكتب اسمك ثلاثي بالعربي: ثلاث كلمات على الأقل، من غير أرقام أو حروف إنجليزية.</div>` : ''}
  ${mode === 'login' ? '<label class="lbl">رقم الهاتف</label><input class="in ltr" name="email" required inputmode="numeric" autocomplete="username" placeholder="01XXXXXXXXX">' : ''}
  <label class="lbl">كلمة المرور</label><input class="in ltr" type="password" name="pw" required minlength="8" autocomplete="${mode === 'login' ? 'current-password' : 'new-password'}">${mode === 'signup' ? '<div class="hint" id="hintPw">كلمة المرور 8 أحرف على الأقل، وتحتوي حروف وأرقام مع بعض.</div>' : ''}
  <div style="height:16px"></div><button class="btn" type="submit">${mode === 'login' ? 'دخول' : 'إنشاء الحساب'}</button>
  ${mode === 'login' ? '<div style="height:12px"></div><button class="btn o s" type="button" id="forgot">نسيت كلمة المرور؟</button>' : ''}
  </form>
  <div class="ccsheet" id="ccsheet" hidden><div class="ccpanel"><div class="cchead"><b>اختار الدولة</b><button type="button" class="ccx" id="ccclose">✕</button></div><input class="in" id="ccq" placeholder="ابحث بالاسم أو بكود الدولة"><div class="cclist" id="cclist"></div></div></div></div>`;
  $('#t1').onclick = () => viewAuth('login'); $('#t2').onclick = () => viewAuth('signup');
  ccMount();
  const f = $('#f');
  f.onsubmit = async (e) => {
    e.preventDefault(); try { if (!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform()) && 'Notification' in window && Notification.permission === 'default' && !(isIOS && !isStandalone)) await Notification.requestPermission(); } catch (e2) {} const d = Object.fromEntries(new FormData(f)); const b = f.querySelector('button[type=submit]'); b.disabled = true;
    if (mode === 'login') {
      const id = d.email.trim(); let error = null;
      {
        try {
          const r = await fetch(SUPABASE_URL + '/functions/v1/phone-login', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY }, body: JSON.stringify({ phone: id, phone_intl: (parsePhone(id).intl || ''), password: d.pw }) });
          const j = await r.json();
          if (r.status === 429) { const s = Number(j.retry_after || 120); toast('محاولات دخول كتير، جرّب تاني بعد ' + (s >= 60 ? Math.ceil(s / 60) + ' دقيقة' : s + ' ثانية'), true); b.disabled = false; return; }
          if (!r.ok || !j.access_token) error = true; else ({ error } = await SB.auth.setSession({ access_token: j.access_token, refresh_token: j.refresh_token }));
        } catch (e3) { error = true; }
      }
      if (error) { toast('رقم الهاتف أو كلمة المرور غير صحيحة', true); b.disabled = false; return; }
    } else {
      const ph = parsePhone(d.phone);
      const nErr = checkSignupName(d.name), pErr = checkSignupPw(d.pw);
      const setHint = (id, msg) => { const el = $(id); if (el) { el.className = msg ? 'hint bad' : 'hint'; if (msg) el.textContent = msg; } };
      setHint('#hintName', nErr); setHint('#hintPw', pErr); setHint('#hintPhone', ph.err);
      const firstErr = ph.err || nErr || pErr;
      if (firstErr) { toast(firstErr, true); b.disabled = false; return; }
      const { data, error } = await SB.auth.signUp({ email: 'scary01099283934+p' + ph.intl.replace(/\D/g, '') + '@gmail.com', password: d.pw, options: { data: { full_name: d.name.trim(), phone: ph.intl, phone_country: ph.iso, phone_local: ph.nat } } });
      if (error) { if (/already|registered|Database error/i.test(error.message)) { viewAuth('login'); const ef = $('#f') && $('#f').querySelector('[name=email]'); if (ef) ef.value = (d.phone || '').trim(); toast('رقم الهاتف مسجل من قبل، اكتب كلمة المرور وسجّل الدخول'); return; } toast('تعذر إنشاء الحساب: ' + error.message, true); b.disabled = false; return; }
      if (!data.session) { app.innerHTML = '<div class="auth"><h1>تحقق من بريدك</h1><div class="sub">أرسلنا رابط تأكيد إلى بريدك الإلكتروني. افتحه ثم سجّل الدخول.</div></div>'; return; }
    }
    await boot();
  };
  const fg = $('#forgot');
  if (fg) fg.onclick = () => { window.open('https://wa.me/201064774759?text=' + encodeURIComponent('مرحبًا، نسيت كلمة المرور وأريد استعادتها. رقم هاتفي المسجل: ' + f.email.value.trim()), '_blank'); toast('تواصل مع خدمة العملاء لاستعادة كلمة المرور'); };
}
function viewRecovery() {
  $('#nav').hidden = true;
  app.innerHTML = `<div class="auth"><img class="logo" src="logo.png" alt=""><h1>كلمة مرور جديدة</h1><form id="f"><label class="lbl">كلمة المرور الجديدة</label><input class="in ltr" type="password" name="pw" minlength="8" required><div style="height:16px"></div><button class="btn">حفظ</button></form></div>`;
  $('#f').onsubmit = async (e) => { e.preventDefault(); const { error } = await SB.auth.updateUser({ password: e.target.pw.value }); if (error) return toast(error.message, true); toast('تم تغيير كلمة المرور'); location.hash = '#/'; await boot(); };
}

// ---------- views ----------
function showUpdateNotice() { return;
  const nb = Number(SETTINGS.update_build || 0), cur = Number(window.APP_BUILD || 0);
  if (!cur || !nb || nb <= cur || document.getElementById('upd')) return;
  if (window.__updDismissed === nb) return;
  const d = document.createElement('div'); d.id = 'upd'; d.style.cssText = 'position:fixed;inset:0;background:rgba(2,6,20,.82);z-index:9999;display:flex;align-items:center;justify-content:center;padding:22px';
  d.innerHTML = `<div class="card" style="max-width:380px;width:100%;text-align:center;padding:24px 18px;border:1px solid #38d9ff"><div style="font-size:42px">🚀</div><h1 style="margin:8px 0">${esc(SETTINGS.update_title || 'يتوفر تحديث جديد')}</h1><div class="sub" style="font-size:14px;margin:10px 0 18px;white-space:pre-line">${esc(SETTINGS.update_text || 'نزّل أحدث نسخة من التطبيق للاستفادة من أحدث المزايا.')}</div><button class="btn" id="updgo">تحديث الآن</button><button class="btn o" id="updlt" style="margin-top:8px">لاحقًا</button></div>`;
  document.body.appendChild(d);
  $('#updlt').onclick = () => { window.__updDismissed = nb; d.remove(); };
  $('#updgo').onclick = () => { const u = SETTINGS.update_url; if (u && /^https?:\/\//.test(u)) window.open(u, '_system'); };
}
async function viewHomeApp() {
  navBar('home'); showUpdateNotice();
  
  const offers = PKGS.filter((p) => p.old_price && Number(p.old_price) > Number(p.price));
  const latest = SERVICES.slice(0, 8);
  const most = [...SERVICES].sort((a, b) => (b.sold_count || 0) - (a.sold_count || 0)).slice(0, 6);
  app.innerHTML = `<div class="stk">${logoTop()}
  <h1>${ME ? 'أهلاً بك، ' + esc(ME.full_name) : 'متجر بلس'}</h1><div class="sub">اختر الخدمة اللي تناسبك واطلبها في دقايق</div>
  <div class="search">${ic('search', 20)}<input id="q" placeholder="ابحث عن خدمة..."></div></div>
  <div id="res"></div>
  <div class="sec"><b>أقسام الخدمات</b></div>
  <div class="cats">${CATS.map((c) => `<a class="cat" href="#/cat/${c.id}"><i>${c.image ? `<img src="${esc(c.image)}" alt="" style="width:58px;height:58px;object-fit:cover;border-radius:14px">` : catArt(c.id)}</i>${esc(c.name_ar)}</a>`).join('')}</div>
  <div class="sec"><b>العروض والخصومات المميزة</b></div>
  ${offers.length ? `<div class="hs">${offers.map((p) => { const s = SERVICES.find((x) => x.id === p.service_id); if (!s) return ''; const pc = Math.round((1 - p.price / p.old_price) * 100); return `<a class="offer" href="#/service/${s.id}"><small>خصم ${num(pc + '%')}</small><h3>${esc(s.name_ar)} – ${esc(p.name_ar)}</h3><div class="pr">${money(p.price)}<s>${money(p.old_price)}</s></div></a>`; }).join('')}</div>` : '<div class="empty">لا توجد عروض حاليًا</div>'}
  <div class="sec"><b>أحدث الخدمات المضافة</b></div><div class="hs">${latest.map(svcCard).join('')}</div>
  <div class="sec"><b>الخدمات الأكثر طلبًا</b></div><div class="grid2">${most.map(svcCard).join('')}</div>`;
  $('#q').oninput = (e) => {
    const t = e.target.value.trim().toLowerCase(); const r = $('#res');
    if (!t) { r.innerHTML = ''; return; }
    const m = SERVICES.filter((s) => (s.name_ar + ' ' + s.name_en).toLowerCase().includes(t));
    r.innerHTML = m.length ? `<div class="grid2">${m.map(svcCard).join('')}</div>` : '<div class="empty">لا توجد نتائج</div>';
  };
}


const setMeta = (t, d) => {
  try {
    if (t) document.title = t;
    if (d) {
      let m = document.querySelector('meta[name="description"]');
      if (!m) { m = document.createElement('meta'); m.setAttribute('name','description'); document.head.appendChild(m); }
      m.setAttribute('content', d);
    }
  } catch (e) {}
};
const sha256Hex = async (file) => {
  try {
    const buf = await file.arrayBuffer();
    const d = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(d)).map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch (e) { return null; }
};
const execHours = () => num(SETTINGS.execution_hours || 24);
const trustStrip = () => `<section class="trust"><div class="trust-in">
  <div class="trust-it">${ic('copy', 20)}<b>تحويل فودافون كاش</b><span>الدفع بتحويل على المحفظة، وترفع صورة الإيصال</span></div>
  <div class="trust-it">${ic('clock', 20)}<b>تنفيذ خلال ${execHours()} ساعة</b><span>بيبدأ بعد تأكيد الدفع</span></div>
  <div class="trust-it">${ic('check', 20)}<b>خطوات التفعيل</b><span>تختار الباقة، تسجّل مرة واحدة، ترفع الإيصال، وتتابع الطلب</span></div>
  <div class="trust-it">${ic('user', 20)}<b>خصوصيتك محفوظة</b><span><a href="privacy.html">سياسة الخصوصية</a></span></div>
</div></section>`;
const WA_CHANNEL = 'https://whatsapp.com/channel/0029VbFCRAcGufIto4tiC33L';
const channelBanner = () => bannerHTML(1, SETTINGS) + bannerHTML(2, SETTINGS);
document.addEventListener('click', (e) => {
  const x = e.target && e.target.closest ? e.target.closest('[data-chx]') : null;
  if (!x) return;
  const b = x.closest('.chban'); if (b) b.remove();
});
const waChannelCard = () => `<section class="sect2"><a class="wach" href="${WA_CHANNEL}" target="_blank" rel="noopener">
  <span class="wach-ic">${WA_ICO}</span>
  <span class="wach-tx"><b>قناة واتساب متجر بلس</b><small>العروض وأكواد الخصم والإعلانات أول بأول</small></span>
  <span class="wach-go">اشترك</span></a></section>`;
const svcBadge = (s) => (s.featured ? 'الأكثر طلبًا' : 'متاح');
const STORE_WA = () => waLink();
function storeHeader() {
  return `<header><a href="#/"><img src="logo.png" alt="متجر بلس"></a>${ME ? `<span class="hb"><a class="btn o" href="#/orders">طلباتي<i class="obadge" hidden></i></a><a class="btn o" href="#/tickets">الشكاوى<i class="tdot" hidden></i></a><a class="btn" href="#/account">حسابي</a></span>` : `<a class="btn" href="javascript:goAuth(null,'login')">تسجيل الدخول</a>`}</header>`;
}
const DEF_STEPS = ['اختار الاشتراك والباقة', 'سجّل دخولك مرة واحدة عند أول طلب', 'حوّل المبلغ وارفع صورة الإيصال', 'تابع الطلب لحد ما يتفعّل'];
async function viewHome(catId) {
  setMeta('متجر بلس | اشتراكات رقمية في مصر', 'تصفح أقسام متجر بلس: اشتراكات شاهد VIP وجيميناي برو وكانفا وكاب كات وبرايم فيديو وباقات الإنترنت بأسعار واضحة، وادفع عبر فودافون كاش.');
  const _st = String(SETTINGS.site_steps || '').split('\n').map((x) => x.trim()).filter(Boolean); const STEPS = _st.length ? _st : DEF_STEPS;
  navBar('home'); showUpdateNotice();
  const cur = catId ? +catId : 0;
  if (cur) return viewCatPage(cur);
  const OFFERS = PKGS.filter((p) => p.old_price && Number(p.old_price) > Number(p.price)).map((p) => ({ p, s: SERVICES.find((x) => x.id === p.service_id) })).filter((o) => o.s);
  const catCount = (id) => SERVICES.filter((s) => s.category_id === id && PKGS.some((p) => p.service_id === s.id)).length;
  const tile = (c) => `<a class="ctile" href="#/cat/${c.id}"><span class="ctile-ic">${c.image ? `<img src="${esc(c.image)}" alt="">` : catArt(c.id)}</span><span class="ctile-tx"><b>${esc(c.name_ar)}</b><small>${num(catCount(c.id))} خدمة</small></span><span class="ctile-ar">${ic('back', 18)}</span></a>`;
  app.innerHTML = `<div class="page">
  ${channelBanner()}
  <header class="hdr2">
    <a class="hdr2-logo" href="#/"><img src="logo.png" alt="متجر بلس"></a>
    <div class="hdr2-search"><input id="q" placeholder="ابحث عن خدمة أو اشتراك…" autocomplete="off"><span>${ic('search', 18)}</span></div>
    <div class="hdr2-act"><a class="btn2 ghost hdr-ic hdr-orders" href="#/orders" aria-label="طلباتي" title="طلباتي">${ic('orders', 18)}<span class="hdr-lbl">طلباتي</span><i class="obadge" hidden></i></a>${ME ? `<a class="btn2 ghost hdr-ic hdr-tickets" href="#/tickets" aria-label="الشكاوى" title="الشكاوى">${ic('support', 18)}<span class="hdr-lbl">الشكاوى</span><i class="tdot" hidden></i></a><a class="btn2 ghost hdr-ic" href="#/account" aria-label="حسابي" title="حسابي">${ic('user', 18)}<span class="hdr-lbl">حسابي</span></a>` : `<a class="btn2" href="javascript:goAuth(null,'login')">تسجيل الدخول</a>`}</div>
  </header>
  <section class="hero2">
    <div class="hero2-in">
      <span class="pill">اشتراكات رقمية أصلية · تسليم سريع</span>
      <h1>${esc(SETTINGS.site_hero_title || 'متجر بلس: اشتراكات رقمية بأسعار واضحة')}</h1>
      <p>${esc(SETTINGS.site_hero_text || 'تصفح الأقسام، اختار الخدمة والباقة، وادفع عبر فودافون كاش. تابع طلبك خطوة بخطوة من المتصفح.')}</p>
      <div class="hero2-tr"><span>${ic('check', 15)} أسعار واضحة</span><span>${ic('check', 15)} تفعيل سريع</span><span>${ic('check', 15)} متابعة الطلب</span></div>
    </div>
    <div class="hero2-art glow"><img src="logo.png" alt="متجر بلس"></div>
  </section>
  <div id="qres" class="qres" hidden></div>
  <section class="sect2">
    <div class="sect2-h"><div><h2>تسوّق حسب القسم</h2><p class="muted">اختار القسم اللي يناسبك وهتلاقي كل الخدمات والأسعار جواه</p></div><span class="muted">${num(CATS.filter((c) => catCount(c.id) > 0).length)} أقسام</span></div>
    <div class="catgrid">${CATS.filter((c) => catCount(c.id) > 0).map(tile).join('') || '<div class="empty">لا توجد أقسام</div>'}</div>
  </section>
  ${OFFERS.length ? `<section class="sect2"><div class="sect2-h"><div><h2>العروض المميزة</h2><p class="muted">خصومات على خدمات مختارة</p></div><span class="muted">${num(OFFERS.length)} عرض</span></div><div class="offgrid">${OFFERS.map((o) => { const pc = Math.round((1 - Number(o.p.price) / Number(o.p.old_price)) * 100); return `<a class="offer2" href="#/service/${o.s.id}"><span class="offer2-d">خصم ${num(pc)}%</span><b>${esc(o.s.name_ar)}</b><small>${esc(o.p.name_ar)}</small><span class="offer2-pr">${money(o.p.price)}<s>${money(o.p.old_price)}</s></span></a>`; }).join('')}</div></section>` : ''}
  <section class="sect2">
    <div class="sect2-h"><div><h2>كل الخدمات</h2><p class="muted">اسحب لليسار أو اليمين للوصول لأي خدمة</p></div><span class="muted">${num(SERVICES.length)} خدمة</span></div>
    <div class="hsrow">${SERVICES.map(svcCard).join('')}</div>
  </section>
  <section class="sect2">
    <div class="sect2-h"><div><h2>إزاي تطلب؟</h2><p class="muted">أربع خطوات بسيطة وطلبك بيوصل</p></div></div>
    <div class="steps2">${STEPS.map((t, i) => `<div class="step2"><b>${num(i + 1)}</b><span>${esc(t)}</span></div>`).join('')}</div>
  </section>
  ${trustStrip()}
  ${waChannelCard()}
  <footer class="ftr2"><img src="logo.png" alt="متجر بلس"><div class="ftr2-l"><a href="${WA_CHANNEL}" target="_blank" rel="noopener">قناة واتساب</a><a href="privacy.html">سياسة الخصوصية</a></div><small>© متجر بلس</small></footer>
  </div>`;
  const qf = $('#q');
  const goSearch = () => { qf.blur(); const bx = $('#qres'); if (bx && !bx.hidden) setTimeout(() => bx.scrollIntoView({ block: 'start', behavior: 'smooth' }), 140); };
  qf.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); goSearch(); } };
  const qsIco = qf.parentElement && qf.parentElement.querySelector('span'); if (qsIco) { qsIco.style.cursor = 'pointer'; qsIco.onclick = goSearch; }
  qf.oninput = (e) => {
    const t = e.target.value.trim().toLowerCase(); const box = $('#qres');
    if (!t) { box.hidden = true; box.innerHTML = ''; return; }
    const m = SERVICES.filter((s) => ((s.name_ar || '') + ' ' + (s.name_en || '')).toLowerCase().includes(t)).filter((s) => PKGS.some((p) => p.service_id === s.id));
    box.hidden = false;
    box.innerHTML = `<div class="sect2-h"><h2>نتائج البحث</h2><span class="muted">${num(m.length)} نتيجة</span></div><div class="svcgrid">${m.map(svcCard).join('') || '<div class="empty">لا توجد نتائج</div>'}</div>`;

  };
}
function viewCatPage(id) {
  const c = CATS.find((x) => x.id == id); if (!c) return (location.hash = '#/');
  setMeta(c.name_ar + ' | متجر بلس', (c.name_ar + ' - أسعار وخدمات قسم ' + c.name_ar + ' في متجر بلس، الدفع عبر فودافون كاش والتسليم بعد تأكيد الدفع.').slice(0, 158));
  const l = SERVICES.filter((s) => s.category_id == id && PKGS.some((p) => p.service_id === s.id));
  app.innerHTML = `<div class="page">
  ${channelBanner()}
  <header class="hdr2">
    <a class="hdr2-logo" href="#/"><img src="logo.png" alt="متجر بلس"></a>
    <div class="hdr2-search"><input id="hq" placeholder="ابحث عن خدمة…" autocomplete="off"><span>${ic('search', 18)}</span></div>
    <div class="hdr2-act"><a class="btn2 ghost hdr-ic hdr-orders" href="#/orders" aria-label="طلباتي" title="طلباتي">${ic('orders', 18)}<span class="hdr-lbl">طلباتي</span><i class="obadge" hidden></i></a>${ME ? `<a class="btn2 ghost hdr-ic hdr-tickets" href="#/tickets" aria-label="الشكاوى" title="الشكاوى">${ic('support', 18)}<span class="hdr-lbl">الشكاوى</span><i class="tdot" hidden></i></a><a class="btn2 ghost hdr-ic" href="#/account" aria-label="حسابي" title="حسابي">${ic('user', 18)}<span class="hdr-lbl">حسابي</span></a>` : `<a class="btn2" href="javascript:goAuth(null,'login')">تسجيل الدخول</a>`}</div>
  </header>
  <div class="crumb"><a href="#/">الرئيسية</a><span>${ic('back', 14)}</span><b>${esc(c.name_ar)}</b></div>
  <section class="sect2">
    <div class="sect2-h"><div><h2>${esc(c.name_ar)}</h2><p class="muted">${esc(c.name_en || '')}</p></div><span class="muted">${num(l.length)} خدمة</span></div>
    <div class="svcgrid">${l.map(svcCard).join('') || '<div class="empty">لا توجد خدمات في هذا القسم حاليًا</div>'}</div>
  </section>
  <section class="sect2"><a class="back2" href="#/">${ic('back', 16)} رجوع لكل الأقسام</a></section>
  ${trustStrip()}
  <footer class="ftr2"><img src="logo.png" alt="متجر بلس"><div class="ftr2-l"><a href="${WA_CHANNEL}" target="_blank" rel="noopener">قناة واتساب</a><a href="privacy.html">سياسة الخصوصية</a></div><small>© متجر بلس</small></footer>
  </div>`;
  const hq2 = $('#hq'); if (hq2) hq2.oninput = (ev) => { const t = ev.target.value.trim().toLowerCase(); if (t.length < 2) return; const m = SERVICES.find((x) => ((x.name_ar || '') + ' ' + (x.name_en || '')).toLowerCase().includes(t)); if (m) location.hash = '#/service/' + m.id; };
}
function viewCat(id) {
  return viewHome(id);
}
function viewCatOld(id) {
  navBar('home'); const c = CATS.find((x) => x.id == id); const l = SERVICES.filter((s) => s.category_id == id);
  app.innerHTML = `<div class="hd"><a class="ib" href="#/">${ic('back')}</a><h1>${esc(c ? c.name_ar : 'القسم')}</h1></div>${l.length ? `<div class="grid2">${l.map(svcCard).join('')}</div>` : '<div class="empty">لا توجد خدمات في هذا القسم حاليًا</div>'}`;
}
let SEL = null;
function viewService(id) {
  navBar('home'); const s = SERVICES.find((x) => x.id == id); if (!s) return (location.hash = '#/');
  setMeta(s.name_ar + ' | متجر بلس', String(s.description_ar || s.name_ar).slice(0, 158));
  const pk = PKGS.filter((p) => p.service_id === s.id); if (!SEL || SEL.sid !== s.id) SEL = { sid: s.id, pid: pk[0]?.id, qty: 1, vid: 1 };
  const c = CATS.find((x) => x.id === s.category_id) || {};
  const cur = pk.find((p) => p.id === SEL.pid) || pk[0] || null;
  app.innerHTML = `<div class="page">
  ${channelBanner()}
  <header class="hdr2">
    <a class="hdr2-logo" href="#/"><img src="logo.png" alt="متجر بلس"></a>
    <div class="hdr2-search"><input id="hq" placeholder="ابحث عن خدمة…" autocomplete="off"><span>${ic('search', 18)}</span></div>
    <div class="hdr2-act"><a class="btn2 ghost hdr-ic hdr-orders" href="#/orders" aria-label="طلباتي" title="طلباتي">${ic('orders', 18)}<span class="hdr-lbl">طلباتي</span><i class="obadge" hidden></i></a>${ME ? `<a class="btn2 ghost hdr-ic hdr-tickets" href="#/tickets" aria-label="الشكاوى" title="الشكاوى">${ic('support', 18)}<span class="hdr-lbl">الشكاوى</span><i class="tdot" hidden></i></a><a class="btn2 ghost hdr-ic" href="#/account" aria-label="حسابي" title="حسابي">${ic('user', 18)}<span class="hdr-lbl">حسابي</span></a>` : `<a class="btn2" href="javascript:goAuth(null,'login')">تسجيل الدخول</a>`}</div>
  </header>
  <div class="crumb"><a href="#/">الرئيسية</a><span>${ic('back', 14)}</span>${c.id ? `<a href="#/cat/${c.id}">${esc(c.name_ar)}</a><span>${ic('back', 14)}</span>` : ''}<b>${esc(s.name_ar)}</b></div>
  <div class="svcpage">
    <div class="svcpage-media"><img src="${esc(s.image || 'logo.png')}" alt="${esc(s.name_ar)}"><span class="svc2-badge ${s.featured ? 'hot' : ''}">${svcBadge(s)}</span></div>
    <div class="svcpage-side">
      <div class="svcpage-head"><span class="pill">${esc(c.name_ar || 'خدمة')}</span><h1>${esc(s.name_ar)}</h1><div class="sub ltr">${esc(s.name_en || '')}</div></div>

      <div class="card2"><div class="card2-t">تفاصيل الخدمة</div><p class="muted">${esc(s.description_ar || '')}</p></div>

      ${(s.fields || []).length ? `<div class="card2"><div class="card2-t">هتحتاج تجهّز إيه؟</div><ul class="terms">${(s.fields || []).map((f) => `<li>${esc(f.label_ar)}${f.required ? '' : ' <span class="sub">(اختياري)</span>'}</li>`).join('')}</ul><div class="sub">هتكتبها في خطوة تأكيد الطلب.</div></div>` : ''}

      <div class="card2"><div class="card2-t">اختيار الباقة</div>
        <div id="pks">${pk.map((p) => `<div class="pk ${SEL.pid === p.id ? 'sel' : ''}" data-id="${p.id}"><span>${esc(p.name_ar)}</span><span class="pk-p">${p.old_price ? `<s>${money(p.old_price)}</s>` : ''}${money(p.price)}${p.pricing === 'per_minute' ? '<i class="pk-u">/ دقيقة</i>' : ''}${p.pricing === 'quote' ? '<i class="pk-u">سعر مبدئي</i>' : ''}</span></div>`).join('') || '<div class="empty">لا توجد باقات متاحة حاليًا</div>'}</div>
      </div>

      <div class="card2" id="qbox" hidden><div class="card2-t">مدة الفيديو المطلوب تعديله (بالدقائق)</div>
        <input class="in ltr" id="qlen" type="number" inputmode="numeric" min="1" max="600" placeholder="مثال: 30">
        <div class="sub">اكتب مدة الفيديو بالدقائق. السعر المبدئي بتدفعه دلوقتي، والسعر النهائي بنبلغك بيه خلال 24 ساعة بعد معرفة المدة.</div>
      </div>
      <div class="card2" id="vidbox" hidden><div class="card2-t">عدد الفيديوهات</div>
        <div class="stepper"><button type="button" id="vmin" aria-label="تقليل عدد الفيديوهات">−</button><b id="vval">1</b><button type="button" id="vmax" aria-label="زيادة عدد الفيديوهات">+</button></div>
      </div>
      <div class="card2" id="minbox"><div class="card2-t" id="mtitle">الكمية</div>
        <div class="stepper"><button type="button" id="mmin" aria-label="تقليل الكمية">−</button><b id="mval">1</b><button type="button" id="mmax" aria-label="زيادة الكمية">+</button></div>
        <div class="sub" id="mhint"></div>
      </div>

      <div class="card2 summary"><div class="card2-t">ملخص الطلب</div>
        <div class="kv"><span>الخدمة</span><span>${esc(s.name_ar)}</span></div>
        <div class="kv"><span>الباقة</span><span id="sm-pk">${esc(cur ? cur.name_ar : '—')}</span></div>
        <div class="kv"><span>طريقة الدفع</span><span>فودافون كاش</span></div>
        <div class="kv"><span>مدة التنفيذ</span><span>خلال ${execHours()} ساعة من تأكيد الدفع</span></div>
        <div class="kv total"><span>الإجمالي</span><span id="sm-pr">${cur ? money(cur.price) : '—'}</span></div>
      </div>

      <button class="btn" id="go">اطلب الخدمة</button>
      <div class="card2"><div class="card2-t">الشروط</div><ul class="terms">
        <li>التنفيذ يبدأ بعد تأكيد الدفع، والمدة المتوقعة ${execHours()} ساعة.</li>
        <li>الدفع بتحويل فودافون كاش ثم رفع صورة الإيصال مع رقم العملية.</li>
        <li>لازم تسجّل دخول مرة واحدة قبل إنشاء الطلب، وتقدر تتابع حالته من "طلباتي".</li>
        <li>بيانات التفعيل المطلوبة بتظهر في خطوة تأكيد الطلب.</li>
        <li>تفاصيل الخصوصية في <a href="privacy.html">سياسة الخصوصية</a>.</li>
      </ul></div>
    </div>
  </div>
  ${trustStrip()}
  <footer class="ftr2"><img src="logo.png" alt="متجر بلس"><div class="ftr2-l"><a href="${WA_CHANNEL}" target="_blank" rel="noopener">قناة واتساب</a><a href="privacy.html">سياسة الخصوصية</a></div><small>© متجر بلس</small></footer>
  </div>`;
  const selPk = () => pk.find((x) => x.id === SEL.pid) || pk[0] || null;
  const qtyMax = () => { const p = selPk(); return p && (p.pricing === 'per_minute' || p.pricing === 'quote') ? 600 : 99; };
  const qtyOf = () => Math.max(1, Math.min(qtyMax(), SEL.qty || 1));
  const vidOf = () => Math.max(1, Math.min(600, SEL.vid || 1));
  const isVideo = (p) => !!(p && p.pricing === 'per_minute');
  const isQuote = (p) => !!(p && p.pricing === 'quote');
  const syncSum = () => {
    const p = selPk(), q = qtyOf(), v = isVideo(p) ? vidOf() : 1;
    const a = $('#sm-pk'), b2 = $('#sm-pr'), mv = $('#mval'), mh = $('#mhint'), mt = $('#mtitle'), vb = $('#vidbox'), vv = $('#vval');
    const qb = $('#qbox'), mbx = $('#minbox');
    if (a) a.textContent = p ? p.name_ar : '—';
    if (b2) b2.innerHTML = p ? (isQuote(p) ? `سعر مبدئي ${money(p.price)}` : money(Number(p.price) * q * v)) : '—';
    if (mv) mv.textContent = String(q);
    if (vv) vv.textContent = String(v);
    if (vb) vb.hidden = !isVideo(p);
    if (mbx) mbx.hidden = isQuote(p);
    if (qb) qb.hidden = !isQuote(p);
    if (mt) mt.textContent = isVideo(p) ? 'عدد الدقائق' : 'الكمية';
    if (mh) mh.textContent = !p ? '' : isQuote(p) ? 'سعر مبدئي، والسعر النهائي يُحدَّد بعد معرفة مدة الفيديو وإبلاغك خلال 24 ساعة.' : isVideo(p) ? `${money(p.price)} × ${q} دقيقة × ${v} فيديو = ${money(Number(p.price) * q * v)}` : `${money(p.price)} × ${q} = ${money(Number(p.price) * q)}`;
  };
  syncSum();
  $$('#pks .pk').forEach((e) => (e.onclick = () => { SEL.pid = +e.dataset.id; $$('#pks .pk').forEach((x) => x.classList.toggle('sel', x === e)); syncSum(); }));
  const mmin = $('#mmin'), mmax = $('#mmax'), vmin = $('#vmin'), vmax = $('#vmax');
  if (mmin) mmin.onclick = () => { SEL.qty = Math.max(1, qtyOf() - 1); syncSum(); };
  if (mmax) mmax.onclick = () => { SEL.qty = Math.min(qtyMax(), qtyOf() + 1); syncSum(); };
  if (vmin) vmin.onclick = () => { SEL.vid = Math.max(1, vidOf() - 1); syncSum(); };
  if (vmax) vmax.onclick = () => { SEL.vid = Math.min(600, vidOf() + 1); syncSum(); };
  const go = $('#go'); if (go) go.onclick = () => { const p0 = selPk(); const vv = isVideo(p0) ? vidOf() : 1; let q0 = qtyOf(); if (isQuote(p0)) { const raw = parseInt(($('#qlen') || {}).value, 10); if (!raw || raw < 1) return toast('اكتب مدة الفيديو بالدقائق أولًا', true); q0 = Math.min(600, raw); } const h = `#/order/${s.id}/${SEL.pid}/${q0}/${vv}`; if (!ME) return goAuth(h, 'login'); location.hash = h; };
  const hq = $('#hq'); if (hq) hq.oninput = (ev) => { const t = ev.target.value.trim().toLowerCase(); if (t.length < 2) return; const m = SERVICES.find((x) => ((x.name_ar || '') + ' ' + (x.name_en || '')).toLowerCase().includes(t)); if (m) location.hash = '#/service/' + m.id; };
}
function viewOrderForm(sid, pid, qty, vids) {
  navBar('home'); const s = SERVICES.find((x) => x.id == sid), p = PKGS.find((x) => x.id == pid); if (!s || !p) return (location.hash = '#/');
  const QMAX = (p.pricing === 'per_minute' || p.pricing === 'quote') ? 600 : 99;
  const QTY = Math.max(1, Math.min(QMAX, parseInt(qty || '1', 10) || 1));
  const VID = p.pricing === 'per_minute' ? Math.max(1, Math.min(600, parseInt(vids || '1', 10) || 1)) : 1;
  const QUOTE = p.pricing === 'quote';
  const UNIT = Number(p.price), BASE = QUOTE ? UNIT : UNIT * QTY * VID;
  const UWORD = p.pricing === 'per_minute' ? 'دقيقة' : 'قطعة';
  const fields = s.fields || [];
  app.innerHTML = `<div class="hd"><a class="ib" href="javascript:goBack()">${ic('back')}</a><h1>مراجعة الطلب</h1></div>
  <form id="f"><div class="card"><div class="kv"><span>الاسم الثلاثي</span><span>${esc(ME.full_name)}</span></div><div class="kv"><span>رقم الهاتف</span><span>${num(ME.phone)}</span></div><div class="kv"><span>الخدمة</span><span>${esc(s.name_ar)}</span></div><div class="kv"><span>الباقة</span><span>${esc(p.name_ar)}</span></div><div class="kv"><span>${QUOTE ? 'مدة الفيديو' : p.pricing === 'per_minute' ? 'عدد الفيديوهات' : 'الكمية'}</span><span>${QUOTE ? `${QTY} دقيقة` : p.pricing === 'per_minute' ? `${VID} فيديو` : `${QTY} ${UWORD}`}</span></div>${p.pricing === 'per_minute' ? `<div class="kv"><span>عدد الدقائق لكل فيديو</span><span>${QTY} دقيقة</span></div>` : ''}</div>
  <div class="card"><b style="font-size:14px">بيانات الطلب</b>${fields.map((f) => `<label class="lbl">${esc(f.label_ar)}</label><input class="in ${f.type === 'text' ? '' : 'ltr'}" name="${esc(f.key)}" type="${f.type === 'email' ? 'email' : f.type === 'tel' ? 'tel' : 'text'}" ${f.required ? 'required' : ''}>`).join('') || '<div class="sub">لا توجد بيانات مطلوبة</div>'}</div>
  ${QUOTE ? '<div class="card"><b style="font-size:14px">سعر مبدئي</b><div class="sub" style="margin-top:6px">السعر المبدئي ' + money(UNIT) + '. حوّل المبلغ المبدئي وارفع الإيصال، وبعد ما نعرف مدة الفيديو نبلغك بالسعر النهائي خلال 24 ساعة، ولو فيه فرق تدفعه وقتها.</div></div>' : `<div class="card"><b style="font-size:14px">كود الخصم</b><div class="sw" style="margin-top:8px"><input class="in ltr" id="promo" placeholder="PROMO" autocapitalize="characters" autocomplete="off" style="text-transform:uppercase"><button type="button" class="btn s o" id="pa">تطبيق</button></div><div id="pm" class="sub" style="margin-top:6px"></div></div>`}
  <div class="card" id="pc"></div>
  <div class="sub" style="margin-bottom:10px">سيظهر رقم الطلب بعد الإنشاء.</div><button class="btn" id="b">إنشاء الطلب والانتقال للدفع</button></form>`;
  let PR = null, TYPED = '';
  const PERR = { invalid: 'كود الخصم غير صحيح', expired: 'كود الخصم منتهي', exhausted: 'تم استنفاد هذا الكود', user_limit: 'استخدمت هذا الكود من قبل', min_total: 'الباقة أقل من الحد الأدنى للكود', package_unavailable: 'الباقة غير متاحة', service_not_eligible: 'هذا الكود لا ينطبق على هذه الخدمة' };
  const drawPrice = () => { if (QUOTE) { $('#pc').innerHTML = `<div class="kv"><span>مدة الفيديو</span><span>${QTY} دقيقة</span></div><div class="kv"><span>سعر مبدئي</span><span style="color:#38d9ff;font-weight:700">${money(UNIT)}</span></div><div class="kv"><span>السعر النهائي</span><span>بعد معرفة مدة الفيديو، وإبلاغك خلال 24 ساعة</span></div><div class="kv"><span>طريقة الدفع</span><span>Vodafone Cash بعد تحديد السعر</span></div>`; return; } const d = PR ? Number(PR.discount) : 0, old = Number(p.old_price || 0) * QTY * VID; $('#pc').innerHTML = `${p.old_price ? `<div class="kv"><span>السعر الأصلي</span><span>${money(old)}</span></div><div class="kv"><span>قيمة الخصم</span><span>- ${money(old - BASE)}</span></div>` : ''}${QTY > 1 || VID > 1 ? `<div class="kv"><span>${p.pricing === 'per_minute' ? `${money(UNIT)} × ${QTY} دقيقة × ${VID} فيديو` : `${money(UNIT)} × ${QTY} ${UWORD}`}</span><span>${money(BASE)}</span></div>` : ''}${PR && d > 0 ? `<div class="kv"><span>${PR.source === 'account' ? 'خصم حسابك' : 'كود الخصم ' + esc(PR.code)}</span><span style="color:#37e08f">- ${money(d)}</span></div>` : ''}<div class="kv"><span>السعر النهائي</span><span style="color:#38d9ff;font-size:16px;font-weight:700">${money(BASE - d)}</span></div><div class="kv"><span>مدة التنفيذ</span><span>${num(SETTINGS.execution_hours || 24)} ساعة بعد تأكيد الدفع</span></div><div class="kv"><span>طريقة الدفع</span><span>Vodafone Cash</span></div>`; };
  const base = async () => { if (QUOTE) { PR = null; return drawPrice(); } const { data } = await SB.rpc('validate_promo_v', { p_code: '', p_package: p.id, p_qty: QTY, p_videos: VID }); PR = data && data.ok && Number(data.discount) > 0 ? data : null; drawPrice(); };
  drawPrice(); base();
  if ($('#promo')) $('#promo').oninput = () => { $('#pm').textContent = ''; base(); };
  if ($('#pa')) $('#pa').onclick = async () => {
    const c = $('#promo').value.trim(); if (!c) { $('#pm').textContent = ''; return base(); }
    $('#pa').disabled = true; const { data, error } = await SB.rpc('validate_promo_v', { p_code: c, p_package: p.id, p_qty: QTY, p_videos: VID }); $('#pa').disabled = false;
    if (error || !data) { $('#pm').style.color = '#ff6b6b'; $('#pm').textContent = 'تعذر التحقق من الكود'; return base(); }
    if (!data.ok) { $('#pm').style.color = '#ff6b6b'; $('#pm').textContent = PERR[data.error] || 'كود الخصم غير صالح'; return base(); }
    PR = data; TYPED = c; $('#pm').style.color = '#37e08f'; $('#pm').textContent = data.source === 'account' ? 'خصم حسابك أكبر من الكود، وتم تطبيقه تلقائيًا' : 'تم تطبيق الكود'; drawPrice();
  };
  $('#f').onsubmit = async (e) => {
    e.preventDefault(); const b = $('#b'); b.disabled = true; const vals = Object.fromEntries(new FormData(e.target));
    const code = QUOTE ? '' : $('#promo').value.trim(); if (code && code !== TYPED) { toast('اضغط تطبيق للتحقق من كود الخصم أو امسحه', true); b.disabled = false; return; }
    const { data, error } = await SB.rpc('create_order', { p_package: p.id, p_fields: vals, p_promo: code && code === TYPED ? code : null, p_quantity: QTY, p_videos: VID });
    if (error) { toast(/promo_service_not_eligible/.test(error.message) ? 'هذا الكود لا ينطبق على هذه الخدمة' : /promo_/.test(error.message) ? 'كود الخصم لم يعد صالحًا' : 'تعذر إنشاء الطلب: ' + error.message, true); b.disabled = false; return; }
    location.hash = '#/pay/' + data.id;
  };
}
async function getOrder(id) { const { data } = await SB.from('orders').select('*').eq('id', id).single(); return data; }
async function viewPay(id) {
  navBar('orders'); const o = await getOrder(id); if (!o) return (location.hash = '#/orders');
  const BAL = Math.max(0, Number(o.total) - Number(o.paid_amount || 0));
  SUPPORT_CTX = o.order_no; navBar('orders');
  if (o.result_seen === false) SB.rpc('order_mark_seen', { p_order: id }).catch(() => {});
  app.innerHTML = `<div class="hd"><a class="ib" href="javascript:goBack()">${ic('back')}</a><h1>الدفع عبر Vodafone Cash</h1></div>
  <div class="card"><div class="kv"><span>الخدمة</span><span>${esc(o.service_name_ar)} – ${esc(o.package_name_ar)}</span></div><div class="kv"><span>رقم الطلب</span><span>${num(o.order_no)}</span></div><div class="sub" style="text-align:center;margin-top:8px">${o.quote_pending ? 'سعر مبدئي' : BAL > 0 ? (Number(o.paid_amount) > 0 ? 'المتبقي عليك' : 'المبلغ المطلوب تحويله') : 'تم استلام كامل المبلغ'}</div><div class="big">${BAL > 0 ? money(BAL) : money(o.total)}</div>${Number(o.paid_amount) > 0 ? `<div class="kv" style="margin-top:8px"><span>إجمالي الطلب</span><span>${money(o.total)}</span></div><div class="kv"><span>المدفوع</span><span style="color:#37e08f">${money(o.paid_amount)}</span></div>` : ''}</div>
  ${BAL > 0 ? `<div class="card"><div class="sub">حوّل المبلغ إلى محفظة Vodafone Cash</div><div class="wallet" id="w" style="margin-top:8px"><span class="num">${esc(SETTINGS.wallet_number || '')}</span><span style="color:#38d9ff">${ic('copy')}</span></div><div class="sub" style="font-size:11px;margin-top:10px">1) افتح تطبيق المحفظة وحوّل المبلغ بالضبط. 2) ارجع هنا وارفع صورة الإيصال. 3) اكتب رقم العملية. لا تشارك الرقم السري أو كود OTP مع أحد، ولا يطلبهما التطبيق أبدًا.</div></div>` : `<div class="card"><b>${o.quote_pending ? 'سعر مبدئي' : 'تم استلام المبلغ'}</b><div class="sub" style="margin-top:6px">${o.quote_pending ? 'ده سعر مبدئي، والسعر النهائي بيتبلغ خلال 24 ساعة بعد معرفة مدة الفيديو، ولو فيه فرق بتدفعه وقتها.' : 'تم استلام المبلغ بالكامل.'}</div></div>`}
  ${BAL > 0 && (o.status === 'awaiting_payment' || o.status === 'proof_submitted') ? `<div class="card"><span class="lbl" style="margin-top:0">صورة إيصال التحويل</span><label class="up" id="up"><input type="file" accept="image/*" id="file" hidden><span id="uph">${ic('upload', 26)}<br>اضغط لرفع صورة الإيصال</span></label><label class="lbl">رقم العملية / الرقم المرجعي</label><input class="in ltr" id="ref" inputmode="numeric" value="${esc(o.payment_ref || '')}"></div><button class="btn" id="send">إرسال إثبات الدفع</button>` : `<div class="card">${badge(o.status)}</div>`}${trustStrip()}`;
  const wb = $('#w'); if (wb) wb.onclick = () => copyText(SETTINGS.wallet_number);
  let file = null;
  const fi = $('#file');
  if (fi) {
    fi.onchange = () => { file = fi.files[0]; if (file) { $('#uph').innerHTML = `<img src="${URL.createObjectURL(file)}">`; } };
    $('#send').onclick = async () => {
      if (!file && !o.receipt_path) return toast('ارفع صورة الإيصال أولًا', true);
      if (file && (!/^image\//.test(file.type) || file.size > 6 * 1024 * 1024)) return toast('الملف لازم يكون صورة أقل من 6 ميجا', true);
      const b = $('#send'); b.disabled = true;
      let path = o.receipt_path;
      let hash = o.receipt_hash || null;
      if (file) {
        hash = await sha256Hex(file);
        const ext = (file.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg');
        path = `${ME.id}/${o.id}-${Date.now()}.${ext}`;
        const up = await SB.storage.from('receipts').upload(path, file, { contentType: file.type });
        if (up.error) { toast('فشل رفع الصورة', true); b.disabled = false; return; }
      }
      const { error } = await SB.rpc('submit_proof', { p_order: o.id, p_path: path, p_ref: $('#ref').value, p_hash: hash });
      if (error) {
        const msg = /receipt_already_used/.test(error.message) ? 'الصورة دي اترفعت قبل كده في طلب تاني. ارفع صورة إيصال مختلفة' : /receipt_hash_invalid/.test(error.message) ? 'تعذر التحقق من الصورة، جرّب ترفعها تاني' : 'تعذر الإرسال: ' + error.message;
        toast(msg, true); b.disabled = false; return;
      }
      paidSound(); app.innerHTML = `<div class="auth"><h1>تم الدفع ويتم المراجعة</h1><div class="sub" style="font-size:14px;margin:14px 0">تم استلام إثبات الدفع، وسيتم مراجعته وتأكيد طلبك في أقرب وقت</div><div class="card">رقم طلبك: ${num(o.order_no)}</div><a class="btn" href="#/order/${o.id}">متابعة الطلب</a></div>`;
    };
  }
}
async function viewTickets() {
  navBar('tickets');
  const { data } = await SB.rpc('my_tickets');
  refreshUnread();
  app.innerHTML = `<div class="hd"><a class="ib" href="#/">${ic('back')}</a><h1>الشكاوى والاستفسارات</h1></div>
  <div class="card"><b style="font-size:14px">شكوى أو استفسار جديد</b><div class="sub" style="margin:6px 0">اكتب مشكلتك أو سؤالك وهنرد عليك هنا.</div><textarea class="in" id="tnew" rows="3" placeholder="اكتب رسالتك…"></textarea><button class="btn" id="tgo" style="margin-top:10px">إرسال</button></div>
  ${(data || []).map((t) => `<a class="row" href="#/ticket/${t.id}"><div class="t">${esc((t.last_body || '').slice(0, 70))}${Number(t.unread) > 0 ? '<span class="resdot" title="رد جديد"></span>' : ''}<em>${num(dt(t.updated_at))}</em></div><div class="p">${ic('back', 16)}</div></a>`).join('') || '<div class="empty">لا توجد شكاوى بعد</div>'}
  ${(data || []).length ? `<button class="btn o s" id="tdel" type="button" style="margin-top:16px;width:100%">حذف كل الشكاوى</button><div class="hint" style="text-align:center">هيحذف كل الشكاوى اللي أرسلتها نهائيًا.</div>` : ''}`;
  const go = $('#tgo'); if (go) go.onclick = async () => { const v = $('#tnew').value.trim(); if (!v) return; go.disabled = true; const { data: tid, error } = await SB.rpc('ticket_send', { p_body: v, p_ticket: null }); if (error) { go.disabled = false; return toast('تعذر إرسال الرسالة', true); } location.hash = '#/ticket/' + tid; };
  const del = $('#tdel'); if (del) del.onclick = async () => {
    if (!confirm('هل تريد حذف كل الشكاوى؟ لا يمكن الرجوع بعد الحذف.')) return;
    del.disabled = true;
    const { data: n, error } = await SB.rpc('ticket_delete_all');
    if (error) { del.disabled = false; return toast('تعذر الحذف، جرّب تاني', true); }
    toast('تم حذف ' + num(n || 0) + ' شكوى');
    await viewTickets();
  };
}
async function viewTicket(id) {
  navBar('tickets');
  SB.from('notifications').update({ read: true }).eq('user_id', ME.id).eq('kind', 'ticket').eq('read', false).then(() => refreshUnread());
  const { data } = await SB.rpc('ticket_msgs', { p_ticket: id });
  app.innerHTML = `<div class="hd"><a class="ib" href="#/tickets">${ic('back')}</a><h1>الشكوى</h1></div>
  <div class="card"><div id="msgs" class="msgs">${(data || []).map((m) => `<div class="msg ${m.sender_role === 'customer' ? 'me' : ''}">${esc(m.body)}<small>${num(dt(m.created_at))}</small></div>`).join('') || '<div class="sub">لا توجد رسائل</div>'}</div>
  <div class="sw" style="margin-top:10px"><input class="in" id="tb" placeholder="اكتب ردك…" autocomplete="off"><button class="btn s" id="ts" type="button">إرسال</button></div></div>`;
  const b = $('#ts'); if (b) b.onclick = async () => { const v = $('#tb').value.trim(); if (!v) return; b.disabled = true; const { error } = await SB.rpc('ticket_send', { p_body: v, p_ticket: id }); b.disabled = false; if (error) return toast('تعذر الإرسال', true); viewTicket(id); };
}
async function viewOrders() {
  navBar('orders'); SUPPORT_CTX = '';
  const { data } = await SB.from('orders').select('id,order_no,service_name_ar,package_name_ar,total,status,created_at,result_state,result_seen,qty,qty_label,videos,paid_amount').order('created_at', { ascending: false });
  app.innerHTML = `<div class="hd"><a class="ib" href="#/">${ic('back')}</a><h1>طلباتي</h1></div>${(data || []).map((o) => `<a class="row" href="#/order/${o.id}"><div class="t">${esc(o.service_name_ar)} – ${esc(o.package_name_ar)}${o.videos > 1 ? ` <i class="pk-u">× ${num(o.videos)} ${arQty(o.videos, 'فيديو', 'فيديوهان', 'فيديوهات')} × ${num(o.qty)} ${arQty(o.qty, 'دقيقة', 'دقيقتان', 'دقائق')}</i>` : o.qty > 1 ? ` <i class="pk-u">× ${num(o.qty)} ${o.qty_label === 'دقيقة' ? arQty(o.qty, 'دقيقة', 'دقيقتان', 'دقائق') : esc(o.qty_label || '')}</i>` : ''}${Number(o.paid_amount) > 0 && Number(o.total) - Number(o.paid_amount) > 0 ? ` <i class="pk-u">متبقي ${money(Number(o.total) - Number(o.paid_amount))}</i>` : ''}${o.result_seen === false ? '<span class="resdot" title="فيه تحديث على الطلب"></span>' : ''}<em>${num(o.order_no)} · ${num(dt(o.created_at))}</em>${badge(o.status)}</div><div class="p">${money(o.total)}</div></a>`).join('') || '<div class="empty">لا توجد طلبات بعد</div>'}`;
}
let tick = null;
async function viewOrder(id) {
  navBar('orders'); const o = await getOrder(id); if (!o) return (location.hash = '#/orders');
  SB.from('notifications').update({ read: true }).eq('user_id', ME.id).eq('order_id', o.id).eq('read', false).then(() => refreshUnread());
  let DL = null; try { const { data } = await SB.rpc('order_delivery', { p_order: id }); DL = data && data[0]; } catch (e) {}
  const f = o.field_values || {};
  const SVO = SERVICES.find((x) => x.id == o.service_id);
  const LBL = Object.fromEntries(((SVO && SVO.fields) || []).map((x) => [x.key, x.label_ar]));
  app.innerHTML = `<div class="hd"><a class="ib" href="#/orders">${ic('back')}</a><h1>تفاصيل الطلب</h1></div>
  <div class="card"><div class="kv"><span>رقم الطلب</span><span>${num(o.order_no)}</span></div><div class="kv"><span>الحالة</span><span>${badge(o.status)}</span></div><div class="kv"><span>الخدمة</span><span>${esc(o.service_name_ar)}</span></div><div class="kv"><span>الباقة</span><span>${esc(o.package_name_ar)}</span></div>${o.videos > 1 ? `<div class="kv"><span>عدد الفيديوهات</span><span>${num(o.videos)} ${arQty(o.videos, 'فيديو', 'فيديوهان', 'فيديوهات')}</span></div><div class="kv"><span>عدد الدقائق لكل فيديو</span><span>${num(o.qty)} ${arQty(o.qty, 'دقيقة', 'دقيقتان', 'دقائق')}</span></div>` : o.qty > 1 ? `<div class="kv"><span>الكمية</span><span>${num(o.qty)} ${o.qty_label === 'دقيقة' ? arQty(o.qty, 'دقيقة', 'دقيقتان', 'دقائق') : esc(o.qty_label || '')}</span></div>` : ''}${Object.entries(f).map(([k, v]) => `<div class="kv"><span>${esc(LBL[k] || k)}</span><span>${esc(v)}</span></div>`).join('')}${Number(o.discount) > 0 ? `<div class="kv"><span>${o.discount_source === 'account' ? 'خصم حسابك' : 'كود الخصم ' + esc(o.promo_code)}</span><span>- ${money(o.discount)}</span></div>` : ''}<div class="kv"><span>المبلغ</span><span>${Number(o.total) > 0 ? money(o.total) : 'بانتظار تحديد السعر'}${o.quote_pending ? ' (سعر مبدئي)' : ''}</span></div>${Number(o.paid_amount) > 0 ? `<div class="kv"><span>المدفوع</span><span style="color:#37e08f">${money(o.paid_amount)}</span></div><div class="kv"><span>المتبقي</span><span style="color:${Number(o.total) - Number(o.paid_amount) > 0 ? '#ffb020' : '#37e08f'}">${money(Math.max(0, Number(o.total) - Number(o.paid_amount)))}</span></div>` : (o.receipt_path && o.status === 'proof_submitted' ? `<div class="kv"><span>الإيصال</span><span>مرفوع، بانتظار مراجعة الإدارة</span></div>` : '')}<div class="kv"><span>تاريخ الطلب</span><span>${num(dt(o.created_at))}</span></div></div>
  <div class="card"><b style="font-size:14px">محادثة الطلب</b><div id="msgs" class="msgs"><div class="sub">جارٍ التحميل…</div></div><div class="sw" style="margin-top:10px"><input class="in" id="mbody" placeholder="اكتب رسالتك…" autocomplete="off"><button class="btn s" id="msend" type="button">إرسال</button></div></div>
  ${o.result_state && o.result_seen === false ? `<div class="card rescard ${o.result_state === 'completed' ? 'ok' : 'no'}">${o.result_state === 'completed' ? `<b class="resh">${ic('check', 22)} تم تنفيذ طلبك</b><div class="sub">الطلب اكتمل. تقدر تراجع التفاصيل أو تكلمنا لو محتاج حاجة.</div>` : `<b class="resh">${ic('x', 22)} تم رفض إثبات الدفع</b><div class="sub">راجع إثبات الدفع وارفعه تاني، أو كلمنا لو محتاج مساعدة.</div>`}</div>` : ''}
  ${DL ? `<div class="card"><b style="font-size:14px">بيانات حسابك المسلَّم</b><div class="kv"><span>الحساب</span><span class="ltr">${esc(DL.account)}</span></div><div class="kv"><span>كلمة المرور</span><span class="ltr">${esc(DL.password)}</span></div>${DL.note ? `<div class="sub" style="margin-top:8px">${esc(DL.note)}</div>` : ''}<button class="btn o s" id="cpdlv" style="margin-top:10px">${ic('copy', 16)} نسخ بيانات الدخول</button></div>` : ''}
  ${o.due_at && !['completed', 'cancelled'].includes(o.status) ? `<div class="card"><div class="sub" style="text-align:center">الوقت المتبقي للتنفيذ</div><div class="timer" id="tm"></div></div>` : ''}
  ${['awaiting_payment', 'proof_submitted'].includes(o.status) ? `<a class="btn" href="#/pay/${o.id}">${o.status === 'awaiting_payment' ? 'إكمال الدفع' : 'تعديل إثبات الدفع'}</a><div style="height:10px"></div>` : ''}
  <a class="btn o" target="_blank" rel="noopener" href="${waLink(o.order_no)}">${ic('support')} تواصل مع خدمة العملاء بخصوص هذا الطلب</a>`;
  SUPPORT_CTX = o.order_no; navBar('orders');
  const cpd = $('#cpdlv'); if (cpd) cpd.onclick = () => copyText('الحساب: ' + DL.account + '\nكلمة المرور: ' + DL.password);
  const loadMsgs = async () => { const { data } = await SB.rpc('order_msg_list', { p_order: id }); const box = $('#msgs'); if (!box) return; box.innerHTML = (data || []).map((m) => `<div class="msg ${m.sender_role === 'customer' ? 'me' : ''}"><b class="mwho">${esc(m.sender_name || (m.sender_role === 'customer' ? 'العميل' : 'ادمن متجر بلس'))}</b>${esc(m.body)}<small>${num(dt(m.created_at))}</small></div>`).join('') || '<div class="sub">لا توجد رسائل بعد</div>'; box.scrollTop = box.scrollHeight; };
  loadMsgs(); watchOrderLive(id, loadMsgs);
  const mb = $('#msend'); if (mb) mb.onclick = async () => { const v = $('#mbody').value.trim(); if (!v) return; mb.disabled = true; const { error } = await SB.rpc('order_msg_send', { p_order: id, p_body: v }); mb.disabled = false; if (error) return toast(/thread_closed/.test(error.message) ? 'انتهت مدة محادثة هذا الطلب' : 'تعذر إرسال الرسالة', true); $('#mbody').value = ''; loadMsgs(); };
  clearInterval(tick);
  if (o.due_at) { const t = () => { const el = $('#tm'); if (!el) return clearInterval(tick); let ms = new Date(o.due_at) - Date.now(); if (ms < 0) { el.textContent = 'انتهت المدة المتوقعة'; return; } const h = Math.floor(ms / 36e5), m = Math.floor(ms / 6e4) % 60, s = Math.floor(ms / 1e3) % 60; el.innerHTML = num([h, m, s].map((x) => String(x).padStart(2, '0')).join(':')); }; t(); tick = setInterval(t, 1000); }
}
async function viewNotifs() {
  navBar('notif');
  const { data } = await SB.from('notifications').select('*').eq('user_id', ME.id).order('created_at', { ascending: false }).limit(60);
  app.innerHTML = `<div class="hd"><a class="ib" href="#/">${ic('back')}</a><h1>الإشعارات</h1></div><button class="btn o s" id="pushb" style="margin-bottom:12px">${ic('bell', 18)} تفعيل إشعارات الجهاز</button>${(data || []).map((n) => `<a class="nt ${n.read ? '' : 'un'}" href="${esc(n.url || '#/notifications')}" data-id="${n.id}"><div class="nb"><b>${esc(n.title)}</b><p class="cl">${esc(n.body)}</p><small>${num(dt(n.created_at))}</small></div><button type="button" class="xp" hidden aria-label="عرض الرسالة كاملة"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg></button></a>`).join('') || '<div class="empty">لا توجد إشعارات</div>'}`;
  $("#pushb").onclick = () => enablePush();
  $$('.nt').forEach((a) => (a.onclick = () => SB.from('notifications').update({ read: true }).eq('id', a.dataset.id)));
  $$('.nt').forEach((a) => { const p = a.querySelector('p'), x = a.querySelector('.xp'); if (p && x && p.scrollHeight > p.clientHeight + 1) { x.hidden = false; x.onclick = (e) => { e.preventDefault(); e.stopPropagation(); x.classList.toggle('op', p.classList.toggle('cl') === false); }; } });
  await SB.from('notifications').update({ read: true }).eq('user_id', ME.id).eq('read', false); UNREAD = 0; paintUnread();
}
function viewAccount() {
  navBar('account');
  app.innerHTML = `<div class="hd"><a class="ib" href="#/">${ic('back')}</a><h1>حسابي</h1></div><div class="card"><div class="kv"><span>الاسم</span><span>${esc(ME.full_name)}</span></div><div class="kv"><span>الهاتف</span><span>${num(ME.phone)}</span></div></div><button class="btn o" id="pushb">${ic('bell', 18)} تفعيل إشعارات الجهاز</button><div style="height:10px"></div><button class="btn r" id="out">${ic('out', 18)} تسجيل الخروج</button>`;
  $("#pushb").onclick = () => enablePush(); $('#out').onclick = async () => { await SB.auth.signOut(); ME = null; location.hash = '#/'; boot(); };
}

// ---------- router ----------
async function route() {
  supportFab(false);
  if (window.__ordCh) { try { SB.removeChannel(window.__ordCh); } catch (e) {} window.__ordCh = null; }
  const h = location.hash.replace(/^#/, '') || '/'; const p = h.split('/').filter(Boolean);
  if (!ME) {
    const pub = !p.length || p[0] === 'cat' || p[0] === 'service';
    if (!pub && p[0] !== 'signup') { return goAuth('#' + h, 'login'); }
    if (p[0] === 'signup') return viewAuth('signup');
    window.scrollTo(0, 0); $('#nav').hidden = false;
    try {
      if (!p.length) await viewHome(); else if (p[0] === 'cat') viewCat(p[1]); else viewService(p[1]);
      supportFab(true); spExtras();
    } catch (e) { console.error(e); app.innerHTML = '<div class="empty">حدث خطأ، حاول مرة أخرى</div>'; }
    return;
  }
  window.scrollTo(0, 0);
  try {
    if (!p.length) await viewHome();
    else if (p[0] === 'cat') viewCat(p[1]);
    else if (p[0] === 'service') viewService(p[1]);
    else if (p[0] === 'order' && p.length >= 3) viewOrderForm(p[1], p[2], p[3], p[4]);
    else if (p[0] === 'order') await viewOrder(p[1]);
    else if (p[0] === 'pay') await viewPay(p[1]);
    else if (p[0] === 'orders') await viewOrders();
    else if (p[0] === 'notifications') await viewNotifs();
    else if (p[0] === 'account') viewAccount();
    else if (p[0] === 'tickets') await viewTickets();
    else if (p[0] === 'ticket') await viewTicket(p[1]);
    else await viewHome();
    supportFab(true); spExtras();
  } catch (e) { console.error(e); app.innerHTML = '<div class="empty">حدث خطأ، حاول مرة أخرى</div>'; }
}
async function boot() {
  try { const PN0 = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.PushNotifications; if (PN0 && Capacitor.isNativePlatform && Capacitor.isNativePlatform()) { const st0 = await PN0.checkPermissions(); if (st0.receive !== 'granted') await PN0.requestPermissions(); try { await PN0.createChannel({ id: 'sp_alert', name: 'إشعارات متجر بلس', description: 'إشعارات الطلبات والعروض', importance: 5, vibration: true, visibility: 1 }); } catch (e2) {} } } catch (e) { console.error(e); }
  const { data: { session } } = await SB.auth.getSession();
  if (!session) { ME = null; const [s0] = await Promise.all([getSettings(), loadCatalog()]); SETTINGS = s0; return route(); }
  ME = await myProfile();
  if (!ME) { await SB.auth.signOut(); const [s0] = await Promise.all([getSettings(), loadCatalog()]); SETTINGS = s0; return route(); }
  const [s] = await Promise.all([getSettings(), loadCatalog(), refreshUnread()]); SETTINGS = s;
  watchNotifs();
  reportBuild();
  if ((window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform()) || ('Notification' in window && Notification.permission === 'granted' && VAPID_PUBLIC)) enablePush(true).catch(() => {});
  if (NEXT) { const n = NEXT; NEXT = null; if (location.hash !== n) { location.hash = n; return; } }
  await route();
}
window.addEventListener('hashchange', route);
SB.auth.onAuthStateChange((ev) => { if (ev === 'PASSWORD_RECOVERY') viewRecovery(); });
setInterval(async () => { if (ME) { await refreshUnread(); const d = $('.top .dot'); } }, 30000);
boot();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

function parentHash() {
  const p = (location.hash.replace(/^#/, '') || '/').split('/').filter(Boolean);
  if (!p.length) return null;
  if (p[0] === 'pay') return SEL && SEL.sid ? '#/service/' + SEL.sid : '#/orders';
  if (p[0] === 'order' && p.length === 3) return '#/service/' + p[1];
  if (p[0] === 'order') return '#/orders';
  if (p[0] === 'orders' || p[0] === 'notifications' || p[0] === 'account') return '#/';
  if (p[0] === 'service') { const sv = SERVICES.find((x) => x.id == p[1]); return sv ? '#/cat/' + sv.category_id : '#/'; }
  return '#/';
}
function goBack() { const t = parentHash(); location.hash = t || '#/'; }
window.goBack = goBack;
// One-step back: returns 'handled' when it went back one screen, 'exit' only on the home screen.
window.__spBack = function () {
  try {
    const upd = document.getElementById('upd'); if (upd) { window.__updDismissed = Number(SETTINGS.update_build || 0); upd.remove(); return 'handled'; }
    const spl = document.getElementById('splash'); if (spl) { spl.remove(); return 'handled'; }
    if (!ME) { if (document.getElementById('t2') && document.getElementById('t2').classList.contains('on')) { viewAuth('login'); return 'handled'; } return 'exit'; }
    const t = parentHash();
    if (!t) return 'exit';
    location.hash = t;
    return 'handled';
  } catch (e) { return 'exit'; }
};
(function () {
  const CA = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.App;
  if (!CA || !Capacitor.isNativePlatform || !Capacitor.isNativePlatform()) return;
  // Fallback only: MainActivity also intercepts back natively and calls window.__spBack.
  CA.addListener('backButton', () => { if (window.__spBack() === 'exit') CA.exitApp(); });
})();

// ---------- sounds, splash, hop ----------
const SND = { ctx: null };
function tone(f, t0, d, v) { try { const C = SND.ctx || (SND.ctx = new (window.AudioContext || window.webkitAudioContext)()); if (C.state === 'suspended') C.resume(); const o = C.createOscillator(), g = C.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, C.currentTime + t0); g.gain.exponentialRampToValueAtTime(v, C.currentTime + t0 + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, C.currentTime + t0 + d); o.connect(g); g.connect(C.destination); o.start(C.currentTime + t0); o.stop(C.currentTime + t0 + d + 0.02); } catch (e) {} }
function nativeSnd(name) { try { const P = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.SpSound; if (P && Capacitor.isNativePlatform && Capacitor.isNativePlatform()) { P.play({ name }); return true; } } catch (e) {} return false; }
function clickSound() { if (!nativeSnd('click')) tone(1100, 0, 0.05, 0.12); }
function paidSound() { if (!nativeSnd('chime')) { tone(784, 0, 0.18, 0.3); tone(1047, 0.16, 0.18, 0.3); tone(1319, 0.32, 0.35, 0.3); } setTimeout(() => { if (nativeSnd('paid')) return; try { const au = new Audio('sounds/paid.mp3'); au.play().catch(() => {}); } catch (e) {} }, 750); }
/* click sound disabled for marketplace feel */
/* splash removed */

function spExtras() {
  return;
  if (!document.getElementById('wach')) {
    const w = document.createElement('a'); w.id = 'wach'; w.target = '_blank'; w.rel = 'noopener'; w.href = 'https://whatsapp.com/channel/0029VbFCRAcGufIto4tiC33L'; w.setAttribute('aria-label', 'قناة الواتساب');
    w.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24"><circle cx="12" cy="12" r="12" fill="#25D366"/><path fill="#fff" d="M12 5.2a6.8 6.8 0 0 0-5.8 10.3L5.2 19l3.6-.9A6.8 6.8 0 1 0 12 5.2zm3.7 9.6c-.2.5-1 .9-1.4 1-.4 0-.8.2-2.7-.6-2.3-1-3.7-3.3-3.8-3.4-.1-.2-.9-1.2-.9-2.3s.6-1.6.8-1.8c.2-.2.4-.3.6-.3h.4c.1 0 .3 0 .5.4l.7 1.7c.1.1.1.3 0 .4l-.3.4-.3.3c-.1.1-.2.3-.1.5.1.2.6 1 1.3 1.6.9.8 1.6 1 1.8 1.1.2.1.3.1.4-.1l.6-.7c.1-.2.3-.2.5-.1l1.6.8c.2.1.3.2.4.3 0 .2 0 .6-.2 1.1z"/></svg><span>قناة الواتساب</span>';
    document.body.appendChild(w);
  }
  if (!document.getElementById('ftr') && app.children.length) app.insertAdjacentHTML('beforeend', '<div id="ftr"><div>تم تصميم بواسطة المبرمج <a target="_blank" rel="noopener" href="https://wa.me/201099283934">Ali Henish</a></div><div>لمعرفة سياسة الخصوصية اضغط <a target="_blank" rel="noopener" href="https://storeplus-ali1.github.io/storeplus/privacy.html">هنا</a></div></div>');
}
function reportBuild() {
  try { const b = Number(window.APP_BUILD || 0); if (b && ME && ME.id) SB.from('profiles').update({ app_build: b }).eq('id', ME.id).then(() => {}, () => {}); } catch (e) {}
}
