// Sokak Kedileri v4: yan kaydırmalı, ok tuşlarıyla yürüdüğün kedi besleme simülatörü.
const $ = id => document.getElementById(id);
const KEY = 'sokak-kedileri-v5', W = 2600, GY = 262;   // W: dünyanın genişliği, GY: zemin çizgisi

// 1) VERİ. rate: acıkma hızı, cost: gereken mama porsiyonu, lo-hi: kedinin dolaştığı aralık.
// img: assets/cats/ içindeki PNG'ler (<ad>-hungry.png ve <ad>-happy.png). FACE: kedi görselleri sağa bakıyorsa 1, sola bakıyorsa -1.
const FACE = 1;
const IMG = n => ({sad:`assets/cats/${n}-hungry.png`, happy:`assets/cats/${n}-happy.png`});
const CATS = [
  {id:'tarcin', name:'Tarçın', lo:420,  hi:800,  color:'#e8873a', belly:'#fff1de', ink:'#1a1a24', rate:3, cost:1, start:80, img:IMG('tabby-cat')},
  {id:'gece',   name:'Gece',   lo:850,  hi:1050, color:'#2b2b36', belly:'#454560', ink:'#9be564', rate:1, cost:2, start:65, img:IMG('black-cat')},
  {id:'pamuk',  name:'Pamuk',  lo:1550, hi:1900, color:'#f4efe6', belly:'#ffffff', ink:'#1a1a24', rate:2, cost:1, start:60, img:IMG('white-cat')},
  {id:'mozaik', name:'Mozaik', lo:2050, hi:2450, color:'#f4efe6', belly:'#ffffff', ink:'#1a1a24', rate:2, cost:1, start:70, img:IMG('calico-cat'), patch:true}
];
const BOTTLES = [260, 380, 560, 720, 940, 1080, 1480, 1620, 1790, 2000, 2200, 2400];   // yerdeki şişeler
const MARKET_X = 1330;

// 2) DURUM: Hazal'ın başta parası da mamasi da yok
const fresh = () => ({money:0, food:0, picked:[], hunger:Object.fromEntries(CATS.map(c => [c.id, c.start]))});
function load(){ try { return Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY))); } catch { return fresh(); } }
function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }
let S = load(), picked = new Set(S.picked);
let px = 90, dir = 1, lock = 0, armUntil = 0, armPose = -150, cam = 0;
const keys = new Set(), found = new Set(), fx = [];
const CS = CATS.map(c => ({c, x:(c.lo + c.hi) / 2, dir:1, tx:c.lo, wait:1, walking:false, mood:null}));   // kedilerin anlık durumu
const isSad = c => S.hunger[c.id] >= 50;   // açlık 50 ve üstü: kedi üzgün
const say = t => { $('msg').textContent = t; };
const setText = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; };
const hud = () => { $('money').textContent = S.money; $('food').textContent = S.food; };
const pop = (txt, x, y = 150) => fx.push({txt, x, y, t0: performance.now()});

// 3) EYLEMLER: E tuşuna basınca en yakındaki şey çalışır
function targets(){
  const t = [];
  BOTTLES.forEach((x, i) => { if (!picked.has(i)) t.push({x, y:205, label:'Şişeyi al (+5 ₺)', run:() => pick(i)}); });
  t.push({x:MARKET_X, y:165, label:'Mama al (10 ₺)', run:buy});
  CS.forEach(s => t.push({x:s.x, y:145, label:isSad(s.c) ? s.c.name + "'e mama ver (" + s.c.cost + " porsiyon)" : s.c.name + "'i sev",
    run:() => isSad(s.c) ? feed(s) : pet(s)}));
  return t;
}
const nearest = () => targets().filter(o => Math.abs(o.x - px) < 44).sort((a, b) => Math.abs(a.x - px) - Math.abs(b.x - px))[0];
function act(){
  if (performance.now() < lock) return;
  const o = nearest(); if (!o) return say('Burada yapacak bir şey yok.');
  dir = o.x >= px ? 1 : -1; o.run();
}
const doArm = (pose, ms) => { armPose = pose; armUntil = lock = performance.now() + ms; };
function pick(i){
  picked.add(i); S.picked = [...picked]; S.money += 5; doArm(-40, 400);
  pop('+5 ₺', BOTTLES[i], 200); say('Şişeyi çuvala attın: +5 ₺.'); save(); hud(); renderBottles();
}
function buy(){
  if (S.money < 10) return say('Paran yok! Sokaktaki şişeleri topla (E).');
  doArm(-150, 700); S.money -= 10; S.food += 1;
  pop('−10 ₺', px, 130); say('Mamayı aldın ve kasada ödedin.'); save(); hud();
}
function feed(s){
  const c = s.c;
  if (S.food < c.cost) return say(c.name + ' için ' + c.cost + ' porsiyon mama lazım. Markete git.');
  doArm(-70, 800); S.food -= c.cost; S.hunger[c.id] = Math.max(0, S.hunger[c.id] - 60); found.delete(c.id);
  pop('♥', s.x, 120); say(c.name + ' karnını doyurdu ve mırlıyor.'); save(); hud();
}
function pet(s){ doArm(-90, 900); pop('♥', s.x, 120); say(s.c.name + ' seni ısırmadan mırladı.'); }
function reset(){
  S = fresh(); picked = new Set(); found.clear(); px = 90; save(); hud(); renderBottles();
  say("Oyun sıfırlandı. Hazal'ın cebinde para da mama da yok."); 
}

// 4) GÖREV METNİ
function objective(){
  const s = CS.find(k => isSad(k.c));
  if (!s) return 'Tüm kediler tok! İstersen onları sev (E).';
  const c = s.c, need = Math.max(0, c.cost - S.food) * 10;
  if (S.food < c.cost) return S.money >= need
    ? 'Görev: Markete git, mama al (' + (MARKET_X > px ? 'sağa →' : '← sola') + ')'
    : 'Görev: Para lazım! Yerdeki şişeleri topla (E tuşu, +5 ₺)';
  const d = s.x - px;
  return Math.abs(d) < 70 ? 'Görev: ' + c.name + "'e mamayı ver (E)" : 'Görev: Aç kedi ' + c.name + "'i bul (" + (d > 0 ? 'sağda →' : '← solda') + ')';
}

// 5) ZAMAN: her 3 saniyede kediler biraz acıkır
setInterval(() => { CATS.forEach(c => { S.hunger[c.id] = Math.min(100, S.hunger[c.id] + c.rate); }); save(); }, 3000);

// 6) ÇİZİM: her şey SVG şekilleriyle çizilir
function worldArt(){
  const col = ['#3b4468', '#4a3f5e', '#33506b', '#5a4258'];
  let s = `<rect y="${GY}" width="${W}" height="38" fill="#3d3a46"/><rect x="2000" y="${GY}" width="600" height="38" fill="#6b6477"/>`;
  for (let i = 0; i < 58; i++) s += `<ellipse cx="${20 + i * 44}" cy="${272 + (i % 2) * 14}" rx="18" ry="6" fill="${i * 44 > 1980 ? '#7a7488' : '#4b4960'}"/>`;
  for (let x = -10, i = 0; x < 1980; x += 150, i++){
    if (x >= 1120 && x < 1470) continue;
    const h = 110 + (i * 37) % 60;
    s += `<rect x="${x}" y="${GY - h}" width="140" height="${h}" fill="${col[i % 4]}"/>`;
    for (let j = 0; j < 3; j++) s += `<rect x="${x + 16 + j * 40}" y="${GY - h + 22}" width="18" height="24" rx="3" fill="${(i + j) % 2 ? '#f2b84b' : '#1c2542'}"/>`;
  }
  s += `<rect x="38" y="212" width="42" height="50" rx="4" fill="#7a5a45"/><circle cx="46" cy="238" r="3" fill="#f2b84b"/>
    <text x="59" y="204" text-anchor="middle" font-size="12" font-weight="600" fill="#f6e7b0" font-family="Fredoka,sans-serif">EV</text>`;
  s += `<rect x="1140" y="110" width="310" height="152" fill="#34406a"/><rect x="1130" y="110" width="330" height="26" fill="#d8553f"/>
    <rect x="1190" y="60" width="210" height="40" rx="10" fill="#f2b84b"/>
    <text x="1295" y="88" text-anchor="middle" font-size="22" font-weight="600" fill="#1c2542" font-family="Fredoka,sans-serif">PATİ MARKET</text>
    <rect x="1280" y="170" width="100" height="56" rx="4" fill="#0f1830"/><rect x="1264" y="226" width="132" height="20" fill="#7a5a45"/><rect x="1150" y="210" width="70" height="52" fill="#9b7a52"/><rect x="1420" y="210" width="24" height="52" fill="#9b7a52"/>`;
  s += `<rect x="2000" y="150" width="600" height="112" fill="#2f6f8f"/><rect x="2000" y="150" width="600" height="12" fill="#f2b84b" opacity=".4"/>
    <path d="M2300 170h90l-10 16h-70z" fill="#1c2542"/><rect x="2330" y="156" width="30" height="14" fill="#1c2542"/><rect x="2000" y="214" width="600" height="4" fill="#cfd3dd"/>`;
  for (let x = 2010; x < 2600; x += 60) s += `<rect x="${x}" y="206" width="4" height="12" fill="#cfd3dd"/>`;
  s += `<rect x="2150" y="238" width="80" height="8" fill="#7a5a45"/><rect x="2158" y="246" width="6" height="16" fill="#7a5a45"/><rect x="2216" y="246" width="6" height="16" fill="#7a5a45"/>`;
  [300, 700, 1000, 1550, 1900].forEach(x => { s += `<circle cx="${x}" cy="150" r="46" fill="#f2b84b" opacity=".12"/><path d="M${x} ${GY}V140" stroke="#1c2542" stroke-width="5"/><circle cx="${x}" cy="138" r="8" fill="#f6e7b0"/>`; });
  return s;
}
function farArt(){
  let s = '';
  for (let i = 0; i < 14; i++) s += `<rect x="${i * 150}" y="${190 - (90 + (i * 37) % 70)}" width="110" height="${90 + (i * 37) % 70 + 72}" fill="#232a47"/>`;
  return s;
}

function catArt(c, sad){
  if (c.img) return `<image href="${sad ? c.img.sad : c.img.happy}" x="-75" y="-135" width="150" height="135" preserveAspectRatio="xMidYMax meet"/>`;
  const k = c.color, ink = c.ink;
  const ears = sad ? `<path d="M-24 -70L-35 -86L-8 -82Z M24 -70L35 -86L8 -82Z" fill="${k}"/>` : `<path d="M-23 -74L-21 -98L-5 -84Z M23 -74L21 -98L5 -84Z" fill="${k}"/>`;
  const eyes = sad
    ? `<path d="M-15 -62a5.5 5.5 0 0 0 11 0Z M4 -62a5.5 5.5 0 0 0 11 0Z" fill="#fff"/><circle cx="-9.5" cy="-60" r="2.6" fill="${ink}"/><circle cx="9.5" cy="-60" r="2.6" fill="${ink}"/><path d="M-16 -71L-4 -75M16 -71L4 -75" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"/>`
    : `<path d="M-15 -62q5.5 -8 11 0M4 -62q5.5 -8 11 0" stroke="${ink}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  const mouth = sad ? `<path d="M-5 -45q5 -4 10 0" stroke="${ink}" stroke-width="2" fill="none"/>` : `<path d="M-7 -49q3.5 6 7 0q3.5 6 7 0" stroke="${ink}" stroke-width="2" fill="none"/>`;
  const patch = c.patch ? `<circle cx="-14" cy="-70" r="7" fill="#e8873a"/><circle cx="16" cy="-28" r="12" fill="#2b2b36"/><circle cx="-18" cy="-22" r="8" fill="#e8873a"/>` : '';
  return `<g class="${sad ? 'sad' : 'happy'}"><path class="tail" d="M26 -14q34 0 30 -44" stroke="${k}" stroke-width="11" fill="none" stroke-linecap="round"/>
    <ellipse cy="-26" rx="30" ry="26" fill="${k}"/><ellipse cy="-20" rx="16" ry="17" fill="${c.belly}"/>
    <ellipse cx="-14" cy="-3" rx="11" ry="6" fill="${k}"/><ellipse cx="14" cy="-3" rx="11" ry="6" fill="${k}"/>
    ${ears}<circle cy="-62" r="24" fill="${k}"/>${patch}${eyes}<path d="M-3 -54h6l-3 4z" fill="#f08a9b"/>${mouth}
    <path d="M-26 -52l-14 -2M-26 -48l-14 3M26 -52l14 -2M26 -48l14 3" stroke="#f3ead8" stroke-opacity=".6" stroke-width="1.5"/></g>`;
}

const HUM = `<g id="hum"><g id="hf">
  <g id="sack" display="none"><ellipse cx="-30" cy="46" rx="16" ry="22" fill="#9b7a52"/><path d="M-37 26q7 -7 14 0" stroke="#6e5436" stroke-width="3" fill="none"/></g>
  <g id="legL"><rect x="-5.5" width="11" height="34" rx="4" fill="#2f3b5c"/></g><g id="legR"><rect x="-5.5" width="11" height="34" rx="4" fill="#2f3b5c"/></g>
  <rect x="-21" y="10" width="42" height="58" rx="15" fill="#d8553f"/>
  <circle cy="-6" r="20" fill="#f1c08f"/><path d="M-21 -8a21 21 0 0 1 42 0q-21 -12 -42 0Z" fill="#3a2a24"/>
  <circle cx="-7" cy="-4" r="2.2" fill="#2a1a14"/><circle cx="7" cy="-4" r="2.2" fill="#2a1a14"/><path d="M-6 5q6 5 12 0" stroke="#2a1a14" stroke-width="2" fill="none"/>
  <rect id="bag" x="-9" y="38" width="18" height="20" rx="4" fill="#f2b84b" display="none"/>
  <g id="arm"><rect x="-4.5" width="9" height="30" rx="4" fill="#d8553f"/><circle cy="31" r="5" fill="#f1c08f"/></g>
</g></g>`;

function renderBottles(){
  $('bt').innerHTML = BOTTLES.map((x, i) => picked.has(i) ? '' :
    `<g transform="translate(${x},${GY})"><rect x="-6" y="-20" width="12" height="16" rx="3" fill="#5fbf8a"/><rect x="-2.5" y="-29" width="5" height="10" fill="#5fbf8a"/><rect x="-3.5" y="-17" width="2.5" height="9" fill="#fff" opacity=".55"/></g>`).join('');
}

// 7) OYUN DÖNGÜSÜ: hareket, kediler, kamera, animasyon
let last = 0;
function frame(t){
  const dt = Math.min(0.05, (t - last) / 1000); last = t;
  const L = keys.has('ArrowLeft') || keys.has('a'), R = keys.has('ArrowRight') || keys.has('d');
  const moving = L !== R && t > lock;
  if (moving){ dir = R ? 1 : -1; px = Math.max(24, Math.min(W - 24, px + dir * 170 * dt)); }
  const sw = moving ? Math.sin(t / 90) * 28 : 0;
  const arm = t < armUntil ? armPose + (armPose === -90 ? Math.sin(t / 90) * 14 : 0) : moving ? -sw : 0;
  $('legL').setAttribute('transform', `translate(-7,62) rotate(${sw})`);
  $('legR').setAttribute('transform', `translate(7,62) rotate(${-sw})`);
  $('arm').setAttribute('transform', `translate(19,18) rotate(${arm})`);
  $('hum').setAttribute('transform', `translate(${px},170)`);
  $('hf').setAttribute('transform', `translate(0,${moving ? -Math.abs(Math.sin(t / 90)) * 4 : 0}) scale(${dir},1)`);
  $('sack').setAttribute('display', S.picked.length ? 'inline' : 'none');
  $('bag').setAttribute('display', S.food > 0 ? 'inline' : 'none');

  CS.forEach(s => {                                   // kediler kendi başına dolaşır
    const c = s.c, sad = isSad(c);
    if (sad && Math.abs(s.x - px) < 90){ s.dir = px > s.x ? 1 : -1; s.walking = false; }   // Hazal yaklaşınca durup bakar
    else if (s.wait > 0){ s.wait -= dt; s.walking = false; }
    else {
      const d = s.tx - s.x;
      if (Math.abs(d) < 4){ s.wait = 1 + Math.random() * 2.5; s.tx = c.lo + Math.random() * (c.hi - c.lo); s.walking = false; }
      else { s.dir = d > 0 ? 1 : -1; s.x += s.dir * (sad ? 24 : 42) * dt; s.walking = true; }   // aç kedi yavaş yürür
    }
    const bob = s.walking ? -Math.abs(Math.sin(t / (sad ? 230 : 140))) * (sad ? 2 : 4) : 0;
    $('cat-' + c.id).setAttribute('transform', `translate(${s.x},${GY + bob})`);
    $('cf-' + c.id).setAttribute('transform', `scale(${s.dir * FACE},1)`);
    if (s.mood !== sad){ s.mood = sad; $('cb-' + c.id).innerHTML = catArt(c, sad); $('ct-' + c.id).textContent = sad ? '🐟?' : '♥'; }
    if (sad && !found.has(c.id) && Math.abs(s.x - px) < 70){
      found.add(c.id); say(c.name + "'i buldun! " + (S.food >= c.cost ? "E'ye basıp mamayı ver." : 'Ama mamaların yok, markete git.'));
    }
  });

  cam = Math.max(0, Math.min(W - 600, px - 300));
  $('world').setAttribute('transform', `translate(${-cam},0)`);
  $('far').setAttribute('transform', `translate(${-cam * 0.5},0)`);
  const o = nearest();
  $('prompt').innerHTML = o ? `<g transform="translate(${o.x},${o.y + Math.sin(t / 200) * 3})"><rect x="-14" y="-14" width="28" height="28" rx="7" fill="#f2b84b"/><text y="7" text-anchor="middle" font-size="20" font-weight="600" fill="#1c2542" font-family="Fredoka,sans-serif">E</text></g>` : '';
  setText('hint', o ? 'E: ' + o.label : '');
  setText('quest', objective());
  while (fx.length && t - fx[0].t0 > 1200) fx.shift();
  $('fx').innerHTML = fx.map(f => `<text x="${f.x}" y="${f.y - (t - f.t0) / 20}" text-anchor="middle" font-size="22" font-weight="600" fill="#f2b84b" opacity="${1 - (t - f.t0) / 1200}" font-family="Fredoka,sans-serif">${f.txt}</text>`).join('');
  requestAnimationFrame(frame);
}

// 8) GİRDİ: klavye ve ekran tuşları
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

$('stage').innerHTML = `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c2542"/><stop offset="1" stop-color="#e58a4b"/></linearGradient></defs>
  <rect width="600" height="300" fill="url(#sky)"/><circle cx="520" cy="50" r="22" fill="#f6e7b0"/>
  <g id="far">${farArt()}</g>
  <g id="world">${worldArt()}<g id="bt"></g>
    ${CATS.map(c => `<g id="cat-${c.id}"><g id="cf-${c.id}"><g id="cb-${c.id}"></g></g><text id="ct-${c.id}" y="-100" x="24" font-size="18"></text></g>`).join('')}
    ${HUM}<g id="fx"></g><g id="prompt"></g></g>`;
hud(); renderBottles();
say("Hazal'ın cebinde para da mama da yok. Yürü (← →), yerdeki şişeyi görünce E'ye bas.");
requestAnimationFrame(frame);
