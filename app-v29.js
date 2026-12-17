// Sokak Kedileri v29
const $ = id => document.getElementById(id);
const KEY = 'sokak-kedileri-v8', VW = 640, VH = 360;
const PLACES = 'assets/places/', HZ = 'assets/hazal2/';
// Telefon/tablet: dokunmatik ekranlarda daha hafif resimler ve efektler (oyun kasmasın)
const LITE = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 600;
const PIMG = n => PLACES + n + (LITE && n === 'street-long2' ? '-m' : '') + '.webp';

// 1) DÜNYA
// Her yer, yan yana dizilen resimlerden oluşur. Resimler kenarlarında üst üste binip yumuşakça geçer, kamera Hazal'ı takip eder.
// z = resim büyütme (sokakta cepheler büyük görünsün diye 1.45), blend = geçiş genişliği,
// gf = Hazal'ın bastığı yerin resim yüksekliğine oranı, sc = Hazal'ın boy çarpanı
const WORLDS = {
  ev: {z:1, blend:140, panels:[{name:'Ev', img:'home', gf:.93, sc:1.25}]},
  // Sokak tek parça uzun resim (iki 21:9 resim, çınar ağacının gövdesinden birleştirildi).
  // areas: resmin hangi kısmının hangi yer olduğu (sol üstteki tabela ve görev ipuçları için)
  street: {z:1.45, yShift:.04, blend:0, aspect:4861 / 1104, panels:[{id:'s0', name:"Hazal'ın sokağı", img:'street-long2', gf:.892, sc:1.15}],
    areas:[[.22, "Hazal'ın sokağı"], [.31, 'Fırın'], [.5, 'Market önü'], [.79, 'Park'], [1, 'Sahil']]},
  // Market tek parça geniş (21:9) resim: giriş → meyve-sebze → fırın rafı → mama reyonu → kasa (semaverin yanında) → çıkış kapısı.
  // Kamera yakın (z 1.5): girişte sadece meyve-sebze tarafı görünür, mama reyonu yürüdükçe ortaya çıkar.
  // yShift: resmin altından ne kadar kırpılacağı (boş zemin gider, üstte tabelalar görünür)
  market: {z:1.4, yShift:.05, blend:0, aspect:2576 / 1104, panels:[{name:'Market', img:'market-inside', gf:.93, sc:2.0}]}
};
const G = w => { const W = WORLDS[w], ph = VH * W.z, pw = ph * (W.aspect || 16 / 9); return {pw, ph, top:VH - ph + ph * (W.yShift || 0), step:pw - W.blend}; };
const WW = () => { const g = G(scr); return (WORLDS[scr].panels.length - 1) * g.step + g.pw; };   // dünyanın genişliği
const LX = (w, i, f) => { const g = G(w); return i * g.step + f * g.pw; };                       // i. resimde, genişliğin f oranındaki nokta
function at(x){                                                                                  // bir noktadaki zemin, boy ve yer adı
  const P = WORLDS[scr].panels, g = G(scr), f = Math.max(0, Math.min(P.length - 1, (x - g.pw / 2) / g.step));
  const i = Math.floor(f), j = Math.min(P.length - 1, i + 1), k = f - i, gfy = p => g.top + p.gf * g.ph;
  return {gy:gfy(P[i]) + (gfy(P[j]) - gfy(P[i])) * k, sc:P[i].sc + (P[j].sc - P[i].sc) * k, name:areaName(scr, x) || P[Math.round(f)].name};
}
function areaName(w, x){ const A = WORLDS[w].areas; if (!A) return null; const f = x / G(w).pw; return (A.find(a => f <= a[0]) || A[A.length - 1])[1]; }
const DOOR = {home:LX('street', 0, .0796), market:LX('street', 0, .3446)};                     // sokaktaki kapılar (Hazal'ın pembe evi, marketin cam kapısı)
const TREE = LX('street', 0, .502);                                                                   // ortadaki çınar ağacı
const IN = {evExit:575, mIn:LX('market', 0, .065), mStart:LX('market', 0, .12), shelf:LX('market', 0, .528), pay:LX('market', 0, .70), mExit:LX('market', 0, .945)};
// Banklar: x = oturulacak yer, gf = bankın ayaklarının bastığı yer, seat = oturağın yüksekliği (resim yüksekliğine oranla)
const BENCHES = [{name:'Park', x:LX('street', 0, .6727), gf:.892, seat:.824}, {name:'Sahil', x:LX('street', 0, .9124), gf:.892, seat:.832}];
const VEND = LX('street', 0, .4485), SACK_MAX = 10, BOTTLE_PRICE = 5;   // geri dönüşüm otomatı marketin sağında; çuval 10 şişe alır
// 20 şişe yeri: sokak boyunca eşit aralıklı
let SLOTS = Array.from({length:20}, (_, i) => LX('street', 0, .03 + i * .0495));

// 2) KEDİLER: panel = oturduğu sokak, f = sokaktaki yeri, rate = acıkma hızı, cost = bir öğünde kaç porsiyon yer
const IMG = n => ({sad:`assets/cats/${n}-hungry.webp`, happy:`assets/cats/${n}-happy.webp`});
const CATS = [
  {id:'tarcin', name:'Tarçın', dat:"Tarçın'a", acc:"Tarçın'ı", panel:0, f:.165, rate:3, cost:1, start:80, img:IMG('tabby-cat')},
  {id:'gece',   name:'Gece',   dat:"Gece'ye", acc:"Gece'yi", panel:0, f:.272, rate:1, cost:2, start:65, img:IMG('black-cat')},
  {id:'pamuk',  name:'Pamuk',  dat:"Pamuk'a", acc:"Pamuk'u", panel:0, f:.585, rate:2, cost:1, start:60, img:IMG('white-cat')},
  {id:'mozaik', name:'Mozaik', dat:"Mozaik'e", acc:"Mozaik'i", panel:0, f:.83, rate:2, cost:1, start:70, img:IMG('calico-cat')}
];
// Kedinin orijinal resimdeki boyutu (görseller bu alana kırpıldı)
const CROP = {
  'black-cat-happy':[870,1097], 'black-cat-hungry':[865,1048], 'calico-cat-happy':[1248,1262], 'calico-cat-hungry':[1372,888],
  'tabby-cat-happy':[812,1117], 'tabby-cat-hungry':[855,1048], 'white-cat-happy':[1100,1208], 'white-cat-hungry':[951,1190]
};
const CAT_K = 0.045;
// Şişeler kedilere, otomata ve kapılara çok yakın durmasın, yoksa E tuşu yanlış şeyi seçer
const AVOID = [...CATS.map(c => LX('street', c.panel, c.f)), VEND, DOOR.home, DOOR.market, TREE, ...BENCHES.map(b => b.x)];
// Kapı, kedi, bank, otomat ve ağaçtan uzak aday yerler seçilir, aralarından 20 tanesi eşit aralıkla alınır
{ const W = G('street').pw, cand = [];
  for (let x = 50; x < W - 40; x += 20) if (AVOID.every(a => Math.abs(x - a) > 75)) cand.push(x);
  // en geniş aralığı bul: soldan sağa, aralarında en az g kadar boşluk bırakarak 20 yer seç
  const pick = g => { const r = []; cand.forEach(c => { if (!r.length || c - r[r.length - 1] >= g) r.push(c); }); return r; };
  let g = 200; while (g > 20 && pick(g).length < SLOTS.length) g -= 5;
  const r = pick(g); SLOTS = SLOTS.map((_, i) => r[Math.round(i * (r.length - 1) / (SLOTS.length - 1))]); }
const PRICE = {kuru:10, yas:20}, FOOD_NAME = {kuru:'kuru mama', yas:'yaş mama'};

// 3) DURUM (ilk girişte sokakta 3 altın şişe olur)
const fresh = () => ({money:0, food:{kuru:0, yas:0}, basket:{kuru:0, yas:0}, sack:false, sackN:0, sackGold:0, intro:false, fedRound:{},
  bottles:SLOTS.map((_, i) => [3, 7, 13].includes(i) ? 2 : 1), gifts:[], refill:false, hunger:Object.fromEntries(CATS.map(c => [c.id, c.start])),
  love:Object.fromEntries(CATS.map(c => [c.id, 0])), giftAt:{}, badges:{}, earned:0, clock:540, sound:true});
function load(){
  try { const s = Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY)));
    if (!Array.isArray(s.bottles) || s.bottles.length !== SLOTS.length) s.bottles = SLOTS.map(() => 1);
    s.love = Object.assign(fresh().love, s.love); return s; }
  catch { return fresh(); }
}
function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }
let S = load();
let scr = 'ev', px = 250, dir = 1, lock = 0, fading = false, camX = 0, phase = 0;
const keys = new Set(), found = new Set(), fx = [], bowls = [], left = [];   // left: kasaya bırakılan mamalar
const CS = CATS.map(c => ({c, x:LX('street', c.panel, c.f), dir:-1, mood:null, h:50, meowAt:0, petAt:0, loveDrawn:-1}));
const isSad = c => S.hunger[c.id] >= 50;
const nFood = () => S.food.kuru + S.food.yas, nBasket = () => S.basket.kuru + S.basket.yas;
let bubble = null;
const say = t => { $('msg').textContent = t; bubble = {t, t0:performance.now()}; drawBubble(); };
const setText = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; };
const setAttr = (e, k, v) => { v = String(v); if (e.getAttribute(k) !== v) e.setAttribute(k, v); };   // sadece değişince yaz
const hud = () => { $('badgesBtn').textContent = 'Rozetler (' + Object.keys(S.badges).length + '/' + BADGES.length + ')'; $('soundBtn').textContent = 'Ses: ' + (S.sound ? 'Açık' : 'Kapalı'); $('sackChip').hidden = !S.sack; $('sackN').textContent = S.sackN; $('money').textContent = S.money; $('basket').textContent = nBasket(); $('fk').textContent = S.food.kuru; $('fy').textContent = S.food.yas; };
const pop = (txt, x, y, small) => fx.push({txt, x, y, small, t0:performance.now()});
const gy = () => at(px).gy;

// 4) EYLEMLER: E tuşuna basınca en yakındaki şey çalışır
function targets(){
  const g = gy(), t = [];
  if (scr === 'street'){
    const bottle = (x, gold, take) => t.push({x, y:at(x).gy - 38, small:true, label:!S.sack ? 'Önce çuvalını al' : S.sackN >= SACK_MAX ? 'Çuval dolu' : gold ? 'Altın şişe al!' : 'Şişe al',
      run:() => !S.sack ? say('Şişeleri koyacak çuvalın yok. Görevlerdeki "Şişe topla" butonuna bas.')
        : S.sackN >= SACK_MAX ? say('Çuvalın doldu (10 şişe). Marketin yanındaki otomata git, şişeleri at.') : pick(x, gold, take)});
    SLOTS.forEach((x, i) => { if (S.bottles[i]) bottle(x, S.bottles[i] === 2, () => { S.bottles[i] = 0; }); });
    S.gifts.forEach(g => bottle(g.x, g.g === 2, () => { S.gifts = S.gifts.filter(o => o !== g); }));
    BENCHES.forEach(b => t.push({x:b.x, y:at(b.x).gy - 90, r:50, label:'Bankta otur', run:() => sitDown(b)}));
    t.push({x:VEND, y:at(VEND).gy - 112, r:55, label:S.sackN ? 'Şişeleri otomata at (' + sackValue() + ' ₺)' : 'Geri dönüşüm otomatı', run:recycle});
    t.push({x:DOOR.home, y:g - 110, label:'Eve gir', run:() => enter(DOOR.home, 'ev', 520, 'Evdesin.')});
    t.push({x:DOOR.market, y:g - 110, label:'Markete gir', run:() => enter(DOOR.market, 'market', IN.mStart, 'Markete girdin. Mama reyonu ileride, sağa yürü (→).')});
    CS.forEach(s => t.push({x:s.x, y:at(s.x).gy - 80, r:58, label:isSad(s.c) ? s.c.dat + ' mama ver' + (s.c.cost > 1 ? ' (' + s.c.cost + ' porsiyon yer)' : '') : s.c.acc + ' sev', run:() => isSad(s.c) ? feed(s) : pet(s)}));
  }
  if (scr === 'ev') t.push({x:IN.evExit, y:g - 130, label:'Sokağa çık', run:() => enter(IN.evExit, 'street', DOOR.home, "Hazal'ın sokağındasın. Sağa doğru yürürsen fırını ve marketi görürsün.")});
  if (scr === 'market'){
    t.push({x:IN.mIn, y:g - 130, label:'Girişten çık', run:() => enter(IN.mIn, 'street', DOOR.market, 'Market önündesin.')});
    t.push({x:IN.shelf, y:g - 150, label:'Mama seç', run:shelf});
    t.push({x:IN.pay, y:g - 140, label:'Kasada öde', run:pay});
    t.push({x:IN.mExit, y:g - 150, label:'Çıkış kapısı', run:() => enter(IN.mExit, 'street', DOOR.market, 'Marketten çıktın. Aç kedileri bul!')});
  }
  return t;
}
const nearest = () => targets().filter(o => Math.abs(o.x - px) < (o.r || 40)).sort((a, b) => Math.abs(a.x - px) - Math.abs(b.x - px))[0];
function act(){
  if (!gameStarted) return;
  if (sitA){ if (sitA.k >= 1) standUp(); return; }
  if (performance.now() < lock || fading || choiceOpen()) return;
  const o = nearest(); if (!o) return say('Burada yapacak bir şey yok.');
  dir = o.x >= px ? 1 : -1; o.run();
}
// Uzanma hareketi: Hazal hedefin önüne geçer, dizlerini kırıp eğilir, eliyle uzanır.
// kind: 'bottle' (şişeyi alıp çuvala atar), 'feed' (mama kabını yere koyar, sonra kediyi sever), 'pet' (kediyi sever)
let reachA = null;
function reach(x, kind, ms, onGrab, onDrop){
  dir = x >= px ? 1 : -1;
  reachA = {t0:performance.now(), dur:ms, kind, onGrab, onDrop, grabbed:false, dropped:false,
    px0:px, pxT:Math.max(24, Math.min(WW() - 24, x - dir * ({bottle:28, recycle:52}[kind] || 46)))};
  lock = reachA.t0 + ms;
}
function go(to, x, text){
  fading = true; $('stage').style.opacity = 0;
  const ready = worldReady[to] || (worldReady[to] = Promise.all(worldImgs(to).map(loadImg)));   // o yerin resimleri inmediyse bekle
  Promise.all([ready, new Promise(r => setTimeout(r, 220))]).then(() => {
    scr = to; px = x; camX = camTarget(); renderScr(); $('stage').style.opacity = 1; fading = false; appearT0 = performance.now(); if (text) say(text); });
}
// Kapıdan geçiş: Hazal kapıya yürür, içeri adım atıp kaybolur; yeni yerde kapının önünde belirir
let enterA = null, appearT0 = -1e9;
function enter(door, to, x, text){ enterA = {t0:performance.now(), px0:px, door, to, x, text}; dir = door >= px ? 1 : -1; lock = enterA.t0 + 1e6; }
// Tam ekran görünüm: sahne pencerenin oranına uyar. Geniş ekranda yol daha uzun görünür,
// dikey telefonda kamera yaklaşır. Görüntü hep alttan (zeminden) hizalanır.
let view = {w:VW, h:VH};
function fitView(){
  const r = Math.max(.3, innerWidth / Math.max(1, innerHeight));
  let h = VH, w = h * r;
  if (w > WW()){ w = WW(); h = w / r; }
  view = {w, h}; $('stage').setAttribute('viewBox', `0 ${VH - h} ${w} ${h}`);

}
const viewW = () => view.w, viewTop = () => VH - view.h;
const pxPerUnit = () => innerHeight / view.h;
const hdrUnits = () => (document.querySelector('.top').offsetHeight + 6) / pxPerUnit();
const camTarget = () => Math.max(0, Math.min(WW() - viewW(), px - viewW() / 2));

let heldGold = false, lastHeldGold = false;
function pick(x, gold, take){
  reach(x, 'bottle', 1300,
    () => { heldGold = gold; take(); save(); renderBottles(); sfx(660, .06); },
    () => {
      S.sackN++; if (gold) S.sackGold++;
      pop(gold ? '+1 altın şişe!' : '+1 şişe', px, gy() - 112, !gold); hud(); sfx(gold ? 1175 : 880, .09);
      award('ilk-sise'); if (gold) award('altin');
      const left = S.bottles.filter(b => b).length;
      if (left <= 5 && !S.refill){ S.refill = true; nextRefill = Date.now() + 6000; }
      // Balon sadece önemli anlarda çıkar; her şişede küçük "+1 şişe" yazısı yeter
      if (S.sackN >= SACK_MAX) say('Çuvalın doldu! Marketin yanındaki otomata git, şişeleri at.');
      else if (gold) say('Altın şişe! Otomatta 20 ₺ eder.');
      else if (S.refill && left === 5) say('Sokakta az şişe kaldı, yavaş yavaş yenileri gelecek.');
      save();
    });
}
// Altın şişe ihtimali: parası ve maması bitmiş oyuncuya çok, ikisi de olana az
function goldChance(){
  const broke = S.money < 10 && nFood() + nBasket() === 0 && sackValue() + S.money < 10;
  if (broke) return .4;
  if (S.money >= 20 && nFood() >= 2) return .03;
  return .1;
}
const sackValue = () => S.sackGold * 20 + (S.sackN - S.sackGold) * BOTTLE_PRICE;
// Geri dönüşüm otomatı: Hazal şişeleri çuvaldan tek tek alıp makineye atar, her şişe 5 ₺
let vendBlink = -1e9, vendAmount = 5, sackOutT0 = -1e9;
function recycle(){
  if (!S.sackN) return say(S.sack ? 'Çuvalında şişe yok. Önce yerdeki şişeleri topla.' : 'Burası geri dönüşüm otomatı. Şişe başı 5 ₺, altın şişe 20 ₺. Önce "Şişe topla" butonuna bas.');
  const n = S.sackN, value = sackValue();
  reach(VEND, 'recycle', 300 + n * 800 + 200, null, () => {
    S.sack = false; sackOutT0 = performance.now(); save(); hud(); award('otomat');
    say(n + ' şişe attın, ' + value + ' ₺ kazandın! Çuvalın boşaldı. Şimdi markete gir ve mama al.');
  });
  reachA.n = n; reachA.done = 0; reachA.gold = S.sackGold;   // önce altın şişeler atılır
}
// Mama reyonu: kuru ya da yaş mama seçilir, sepete eklenir
function shelf(){
  choose('Hangi mamayı sepete koyalım? (Sepet ' + basketTotal() + ' ₺ · Paran ' + S.money + ' ₺)', [
    {label:'Kuru mama · 10 ₺', note:'Kediyi biraz doyurur', run:() => addBasket('kuru')},
    {label:'Yaş mama · 20 ₺', note:'Kediyi tamamen doyurur', run:() => addBasket('yas')},
    {label:'Vazgeç', run:() => {}}
  ]);
}
function addBasket(type){
  S.basket[type]++; pop('+1 ' + FOOD_NAME[type], px, gy() - 140); save(); hud();
  say((type === 'kuru' ? 'Kuru' : 'Yaş') + ' mamayı sepete koydun. Başka mama da seçebilir ya da kasaya gidebilirsin (→).');
}
const basketTotal = () => S.basket.kuru * PRICE.kuru + S.basket.yas * PRICE.yas;
function pay(){
  if (!nBasket()) return say('Sepetin boş. Önce mama reyonundan mama seç (←).');
  const total = basketTotal();
  if (S.money >= total) return buy(S.basket.kuru, S.basket.yas);
  // Para yetmiyor: uyarı ver, mamaları tek tek kasaya bıraktır
  const opts = [];
  if (S.basket.kuru) opts.push({label:'1 kuru mamayı bırak', note:'Sepetten 10 ₺ düşer (sepette ' + S.basket.kuru + ' kuru var)', run:() => leave('kuru')});
  if (S.basket.yas) opts.push({label:'1 yaş mamayı bırak', note:'Sepetten 20 ₺ düşer (sepette ' + S.basket.yas + ' yaş var)', run:() => leave('yas')});
  opts.push({label:'Vazgeç', run:() => {}});
  sfx(220, .15);
  choose('Fazla mama aldın! Sepet ' + total + ' ₺, paran ' + S.money + ' ₺. ' + (total - S.money) + ' ₺ eksik.', opts);
}
// Mamayı kasanın yanına bırakır; para yetince ödemeyi sorar
function leave(type){
  S.basket[type]--; left.push({type, x:IN.pay + 30 + left.length * 9}); save(); hud();
  pop('−1 ' + FOOD_NAME[type], px, gy() - 140);
  if (!nBasket()) return say('Bütün mamaları kasaya bıraktın. Sepetin boş.');
  const total = basketTotal();
  if (S.money < total) return pay();
  choose('Mamayı kasaya bıraktın. Sepet şimdi ' + total + ' ₺, paran ' + S.money + ' ₺. Ödeyelim mi?', [
    {label:'Öde (' + total + ' ₺)', note:[S.basket.kuru && S.basket.kuru + ' kuru', S.basket.yas && S.basket.yas + ' yaş'].filter(Boolean).join(', ') + ' mama', run:() => buy(S.basket.kuru, S.basket.yas)},
    {label:'Bir mama daha bırak', run:() => pay2()},
    {label:'Vazgeç', run:() => {}}
  ]);
}
function pay2(){
  const opts = [];
  if (S.basket.kuru) opts.push({label:'1 kuru mamayı bırak', note:'Sepette ' + S.basket.kuru + ' kuru var', run:() => leave('kuru')});
  if (S.basket.yas) opts.push({label:'1 yaş mamayı bırak', note:'Sepette ' + S.basket.yas + ' yaş var', run:() => leave('yas')});
  opts.push({label:'Vazgeç', run:() => {}});
  choose('Hangi mamayı bırakalım?', opts);
}
function buy(k, y, rest){
  const cost = k * PRICE.kuru + y * PRICE.yas;
  S.money -= cost; S.food.kuru += k; S.food.yas += y; S.basket = rest ? {kuru:0, yas:0} : {kuru:S.basket.kuru - k, yas:S.basket.yas - y};
  pop('−' + cost + ' ₺', px, gy() - 140); sfx(520, .1); save(); hud();
  say('Ödedin: ' + [k && k + ' kuru', y && y + ' yaş'].filter(Boolean).join(' ve ') + ' mama. Sağdaki çıkış kapısından çık (→) ve kedileri bul.');
}
function feed(s){
  const c = s.c, ok = ['kuru', 'yas'].filter(t => S.food[t] >= c.cost);
  const por = c.cost > 1 ? c.name + ' çok aç, ' + c.cost + ' porsiyon yer. ' : '';
  if (!ok.length) return say(por + (c.cost > 1 && nFood() ? 'Aynı türden ' + c.cost + ' mama lazım, sende yetmiyor. Markete git.' : c.name + ' aç ama maman yok. Markete git.'));
  const opts = ok.map(t => ({label:(t === 'kuru' ? 'Kuru' : 'Yaş') + ' mama' + (c.cost > 1 ? ' × ' + c.cost : ''),
    note:(t === 'kuru' ? 'Biraz doyurur' : 'Tamamen doyurur') + ' (' + S.food[t] + ' tane var)', run:() => giveFood(s, t)}));
  opts.push({label:'Vazgeç', run:() => {}});
  const short = ['kuru', 'yas'].filter(t => S.food[t] > 0 && S.food[t] < c.cost).map(t => S.food[t] + ' ' + (t === 'kuru' ? 'kuru' : 'yaş') + ' mama yetmez.');
  choose(por + (short.length ? short.join(' ') + ' ' : '') + c.dat + ' hangi mamayı verelim?', opts);
}
function giveFood(s, type){
  const c = s.c;
  S.food[type] -= c.cost; S.hunger[c.id] = Math.max(0, S.hunger[c.id] - (type === 'yas' ? 100 : 60)); found.delete(c.id);
  S.fedRound[c.id] = true; addLove(c, type === 'yas' ? 2 : 1); award('ilk-mama'); save(); hud();   // bu turda doyuruldu: tur bitene kadar acıkmaz
  const allFed = CATS.every(k => S.fedRound[k.id]);
  reach(s.x, 'feed', 2600,
    () => { bowls.push({x:s.x + (px < s.x ? -24 : 24), t0:performance.now(), type}); sfx(440, .08); },   // kabı yere koyar
    () => {
      pop(type === 'yas' ? '♥♥' : '♥', s.x, at(s.x).gy - 70); meow(.06);
      if (allFed){                                                 // 4/4: tur tamam, kediler yavaş yavaş yeniden acıkmaya başlar
        S.fedRound = {}; award('tur'); save(); sfx(660, .1); setTimeout(() => sfx(880, .1), 120); setTimeout(() => sfx(1100, .14), 240);
        say('Harika! Dört kedinin hepsini doyurdun. Parktaki ya da sahildeki bir bankta dinlenebilirsin.');
      } else say(c.name + ' ' + (c.cost > 1 ? c.cost + ' porsiyon ' : '') + FOOD_NAME[type] + 'sını yedi, sen de onu sevdin. Mırlıyor! (' + Object.keys(S.fedRound).length + '/4)');
    });
}
function pet(s){
  reach(s.x, 'pet', 1700, null, () => {
    pop('♥', s.x, at(s.x).gy - 70); meow(.05);
    const now = Date.now(), gain = now - s.petAt > 20000; s.petAt = now;   // sevmek 20 saniyede bir kalp kazandırır
    if (gain && S.love[s.c.id] < 5){ addLove(s.c, 1); say(s.c.name + ' seni sevdi. Dostluğunuz arttı!'); }
    else say(s.c.name + ' mırlıyor.');
    save();
  });
}
// Dostluk: 0-5 kalp. 3 kalpte kedi arada bir sana şişe getirir, 5 kalpte daha sık getirir.
function addLove(c, n){
  const before = S.love[c.id]; S.love[c.id] = Math.min(5, before + n);
  if (before < 3 && S.love[c.id] >= 3){ S.giftAt[c.id] = Date.now() + 15000; setTimeout(() => say(c.name + ' seni çok sevdi! Artık arada bir sana şişe getirecek.'), 2600); }
  if (S.love[c.id] >= 5) award('dost');
}
// Miyav sesi (tarayıcıda üretilir)
function meow(vol = .05){
  if (!S.sound) return;
  try { AC = AC || new AudioContext(); const n = AC.currentTime, o = AC.createOscillator(), f = AC.createBiquadFilter(), g = AC.createGain(), b = 520 + Math.random() * 160;
    o.type = 'sawtooth'; o.frequency.setValueAtTime(b, n); o.frequency.linearRampToValueAtTime(b * 1.55, n + .14); o.frequency.linearRampToValueAtTime(b * 1.05, n + .48);
    f.type = 'bandpass'; f.Q.value = 3; f.frequency.setValueAtTime(800, n); f.frequency.linearRampToValueAtTime(1700, n + .16); f.frequency.linearRampToValueAtTime(700, n + .48);
    g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(vol, n + .05); g.gain.linearRampToValueAtTime(vol * .7, n + .32); g.gain.linearRampToValueAtTime(0, n + .52);
    o.connect(f).connect(g).connect(AC.destination); o.start(n); o.stop(n + .55); } catch {}
}
// Rozetler
const BADGES = [
  ['ilk-sise', 'İlk şişe', 'İlk şişeni çuvala attın.'], ['otomat', 'Geri dönüşümcü', 'Şişeleri otomata attın.'],
  ['altin', 'Altın şişe', 'Nadir bir altın şişe buldun.'], ['ilk-mama', 'Mama zamanı', 'Bir kediyi ilk kez besledin.'],
  ['tur', 'Mahallenin kahramanı', 'Dört kedinin hepsini doyurdun.'], ['hediye', 'Kedi hediyesi', 'Bir kedi sana şişe getirdi.'],
  ['dost', 'Can dostu', 'Bir kediyle 5 kalbe ulaştın.'], ['kumbara', 'Kumbara', 'Otomattan toplam 100 ₺ kazandın.'],
  ['gece', 'Gece kuşu', 'Gece vakti sokakta dolaştın.'], ['bank', 'Keyif molası', 'Bir bankta oturup dinlendin.']];
const MEDAL = (on = true) => `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M13 2h6l3 12h-6zM27 2h-6l-3 12h6z" fill="${on ? '#c8603a' : '#aaa'}"/>
  <circle cx="20" cy="25" r="12" fill="${on ? '#f2b84b' : '#ccc'}" stroke="${on ? '#b5832a' : '#999'}" stroke-width="2"/>
  <path d="M20 18l2.2 4.5 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7z" fill="${on ? '#fff8ea' : '#eee'}"/></svg>`;
const toasts = [];
function award(id){
  if (S.badges[id]) return;
  S.badges[id] = Date.now(); save(); hud();
  const b = BADGES.find(x => x[0] === id); toasts.push(b);
  if (toasts.length === 1) showToast();
}
function showToast(){
  const b = toasts[0]; if (!b) return;
  $('toast').innerHTML = MEDAL() + `<div><b>Yeni rozet: ${b[1]}</b><small>${b[2]}</small></div>`; $('toast').classList.add('show');
  sfx(784, .08); setTimeout(() => sfx(1047, .12), 110);
  setTimeout(() => { $('toast').classList.remove('show'); setTimeout(() => { toasts.shift(); showToast(); }, 400); }, 3200);
}
function showBadges(){
  $('badgeCount').textContent = '(' + Object.keys(S.badges).length + '/' + BADGES.length + ')';
  $('badgeList').innerHTML = BADGES.map(b => `<li class="${S.badges[b[0]] ? '' : 'off'}">${MEDAL(!!S.badges[b[0]])}<div><b>${b[1]}</b><small>${b[2]}</small></div></li>`).join('');
  $('badges').hidden = false; $('badgesOk').focus();
}
// Küçük ses efekti
let AC = null;
function sfx(f, d){
  if (!S.sound) return;
  try { AC = AC || new AudioContext(); const o = AC.createOscillator(), g = AC.createGain(), n = AC.currentTime;
    o.type = 'triangle'; o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(f * 1.5, n + d);
    g.gain.setValueAtTime(.08, n); g.gain.exponentialRampToValueAtTime(.001, n + d + .08);
    o.connect(g).connect(AC.destination); o.start(n); o.stop(n + d + .1); } catch {}
}
// Bankta oturma: Hazal banka yürür, oturur. Otururken zaman hızlı akar. Ok ya da E ile kalkar.
let sitA = null;
function sitDown(b){
  const g = G('street');
  sitA = {b, t0:performance.now(), px0:px, k:0, up:false, seatY:g.top + b.seat * g.ph, note:0};
  dir = b.x >= px ? 1 : -1; lock = sitA.t0 + 1e6;
  award('bank');
  const done = !CS.some(k => isSad(k.c));
  say((done ? 'Görevler bitti, biraz dinlen! ' : '') + 'Bankta oturuyorsun, zaman hızlı akıyor. Kalkmak için ok tuşuna ya da E\'ye bas.');
}
function standUp(){ if (sitA && !sitA.up){ sitA.up = true; sitA.t1 = performance.now(); } }

// "Şişe topla" butonu: Hazal'ın beline çuval belirir
let sackT0 = -1e9;
function startBottles(){
  if (S.sack) return;
  S.sack = true; sackT0 = performance.now(); save(); sfx(520, .12);
  say(scr === 'street' ? "Çuvalını beline bağladın! Yerdeki yeşil şişelerin yanına gidip E'ye bas." : "Çuvalını beline bağladın! Kapıdan sokağa çık (→), şişeler orada.");
}
function reset(){
  S = fresh(); found.clear(); bowls.length = 0; left.length = 0; scr = 'ev'; px = 250; camX = 0; save(); hud(); renderScr(); showIntro(0);
}

// 5) GÖREVLER: üstteki liste ve altındaki yol tarifi
function arrow(x){
  if (scr === 'market') return 'önce marketten çık';
  if (scr === 'ev') return 'önce evden çık';
  return Math.abs(x - px) < 40 ? 'burada' : x > px ? 'sağa →' : '← sola';
}
function quest(){
  const sad = CS.filter(k => isSad(k.c)), fed = CS.length - sad.length;
  // Önce elindeki mamayla doyurabileceğin kedileri göster, sonra en yakındakini
  const canEat = k => ['kuru', 'yas'].some(t => S.food[t] >= k.c.cost), feedable = sad.filter(canEat);
  const s = (feedable.length ? feedable : sad).sort((a, b) => scr === 'street' ? Math.abs(a.x - px) - Math.abs(b.x - px) : a.x - b.x)[0];
  const canFeed = s && ['kuru', 'yas'].some(t => S.food[t] >= s.c.cost);
  let step, hint;
  if (!s){ step = 5; const bn = BENCHES.reduce((a, b) => Math.abs(b.x - px) < Math.abs(a.x - px) ? b : a);
    hint = sitA ? 'Dinleniyorsun... Kediler acıkınca yeni tur başlar.' : 'Görevler bitti! ' + bn.name + 'taki bankta dinlenebilirsin (' + arrow(bn.x) + ') ya da kedileri sev.'; }
  else if (canFeed){ step = 4; hint = Math.abs(s.x - px) < 58 && scr === 'street' ? s.c.dat + ' mama ver (E)' : 'Aç kedi ' + s.c.name + (s.c.cost > 1 ? ' (' + s.c.cost + ' porsiyon)' : '') + ': ' + areaName('street', s.x) + ' (' + arrow(s.x) + ')'; }
  else if (nBasket()){ step = 3; hint = scr === 'market' ? 'Kasaya git ve öde (→)' : 'Markete dön, kasada öde (' + arrow(DOOR.market) + ')'; }
  else if (S.money >= PRICE.kuru){ step = 3; hint = scr === 'market' ? 'Mama reyonuna git, mama seç' : 'Markete git (' + arrow(DOOR.market) + ')'; }
  else if (S.sack && S.sackN >= SACK_MAX){ step = 2; hint = 'Çuval dolu! Otomata git: Market önü (' + arrow(VEND) + ')'; }
  else if (S.sack && S.sackN){ step = 2; hint = 'Çuvalda ' + S.sackN + ' şişe var. Otomata at (' + arrow(VEND) + ') ya da toplamaya devam et.'; }
  else if (!S.sack){ step = 1; hint = 'Paran yok. "Şişe topla" butonuna bas, çuvalını al.'; }
  else { step = 1; hint = scr === 'street' ? 'Yerdeki yeşil şişeleri topla (E). Otomatta şişe başı 5 ₺.' : 'Sokağa çık ve şişe topla (' + arrow(0) + ')'; }
  return {step, hint, fed};
}
function renderQuests(){
  const q = quest();
  document.querySelectorAll('#qlist li').forEach(li => {
    const n = +li.dataset.q; li.classList.toggle('done', q.step > n); li.classList.toggle('now', q.step === n);
  });
  setText('qfed', q.fed + '/4');
  setText('qhint', q.hint);
  $('questBtn').hidden = S.sack;
}

// 6) ZAMAN: kediler acıkır, şişeler azalınca yenilenir
let nextRefill = 0, hungerTick = 0, nextGoldUp = 0;   // şişeler 5'e inince 6-10 saniyede bir yeni şişe çıkar
setInterval(() => {
  const fast = sitA && !sitA.up ? 6 : 1;                            // bankta otururken zaman 6 kat hızlı akar
  S.clock = (S.clock + 3 * fast) % 1440; updateClock();                    // 1 saniye = oyunda 3 dakika (bir gün 8 dakika)
  const now = Date.now();
  if (goldChance() >= .4 && now >= nextGoldUp && S.bottles.filter(b => b === 2).length < 3){
    nextGoldUp = now + 20000;
    const green = S.bottles.map((b, i) => b === 1 && !(scr === 'street' && Math.abs(SLOTS[i] - px) < 60) ? i : -1).filter(i => i >= 0);
    if (green.length){ S.bottles[green[Math.floor(Math.random() * green.length)]] = 2; renderBottles(); }
  }
  CS.forEach(k => {                                                // can dostları arada bir yanına şişe bırakır
    const c = k.c;
    if (S.love[c.id] >= 3 && !isSad(c) && !S.gifts.some(g => g.cat === c.id) && now >= (S.giftAt[c.id] || 0)){
      const side = Math.random() < .5 ? -1 : 1;
      S.gifts.push({x:k.x + side * 62, g:Math.random() < goldChance() * 2 ? 2 : 1, cat:c.id, seen:false});
      S.giftAt[c.id] = now + (S.love[c.id] >= 5 ? 40000 : 70000) + Math.random() * 20000; renderBottles();
    }
  });
  // Acıkma: bu turda doyurulan kedi, dört kedi de doyana kadar tok kalır. Diğerleri her 3 saniyede biraz acıkır (eskisinin yarısı hızda).
  hungerTick += fast;
  if (hungerTick >= 3){ const n = Math.floor(hungerTick / 3); hungerTick %= 3;
    CATS.forEach(c => { if (!S.fedRound[c.id]) S.hunger[c.id] = Math.min(100, S.hunger[c.id] + c.rate / 2 * n); }); }
  if (S.refill && Date.now() >= nextRefill){
    nextRefill = Date.now() + 6000 + Math.random() * 4000;
    const miss = S.bottles.map((b, i) => b ? -1 : i).filter(i => i >= 0 && !(scr === 'street' && Math.abs(SLOTS[i] - px) < 60));
    if (miss.length) S.bottles[miss[Math.floor(Math.random() * miss.length)]] = Math.random() < goldChance() ? 2 : 1;   // altın şişe ihtimali duruma göre
    if (S.bottles.every(b => b)) S.refill = false;
    renderBottles();
  }
  save();
}, 1000);

// Gün ışığı: saate göre sahnenin üstüne renk (sabah turuncu, öğlen yok, akşam turuncu, gece lacivert)
const TINT = [[0, 40, 50, 110, .55], [5, 40, 50, 110, .55], [6.5, 255, 175, 125, .22], [8, 255, 255, 255, 0], [16.5, 255, 255, 255, 0],
  [18.5, 255, 130, 60, .4], [20, 95, 70, 140, .48], [21, 40, 50, 110, .55], [24, 40, 50, 110, .55]];
function tintAt(h){
  for (let i = 1; i < TINT.length; i++) if (h <= TINT[i][0]){
    const a = TINT[i - 1], b = TINT[i], k = (h - a[0]) / (b[0] - a[0]), m = j => a[j] + (b[j] - a[j]) * k;
    return {c:`rgb(${m(1) | 0},${m(2) | 0},${m(3) | 0})`, a:m(4)};
  }
  return {c:'#fff', a:0};
}
const hour = () => S.clock / 60, isNight = () => hour() >= 20.5 || hour() < 5.5;
let clockNight = null;
function updateClock(){
  const m = Math.floor(S.clock / 5) * 5;   // saat 5 dakikalık adımlarla görünür
  setText('clock', String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'));
  const night = hour() >= 19.5 || hour() < 6;
  if (night !== clockNight){ clockNight = night;
    $('clockIcon').innerHTML = night ? '<path d="M13 3a7.5 7.5 0 1 0 4 12.5A6 6 0 0 1 13 3z" fill="#e9e2c8" stroke="#8a7d5a" stroke-width="1"/>'
      : '<circle cx="10" cy="10" r="4.5" fill="#f2b84b"/><g stroke="#e0962a" stroke-width="1.6" stroke-linecap="round"><path d="M10 1.5v2.5M10 16v2.5M1.5 10h2.5M16 10h2.5M4 4l1.8 1.8M14.2 14.2L16 16M4 16l1.8-1.8M14.2 5.8L16 4"/></g>'; }
}

// 7) ÇİZİM
const FONT = 'font-family="Fredoka,sans-serif"';
const SHADOW = (rx, ry = 5) => `<ellipse rx="${rx * 1.25}" ry="${ry * 1.6}" fill="url(#shG)"/>`;   // bulanık filtre yerine gradyan: çok daha hızlı
const BOTTLE = (gold, quiet) => `<path d="M-5 -3h10v-14a4 4 0 0 0-3-4v-6h-4v6a4 4 0 0 0-3 4z" fill="${gold ? '#e3ad2f' : '#4f9a6a'}" fill-opacity="${gold ? .95 : .85}"${gold ? ' stroke="#8a5f12" stroke-width=".6"' : ''}/>
  <rect x="-2.5" y="-29" width="5" height="3" rx="1" fill="${gold ? '#9a6a14' : '#2f6b45'}"/><rect x="-3" y="-16" width="1.8" height="10" rx=".9" fill="#fff" opacity=".7"/>
  ${gold && !quiet ? '<path class="twinkle" d="M7-27l1.4 3.2 3.2 1.4-3.2 1.4-1.4 3.2-1.4-3.2-3.2-1.4 3.2-1.4z" fill="#fff6c8"/><path class="twinkle" style="animation-delay:.7s" d="M-7-12l1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1 2.2-1z" fill="#fff6c8"/>' : ''}`;
const BOTTLE_SHAPE = BOTTLE(false);
// Geri dönüşüm otomatı (zemin ortası 0,0)
const VENDING = `<ellipse rx="38" ry="8" fill="url(#shG)"/>
  <rect x="-25" y="-98" width="50" height="98" rx="6" fill="#3f7f6e" stroke="#2b1d14" stroke-width="1.6"/>
  <rect x="-21" y="-94" width="42" height="12" rx="3" fill="#f4e7cf" stroke="#2b1d14" stroke-width="1"/>
  <text x="-18" y="-85.5" textLength="36" lengthAdjust="spacingAndGlyphs" font-size="6" font-weight="700" fill="#2f5f52" ${'font-family="Fredoka,sans-serif"'}>GERİ DÖNÜŞÜM</text>
  <g transform="translate(0,-71)" fill="none" stroke="#f4e7cf" stroke-width="2" stroke-linecap="round"><path d="M-5 3a6 6 0 0 1 2-8"/><path d="M5 3a6 6 0 0 1-10 0"/><path d="M3-5a6 6 0 0 1 2 8"/>
    <path d="M-5.5-6.5l2.5 1.5-1.5 2.5M6.5 2l-1.5 1-1.5-2.5M-1 5.5l-2.5-.5.5-2.5" stroke-width="1.4"/></g>
  <rect x="-13" y="-62" width="26" height="9" rx="4.5" fill="#1d1a16" stroke="#9fc9b8" stroke-width="1.2"/>
  <rect x="-15" y="-47" width="30" height="13" rx="2" fill="#1d1a16"/>
  <text id="vend-scr" y="-37.5" text-anchor="middle" font-size="7.5" font-weight="700" fill="#f2b84b" ${'font-family="Fredoka,sans-serif"'}>5 ₺</text>
  <rect x="-10" y="-26" width="20" height="8" rx="2" fill="#2b2620" stroke="#9fc9b8" stroke-width="1"/>
  <text y="-6" text-anchor="middle" font-size="5.5" fill="#f4e7cf" ${'font-family="Fredoka,sans-serif"'}>şişe başı</text>`;
// Kasaya bırakılan mama paketi
const FOODBAG = type => `${SHADOW(6, 2)}<path d="M-6 0v-15l2-3h8l2 3v15z" fill="${type === 'yas' ? '#c8603a' : '#d9b36a'}" stroke="#3a2618" stroke-width="1"/>
  <circle cy="-8" r="2.6" fill="#f4e7cf"/><path d="M-4-15h8" stroke="#3a2618" stroke-width=".8"/>`;
const BOWL = type => `<g>${SHADOW(11, 2.5)}<path d="M-11 -6h22l-3 6h-16z" fill="#c8603a" stroke="#7a3a22" stroke-width="1"/>
  <ellipse cy="-6" rx="11" ry="2.6" fill="${type === 'yas' ? '#b7655a' : '#8a5a2b'}"/>
  ${type === 'kuru' ? '<circle cx="-4" cy="-7" r="1.3" fill="#6b4220"/><circle cx="2" cy="-7.4" r="1.3" fill="#6b4220"/><circle cx="6" cy="-6.6" r="1.2" fill="#6b4220"/>' : '<ellipse cx="0" cy="-7" rx="6" ry="1.6" fill="#d98a7c"/>'}</g>`;
// Hazal (yandan): iki bacak (uyluk + baldır, dizden bükülür), gövde, iki kol. Koordinatlar 460x1360'lık karakter resmine göre.
// Kalça (265,830), diz yüksekliği 1015, ayak tabanı 1357. Yakın taraf resmin solu, Hazal sağa bakar.
const H_IMG = n => `<image href="${HZ}hazal-${n}.webp" width="460" height="1360"/>`;
const SACK = `<path d="M400 770 C420 800 432 840 440 876" stroke="#6b4626" stroke-width="10" fill="none" stroke-linecap="round"/>
  <g id="hz-sack"><g transform="translate(440,888) scale(1.05)">
    <path d="M-62 46 C-82 100 -76 175 -48 200 C-14 216 32 216 60 200 C84 174 82 100 62 46 C40 30 -42 30 -62 46Z" fill="#c9a26b" stroke="#5a3d22" stroke-width="6" stroke-linejoin="round"/>
    <path d="M-40 70 l14 8 M-10 110 l16 6 M24 80 l12 10 M-30 150 l18 4 M20 150 l14 8 M-50 115 l10 8" stroke="#8a6a3e" stroke-width="5" opacity=".5"/>
    <path d="M-38 46 C-34 18 -28 4 -22 -6 L22 -6 C28 4 34 18 40 46 Z" fill="#b48c55" stroke="#5a3d22" stroke-width="6" stroke-linejoin="round"/>
    <ellipse cx="0" cy="-6" rx="24" ry="8" fill="#3d2a17"/>
    <path d="M-30 22 Q0 34 32 22" stroke="#7a5230" stroke-width="9" fill="none" stroke-linecap="round"/></g></g>`;
const BK = 13.6;   // şişenin karakter resmindeki büyüklüğü
const HUM = `<g id="hum">${SHADOW(18, 4)}<g id="hf"><svg id="hz" viewBox="0 0 460 1360" overflow="visible">
  <g id="hz-all">
    <g id="hz-lr"><g id="hz-tr">${H_IMG('thigh-r')}<g id="hz-kr">${H_IMG('shin-r')}</g></g></g>
    <g id="hz-up1"><g id="hz-af">${H_IMG('arm-far')}<g id="hz-held" opacity="0"><g transform="translate(425,1136) scale(${BK})"><g id="hh-g">${BOTTLE(false)}</g><g id="hh-y" display="none">${BOTTLE(true, true)}</g></g></g></g>${H_IMG('body')}</g>
    <g id="hz-ll"><g id="hz-tl">${H_IMG('thigh-l')}<g id="hz-kl">${H_IMG('shin-l')}</g></g></g>
    <g id="hz-up2"><g id="hz-an">${H_IMG('arm-near')}</g><g id="hz-drop" opacity="0"><g id="hd-g">${BOTTLE(false)}</g><g id="hd-y" display="none">${BOTTLE(true, true)}</g></g><g id="hz-sackall">${SACK}</g></g>
  </g></svg></g></g>`;
const ICON_HUNGRY = `<g><path d="M-15 -13h30a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H4l-4 6-4-6h-11a5 5 0 0 1-5-5v-10a5 5 0 0 1 5-5z" fill="#f4e7cf" stroke="#3a2618" stroke-width="1.2"/>
  <path d="M-9 -3c4-5 11-5 14 0c-3 5-10 5-14 0zM5 -3l6-4v8z" fill="#1d4e9e"/><circle cx="-5" cy="-4" r="1" fill="#fff"/></g>`;
const ICON_SLEEP = `<text x="-6" y="2" font-size="12" font-weight="700" fill="#f4e7cf" stroke="#3a2618" stroke-width="2.5" paint-order="stroke" font-family="Fredoka,sans-serif">z<tspan dy="-6" font-size="9">z</tspan></text>`;
// Dostluk kalpleri (0-5)
const HEARTS = n => `<rect x="-22" y="-7" width="44" height="12" rx="6" fill="#fff8ea" opacity=".9"/>` + [0, 1, 2, 3, 4].map(i =>
  `<path transform="translate(${-16 + i * 8},-1) scale(.28)" d="M0 6c-8-6-12-9-12-14a6 6 0 0 1 12-2a6 6 0 0 1 12 2c0 5-4 8-12 14z" fill="${i < n ? '#c8603a' : 'none'}" stroke="#c8603a" stroke-width="3"/>`).join('');
const ICON_HAPPY = `<path d="M0 6c-8-6-12-9-12-14a6 6 0 0 1 12-2a6 6 0 0 1 12 2c0 5-4 8-12 14z" fill="#c8603a" stroke="#fff" stroke-width="1.5"/>`;
const fs = () => Math.min(22, Math.max(6, 14 / pxPerUnit()));   // yazılar ekranda ~14 piksel görünsün

function renderScr(){
  fitView();
  const W = WORLDS[scr], g = G(scr), f = W.blend / g.pw;
  $('bg').innerHTML = `<defs><linearGradient id="fadeG-${scr}"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="${f}" stop-color="#fff"/></linearGradient>
    <mask id="fadeL-${scr}" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#fadeG-${scr})"/></mask></defs>
    <rect width="${WW()}" height="${VH}" fill="#2b1d14"/>` + W.panels.map((p, i) =>
    `<image href="${PIMG(p.img)}" x="${i * g.step}" y="${g.top}" width="${g.pw}" height="${g.ph}" preserveAspectRatio="xMidYMid slice"${i ? ` mask="url(#fadeL-${scr})"` : ''}/>`).join('')
    + (scr === 'street' ? `<g transform="translate(${VEND},${at(VEND).gy})">${VENDING}</g>` : '')
    ;
  CS.forEach(s => { s.mood = null; s.icon = null; s.loveDrawn = -1; });
  $('cats').innerHTML = scr !== 'street' ? '' : CS.map(s => { const id = s.c.id; return `<g id="cat-${id}"><g id="csh-${id}">${SHADOW(20)}</g>
    <g id="cf-${id}"><g id="cs-${id}"><svg id="cv-${id}" preserveAspectRatio="xMidYMax meet"><image id="ci-${id}"/></svg></g></g><g id="ct-${id}"></g><g id="cl-${id}" opacity="0"></g></g>`; }).join('');
  promptKey = undefined; shown = null; renderBottles(); drawBubble();
}
let shown = null;
function renderBottles(){
  const list = scr !== 'street' ? [] : [...SLOTS.map((x, i) => S.bottles[i] ? {k:'s' + i + '-' + S.bottles[i], x, gold:S.bottles[i] === 2} : null).filter(Boolean),
    ...S.gifts.map(g => ({k:'g' + Math.round(g.x) + '-' + g.g, x:g.x, gold:g.g === 2}))];
  const key = scr + list.map(b => b.k).join(',');
  if (shown && shown.key === key) return;
  const isNew = b => shown && shown.scr === scr && !shown.set.has(b.k);   // yeni çıkan şişe parlayarak belirir
  $('bt').innerHTML = list.map(b => `<g transform="translate(${b.x},${at(b.x).gy})">${SHADOW(7, 2.2)}<g class="${isNew(b) ? 'newbottle' : ''}">${BOTTLE(b.gold)}</g>
    ${isNew(b) ? '<path class="spark" d="M0 -44l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#fff6c8"/>' : ''}</g>`).join('');
  shown = {key, scr, set:new Set(list.map(b => b.k))};
}
function setCatLook(s, sad){
  const c = s.c, name = (sad ? c.img.sad : c.img.happy).split('/').pop().replace('.webp', '');
  const [w, h] = CROP[name], W = w * CAT_K, H = h * CAT_K, v = $('cv-' + c.id), im = $('ci-' + c.id);
  v.setAttribute('viewBox', `0 0 ${w} ${h}`); im.setAttribute('width', w); im.setAttribute('height', h);
  v.setAttribute('x', -W / 2); v.setAttribute('y', -H); v.setAttribute('width', W); v.setAttribute('height', H);
  im.setAttribute('href', sad ? c.img.sad : c.img.happy);
  $('csh-' + c.id).innerHTML = SHADOW(W * .4);
  s.h = H;
}
function wrap(t, n){
  const out = []; let line = '';
  t.split(' ').forEach(w => { if ((line + ' ' + w).trim().length > n && line){ out.push(line); line = w; } else line = (line + ' ' + w).trim(); });
  if (line) out.push(line); return out;
}
const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
function drawBubble(){
  const b = $('bubble'); if (!b) return;
  if (!bubble){ b.innerHTML = ''; return; }
  const f = fs(), lines = wrap(bubble.t, Math.max(16, Math.min(34, Math.floor(viewW() * .62 / (f * .55)))));
  b.innerHTML = `<rect id="bb-r" rx="10" fill="#fff8ea" stroke="#3a2618" stroke-width="1.5"/><path id="bb-t" fill="#fff8ea" stroke="#3a2618" stroke-width="1.5" stroke-linejoin="round"/>
    <text id="bb-x" font-size="${f}" fill="#3a2618" ${FONT}>${lines.map((l, i) => `<tspan x="0" dy="${i ? 1.25 : 0}em">${esc(l)}</tspan>`).join('')}</text>`;
  const bb = $('bb-x').getBBox(), pad = f * .6;
  bubble.w = bb.width + pad * 2; bubble.h = bb.height + pad * 2;
  const r = $('bb-r'); r.setAttribute('width', bubble.w); r.setAttribute('height', bubble.h);
  $('bb-x').setAttribute('transform', `translate(${pad - bb.x},${pad - bb.y})`);
}
let promptKey = null;
function drawPrompt(o){
  const key = o ? o.label + '|' + o.x + '|' + (o.small ? 1 : 0) : null;
  if (key === promptKey) return; promptKey = key;
  const p = $('prompt'); if (!o){ p.innerHTML = ''; return; }
  const f = fs(), k = f / 12 * (o.small ? .7 : 1);   // şişe etiketi daha küçük
  p.innerHTML = `<g id="pk"><g transform="scale(${k})"><rect id="pl-r" x="8" y="-10" height="20" rx="6" fill="#fff8ea" stroke="#3a2618" stroke-width="1.5"/>
    <text id="pl-x" x="22" y="4.3" font-size="12" font-weight="500" fill="#3a2618" ${FONT}>${esc(o.label)}</text>
    <rect x="-14" y="-14" width="28" height="28" rx="7" fill="#f2b84b" stroke="#3a2618" stroke-width="2"/>
    <text y="7" text-anchor="middle" font-size="20" font-weight="700" fill="#3a2618" ${FONT}>E</text></g></g>`;
  const w = $('pl-x').getBBox().width + 22;
  $('pl-r').setAttribute('width', w);
  if (o.x - camX + (8 + w) * k > viewW() - 6){ $('pl-r').setAttribute('x', -8 - w); $('pl-x').setAttribute('x', -8 - w + 8); }
}

// 8) HAZAL'IN DURUŞU: bacak açılarından kalça yüksekliği hesaplanır, böylece basan ayak hep yerde kalır
const THIGH = 185, SHIN = 342, LEG = THIGH + SHIN;
const legH = (t, k) => THIGH * Math.cos(t * Math.PI / 180) + SHIN * Math.cos((t + k) * Math.PI / 180);
let lastDrop = 0;
function poseHazal(p){
  const drop = LEG - Math.max(legH(p.tl, p.kl), legH(p.tr, p.kr));
  $('hz-all').setAttribute('transform', `translate(0,${drop})`);
  lastDrop = drop;
  $('hz-tl').setAttribute('transform', `rotate(${p.tl},205,825)`); $('hz-kl').setAttribute('transform', `rotate(${p.kl},182,1012)`);
  $('hz-tr').setAttribute('transform', `rotate(${p.tr},330,825)`); $('hz-kr').setAttribute('transform', `rotate(${p.kr},322,1012)`);
  const up = `rotate(${p.bend},265,830)`;
  $('hz-up1').setAttribute('transform', up); $('hz-up2').setAttribute('transform', up);
  $('hz-af').setAttribute('transform', `rotate(${p.af},400,360)`); $('hz-an').setAttribute('transform', `rotate(${p.an},140,365)`);
}

// 9) OYUN DÖNGÜSÜ
let last = 0, nextBird = 4000, runK = 0;
const birds = [];
const ease = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
function frame(t){
  const dt = Math.min(.05, (t - last) / 1000); last = t;
  const L = keys.has('ArrowLeft') || keys.has('a'), R = keys.has('ArrowRight') || keys.has('d');
  if (sitA && !sitA.up && sitA.k >= 1 && (L || R)) standUp();          // ok tuşu ile kalk
  let moving = gameStarted && L !== R && t > lock && !fading && !introOpen() && !choiceOpen() && $('badges').hidden;
  // Koşma: yukarı ok + sağ/sol ok (telefonda "Koş" butonu + ok). Yan ok tek başına yürütür.
  const wantRun = moving && (keys.has('ArrowUp') || keys.has('w'));
  runK += ((wantRun ? 1 : 0) - runK) * Math.min(1, dt * 6);           // yürüyüşten koşuya yumuşak geçiş
  const hs = at(px).sc;                                                // Hazal büyükse adımı da büyük, daha hızlı yol alır
  let speed = (120 + 110 * runK) * hs;
  if (moving){ dir = R ? 1 : -1; px = Math.max(24, Math.min(WW() - 24, px + dir * speed * dt)); }
  let fadeOut = 1, inScale = 1;
  if (enterA){                                            // kapıya yürü, içeri gir
    const E = enterA, d = Math.abs(E.door - E.px0), walkT = Math.max(150, d / speed * 1000), p = t - E.t0;
    if (p < walkT){ px = E.px0 + (E.door - E.px0) * (p / walkT); moving = d > 2; }
    else { const q = Math.min(1, (p - walkT) / 450); fadeOut = 1 - q; inScale = 1 - q * .12;
      if (q >= 1){ enterA = null; lock = 0; go(E.to, E.x, E.text); fadeOut = 0; } }
  }
  const ap = Math.min(1, (t - appearT0) / 450);
  if (!enterA && ap < 1){ fadeOut = ap; inScale = .88 + ap * .12; }

  // Yürüyüş: adım sayısı hıza göre; uyluk ileri-geri, diz öne giderken bükülür, kollar bacakların tersine sallanır
  if (moving) phase += dt * speed / ((30 + 12 * runK) * hs) * Math.PI; else phase += (Math.round(phase / Math.PI) * Math.PI - phase) * Math.min(1, dt * 10);
  const sp = Math.sin(phase), cp = Math.cos(phase), A = 24 + 10 * runK;
  const knee = c => 6 + 48 * Math.pow(Math.max(0, c), 1.6);
  let P = {tl:-A * sp, kl:knee(cp) * (1 + .5 * runK), tr:A * sp, kr:knee(-cp) * (1 + .5 * runK), bend:moving ? 3 + 7 * runK : 0, af:-(12 + 16 * runK) * sp, an:(8 + 4 * runK) * sp};
  if (!moving){ P = {tl:0, kl:3, tr:0, kr:3, bend:0, af:0, an:0}; }
  let held = 0, drop = -1, bump = 0;
  if (reachA){
    const Rr = reachA, p = Math.min(1, (t - Rr.t0) / Rr.dur);
    px = Rr.px0 + (Rr.pxT - Rr.px0) * ease(p / .25);                    // hedefin önüne bir adım
    if (p < .25){ const s2 = Math.sin(p / .25 * Math.PI * 2); P = {tl:-18 * s2, kl:knee(Math.cos(p / .25 * Math.PI * 2)), tr:18 * s2, kr:knee(-Math.cos(p / .25 * Math.PI * 2)), bend:0, af:0, an:0}; }
    let r, af = 0, pat = 0;
    if (Rr.kind === 'recycle'){                                          // çuvaldan al, otomata uzat, bırak, tekrar
      const e = t - Rr.t0; r = 0;
      px = Rr.px0 + (Rr.pxT - Rr.px0) * ease(e / 300);
      if (e < 300) P = {tl:-18 * Math.sin(e / 300 * Math.PI * 2), kl:knee(Math.cos(e / 300 * Math.PI * 2)), tr:18 * Math.sin(e / 300 * Math.PI * 2), kr:knee(-Math.cos(e / 300 * Math.PI * 2)), bend:0, af:0, an:0};
      else P = {tl:0, kl:3, tr:0, kr:3, bend:0, af:0, an:0};
      const k = (e - 300) / 800, idx = Math.floor(k), sub = k - idx;
      af = -4;
      if (k >= 0 && idx < Rr.n){
        held = sub > .15 && sub < .62 ? 1 : 0; heldGold = idx < Rr.gold;
        af = sub < .2 ? -4 + 6 * Math.sin(sub / .2 * Math.PI) : sub < .55 ? -4 - 74 * ease((sub - .2) / .35) : sub < .7 ? -78 : -78 + 74 * ease((sub - .7) / .3);
        if (sub >= .6 && Rr.done <= idx){
          const g = idx < Rr.gold, amount = g ? 20 : BOTTLE_PRICE;
          Rr.done = idx + 1; S.sackN--; if (g) S.sackGold--; S.money += amount; S.earned += amount; vendBlink = t; vendAmount = amount; hud(); save();
          pop('+' + amount + ' ₺', VEND, at(VEND).gy - 108); sfx(990, .07); setTimeout(() => sfx(1320, .06), 70);
          if (S.earned >= 100) award('kumbara');
        }
      }
      if (!Rr.dropped && e >= 300 + Rr.n * 800){ Rr.dropped = true; Rr.onDrop && Rr.onDrop(); }
      P.bend = 3; P.af = af; P.an = 0;
      if (p >= 1) reachA = null;
    } else {
    if (Rr.kind === 'bottle'){
      r = p < .3 ? 0 : p < .45 ? ease((p - .3) / .15) : p < .5 ? 1 : 1 - ease((p - .5) / .22);   // çömel, şişeyi al, doğrul
      af = p < .5 ? -30 * r : p < .86 ? -30 * r - 4 * (1 - r) : -4 * (1 - ease((p - .86) / .14));
      if (Rr.grabbed && p < .74) held = 1;
      if (p >= .74 && p < .86) drop = ease((p - .74) / .12);                                      // şişe çuvala düşer
      if (p >= .84) bump = Math.sin(Math.PI * Math.min(1, (p - .84) / .16));
      if (!Rr.grabbed && p >= .47){ Rr.grabbed = true; Rr.onGrab && Rr.onGrab(); }
      if (!Rr.dropped && p >= .84){ Rr.dropped = true; Rr.onDrop && Rr.onDrop(); }
      P.bend = 25 * r;
    } else {
      const putT = Rr.kind === 'feed' ? .25 : 0;                       // mama: önce kabı koy, sonra sev
      r = p < .25 ? 0 : p < .35 ? ease((p - .25) / .1) : p < .88 ? 1 : 1 - ease((p - .88) / .12);
      const petting = p > .35 + putT && p < .86;
      pat = petting ? Math.sin((p - .35) * 60) * 9 : 0;
      af = Rr.kind === 'feed' && p < .35 + putT ? -30 * r : -62 * r + pat;
      P.bend = (Rr.kind === 'feed' && p < .35 + putT ? 25 : 12) * r;
      if (!Rr.grabbed && p >= .45){ Rr.grabbed = true; Rr.onGrab && Rr.onGrab(); }
      if (!Rr.dropped && p >= .8){ Rr.dropped = true; Rr.onDrop && Rr.onDrop(); }
    }
    if (p >= .25){ P.tl = P.tr = -60 * r; P.kl = P.kr = 90 * r + 3; }
    P.af = af; P.an = 6 * r;
    if (p >= 1) reachA = null;
    }
  }
  // Oturma: önce banka yürür, sonra dizlerini kırıp oturağa oturur; kalkarken tersi
  let humY = null;
  if (sitA){
    const B = sitA.b, walkT = Math.max(200, Math.abs(B.x - sitA.px0) / 120 * 1000), e = t - sitA.t0;
    if (e < walkT){ px = sitA.px0 + (B.x - sitA.px0) * (e / walkT); moving = true; sitA.k = 0; }
    else { dir = -1; sitA.k = sitA.up ? Math.max(0, 1 - (t - sitA.t1) / 450) : Math.min(1, (e - walkT) / 450); }
    const k = ease(sitA.k);
    if (sitA.k > 0 || !moving){
      // Ayaklar yerde, popo oturakta: bacak boyu ile oturak yüksekliğine göre uyluk açısı hesaplanır
      // (oturak alçaksa dizler biraz yukarı kalkar, yüksekse uyluk öne doğru eğilir), baldırlar dik iner.
      const Hs = 100 * at(px).sc, s = Hs / 1360, gy = at(px).gy;
      const need = (gy - sitA.seatY) / s + 38;                                   // kalça ile ayak arası (Hazal birimi)
      const a = Math.asin(Math.max(-.85, Math.min(.85, (need - SHIN) / THIGH))) * 180 / Math.PI;
      const tl = -90 + a, kl = 90 - a;
      P = {tl:tl * k, kl:kl * k + 3 * (1 - k), tr:(tl + 4) * k, kr:(kl - 2) * k + 3 * (1 - k), bend:-3 * k, af:0, an:0};   // kollar iki yanında, aşağı sarkık
      humY = gy;
      if (sitA.k >= 1 && !sitA.up && t > sitA.note){ sitA.note = t + 1600; pop('♪', px + 12 * dir, sitA.seatY - Hs * .8, true); }
    }
    if (sitA.up && sitA.k <= 0){ sitA = null; lock = 0; }
  }
  const sc = at(px), Hh = 100 * sc.sc, Wd = Hh * 460 / 1360;
  camX += (camTarget() - camX) * Math.min(1, dt * 6);
  $('world').setAttribute('transform', `translate(${-camX.toFixed(2)},0)`);
  setText('loc', sc.name);
  const hz = $('hz');
  hz.setAttribute('x', -Wd * 265 / 460); hz.setAttribute('y', -Hh * 1357 / 1360); hz.setAttribute('width', Wd); hz.setAttribute('height', Hh);
  const bob = moving && !(sitA && sitA.k > 0) ? -Math.abs(cp) * (1.2 + 2.3 * runK) : 0;
  $('hum').setAttribute('transform', `translate(${px},${humY ?? sc.gy})`); $('hum').setAttribute('opacity', fadeOut);
  $('hf').setAttribute('transform', `translate(0,${bob - (1 - inScale) * 30}) scale(${dir * inScale},${inScale})`);
  poseHazal(P);
  // Hazal'ın başının üstü (otururken aşağı iner): E etiketi ve konuşma balonu buna göre yerleşir
  const headY = (humY ?? sc.gy) - Hh * (1357 - lastDrop) / 1360 + (P.bend > 8 ? Hh * .05 : 0);
  $('hz-held').setAttribute('opacity', held);
  if (heldGold !== lastHeldGold){ lastHeldGold = heldGold; ['hh', 'hd'].forEach(p => { $(p + '-g').setAttribute('display', heldGold ? 'none' : 'inline'); $(p + '-y').setAttribute('display', heldGold ? 'inline' : 'none'); }); }
  $('hz-drop').setAttribute('opacity', drop < 0 ? 0 : 1);
  if (drop >= 0) $('hz-drop').setAttribute('transform', `rotate(-4,400,360) translate(425,${1136 + drop * 240}) scale(${BK})`);
  // Çuval: "Şişe topla" ile belirir, şişe sayısına göre şişer, otomatta boşalınca küçülüp kaybolur
  const out = Math.min(1, (t - sackOutT0) / 500);
  const sk = S.sack ? Math.min(1, (t - sackT0) / 600) : 1 - out, ov = S.sack && sk < 1 ? 1 + Math.sin(sk * Math.PI) * .25 : 1;
  const fill = .82 + Math.min(S.sackN, SACK_MAX) * .03;
  $('hz-sackall').setAttribute('opacity', S.sack ? Math.min(1, sk * 2) : 1 - out);
  $('hz-sackall').setAttribute('transform', `translate(400,770) scale(${sk * ov}) translate(-400,-770)`);
  $('hz-sack').setAttribute('transform', `translate(440,880) scale(${fill * (1 + bump * .1)},${fill * (1 - bump * .06)}) translate(-440,-880)`);
  if (scr === 'street' && $('vend-scr')) setText('vend-scr', t - vendBlink < 450 ? '+' + vendAmount + ' ₺' : '5 ₺');

  if (scr === 'street') CS.forEach(s => {                 // kediler yerinde oturur, Hazal yaklaşınca ona döner
    const c = s.c, sad = isSad(c), g = at(s.x).gy;
    if (Math.abs(s.x - px) < 160) s.dir = px > s.x ? 1 : -1;
    if (s.mood !== sad){ s.mood = sad; setCatLook(s, sad); }
    $('cat-' + c.id).setAttribute('transform', `translate(${s.x},${g})`);
    $('cf-' + c.id).setAttribute('transform', `scale(${s.dir},1)`);
    $('cs-' + c.id).setAttribute('transform', `scale(1,${1 + Math.sin(t / 500 + s.x) * .025})`);
    // Başının üstü: aç ise balık, tok ise kalp, gece tok ise uyuyor (zz)
    const icon = sad ? 'h' : isNight() ? 'z' : 'l';
    if (s.icon !== icon){ s.icon = icon; $('ct-' + c.id).innerHTML = icon === 'h' ? ICON_HUNGRY : icon === 'z' ? ICON_SLEEP : ICON_HAPPY; }
    $('ct-' + c.id).setAttribute('transform', `translate(0,${-s.h - 14 + Math.sin(t / (icon === 'z' ? 700 : 300)) * 2})`);
    // Dostluk kalpleri: Hazal yaklaşınca görünür
    const dist = Math.abs(s.x - px);
    if (s.loveDrawn !== S.love[c.id]){ s.loveDrawn = S.love[c.id]; $('cl-' + c.id).innerHTML = HEARTS(S.love[c.id]); }
    $('cl-' + c.id).setAttribute('opacity', dist < 150 ? 1 : 0);
    $('cl-' + c.id).setAttribute('transform', `translate(0,${-s.h - 36})`);
    // Aç kedi Hazal yakındayken arada bir miyavlar
    if (sad && dist < 120 && !reachA && t > s.meowAt){
      if (s.meowAt) { pop('Miyav!', s.x, g - s.h - 44, true); meow(.03); }
      s.meowAt = t + 4500 + Math.random() * 4000;
    }
    if (sad && !found.has(c.id) && Math.abs(s.x - px) < 70){
       found.add(c.id); say(c.acc + ' buldun! ' + (c.cost > 1 ? c.name + ' çok aç, ' + c.cost + ' porsiyon yer. ' : '') + (['kuru', 'yas'].some(k => S.food[k] >= c.cost) ? "E'ye basıp mamasını ver." : 'Yeterli maman yok, markete git.'));
    }
  });
  if (scr === 'street') S.gifts.forEach(gf => {                 // kedinin bıraktığı şişeyi görünce
    if (!gf.seen && Math.abs(gf.x - px) < 150){ gf.seen = true; const c = CATS.find(k => k.id === gf.cat);
      say(c.name + ' sana bir ' + (gf.g === 2 ? 'altın ' : '') + 'şişe getirmiş! Ne tatlı.'); meow(.05); award('hediye'); save(); }
  });
  if (scr === 'street' && isNight()) award('gece');
  // Gün ışığı rengi ve martılar
  const ti = tintAt(hour()), tr = $('tint'), ta = ti.a * .8 * (scr === 'street' ? 1 : 1.05);   // iç mekânlar da dışarısı kadar kararır
  setAttr(tr, 'display', ta > .005 ? 'inline' : 'none');
  if (ta > .005){ setAttr(tr, 'x', camX.toFixed(1)); setAttr(tr, 'y', viewTop()); setAttr(tr, 'width', viewW()); setAttr(tr, 'height', view.h);
    setAttr(tr, 'fill', ti.c); setAttr(tr, 'fill-opacity', ta.toFixed(2)); }
  // İçeride akşam/gece lambalar yanar: tavandan sıcak sarı ışık halkaları
  const gl = $('glow'), night = Math.min(1, ti.a / .5), warm = ti.c.startsWith('rgb(255') ? 0 : 1;
  if (scr !== 'street' && ti.a > .05){
    setAttr(gl, 'display', 'inline'); setAttr(gl, 'opacity', (night * .6 * (warm ? 1 : .5)).toFixed(2));
    setAttr(gl, 'transform', `translate(${camX.toFixed(1)},${viewTop()}) scale(${viewW() / 100},${view.h / 100})`);
  } else setAttr(gl, 'display', 'none');
  if (scr === 'street' && hour() > 6 && hour() < 19.5 && t > nextBird){
    nextBird = t + 9000 + Math.random() * 9000; const d = Math.random() < .5 ? 1 : -1;
    birds.push({x:d > 0 ? camX - 20 : camX + viewW() + 20, y:viewTop() + hdrUnits() + 8 + Math.random() * 40, d, sp:30 + Math.random() * 18, ph:Math.random() * 6, n:1 + (Math.random() * 3 | 0)});
  }
  birds.forEach(b => { b.x += b.d * b.sp * dt; });
  while (birds.length && (birds[0].x < camX - 80 || birds[0].x > camX + viewW() + 80 || scr !== 'street')) birds.shift();
  if (birds.length || $('birds').firstChild) $('birds').innerHTML = birds.map(b => Array.from({length:b.n}, (_, i) => { const w = 2.5 + 3 * Math.sin(t / 110 + b.ph + i); return `<path transform="translate(${b.x - b.d * i * 14},${b.y + i * 6})" d="M-7 0Q-3.5 ${-w} 0 0Q3.5 ${-w} 7 0" stroke="#3a2618" stroke-width="1.3" fill="none" stroke-linecap="round" opacity=".75"/>`; }).join('')).join('');
  while (bowls.length && t - bowls[0].t0 > 7000) bowls.shift();
  const bowlsKey = scr + left.map(l => l.type + l.x).join() + bowls.map(b => b.t0 + '-' + Math.round(Math.min(1, (7000 - (t - b.t0)) / 600) * 10)).join();
  if (bowlsKey !== lastBowls){ lastBowls = bowlsKey; $('bowls').innerHTML = scr === 'market' ? left.map(l => `<g transform="translate(${l.x},${at(l.x).gy})">${FOODBAG(l.type)}</g>`).join('') : scr !== 'street' ? '' : bowls.map(b => `<g transform="translate(${b.x},${at(b.x).gy})" opacity="${Math.min(1, (7000 - (t - b.t0)) / 600)}">${BOWL(b.type)}</g>`).join(''); }

  const o = introOpen() || choiceOpen() || reachA || enterA || sitA ? null : nearest();
  drawPrompt(o);
  // Etiket: şişe etiketleri yerde kalır, diğerleri (bank, kedi, kapı, otomat) hep Hazal'ın başının üstünde durur
  if (o) $('pk').setAttribute('transform', `translate(${o.x},${(o.small ? o.y : Math.min(o.y, headY - 18)) + Math.sin(t / 200) * 3})`);

  if (bubble && t - bubble.t0 > 4500){ bubble = null; drawBubble(); }
  if (bubble && bubble.w){
    // Balon başın üstünde (E etiketi varsa onun da üstünde). Üstte yer yoksa Hazal'ın yanına geçer, yüzünü kapatmaz.
    const minY = viewTop() + hdrUnits(), top = headY - (o && !o.small ? 40 : 12);
    const a = Math.min(1, (t - bubble.t0) / 150, (4500 - (t - bubble.t0)) / 300);
    let bx, by, tail;
    if (top - bubble.h >= minY){
      bx = Math.max(camX + 6, Math.min(camX + viewW() - bubble.w - 6, px - bubble.w / 2)); by = top - bubble.h;
      const tx = Math.max(14, Math.min(bubble.w - 14, px - bx));
      tail = `M${tx - 7} ${bubble.h - 1}L${tx} ${bubble.h + 10}L${tx + 7} ${bubble.h - 1}`;
    } else {
      const right = px + 22 + bubble.w < camX + viewW() - 6;
      bx = right ? px + 22 : Math.max(camX + 6, px - 22 - bubble.w); by = Math.max(minY, headY - 6);
      const ty = Math.min(bubble.h - 10, Math.max(10, headY + 10 - by));
      tail = right ? `M1 ${ty - 7}L-10 ${ty}L1 ${ty + 7}` : `M${bubble.w - 1} ${ty - 7}L${bubble.w + 10} ${ty}L${bubble.w - 1} ${ty + 7}`;
    }
    $('bubble').setAttribute('transform', `translate(${bx},${by})`); $('bubble').setAttribute('opacity', a);
    $('bb-t').setAttribute('d', tail);
  }
  if (t - lastQuestT > 250){ lastQuestT = t; renderQuests(); }   // görev kutusu saniyede 4 kez yeter
  while (fx.length && t - fx[0].t0 > 1200) fx.shift();
  if (fx.length || $('fx').firstChild) $('fx').innerHTML = fx.map(f => `<text x="${f.x}" y="${f.y - (t - f.t0) / 20}" text-anchor="middle" font-size="${f.small ? 12 : 18}" font-weight="600" fill="#f2b84b" stroke="#3a2618" stroke-width="3" paint-order="stroke" opacity="${1 - (t - f.t0) / 1200}" ${FONT}>${f.txt}</text>`).join('');
  requestAnimationFrame(frame);
}

// 10) TANITIM, SEÇİM PENCERESİ VE MENÜ
const SLIDES = [
  'Bu <b>Hazal</b>. İstanbul\'un eski bir mahallesinde, cumbalı bir evde yaşıyor.',
  'Hazal sokak kedilerini çok seviyor. Mahallede dört dostu var: <b>Tarçın</b>, <b>Gece</b>, <b>Pamuk</b> ve <b>Mozaik</b>.',
  'Ama bugün Hazal\'ın cebinde hiç para yok ve kediler çok aç.',
  'Sokaktaki şişeleri çuvalına topla, marketin yanındaki otomata at: şişe başı 5 ₺, nadir <b>altın şişe</b> 20 ₺! Markette mama al, kedileri besle.',
  'Kedileri besledikçe ve sevdikçe dostluğunuz artar. <b>3 kalbe</b> ulaşan kedi sana arada bir şişe getirir. Gün akşama döner, gece kediler uyur. Rozetleri topla!<span class="keys only-fine"><kbd>←</kbd><kbd>→</kbd> yürü, <kbd>↑</kbd> + <kbd>→</kbd> koş, <kbd>E</kbd> etkileşim <kbd>F</kbd> tam ekran</span><span class="keys only-coarse"><kbd>◀</kbd><kbd>▶</kbd> yürü, <kbd>Koş</kbd> + ok koş, <kbd>E</kbd> etkileşim</span>'
];
let slide = 0, lastBowls = '', lastQuestT = 0;
const introOpen = () => !$('intro').hidden;
function showIntro(n){
  if (n === null){ $('intro').hidden = true; S.intro = true; save(); say("Görevlere bak: önce \"Şişe topla\" butonuna bas, sonra kapıdan sokağa çık (→)."); return; }
  slide = n; $('intro').hidden = false;
  $('slideText').innerHTML = SLIDES[n];
  $('dots').innerHTML = SLIDES.map((_, i) => `<i class="${i === n ? 'on' : ''}"></i>`).join('');
  $('introOk').textContent = n < SLIDES.length - 1 ? 'Devam →' : 'Başla';
  $('introOk').focus();
}
const nextSlide = () => showIntro(slide < SLIDES.length - 1 ? slide + 1 : null);
$('introOk').addEventListener('click', nextSlide);
let choiceOpts = null;
const choiceOpen = () => !$('choice').hidden;
function choose(title, opts){
  choiceOpts = opts; $('choiceTitle').textContent = title;
  $('choiceBtns').innerHTML = opts.map((o, i) => `<button data-i="${i}"><kbd>${i + 1}</kbd><span>${esc(o.label)}${o.note ? `<small>${esc(o.note)}</small>` : ''}</span></button>`).join('');
  $('choice').hidden = false; keys.clear(); $('choiceBtns').querySelector('button').focus();
}
function pickChoice(i){ const o = choiceOpts && choiceOpts[i]; $('choice').hidden = true; choiceOpts = null; if (o) o.run(); }
$('choiceBtns').addEventListener('click', e => { const b = e.target.closest('button'); if (b) pickChoice(+b.dataset.i); });
$('questBtn').addEventListener('click', e => { startBottles(); e.currentTarget.blur(); });
const menu = open => { $('menu').hidden = !open; $('menuBtn').setAttribute('aria-expanded', open); };
$('menuBtn').addEventListener('click', e => { e.stopPropagation(); menu($('menu').hidden); });
addEventListener('click', e => { if (!e.target.closest('.menu')) menu(false); });
$('help').addEventListener('click', () => { menu(false); showIntro(SLIDES.length - 2); });
$('badgesBtn').addEventListener('click', () => { menu(false); showBadges(); });
$('badgesOk').addEventListener('click', () => { $('badges').hidden = true; });
$('soundBtn').addEventListener('click', () => { S.sound = !S.sound; save(); hud(); if (S.sound) meow(.05); });
// Görev kutusu: başlığa basınca katlanır (telefonda ilk açılışta katlı)
function setQuestCollapsed(c){ document.querySelector('.quest').classList.toggle('collapsed', c); $('qToggle').setAttribute('aria-expanded', !c); }
setQuestCollapsed(S.qCollapsed ?? (innerWidth < 760 || innerHeight < 500));
// Görev kutusu hep üst şeridin hemen altında dursun (şerit telefonda iki satır olabilir)
const placeQuest = () => { document.querySelector('.quest').style.top = (document.querySelector('.top').offsetHeight + 2) + 'px'; };
if (window.ResizeObserver) new ResizeObserver(placeQuest).observe(document.querySelector('.top')); placeQuest();
$('qToggle').addEventListener('click', () => { S.qCollapsed = !document.querySelector('.quest').classList.contains('collapsed'); setQuestCollapsed(S.qCollapsed); save(); });
// Tam ekran butonu (F tuşu da çalışır)
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
function toggleFS(){
  const d = document, e = d.documentElement;
  try { if (fsEl()) (d.exitFullscreen || d.webkitExitFullscreen).call(d); else (e.requestFullscreen || e.webkitRequestFullscreen).call(e); } catch {}
}
if (!(document.fullscreenEnabled || document.webkitFullscreenEnabled)) $('fsBtn').hidden = true;
$('fsBtn').addEventListener('click', e => { toggleFS(); e.currentTarget.blur(); });
$('reset').addEventListener('click', () => { menu(false); if (confirm('Oyun sıfırlansın mı? Paran, maman ve kedilerin durumu silinecek.')) reset(); });

// 11) GİRDİ
const keyOf = e => e.key.length === 1 ? e.key.toLowerCase() : e.key;   // Shift tuşu 'Shift' olarak gelir
addEventListener('keydown', e => {
  if (!gameStarted){ if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); startGame(false); } return; }
  if (!$('badges').hidden){ if (e.key === 'Escape' || e.key === 'Enter'){ e.preventDefault(); $('badges').hidden = true; } return; }
  if (introOpen()){ if (!e.repeat && (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight' || keyOf(e) === 'e')){ e.preventDefault(); nextSlide(); } return; }
  if (choiceOpen()){
    const n = parseInt(e.key, 10);
    if (n >= 1 && n <= choiceOpts.length){ e.preventDefault(); pickChoice(n - 1); }
    else if (e.key === 'Escape'){ pickChoice(-1); }
    return;
  }
  if (e.target.closest && e.target.closest('#menu, #menuBtn, #questBtn')) return;
  const k = keyOf(e);
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) e.preventDefault();
  if (sitA && ['ArrowLeft', 'ArrowRight', 'a', 'd'].includes(k)){ if (sitA.k >= 1) standUp(); }   // otururken ok: kalk
  if (k === 'e' || k === ' ') return e.repeat ? 0 : act();
  if (k === 'f') return e.repeat ? 0 : toggleFS();
  keys.add(k);
});
addEventListener('keyup', e => keys.delete(keyOf(e)));
addEventListener('blur', () => keys.clear());   // pencere değişince tuşlar takılı kalmasın
document.querySelectorAll('#pad button').forEach(b => {
  const k = b.dataset.k;
  b.addEventListener('pointerdown', e => { e.preventDefault(); if (!gameStarted) return; if (k !== 'ArrowUp' && introOpen()) return nextSlide(); if (choiceOpen()) return;
    if (sitA && k.startsWith('Arrow') && sitA.k >= 1) standUp(); k === 'act' ? act() : keys.add(k); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, () => keys.delete(k)));
});
addEventListener('resize', () => { fitView(); camX = camTarget(); promptKey = undefined; drawBubble(); });

$('stage').innerHTML = `<defs><radialGradient id="shG"><stop offset=".3" stop-color="#1a0f08" stop-opacity=".38"/><stop offset="1" stop-color="#1a0f08" stop-opacity="0"/></radialGradient>
  <radialGradient id="lampG"><stop offset="0" stop-color="#ffd38a" stop-opacity=".75"/><stop offset=".5" stop-color="#ffb35c" stop-opacity=".3"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient>
  <linearGradient id="floorG" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="#ffb35c" stop-opacity="0"/><stop offset="1" stop-color="#ffb35c" stop-opacity=".22"/></linearGradient></defs>
  <g id="world"><g id="bg"></g><g id="birds"></g><g id="bt"></g><g id="bowls"></g><g id="cats"></g>${HUM}<rect id="tint" fill="#fff" fill-opacity="0"/><g id="glow" opacity="0" display="none" style="pointer-events:none">
    <ellipse cx="28" cy="22" rx="26" ry="30" fill="url(#lampG)"/><ellipse cx="72" cy="22" rx="26" ry="30" fill="url(#lampG)"/><rect width="100" height="100" fill="url(#floorG)"/></g><g id="fx"></g><g id="prompt"></g><g id="bubble"></g></g>`;
// Yükleme: oyun sadece ev ve Hazal resimleri inince açılır (hızlı). Sokak, market ve kediler arka planda iner;
// bir yere gidildiğinde o yerin resimleri henüz inmediyse kısa bir süre beklenir.
const loadImg = src => new Promise(ok => { const im = new Image(); im.onload = im.onerror = () => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(ok); im.src = src; });
const worldImgs = w => WORLDS[w].panels.map(p => PIMG(p.img)).concat(w === 'street' ? CATS.flatMap(c => [c.img.sad, c.img.happy]) : []);
const FIRST = [...worldImgs(scr), ...['thigh-l', 'shin-l', 'thigh-r', 'shin-r', 'arm-near', 'arm-far', 'body', 'front'].map(n => HZ + 'hazal-' + n + '.webp')];
const worldReady = {};
let loaded = 0, startReady = false, gameStarted = false;
const setLoad = f => { $('startBar').style.width = Math.round(f * 100) + '%'; if (!startReady) $('startBtn').lastChild.textContent = 'Yükleniyor… ' + Math.round(f * 100) + '%'; };
function startGame(newGame){
  if (!startReady || gameStarted) return;
  gameStarted = true; $('start').classList.add('gone'); setTimeout(() => { $('start').hidden = true; }, 650);
  try { AC = AC || new AudioContext(); AC.resume(); } catch {}
  meow(.04);
  if (newGame) reset(); else if (!S.intro) showIntro(0); else say('Tekrar hoş geldin! Görevlere bak ve kaldığın yerden devam et.');
}
$('startBtn').addEventListener('click', () => startGame(false));
$('newBtn').addEventListener('click', () => { if (confirm('Yeni oyun başlasın mı? Paran, maman ve kedilerin durumu silinecek.')) startGame(true); });
$('newBtn').hidden = !S.intro;
Promise.all(FIRST.map(src => loadImg(src).then(() => { loaded++; setLoad(loaded / FIRST.length); }))).then(() => {
  startReady = true; setLoad(1);
  const b = $('startBtn'); b.disabled = false; b.classList.add('ready'); b.lastChild.textContent = 'Oyuna başla ▶';
  worldReady[scr] = Promise.resolve();
  ['street', 'market', 'ev'].forEach(w => { worldReady[w] = worldReady[w] || Promise.all(worldImgs(w).map(loadImg)); });   // arka planda
});
hud(); updateClock(); renderScr();
if (document.fonts) document.fonts.ready.then(() => { promptKey = undefined; drawBubble(); });
requestAnimationFrame(frame);
