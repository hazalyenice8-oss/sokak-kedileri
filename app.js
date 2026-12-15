// Sokak Kedileri v5: AI ile ürettiğim sahneler arasında yürüdüğün kedi besleme simülatörü.
const $ = id => document.getElementById(id);
const KEY = 'sokak-kedileri-v6', VW = 640, VH = 360;
const PLACES = 'assets/places/', HAZAL = 'assets/hazal/hazal.png';

// 1) SAHNELER: img = assets/places/ içindeki dosya adı, gy = Hazal'ın ayaklarının bastığı yükseklik,
// sc = karakter boyu çarpanı, L/R = sola/sağa yürüyünce gidilecek sahne
const SCREENS = {
  ev: {name:'Ev',              img:'home',              gy:335, sc:1.15},
  s0: {name:'İstanbul sokağı', img:'istanbul-street',   gy:322, sc:1,    R:'s1'},
  s1: {name:'Fırın sokağı',    img:'bakery-street',     gy:325, sc:1,    L:'s0', R:'s2'},
  s2: {name:'Market önü',      img:'market-fruit',      gy:325, sc:1,    L:'s1', R:'s3'},
  s3: {name:'Park yolu',       img:'park-street',       gy:330, sc:1.05, L:'s2', R:'s4'},
  s4: {name:'Sahil',           img:'coastal-street',    gy:335, sc:1.1,  L:'s3'},
  m0: {name:'Market girişi',   img:'first-step-market', gy:335, sc:1.15, R:'m1'},
  m1: {name:'Mama rafı',       img:'pet-food-market',   gy:335, sc:1.15, L:'m0', R:'m2'},
  m2: {name:'Kasa',            img:'checkout-market',   gy:335, sc:1.15, L:'m1'}
};
const ORDER = ['s0', 's1', 's2', 's3', 's4'];                       // sokakların sırası
const BOTTLES = {s0:[300, 480, 570], s1:[200, 420], s2:[500], s3:[220, 420], s4:[160, 400, 540]};   // yerdeki şişeler

// 2) KEDİLER: scr = yaşadığı sahne, rate = acıkma hızı, cost = gereken mama porsiyonu
// Görseller: assets/cats/<ad>-hungry.png ve <ad>-happy.png. FACE: görseller sağa bakıyorsa 1, sola bakıyorsa -1.
const FACE = 1;
const IMG = n => ({sad:`assets/cats/${n}-hungry.png`, happy:`assets/cats/${n}-happy.png`});
const CATS = [
  {id:'tarcin', name:'Tarçın', scr:'s0', rate:3, cost:1, start:80, img:IMG('tabby-cat')},
  {id:'gece',   name:'Gece',   scr:'s1', rate:1, cost:2, start:65, img:IMG('black-cat')},
  {id:'pamuk',  name:'Pamuk',  scr:'s3', rate:2, cost:1, start:60, img:IMG('white-cat')},
  {id:'mozaik', name:'Mozaik', scr:'s4', rate:2, cost:1, start:70, img:IMG('calico-cat')}
];

// 3) DURUM: Hazal'ın başta parası da mamasi da yok
const fresh = () => ({money:0, food:0, basket:0, picked:{}, hunger:Object.fromEntries(CATS.map(c => [c.id, c.start]))});
function load(){
  try { const s = Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY))); if (Array.isArray(s.picked)) s.picked = {}; return s; }
  catch { return fresh(); }
}
function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }
let S = load();
const RESPAWN = 90000;   // toplanan şişe 90 saniye sonra yeniden çıkar, para hiç tükenmez
const isPicked = k => S.picked[k] && Date.now() - S.picked[k] < RESPAWN;
let scr = 'ev', px = 250, dir = 1, lock = 0, fading = false, anim = null;
const keys = new Set(), found = new Set(), fx = [];
const CS = CATS.map(c => ({c, x:150 + Math.random() * 350, dir:1, tx:300, wait:1, walking:false, mood:null, h:60}));   // kedilerin anlık durumu
// Kedi görsellerinde kedinin kapladığı alan (2720x1530 resim içinde x, y, genişlik, yükseklik). Böylece ayakları yere basar.
const CROP = {
  'black-cat-happy':[897,233,870,1097], 'black-cat-hungry':[894,280,865,1048],
  'calico-cat-happy':[746,143,1248,1262], 'calico-cat-hungry':[672,347,1372,888],
  'tabby-cat-happy':[986,199,812,1117], 'tabby-cat-hungry':[938,269,855,1048],
  'white-cat-happy':[918,159,1100,1208], 'white-cat-hungry':[939,207,951,1190]
};
const CAT_K = 0.06;   // kedi boyu çarpanı (Hazal'ın boyunun yarısından biraz fazlası)
const isSad = c => S.hunger[c.id] >= 50;   // açlık 50 ve üstü: kedi aç ve üzgün
let bubble = null;   // Hazal'ın üstündeki konuşma balonu
const say = t => { $('msg').textContent = t; bubble = {t, t0:performance.now()}; drawBubble(); };
const setText = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; };
const hud = () => { $('money').textContent = S.money; $('food').textContent = S.food; $('basket').textContent = S.basket; };
const pop = (txt, x, y) => fx.push({txt, x, y, t0: performance.now()});
const gy = () => SCREENS[scr].gy;

// 4) EYLEMLER: E tuşuna basınca en yakındaki şey çalışır
function targets(){
  const g = gy(), t = [];
  (BOTTLES[scr] || []).forEach(x => { if (!isPicked(scr + ':' + x)) t.push({x, y:g - 40, label:'Şişeyi al (+5 ₺)', run:() => pick(scr + ':' + x, x)}); });
  if (scr === 'ev') t.push({x:575, y:g - 130, label:'Kapıdan çık', run:() => go('s0', 230, 'İstanbul sokağındasın.')});
  if (scr === 's0') t.push({x:179, y:g - 140, label:'Eve gir', run:() => go('ev', 520, 'Evdesin.')});
  if (scr === 's2') t.push({x:271, y:g - 130, label:'Markete gir', run:() => go('m0', 210, 'Markete girdin. Mama rafına doğru yürü (→).')});
  if (scr === 'm0') t.push({x:90, y:g - 130, label:'Marketten çık', run:() => go('s2', 335, 'Market önündesin.')});
  if (scr === 'm1') t.push({x:300, y:g - 150, label:'Kedi mamasını sepete koy', run:shelf});
  if (scr === 'm2') t.push({x:400, y:g - 130, label:'Kasada öde (10 ₺ / mama)', run:pay});
  CS.filter(s => s.c.scr === scr).forEach(s => t.push({x:s.x, y:g - 95, label:isSad(s.c) ? s.c.name + "'e mama ver (" + s.c.cost + " porsiyon)" : s.c.name + "'i sev",
    run:() => isSad(s.c) ? feed(s) : pet(s)}));
  return t;
}
const nearest = () => targets().filter(o => Math.abs(o.x - px) < 44).sort((a, b) => Math.abs(a.x - px) - Math.abs(b.x - px))[0];
function act(){
  if (performance.now() < lock || fading) return;
  const o = nearest(); if (!o) return say('Burada yapacak bir şey yok.');
  dir = o.x >= px ? 1 : -1; o.run();
}
const doAnim = (ms, rot, dy, sy = 0) => { anim = {t0:performance.now(), dur:ms, rot, dy, sy}; lock = anim.t0 + ms; };   // Hazal eğilir, zıplar
function go(to, x, text){
  fading = true; $('stage').style.opacity = 0;
  setTimeout(() => { scr = to; px = x; renderScr(); $('stage').style.opacity = 1; fading = false; if (text) say(text); }, 220);
}
function pick(key, x){
  S.picked[key] = Date.now(); S.money += 5; doAnim(450, 16, 0, -0.12);
  pop('+5 ₺', x, gy() - 60); say('Şişeyi çantana attın: +5 ₺.'); save(); hud(); renderBottles();
}
function shelf(){
  S.basket += 1; doAnim(600, 6, -10); pop('+1 mama', px, gy() - 150);
  say('Kedi mamasını sepete koydun. Şimdi kasaya git (→) ve öde.'); save(); hud();
}
function pay(){
  const n = Math.min(S.basket, Math.floor(S.money / 10));
  if (!S.basket) return say('Sepetin boş. Önce mama rafına git (←).');
  if (!n) return say('Paran yetmiyor, mama 10 ₺. Sokakta şişe toplayıp gel.');
  doAnim(700, 6, -10); S.money -= n * 10; S.food += n; S.basket -= n;
  pop('−' + n * 10 + ' ₺', px, gy() - 150); say('Kasada ödedin ve ' + n + ' porsiyon mama aldın. Sokağa çık ve kedileri bul.'); save(); hud();
}
function feed(s){
  const c = s.c;
  if (S.food < c.cost) return say(c.name + ' için ' + c.cost + ' porsiyon lazım. Markete git.');
  doAnim(800, 10, -6); S.food -= c.cost; S.hunger[c.id] = Math.max(0, S.hunger[c.id] - 60); found.delete(c.id);
  pop('♥', s.x, gy() - 120); say(c.name + ' karnını doyurdu ve mırlıyor.'); save(); hud();
}
function pet(s){ doAnim(900, 10, -4); pop('♥', s.x, gy() - 120); say(s.c.name + ' seni sevdi.'); }
function reset(){
  S = fresh(); found.clear(); scr = 'ev'; px = 250; save(); hud(); renderScr();
  say("Oyun sıfırlandı. Hazal'ın cebinde para da mama da yok.");
}

// 5) GÖREV METNİ
function arrow(target){
  if (scr[0] === 'm') return 'önce marketten çık';
  const d = ORDER.indexOf(target) - ORDER.indexOf(scr);
  return d > 0 ? 'sağa →' : d < 0 ? '← sola' : 'burada';
}
function objective(){
  const s = CS.find(k => isSad(k.c));
  if (!s) return 'Tüm kediler tok! İstersen onları sev (E).';
  const c = s.c, need = c.cost - S.food;
  if (need > 0){
    if (S.money < need * 10 && S.basket < need) return 'Görev: Para lazım! Yerdeki şişeleri topla (E tuşu, +5 ₺)';
    if (S.basket < need) return scr[0] === 'm' ? 'Görev: Mama rafına git, mamayı sepete koy' : 'Görev: Markete git (' + arrow('s2') + ')';
    return scr[0] === 'm' ? 'Görev: Kasaya git ve öde (→)' : 'Görev: Markete dön, kasada öde';
  }
  if (scr[0] === 'm') return 'Görev: Marketten çık, aç kediyi bul';
  if (scr === c.scr) return Math.abs(s.x - px) < 70 ? 'Görev: ' + c.name + "'e mamayı ver (E)" : 'Görev: Aç kedi ' + c.name + ' burada, yanına git';
  return 'Görev: Aç kedi ' + c.name + ' ' + SCREENS[c.scr].name + "'nde (" + arrow(c.scr) + ')';
}

// 6) ZAMAN: her 3 saniyede kediler biraz acıkır
setInterval(() => { CATS.forEach(c => { S.hunger[c.id] = Math.min(100, S.hunger[c.id] + c.rate); }); save(); renderBottles(); }, 3000);

// 7) ÇİZİM
const FONT = 'font-family="Fredoka,sans-serif"';
const SHADOW = (rx, ry = 5) => `<ellipse rx="${rx}" ry="${ry}" fill="#1a0f08" opacity=".4" filter="url(#soft)"/>`;
const HUM = `<g id="hum">${SHADOW(20, 4)}<g id="hf">
  <svg x="-21.5" y="-125" width="43" height="125" viewBox="1136 80 466 1410"><image href="${HAZAL}" width="2720" height="1530"/></svg></g></g>`;
// Kedinin başının üstündeki işaretler: aç kedi için balık balonu, tok kedi için kalp
const ICON_HUNGRY = `<g><path d="M-15 -13h30a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H4l-4 6-4-6h-11a5 5 0 0 1-5-5v-10a5 5 0 0 1 5-5z" fill="#f4e7cf" stroke="#3a2618" stroke-width="1.2"/>
  <path d="M-9 -3c4-5 11-5 14 0c-3 5-10 5-14 0zM5 -3l6-4v8z" fill="#1d4e9e"/><circle cx="-5" cy="-4" r="1" fill="#fff"/></g>`;
const ICON_HAPPY = `<path d="M0 6c-8-6-12-9-12-14a6 6 0 0 1 12-2a6 6 0 0 1 12 2c0 5-4 8-12 14z" fill="#c8603a" stroke="#fff" stroke-width="1.5"/>`;
// Ekran küçüldükçe sahnedeki yazıları büyüt, telefonda da okunsun
const fs = () => Math.min(22, Math.max(12, 640 * 12 / ($('stage').getBoundingClientRect().width || 640)));

function renderScr(){
  const sc = SCREENS[scr];
  $('bg').innerHTML = `<rect width="${VW}" height="${VH}" fill="#2b1d14"/><image href="${PLACES}${sc.img}.jpg" width="${VW}" height="${VH}" preserveAspectRatio="xMidYMid slice"/>`;
  $('loc').textContent = sc.name;
  $('cats').innerHTML = CS.filter(s => s.c.scr === scr).map(s => { s.mood = null; const id = s.c.id; return `<g id="cat-${id}"><g id="csh-${id}">${SHADOW(26)}</g>
    <g id="cf-${id}"><g id="cs-${id}"><svg id="cv-${id}" preserveAspectRatio="xMidYMax meet"><image id="ci-${id}" width="2720" height="1530"/></svg></g></g>
    <g id="ct-${id}"></g></g>`; }).join('');
  promptKey = undefined; renderBottles(); drawBubble();
}
function renderBottles(){
  $('bt').innerHTML = (BOTTLES[scr] || []).map(x => isPicked(scr + ':' + x) ? '' :
    `<g transform="translate(${x},${gy()})">${SHADOW(8, 2.5)}
      <path d="M-5 -3h10v-14a4 4 0 0 0-3-4v-6h-4v6a4 4 0 0 0-3 4z" fill="#4f9a6a" fill-opacity=".78"/>
      <rect x="-2.5" y="-29" width="5" height="3" rx="1" fill="#2f6b45"/>
      <rect x="-3" y="-16" width="1.8" height="10" rx=".9" fill="#fff" opacity=".7"/></g>`).join('');
}
function setCatLook(s, sad){
  const c = s.c, name = (sad ? c.img.sad : c.img.happy).split('/').pop().replace('.png', '');
  const [x, y, w, h] = CROP[name] || [0, 0, 2720, 1530], W = w * CAT_K, H = h * CAT_K;
  const v = $('cv-' + c.id);
  v.setAttribute('viewBox', `${x} ${y} ${w} ${h}`); v.setAttribute('x', -W / 2); v.setAttribute('y', -H);
  v.setAttribute('width', W); v.setAttribute('height', H);
  $('ci-' + c.id).setAttribute('href', sad ? c.img.sad : c.img.happy);
  $('csh-' + c.id).innerHTML = SHADOW(W * 0.4);
  $('ct-' + c.id).innerHTML = sad ? ICON_HUNGRY : ICON_HAPPY;
  s.h = H;
}
// Konuşma balonu: mesajı satırlara böler, Hazal'ın başının üstüne çizer, 4,5 saniye sonra kaybolur
function wrap(t, n){
  const out = []; let line = '';
  t.split(' ').forEach(w => { if ((line + ' ' + w).trim().length > n && line){ out.push(line); line = w; } else line = (line + ' ' + w).trim(); });
  if (line) out.push(line); return out;
}
const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
function drawBubble(){
  const b = $('bubble'); if (!b) return;
  if (!bubble){ b.innerHTML = ''; return; }
  const f = fs(), lines = wrap(bubble.t, f > 15 ? 26 : 34);
  b.innerHTML = `<rect id="bb-r" rx="10" fill="#fff8ea" stroke="#3a2618" stroke-width="1.5"/><path id="bb-t" fill="#fff8ea" stroke="#3a2618" stroke-width="1.5" stroke-linejoin="round"/>
    <text id="bb-x" font-size="${f}" fill="#3a2618" ${FONT}>${lines.map((l, i) => `<tspan x="0" dy="${i ? 1.25 : 0}em">${esc(l)}</tspan>`).join('')}</text>`;
  const bb = $('bb-x').getBBox(), pad = f * 0.6;
  bubble.w = bb.width + pad * 2; bubble.h = bb.height + pad * 2;
  const r = $('bb-r'); r.setAttribute('width', bubble.w); r.setAttribute('height', bubble.h);
  $('bb-x').setAttribute('transform', `translate(${pad - bb.x},${pad - bb.y})`);
}
let promptKey = null;   // E tuşu ve yanında ne yapacağını yazan etiket
function drawPrompt(o){
  const key = o ? o.label + '|' + o.x : null;
  if (key === promptKey) return; promptKey = key;
  const p = $('prompt'); if (!o){ p.innerHTML = ''; return; }
  const f = fs(), k = f / 12;   // telefonda E tuşu da büyür
  p.innerHTML = `<g id="pk"><g transform="scale(${k})"><rect id="pl-r" x="8" y="-10" height="20" rx="6" fill="#fff8ea" stroke="#3a2618" stroke-width="1.5"/>
    <text id="pl-x" x="22" y="4.3" font-size="12" font-weight="500" fill="#3a2618" ${FONT}>${esc(o.label)}</text>
    <rect x="-14" y="-14" width="28" height="28" rx="7" fill="#f2b84b" stroke="#3a2618" stroke-width="2"/>
    <text y="7" text-anchor="middle" font-size="20" font-weight="700" fill="#3a2618" ${FONT}>E</text></g></g>`;
  const tw = $('pl-x').getBBox().width, w = tw + 22;
  $('pl-r').setAttribute('width', w);
  // Sağ kenara taşıyorsa etiketi sola al
  if (o.x + (8 + w) * k > VW - 6){ $('pl-r').setAttribute('x', -8 - w); $('pl-x').setAttribute('x', -8 - w + 8); }
}

// 8) OYUN DÖNGÜSÜ: yürüme, kediler, sahne geçişi, animasyon
let last = 0;
function frame(t){
  const dt = Math.min(0.05, (t - last) / 1000); last = t;
  const L = keys.has('ArrowLeft') || keys.has('a'), R = keys.has('ArrowRight') || keys.has('d');
  const sc = SCREENS[scr], moving = L !== R && t > lock && !fading && !introOpen();
  if (moving){
    dir = R ? 1 : -1; px += dir * 150 * dt;
    if (px > VW - 24){ px = VW - 24; if (sc.R) go(sc.R, 40); }
    if (px < 24){ px = 24; if (sc.L) go(sc.L, VW - 40); }
  }
  let rot = moving ? Math.sin(t / 110) * 3 : 0, dy = moving ? -Math.abs(Math.sin(t / 110)) * 3 : 0, sy = 1;
  if (anim){ const p = (t - anim.t0) / anim.dur; if (p >= 1) anim = null; else { const k = Math.sin(Math.PI * p); rot += anim.rot * k * dir; dy += anim.dy * k; sy += anim.sy * k; } }
  $('hum').setAttribute('transform', `translate(${px},${sc.gy})`);
  $('hf').setAttribute('transform', `translate(0,${dy}) rotate(${rot}) scale(${dir * sc.sc},${sc.sc * sy})`);

  CS.filter(s => s.c.scr === scr).forEach(s => {          // kediler yürür, durur, oturur
    const c = s.c, sad = isSad(c);
    if (sad && Math.abs(s.x - px) < 90){ s.dir = px > s.x ? 1 : -1; s.walking = false; }   // Hazal yaklaşınca durup ona bakar
    else if (s.wait > 0){ s.wait -= dt; s.walking = false; }
    else {
      const d = s.tx - s.x;
      if (Math.abs(d) < 4){ s.wait = 1.5 + Math.random() * 3; s.tx = 70 + Math.random() * 500; s.walking = false; }
      else { s.dir = d > 0 ? 1 : -1; s.x += s.dir * (sad ? 20 : 36) * dt; s.walking = true; }   // aç kedi yavaş yürür
    }
    if (s.mood !== sad){ s.mood = sad; setCatLook(s, sad); }
    const bob = s.walking ? -Math.abs(Math.sin(t / (sad ? 260 : 150))) * (sad ? 2 : 4) : 0;
    const breathe = s.walking ? 1 : 1 + Math.sin(t / 500) * 0.02;   // otururken nefes alır
    $('cat-' + c.id).setAttribute('transform', `translate(${s.x},${sc.gy + bob})`);
    $('cf-' + c.id).setAttribute('transform', `scale(${s.dir * FACE},1)`);
    $('cs-' + c.id).setAttribute('transform', `scale(1,${breathe})`);
    $('ct-' + c.id).setAttribute('transform', `translate(0,${-s.h - 16 + Math.sin(t / 300) * 2})`);
    if (sad && !found.has(c.id) && Math.abs(s.x - px) < 70){
      found.add(c.id); say(c.name + "'i buldun! " + (S.food >= c.cost ? "E'ye basıp mamayı ver." : 'Ama mamaların yok, markete git.'));
    }
  });

  const o = introOpen() ? null : nearest();
  drawPrompt(o);
  if (o) $('pk').setAttribute('transform', `translate(${o.x},${o.y + Math.sin(t / 200) * 3})`);

  if (bubble && t - bubble.t0 > 4500) { bubble = null; drawBubble(); }
  if (bubble && bubble.w){                               // balon Hazal'ı takip eder
    const top = sc.gy - 125 * sc.sc - 18, bx = Math.max(6, Math.min(VW - bubble.w - 6, px - bubble.w / 2)), by = Math.max(6, top - bubble.h);
    const a = Math.min(1, (t - bubble.t0) / 150, (4500 - (t - bubble.t0)) / 300);
    $('bubble').setAttribute('transform', `translate(${bx},${by})`); $('bubble').setAttribute('opacity', a);
    const tx = Math.max(14, Math.min(bubble.w - 14, px - bx));
    $('bb-t').setAttribute('d', `M${tx - 7} ${bubble.h - 1}L${tx} ${bubble.h + 10}L${tx + 7} ${bubble.h - 1}`);
  }

  setText('quest', objective().replace(/^Görev: /, ''));
  while (fx.length && t - fx[0].t0 > 1200) fx.shift();
  $('fx').innerHTML = fx.map(f => `<text x="${f.x}" y="${f.y - (t - f.t0) / 20}" text-anchor="middle" font-size="22" font-weight="600" fill="#f2b84b" stroke="#3a2618" stroke-width="3" paint-order="stroke" opacity="${1 - (t - f.t0) / 1200}" ${FONT}>${f.txt}</text>`).join('');
  requestAnimationFrame(frame);
}

// 9) İLK AÇILIŞ KARTI VE MENÜ
const introOpen = () => !$('intro').hidden;
function showIntro(on){ $('intro').hidden = !on; if (on) $('introOk').focus(); else try { localStorage.setItem('sokak-kedileri-intro', '1'); } catch {} }
$('introOk').addEventListener('click', () => showIntro(false));
$('intro').addEventListener('click', e => { if (e.target === $('intro')) showIntro(false); });
const menu = open => { $('menu').hidden = !open; $('menuBtn').setAttribute('aria-expanded', open); };
$('menuBtn').addEventListener('click', e => { e.stopPropagation(); menu($('menu').hidden); });
addEventListener('click', e => { if (!e.target.closest('.menu')) menu(false); });
$('help').addEventListener('click', () => { menu(false); showIntro(true); });
$('reset').addEventListener('click', () => {
  menu(false);
  if (confirm('Oyun sıfırlansın mı? Paran, maman ve kedilerin durumu silinecek.')) reset();
});

// 10) GİRDİ: klavye ve ekran tuşları
const keyOf = e => e.key.length === 1 ? e.key.toLowerCase() : e.key;
addEventListener('keydown', e => {
  if (introOpen()){ if (!e.repeat && e.key !== 'Tab'){ e.preventDefault(); showIntro(false); } return; }
  if (e.target.closest && e.target.closest('#menu, #menuBtn')) return;
  const k = keyOf(e);
  if (['ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  if (k === 'e' || k === ' ') return e.repeat ? 0 : act();
  keys.add(k);
});
addEventListener('keyup', e => keys.delete(keyOf(e)));
document.querySelectorAll('#pad button').forEach(b => {
  const k = b.dataset.k;
  b.addEventListener('pointerdown', e => { e.preventDefault(); if (introOpen()) return showIntro(false); k === 'act' ? act() : keys.add(k); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, () => keys.delete(k)));
});
addEventListener('resize', () => { promptKey = undefined; drawBubble(); });

$('stage').innerHTML = '<defs><filter id="soft" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="3"/></filter></defs>'
  + '<g id="bg"></g><g id="bt"></g><g id="cats"></g>' + HUM + '<g id="fx"></g><g id="prompt"></g><g id="bubble"></g>';
Object.values(SCREENS).forEach(s => { new Image().src = PLACES + s.img + '.jpg'; });   // görselleri önceden yükle
hud(); renderScr();
try { if (!localStorage.getItem('sokak-kedileri-intro')) showIntro(true); } catch { showIntro(true); }
say("Hazal'ın cebinde para da mama da yok. Kapıya yürü (→) ve E'ye bas, sokaktaki şişeleri topla.");
if (document.fonts) document.fonts.ready.then(() => { promptKey = undefined; drawBubble(); });   // yazı tipi gelince balonları yeniden ölç
requestAnimationFrame(frame);
