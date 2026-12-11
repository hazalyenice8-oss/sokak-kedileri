// Sokak Kedileri v3: ok tuşlarıyla yürüdüğün küçük bir kedi besleme simülatörü.
const $ = id => document.getElementById(id);
const KEY = 'sokak-kedileri-v3';

// 1) VERİ: yeni kedi için buraya bir satır ekle. rate: acıkma hızı, cost: gereken porsiyon, x: sokaktaki yeri
const CATS = [
  {id:'tarcin', name:'Tarçın', x:170, color:'#e8873a', belly:'#fff1de', ink:'#1a1a24', rate:3, cost:1, start:80},
  {id:'gece',   name:'Gece',   x:260, color:'#2b2b36', belly:'#454560', ink:'#9be564', rate:1, cost:2, start:65},
  {id:'duman',  name:'Duman',  x:350, color:'#8c97a6', belly:'#d5dbe3', ink:'#1a1a24', rate:2, cost:1, start:60},
  {id:'mozaik', name:'Mozaik', x:440, color:'#f4efe6', belly:'#ffffff', ink:'#1a1a24', rate:2, cost:1, start:70, patch:true}
];

// 2) DURUM
const fresh = () => ({money:50, food:0, hunger:Object.fromEntries(CATS.map(c => [c.id, c.start]))});
function load(){ try { return JSON.parse(localStorage.getItem(KEY)) || fresh(); } catch { return fresh(); } }
function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }
let S = load();
let loc = 'ev', px = 110, dir = 1, lock = 0, armUntil = 0, fading = false;
let bottles = null, got = 0;               // bottles: yerdeki şişelerin x konumları (görev yoksa null)
const keys = new Set(), found = new Set(), fx = [];
const isSad = c => S.hunger[c.id] >= 50;   // açlık 50 ve üstü: kedi üzgün
const say = t => { $('msg').textContent = t; };
const setText = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; };
const hud = () => { $('money').textContent = S.money; $('food').textContent = S.food; };
const pop = (txt, x) => fx.push({txt, x, t0: performance.now()});   // havada uçan yazı

// 3) EYLEMLER: E tuşuna basınca en yakındaki şey çalışır
function targets(){
  if (loc === 'ev') return [{x:545, label:'Kapıdan çık', run:() => enter('sokak', 100, 'Sokaktasın. Kedileri ara.')}];
  if (loc === 'market') return [
    {x:40, label:'Marketten çık', run:() => enter('sokak', 515, 'Sokaktasın.')},
    {x:470, label:'Mama al (10 ₺)', run:buy}];
  return [
    {x:60, label:'Eve gir', run:() => enter('ev', 500, 'Evdesin.')},
    {x:555, label:'Markete gir', run:() => enter('market', 80, 'Pati Market. Kasaya yürü, mama al.')},
    ...CATS.map(c => ({x:c.x, label:c.name + "'e mama ver (" + c.cost + " porsiyon)", run:() => feed(c.id)}))];
}
const nearest = () => targets().filter(o => Math.abs(o.x - px) < 42).sort((a, b) => Math.abs(a.x - px) - Math.abs(b.x - px))[0];
function act(){
  if (performance.now() < lock || fading) return;
  const o = nearest(); if (o) o.run(); else say('Burada yapacak bir şey yok.');
}
function enter(to, x, text){
  fading = true; $('stage').style.opacity = 0;
  setTimeout(() => { loc = to; px = x; renderBg(); $('stage').style.opacity = 1; fading = false; say(text); }, 220);
}
function buy(){
  if (S.money < 10) return say('Paran yetmiyor. Şişe toplayıp para kazan (Q).');
  armUntil = lock = performance.now() + 700;   // kol havaya kalkar
  S.money -= 10; S.food += 1; pop('−10 ₺', px); say('Mamayı aldın ve kasada ödedin.'); save(); hud();
}
function feed(id){
  const c = CATS.find(k => k.id === id);
  if (S.food < c.cost) return say(c.name + ' için ' + c.cost + ' porsiyon lazım. Markete git.');
  armUntil = lock = performance.now() + 700;
  S.food -= c.cost; S.hunger[id] = Math.max(0, S.hunger[id] - 60); found.delete(id);
  pop('♥', c.x); say(c.name + ' karnını doyurdu ve mırlıyor.');
  if (CATS.every(k => !isSad(k))) say('Bütün kediler tok. Mahalle bu gece huzurlu.');
  save(); hud(); renderBg();
}
function startBottles(){
  if (bottles) return;
  bottles = [125, 215, 305, 395]; got = 0; say('Çuvalı sırtına aldın. Sokaktaki şişeleri bul.');
  $('bottleBtn').disabled = true; renderBg();
}
function reset(){ S = fresh(); bottles = null; $('bottleBtn').disabled = false; found.clear(); loc = 'ev'; px = 110; save(); hud(); renderBg(); say('Oyun sıfırlandı.'); }

// 4) GÖREV METNİ
function objective(){
  if (bottles) return 'Görev: Şişeleri topla (' + got + '/' + (got + bottles.length) + ')' + (loc === 'sokak' ? '' : ' - sokağa çık');
  const c = CATS.find(isSad);
  if (!c) return 'Tüm kediler tok. İstersen şişe toplayıp para kazan (Q).';
  if (S.food < c.cost) return 'Görev: Markete git, ' + c.name + ' için mama al (' + c.cost + ' porsiyon)';
  if (loc !== 'sokak') return 'Görev: Sokağa çık, kediyi ara';
  return Math.abs(c.x - px) < 70 ? 'Görev: ' + c.name + "'e mamayı ver (E)" : 'Görev: Kediyi ara';
}

// 5) ZAMAN: her 3 saniyede kediler biraz acıkır
setInterval(() => {
  const before = CATS.map(isSad);
  CATS.forEach(c => { S.hunger[c.id] = Math.min(100, S.hunger[c.id] + c.rate); });
  save();
  if (CATS.some((c, i) => isSad(c) !== before[i])) renderBg();
}, 3000);

// 6) ÇİZİM: sahneler SVG şekilleriyle çizilir. Kendi sokak görsellerini sonra buraya ekleyebilirsin.
const SCENES = {
  ev: () => `<rect width="600" height="300" fill="#2a3555"/><rect y="262" width="600" height="38" fill="#4a3a35"/>
    <rect x="60" y="50" width="130" height="110" rx="6" fill="#0f1830" stroke="#f2b84b" stroke-width="5"/>
    <circle cx="140" cy="90" r="16" fill="#f6e7b0"/><path d="M125 160V50M60 105h130" stroke="#f2b84b" stroke-width="3"/>
    <rect x="250" y="195" width="170" height="67" rx="16" fill="#2f7f86"/><rect x="240" y="165" width="190" height="42" rx="16" fill="#3a97a0"/>
    <circle cx="205" cy="170" r="50" fill="#f2b84b" opacity=".13"/><path d="M205 262V165" stroke="#f2b84b" stroke-width="5"/><path d="M185 165l20-32 20 32z" fill="#f2b84b"/>
    <rect x="515" y="140" width="70" height="122" rx="6" fill="#7a5a45"/><circle cx="530" cy="205" r="5" fill="#f2b84b"/>`,
  market: () => {
    let c = '';
    [95, 150, 205].forEach((y, r) => { c += `<rect x="100" y="${y}" width="460" height="8" fill="#7a5a45"/>`;
      for (let i = 0; i < 10; i++) c += `<rect x="${112 + i * 44}" y="${y - 26}" width="26" height="26" rx="5" fill="${['#f2b84b','#3a97a0','#d8553f','#8c97a6'][(i + r) % 4]}"/>`; });
    return `<rect width="600" height="300" fill="#34406a"/><rect y="262" width="600" height="38" fill="#4a3a35"/>
      <rect x="190" y="14" width="220" height="44" rx="10" fill="#f2b84b"/>
      <text x="300" y="44" text-anchor="middle" font-size="24" font-weight="600" fill="#1c2542" font-family="Fredoka,sans-serif">PATİ MARKET</text>
      <rect x="10" y="140" width="65" height="122" rx="6" fill="#7a5a45"/><circle cx="62" cy="205" r="5" fill="#f2b84b"/>
      ${c}<rect x="400" y="218" width="170" height="44" fill="#7a5a45"/><rect x="500" y="194" width="40" height="24" rx="3" fill="#d8dce6"/>`;
  },
  sokak: () => {
    let h = '', st = '';
    [[20,110,150],[190,150,120],[360,100,160],[500,120,140]].forEach(([x, w, ht], i) => {
      h += `<rect x="${x}" y="${262 - ht}" width="${w}" height="${ht}" fill="#2a2f4d"/>`;
      for (let j = 0; j < 3; j++) h += `<rect x="${x + 14 + j * (w / 3)}" y="${262 - ht + 24}" width="16" height="22" rx="3" fill="${(i + j) % 2 ? '#f2b84b' : '#1c2542'}"/>`; });
    for (let i = 0; i < 14; i++) st += `<ellipse cx="${20 + i * 44}" cy="${272 + (i % 2) * 14}" rx="18" ry="6" fill="#4b4960"/>`;
    return `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c2542"/><stop offset="1" stop-color="#e58a4b"/></linearGradient></defs>
      <rect width="600" height="300" fill="url(#sky)"/><circle cx="500" cy="50" r="22" fill="#f6e7b0"/>${h}
      <rect y="262" width="600" height="38" fill="#3d3a46"/>${st}
      <rect x="42" y="212" width="36" height="50" rx="4" fill="#7a5a45"/><rect x="535" y="202" width="40" height="60" rx="4" fill="#7a5a45"/>
      <text x="555" y="196" text-anchor="middle" font-size="12" font-weight="600" fill="#f6e7b0" font-family="Fredoka,sans-serif">PATİ</text>`;
  }
};

function cat(c){
  const sad = isSad(c), k = c.color, ink = c.ink;
  const ears = sad ? `<path d="M-24 -70L-35 -86L-8 -82Z M24 -70L35 -86L8 -82Z" fill="${k}"/>`
                   : `<path d="M-23 -74L-21 -98L-5 -84Z M23 -74L21 -98L5 -84Z" fill="${k}"/>`;
  const eyes = sad
    ? `<path d="M-15 -62a5.5 5.5 0 0 0 11 0Z M4 -62a5.5 5.5 0 0 0 11 0Z" fill="#fff"/><circle cx="-9.5" cy="-60" r="2.6" fill="${ink}"/><circle cx="9.5" cy="-60" r="2.6" fill="${ink}"/>
       <path d="M-16 -71L-4 -75M16 -71L4 -75" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"/>`
    : `<path d="M-15 -62q5.5 -8 11 0M4 -62q5.5 -8 11 0" stroke="${ink}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  const mouth = sad ? `<path d="M-5 -45q5 -4 10 0" stroke="${ink}" stroke-width="2" fill="none"/>`
                    : `<path d="M-7 -49q3.5 6 7 0q3.5 6 7 0" stroke="${ink}" stroke-width="2" fill="none"/>`;
  const patch = c.patch ? `<circle cx="-14" cy="-70" r="7" fill="#e8873a"/><circle cx="16" cy="-28" r="12" fill="#2b2b36"/><circle cx="-18" cy="-22" r="8" fill="#e8873a"/>` : '';
  return `<g transform="translate(${c.x},262)"><g class="cat ${sad ? 'sad' : 'happy'}">
    <path class="tail" d="M26 -14q34 0 30 -44" stroke="${k}" stroke-width="11" fill="none" stroke-linecap="round"/>
    <ellipse cy="-26" rx="30" ry="26" fill="${k}"/><ellipse cy="-20" rx="16" ry="17" fill="${c.belly}"/>
    <ellipse cx="-14" cy="-3" rx="11" ry="6" fill="${k}"/><ellipse cx="14" cy="-3" rx="11" ry="6" fill="${k}"/>
    ${ears}<circle cy="-62" r="24" fill="${k}"/>${patch}${eyes}
    <path d="M-3 -54h6l-3 4z" fill="#f08a9b"/>${mouth}
    <path d="M-26 -52l-14 -2M-26 -48l-14 3M26 -52l14 -2M26 -48l14 3" stroke="#f3ead8" stroke-opacity=".6" stroke-width="1.5"/>
    <text x="24" y="-96" font-size="18">${sad ? '🐟?' : '♥'}</text></g></g>`;
}

// Oyuncu bir kez çizilir, her karede sadece konumu ve kol/bacak açıları değişir
const HUM = `<g id="hum"><g id="hf">
  <g id="sack" display="none"><ellipse cx="-30" cy="46" rx="16" ry="22" fill="#9b7a52"/><path d="M-37 26q7 -7 14 0" stroke="#6e5436" stroke-width="3" fill="none"/></g>
  <g id="legL"><rect x="-5.5" width="11" height="34" rx="4" fill="#2f3b5c"/></g><g id="legR"><rect x="-5.5" width="11" height="34" rx="4" fill="#2f3b5c"/></g>
  <rect x="-21" y="10" width="42" height="58" rx="15" fill="#d8553f"/>
  <circle cy="-6" r="20" fill="#f1c08f"/><path d="M-21 -8a21 21 0 0 1 42 0q-21 -12 -42 0Z" fill="#3a2a24"/>
  <circle cx="-7" cy="-4" r="2.2" fill="#2a1a14"/><circle cx="7" cy="-4" r="2.2" fill="#2a1a14"/><path d="M-6 5q6 5 12 0" stroke="#2a1a14" stroke-width="2" fill="none"/>
  <rect id="bag" x="-9" y="38" width="18" height="20" rx="4" fill="#f2b84b" display="none"/>
  <g id="arm"><rect x="-4.5" width="9" height="30" rx="4" fill="#d8553f"/><circle cy="31" r="5" fill="#f1c08f"/></g>
</g></g>`;

function renderBg(){
  $('bg').innerHTML = SCENES[loc]() + (loc === 'sokak' ? CATS.map(cat).join('') +
    (bottles || []).map(x => `<g transform="translate(${x},262)"><rect x="-5" y="-18" width="10" height="14" rx="3" fill="#5fbf8a"/><rect x="-2" y="-26" width="4" height="9" fill="#5fbf8a"/><rect x="-3" y="-15" width="2" height="8" fill="#fff" opacity=".5"/></g>`).join('') : '');
}

// 7) OYUN DÖNGÜSÜ: her karede hareket, animasyon ve yakın nesne kontrolü
let last = 0;
function frame(t){
  const dt = Math.min(0.05, (t - last) / 1000); last = t;
  const L = keys.has('ArrowLeft') || keys.has('a'), R = keys.has('ArrowRight') || keys.has('d');
  const moving = L !== R && t > lock && !fading;
  if (moving){ dir = R ? 1 : -1; px = Math.max(24, Math.min(576, px + dir * 170 * dt)); }
  const sw = moving ? Math.sin(t / 90) * 28 : 0;
  $('legL').setAttribute('transform', `translate(-7,62) rotate(${sw})`);
  $('legR').setAttribute('transform', `translate(7,62) rotate(${-sw})`);
  $('arm').setAttribute('transform', `translate(19,18) rotate(${t < armUntil ? -150 : moving ? -sw : 0})`);
  $('hum').setAttribute('transform', `translate(${px},170)`);
  $('hf').setAttribute('transform', `translate(0,${moving ? -Math.abs(Math.sin(t / 90)) * 4 : 0}) scale(${dir},1)`);
  $('sack').setAttribute('display', bottles ? 'inline' : 'none');
  $('bag').setAttribute('display', S.food > 0 ? 'inline' : 'none');

  if (bottles && loc === 'sokak'){             // şişelerin üstünden geçince topla
    const i = bottles.findIndex(b => Math.abs(b - px) < 20);
    if (i >= 0){
      bottles.splice(i, 1); got++; S.money += 5; pop('+5 ₺', px); save(); hud();
      if (!bottles.length){ bottles = null; $('bottleBtn').disabled = false; say('Çuval doldu! Toplam ' + got * 5 + ' ₺ kazandın.'); }
      renderBg();
    }
  }
  if (loc === 'sokak') CATS.forEach(c => {       // aç kediyi yaklaşınca "bulundu"
    if (isSad(c) && !found.has(c.id) && Math.abs(c.x - px) < 60){ found.add(c.id); say(c.name + "'i buldun! E'ye basıp mamayı ver."); }
  });
  const o = nearest();
  setText('hint', o ? 'E: ' + o.label : '');
  setText('quest', objective());
  while (fx.length && t - fx[0].t0 > 1200) fx.shift();
  $('fx').innerHTML = fx.map(f => `<text x="${f.x}" y="${130 - (t - f.t0) / 20}" text-anchor="middle" font-size="22" font-weight="600" fill="#f2b84b" opacity="${1 - (t - f.t0) / 1200}" font-family="Fredoka,sans-serif">${f.txt}</text>`).join('');
  requestAnimationFrame(frame);
}

// 8) GİRDİ: klavye ve ekran tuşları
const keyOf = e => e.key.length === 1 ? e.key.toLowerCase() : e.key;
addEventListener('keydown', e => {
  const k = keyOf(e);
  if (['ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  if (k === 'e' || k === ' ') return e.repeat ? 0 : act();
  if (k === 'q') return startBottles();
  keys.add(k);
});
addEventListener('keyup', e => keys.delete(keyOf(e)));
document.querySelectorAll('#pad button').forEach(b => {
  const k = b.dataset.k;
  b.addEventListener('pointerdown', () => k === 'act' ? act() : keys.add(k));
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, () => keys.delete(k)));
});
$('bottleBtn').addEventListener('click', e => { startBottles(); e.currentTarget.blur(); });
$('reset').addEventListener('click', e => { reset(); e.currentTarget.blur(); });

$('stage').innerHTML = '<g id="bg"></g>' + HUM + '<g id="fx"></g>';
hud(); renderBg(); requestAnimationFrame(frame);
