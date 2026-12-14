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
const fresh = () => ({money:0, food:0, basket:0, picked:[], hunger:Object.fromEntries(CATS.map(c => [c.id, c.start]))});
function load(){ try { return Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY))); } catch { return fresh(); } }
function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }
let S = load(), picked = new Set(S.picked);
let scr = 'ev', px = 250, dir = 1, lock = 0, fading = false, anim = null;
const keys = new Set(), found = new Set(), fx = [];
const CS = CATS.map(c => ({c, x:150 + Math.random() * 350, dir:1, tx:300, wait:1, walking:false, mood:null}));   // kedilerin anlık durumu
const isSad = c => S.hunger[c.id] >= 50;   // açlık 50 ve üstü: kedi aç ve üzgün
const say = t => { $('msg').textContent = t; };
const setText = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; };
const hud = () => { $('money').textContent = S.money; $('food').textContent = S.food; $('basket').textContent = S.basket; };
const pop = (txt, x, y) => fx.push({txt, x, y, t0: performance.now()});
const gy = () => SCREENS[scr].gy;

// 4) EYLEMLER: E tuşuna basınca en yakındaki şey çalışır
function targets(){
  const g = gy(), t = [];
  (BOTTLES[scr] || []).forEach(x => { if (!picked.has(scr + ':' + x)) t.push({x, y:g - 40, label:'Şişeyi al (+5 ₺)', run:() => pick(scr + ':' + x, x)}); });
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
  picked.add(key); S.picked = [...picked]; S.money += 5; doAnim(450, 16, 0, -0.12);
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
  S = fresh(); picked = new Set(); found.clear(); scr = 'ev'; px = 250; save(); hud(); renderScr();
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
setInterval(() => { CATS.forEach(c => { S.hunger[c.id] = Math.min(100, S.hunger[c.id] + c.rate); }); save(); }, 3000);

// 7) ÇİZİM
const HUM = `<g id="hum"><ellipse rx="22" ry="5" fill="#000" opacity=".25"/><g id="hf">
  <svg x="-21.5" y="-125" width="43" height="125" viewBox="1136 80 466 1410"><image href="${HAZAL}" width="2720" height="1530"/></svg></g></g>`;

function renderScr(){
  const sc = SCREENS[scr];
  $('bg').innerHTML = `<rect width="${VW}" height="${VH}" fill="#2a3555"/><image href="${PLACES}${sc.img}.jpg" width="${VW}" height="${VH}" preserveAspectRatio="xMidYMid slice"/>
    <rect x="10" y="10" width="${sc.name.length * 8.5 + 20}" height="24" rx="12" fill="#1c2542" opacity=".75"/>
    <text x="20" y="27" font-size="13" fill="#f3ead8" font-family="Fredoka,sans-serif">${sc.name}</text>`;
  $('cats').innerHTML = CS.filter(s => s.c.scr === scr).map(s => { s.mood = null; const id = s.c.id; return `<g id="cat-${id}"><ellipse rx="34" ry="5" fill="#000" opacity=".22"/>
    <g id="cf-${id}"><g id="cs-${id}"><image id="ci-${id}" x="-50" y="-84" width="100" height="84" preserveAspectRatio="xMidYMax meet"/></g></g>
    <text id="ct-${id}" y="-92" text-anchor="middle" font-size="16"></text></g>`; }).join('');
  renderBottles();
}
function renderBottles(){
  $('bt').innerHTML = (BOTTLES[scr] || []).map(x => picked.has(scr + ':' + x) ? '' :
    `<g transform="translate(${x},${gy()})"><ellipse rx="9" ry="2.5" fill="#000" opacity=".25"/><rect x="-5" y="-20" width="10" height="17" rx="3" fill="#5fbf8a" stroke="#1c2542" stroke-width="1"/><rect x="-2" y="-28" width="4" height="9" fill="#5fbf8a" stroke="#1c2542" stroke-width="1"/><rect x="-3" y="-16" width="2" height="9" fill="#fff" opacity=".6"/></g>`).join('');
}

// 8) OYUN DÖNGÜSÜ: yürüme, kediler, sahne geçişi, animasyon
let last = 0;
function frame(t){
  const dt = Math.min(0.05, (t - last) / 1000); last = t;
  const L = keys.has('ArrowLeft') || keys.has('a'), R = keys.has('ArrowRight') || keys.has('d');
  const sc = SCREENS[scr], moving = L !== R && t > lock && !fading;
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
    const bob = s.walking ? -Math.abs(Math.sin(t / (sad ? 260 : 150))) * (sad ? 2 : 4) : 0;
    const breathe = s.walking ? 1 : 1 + Math.sin(t / 500) * 0.02;   // otururken nefes alır
    $('cat-' + c.id).setAttribute('transform', `translate(${s.x},${sc.gy + bob})`);
    $('cf-' + c.id).setAttribute('transform', `scale(${s.dir * FACE},1)`);
    $('cs-' + c.id).setAttribute('transform', `scale(1,${breathe})`);
    if (s.mood !== sad){ s.mood = sad; $('ci-' + c.id).setAttribute('href', sad ? c.img.sad : c.img.happy); $('ct-' + c.id).textContent = sad ? '🐟?' : '♥'; }
    if (sad && !found.has(c.id) && Math.abs(s.x - px) < 70){
      found.add(c.id); say(c.name + "'i buldun! " + (S.food >= c.cost ? "E'ye basıp mamayı ver." : 'Ama mamaların yok, markete git.'));
    }
  });

  const o = nearest();
  $('prompt').innerHTML = o ? `<g transform="translate(${o.x},${o.y + Math.sin(t / 200) * 3})"><rect x="-14" y="-14" width="28" height="28" rx="7" fill="#f2b84b" stroke="#1c2542" stroke-width="2"/><text y="7" text-anchor="middle" font-size="20" font-weight="600" fill="#1c2542" font-family="Fredoka,sans-serif">E</text></g>` : '';
  setText('hint', o ? 'E: ' + o.label : '');
  setText('quest', objective());
  while (fx.length && t - fx[0].t0 > 1200) fx.shift();
  $('fx').innerHTML = fx.map(f => `<text x="${f.x}" y="${f.y - (t - f.t0) / 20}" text-anchor="middle" font-size="22" font-weight="600" fill="#f2b84b" stroke="#1c2542" stroke-width="3" paint-order="stroke" opacity="${1 - (t - f.t0) / 1200}" font-family="Fredoka,sans-serif">${f.txt}</text>`).join('');
  requestAnimationFrame(frame);
}

// 9) GİRDİ: klavye ve ekran tuşları
const keyOf = e => e.key.length === 1 ? e.key.toLowerCase() : e.key;
addEventListener('keydown', e => {
  const k = keyOf(e);
  if (['ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  if (k === 'e' || k === ' ') return e.repeat ? 0 : act();
  keys.add(k);
});
addEventListener('keyup', e => keys.delete(keyOf(e)));
document.querySelectorAll('#pad button').forEach(b => {
  const k = b.dataset.k;
  b.addEventListener('pointerdown', () => k === 'act' ? act() : keys.add(k));
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, () => keys.delete(k)));
});
$('reset').addEventListener('click', e => { reset(); e.currentTarget.blur(); });

$('stage').innerHTML = '<g id="bg"></g><g id="bt"></g><g id="cats"></g>' + HUM + '<g id="fx"></g><g id="prompt"></g>';
Object.values(SCREENS).forEach(s => { new Image().src = PLACES + s.img + '.jpg'; });   // görselleri önceden yükle
hud(); renderScr();
say("Hazal'ın cebinde para da mama da yok. Kapıya yürü (→) ve E'ye bas, sokaktaki şişeleri topla.");
requestAnimationFrame(frame);
