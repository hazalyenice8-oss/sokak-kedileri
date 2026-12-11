// Sokak Kedileri: tarayıcıda çalışan küçük bir kedi besleme simülatörü.
const $ = id => document.getElementById(id);
const KEY = 'sokak-kedileri-v2';

// 1) VERİ: yeni kedi eklemek için sadece buraya bir satır eklenir.
// rate: açlığın artma hızı, cost: bir besleme için gereken mama porsiyonu
const CATS = [
  {id:'tarcin', name:'Tarçın', color:'#e8873a', belly:'#fff1de', ink:'#1a1a24', rate:3, cost:1, start:80, note:'Hep aç. Bir tabak ona yetmez.'},
  {id:'gece',   name:'Gece',   color:'#2b2b36', belly:'#454560', ink:'#9be564', rate:1, cost:2, start:65, note:'Utangaç. Güvenmesi için iki porsiyon ister.'},
  {id:'duman',  name:'Duman',  color:'#8c97a6', belly:'#d5dbe3', ink:'#1a1a24', rate:2, cost:1, start:60, note:'Sakin, mahallenin yaşlısı.'},
  {id:'mozaik', name:'Mozaik', color:'#f4efe6', belly:'#ffffff', ink:'#1a1a24', rate:2, cost:1, start:70, note:'Üç renkli ve çok nazlı.', patch:true}
];
const PLACES = {ev:'Ev', market:'Market', sokak:'Sokak'};

// 2) DURUM: oyunun tüm sayıları tek nesnede
const fresh = () => ({money:50, food:0, loc:'ev', hunger:Object.fromEntries(CATS.map(c => [c.id, c.start]))});
function load(){ try { return JSON.parse(localStorage.getItem(KEY)) || fresh(); } catch { return fresh(); } }
function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }
let S = load(), busy = false, justMoved = false;
const isSad = c => S.hunger[c.id] >= 50;   // açlık 50 ve üstü: kedi üzgün
const say = t => { $('msg').textContent = t; };

// 3) EYLEMLER
function go(loc){
  S.loc = loc; justMoved = true; save(); render();
  say({ev:'Evdesin. İş yapıp para kazanabilirsin.', market:'Pati Market. Mama 10 ₺.', sokak:'Sokaktasın. Kediler seni bekliyor.'}[loc]);
}
function earn(n, text){
  if (busy) return;
  busy = true; S.money += n; say(text); save(); render();
  setTimeout(() => { busy = false; render(); }, 1200);
}
function buy(){
  if (S.money < 10) return say('Paran yetmiyor. Önce iş yap ya da şişe topla.');
  S.money -= 10; S.food += 1; say('Bir porsiyon mama aldın (−10 ₺).'); save(); render();
}
function feed(id){
  const c = CATS.find(k => k.id === id);
  if (S.food < c.cost) return say(c.name + ' için ' + c.cost + ' porsiyon lazım. Markete git.');
  S.food -= c.cost; S.hunger[id] = Math.max(0, S.hunger[id] - 60);
  say(c.name + ' karnını doyurdu ve mırlıyor.');
  if (CATS.every(k => !isSad(k))) say('Bütün kediler tok. Mahalle bu gece huzurlu.');
  save(); render();
}
function reset(){ S = fresh(); busy = false; save(); render(); say('Oyun sıfırlandı.'); }

// 4) ZAMAN: her 3 saniyede kediler biraz acıkır
setInterval(() => {
  const before = CATS.map(isSad);
  CATS.forEach(c => { S.hunger[c.id] = Math.min(100, S.hunger[c.id] + c.rate); });
  save();
  if (CATS.some((c, i) => isSad(c) !== before[i])) return render();   // ifade değiştiyse çiz
  CATS.forEach(c => { const b = $('bar-' + c.id); if (b) b.style.width = (100 - S.hunger[c.id]) + '%'; });
}, 3000);

// 5) ÇİZİM: sahneler, kediler ve oyuncu SVG şekilleriyle kodla çizilir
const SCENES = {
  ev: () => `<rect width="600" height="300" fill="#2a3555"/><rect y="262" width="600" height="38" fill="#4a3a35"/>
    <rect x="60" y="50" width="130" height="110" rx="6" fill="#0f1830" stroke="#f2b84b" stroke-width="5"/>
    <circle cx="140" cy="90" r="16" fill="#f6e7b0"/><path d="M125 160V50M60 105h130" stroke="#f2b84b" stroke-width="3"/>
    <rect x="340" y="190" width="200" height="72" rx="16" fill="#2f7f86"/><rect x="330" y="160" width="220" height="42" rx="16" fill="#3a97a0"/>
    <circle cx="270" cy="170" r="55" fill="#f2b84b" opacity=".13"/><path d="M270 262V165" stroke="#f2b84b" stroke-width="5"/><path d="M250 165l20-32 20 32z" fill="#f2b84b"/>`,
  market: () => {
    let cans = '';
    [95, 150, 205].forEach((y, r) => { cans += `<rect x="40" y="${y}" width="520" height="8" fill="#7a5a45"/>`;
      for (let i = 0; i < 12; i++) cans += `<rect x="${55 + i * 42}" y="${y - 26}" width="26" height="26" rx="5" fill="${['#f2b84b','#3a97a0','#d8553f','#8c97a6'][(i + r) % 4]}"/>`; });
    return `<rect width="600" height="300" fill="#34406a"/><rect y="262" width="600" height="38" fill="#4a3a35"/>
      <rect x="190" y="14" width="220" height="44" rx="10" fill="#f2b84b"/>
      <text x="300" y="44" text-anchor="middle" font-size="24" font-weight="600" fill="#1c2542" font-family="Fredoka,sans-serif">PATİ MARKET</text>
      ${cans}<rect x="400" y="218" width="170" height="44" fill="#7a5a45"/>`;
  },
  sokak: () => {
    let h = '', stones = '';
    [[20,110,150],[190,150,120],[360,100,160],[500,120,140]].forEach(([x, w, ht], i) => {
      h += `<rect x="${x}" y="${262 - ht}" width="${w}" height="${ht}" fill="#2a2f4d"/>`;
      for (let j = 0; j < 3; j++) h += `<rect x="${x + 14 + j * (w / 3)}" y="${262 - ht + 24}" width="16" height="22" rx="3" fill="${(i + j) % 2 ? '#f2b84b' : '#1c2542'}"/>`; });
    for (let i = 0; i < 14; i++) stones += `<ellipse cx="${20 + i * 44}" cy="${272 + (i % 2) * 14}" rx="18" ry="6" fill="#4b4960"/>`;
    return `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c2542"/><stop offset="1" stop-color="#e58a4b"/></linearGradient></defs>
      <rect width="600" height="300" fill="url(#sky)"/><circle cx="500" cy="50" r="22" fill="#f6e7b0"/>${h}
      <rect y="262" width="600" height="38" fill="#3d3a46"/>${stones}
      <path d="M580 262V120" stroke="#f2b84b" stroke-width="5"/><circle cx="580" cy="116" r="10" fill="#f6e7b0"/>`;
  }
};

function cat(c, x, y, sad){
  const k = c.color, ink = c.ink;
  const ears = sad
    ? `<path d="M-24 -70L-35 -86L-8 -82Z M24 -70L35 -86L8 -82Z" fill="${k}"/>`
    : `<path d="M-23 -74L-21 -98L-5 -84Z M23 -74L21 -98L5 -84Z" fill="${k}"/>`;
  const eyes = sad
    ? `<path d="M-15 -62a5.5 5.5 0 0 0 11 0Z M4 -62a5.5 5.5 0 0 0 11 0Z" fill="#fff"/><circle cx="-9.5" cy="-60" r="2.6" fill="${ink}"/><circle cx="9.5" cy="-60" r="2.6" fill="${ink}"/>
       <path d="M-16 -71L-4 -75M16 -71L4 -75" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"/>`
    : `<path d="M-15 -62q5.5 -8 11 0M4 -62q5.5 -8 11 0" stroke="${ink}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  const mouth = sad ? `<path d="M-5 -45q5 -4 10 0" stroke="${ink}" stroke-width="2" fill="none"/>`
                    : `<path d="M-7 -49q3.5 6 7 0q3.5 6 7 0" stroke="${ink}" stroke-width="2" fill="none"/>`;
  const patch = c.patch ? `<circle cx="-14" cy="-70" r="7" fill="#e8873a"/><circle cx="16" cy="-28" r="12" fill="#2b2b36"/><circle cx="-18" cy="-22" r="8" fill="#e8873a"/>` : '';
  return `<g transform="translate(${x},${y})"><g class="cat ${sad ? 'sad' : 'happy'}">
    <path class="tail" d="M26 -14q34 0 30 -44" stroke="${k}" stroke-width="11" fill="none" stroke-linecap="round"/>
    <ellipse cy="-26" rx="30" ry="26" fill="${k}"/><ellipse cy="-20" rx="16" ry="17" fill="${c.belly}"/>
    <ellipse cx="-14" cy="-3" rx="11" ry="6" fill="${k}"/><ellipse cx="14" cy="-3" rx="11" ry="6" fill="${k}"/>
    ${ears}<circle cy="-62" r="24" fill="${k}"/>${patch}${eyes}
    <path d="M-3 -54h6l-3 4z" fill="#f08a9b"/>${mouth}
    <path d="M-26 -52l-14 -2M-26 -48l-14 3M26 -52l14 -2M26 -48l14 3" stroke="#f3ead8" stroke-opacity=".6" stroke-width="1.5"/>
    <text x="24" y="-96" font-size="18">${sad ? '🐟?' : '♥'}</text></g></g>`;
}

function human(){
  const x = {ev:110, market:170, sokak:60}[S.loc];
  const walk = justMoved ? 'walkin' : ''; justMoved = false;
  return `<g transform="translate(${x},170)"><g class="${walk}"><g class="bob">
    <rect x="-13" y="62" width="11" height="34" rx="4" fill="#2f3b5c"/><rect x="2" y="62" width="11" height="34" rx="4" fill="#2f3b5c"/>
    <rect x="-21" y="10" width="42" height="58" rx="15" fill="#d8553f"/>
    <circle cy="-6" r="20" fill="#f1c08f"/><path d="M-21 -8a21 21 0 0 1 42 0q-21 -12 -42 0Z" fill="#3a2a24"/>
    <circle cx="-7" cy="-4" r="2.2" fill="#2a1a14"/><circle cx="7" cy="-4" r="2.2" fill="#2a1a14"/><path d="M-6 5q6 5 12 0" stroke="#2a1a14" stroke-width="2" fill="none"/>
    <rect x="16" y="30" width="26" height="28" rx="5" fill="#f2b84b"/><text x="29" y="50" text-anchor="middle" font-size="16" font-weight="600" fill="#1c2542" font-family="Fredoka,sans-serif">${S.food}</text>
  </g></g></g>`;
}

function render(){
  $('money').textContent = S.money; $('food').textContent = S.food;
  $('tabs').innerHTML = Object.entries(PLACES).map(([k, v]) => `<button class="${k === S.loc ? 'on' : ''}" data-go="${k}">${v}</button>`).join('');
  const cats = S.loc === 'sokak' ? CATS.map((c, i) => cat(c, 170 + i * 100, 262, isSad(c))).join('') : '';
  $('stage').innerHTML = SCENES[S.loc]() + cats + human();
  $('cats').innerHTML = S.loc !== 'sokak' ? '' : CATS.map(c => `<div class="card ${isSad(c) ? 'sad' : ''}"><b>${c.name}</b><small>${c.note}</small>
    <div class="bar"><i id="bar-${c.id}" style="width:${100 - S.hunger[c.id]}%"></i></div>
    <button data-feed="${c.id}">Besle (${c.cost} porsiyon)</button></div>`).join('');
  const b = busy ? 'disabled' : '';
  $('actions').innerHTML = {
    ev: `<button data-act="work" ${b}>İş yap (+15 ₺)</button>`,
    market: `<button data-act="buy">Mama al (−10 ₺)</button>`,
    sokak: `<button data-act="bottle" ${b}>Şişe topla (+5 ₺)</button>`
  }[S.loc];
}

document.addEventListener('click', e => {
  const t = e.target.closest('[data-go],[data-act],[data-feed],#reset'); if (!t) return;
  if (t.id === 'reset') return reset();
  if (t.dataset.go) return go(t.dataset.go);
  if (t.dataset.feed) return feed(t.dataset.feed);
  if (t.dataset.act === 'work') earn(15, 'Bir işi bitirdin, 15 ₺ kazandın.');
  if (t.dataset.act === 'bottle') earn(5, 'Boş şişeleri topladın, 5 ₺ kazandın.');
  if (t.dataset.act === 'buy') buy();
});
render();
