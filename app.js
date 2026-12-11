const STORAGE_KEY = "street_cats_state";
const INITIAL_MONEY = 50;
const INITIAL_FOOD = 0;
const DEFAULT_INITIAL_HUNGER = 55;
const FOOD_PRICE = 10;
const WORK_REWARD = 10;
const FEED_HUNGER_REDUCTION = 25;
const HUNGER_INCREASE_STEP = 1;
const HUNGER_TIMER_MS = 3500;
const HUNGER_TICKS_PER_TIME_PHASE = 4;
const CAT_SAD_THRESHOLD = 50;
const FEED_FEEDBACK_DURATION_MS = 2600;
const VALID_SCREENS = ["home", "market", "street"];
const TIME_PHASES = [
  { id: "morning", label: "Sabah", icon: "☀️" },
  { id: "afternoon", label: "Öğle", icon: "🌤️" },
  { id: "evening", label: "Akşam", icon: "🌅" },
  { id: "night", label: "Gece", icon: "🌙" }
];

let gameState = createDefaultState();
let hungerTimerId = null;
let feedFeedbackTimerId = null;
let hazalWalkTimerId = null;
let hungerTickCount = 0;
let soundEnabled = true;
let audioCtx = null;

// data.js içindeki kedi listesini döndürür.
function getCatsList() {
  if (typeof CATS_DATA !== "undefined" && Array.isArray(CATS_DATA)) {
    return CATS_DATA;
  }
  return [];
}

// data.js içindeki sokak sahnelerini döndürür.
function getStreetScenes() {
  if (typeof STREET_SCENES_DATA !== "undefined" && Array.isArray(STREET_SCENES_DATA)) {
    return STREET_SCENES_DATA;
  }
  return [];
}

// data.js içindeki market sahnelerini döndürür.
function getMarketScenes() {
  if (typeof MARKET_SCENES_DATA !== "undefined" && Array.isArray(MARKET_SCENES_DATA)) {
    return MARKET_SCENES_DATA;
  }
  return [];
}

// Kedi kimliğine göre tanım nesnesini bulur.
function findCatById(catId) {
  const cats = getCatsList();
  for (let i = 0; i < cats.length; i += 1) {
    if (cats[i].id === catId) {
      return cats[i];
    }
  }
  return null;
}

// Market sahne kimliğine göre sahne tanımını bulur.
function findMarketScene(nodeId) {
  const scenes = getMarketScenes();
  for (let i = 0; i < scenes.length; i += 1) {
    if (scenes[i].id === nodeId) {
      return scenes[i];
    }
  }
  return scenes[0] || null;
}

// Sayıyı belirtilen alt ve üst sınırlar arasında tutar.
function clampNumber(value, min, max) {
  if (value < min) {
    return min;
  }
  if (value > max) {
    return max;
  }
  return value;
}

// Yeni 4 kedi için varsayılan açlık haritasını oluşturur.
function createDefaultCatsHunger() {
  const catsHunger = {};
  const cats = getCatsList();

  for (let i = 0; i < cats.length; i += 1) {
    const cat = cats[i];
    const initialValue = Number.isFinite(cat.initialHunger)
      ? cat.initialHunger
      : DEFAULT_INITIAL_HUNGER;
    catsHunger[cat.id] = clampNumber(initialValue, 0, 100);
  }

  return catsHunger;
}

// Varsayılan başlangıç oyun durumunu oluşturur.
function createDefaultState() {
  return {
    money: INITIAL_MONEY,
    food: INITIAL_FOOD,
    cart: 0,
    catsHunger: createDefaultCatsHunger(),
    activeScreen: "home",
    activeStreetIndex: 0,
    activeMarketNode: "exterior",
    day: 1,
    timeIndex: 0
  };
}

// localStorage'dan oyun durumunu güvenle yükler ve yeni 4 kedi yapısına uyarlar.
function loadState() {
  try {
    const savedText = localStorage.getItem(STORAGE_KEY);
    if (!savedText) {
      return createDefaultState();
    }

    const data = JSON.parse(savedText);
    const defaults = createDefaultState();
    const streets = getStreetScenes();
    const validMarketIds = getMarketScenes().map(function (s) { return s.id; });

    const money = Number.isFinite(data.money) ? Math.max(0, data.money) : defaults.money;
    const food = Number.isFinite(data.food) ? Math.max(0, data.food) : defaults.food;
    const cart = Number.isFinite(data.cart) ? Math.max(0, Math.floor(data.cart)) : defaults.cart;
    const activeScreen = VALID_SCREENS.includes(data.activeScreen)
      ? data.activeScreen
      : defaults.activeScreen;
    const activeStreetIndex = Number.isFinite(data.activeStreetIndex) && streets.length > 0
      ? clampNumber(Math.floor(data.activeStreetIndex), 0, streets.length - 1)
      : defaults.activeStreetIndex;
    const activeMarketNode = validMarketIds.includes(data.activeMarketNode)
      ? data.activeMarketNode
      : defaults.activeMarketNode;
    const day = Number.isFinite(data.day) && data.day >= 1 ? Math.floor(data.day) : defaults.day;
    const timeIndex = Number.isFinite(data.timeIndex)
      ? clampNumber(Math.floor(data.timeIndex), 0, TIME_PHASES.length - 1)
      : defaults.timeIndex;

    const catsHunger = createDefaultCatsHunger();
    const savedCatsHunger =
      data.catsHunger && typeof data.catsHunger === "object" ? data.catsHunger : null;
    const cats = getCatsList();

    for (let i = 0; i < cats.length; i += 1) {
      const cat = cats[i];
      if (savedCatsHunger && Number.isFinite(savedCatsHunger[cat.id])) {
        catsHunger[cat.id] = clampNumber(savedCatsHunger[cat.id], 0, 100);
      }
    }

    return {
      money: money,
      food: food,
      cart: cart,
      catsHunger: catsHunger,
      activeScreen: activeScreen,
      activeStreetIndex: activeStreetIndex,
      activeMarketNode: activeMarketNode,
      day: day,
      timeIndex: timeIndex
    };
  } catch (error) {
    return createDefaultState();
  }
}

// Güncel oyun durumunu localStorage'a kaydeder.
function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(gameState));
  } catch (error) {
    // Depolama erişilemiyorsa sessizce devam et.
  }
}

// Verilen kedi kimliği için güncel açlık değerini döndürür.
function getCatHunger(catId) {
  const value = gameState.catsHunger ? gameState.catsHunger[catId] : undefined;
  if (Number.isFinite(value)) {
    return clampNumber(value, 0, 100);
  }
  const cat = findCatById(catId);
  const fallback = cat && Number.isFinite(cat.initialHunger)
    ? cat.initialHunger
    : DEFAULT_INITIAL_HUNGER;
  return clampNumber(fallback, 0, 100);
}

// Hafif Web Audio ses efektleri için ses bağlamını başlatır.
function getAudioContext() {
  if (!soundEnabled) {
    return null;
  }
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      return null;
    }
    if (!audioCtx) {
      audioCtx = new AudioCtx();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }
    return audioCtx;
  } catch (error) {
    return null;
  }
}

// Kısa sentezlenmiş ses efektleri çalar ("purr", "coin", "buy", "step", "warn").
function playSound(type) {
  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === "purr") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.14);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.start(now);
      osc.stop(now + 0.25);
    } else if (type === "coin") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.setValueAtTime(1174.66, now + 0.06);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.start(now);
      osc.stop(now + 0.21);
    } else if (type === "buy") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(659.25, now);
      osc.frequency.setValueAtTime(987.77, now + 0.07);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.start(now);
      osc.stop(now + 0.23);
    } else if (type === "step") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.06);
      gain.gain.setValueAtTime(0.035, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.start(now);
      osc.stop(now + 0.09);
    } else if (type === "warn") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(170, now + 0.14);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.start(now);
      osc.stop(now + 0.17);
    }
  } catch (error) {
    // Ses hatası olursa sessizce geç.
  }
}

// Alt durum çubuğunda kısa bilgi mesajı gösterir.
function showMessage(text) {
  const messageEl = document.getElementById("status-message");
  if (messageEl) {
    messageEl.textContent = text;
  }
}

// Sahne içinde hedef elemanın üzerinde uçan parçacık metni oluşturur.
function spawnFloatingFx(targetEl, text, variantClass) {
  const fxLayer = document.getElementById("fx-layer");
  const stage = document.querySelector(".scene-stage");
  if (!fxLayer || !stage || !targetEl) {
    return;
  }

  const stageRect = stage.getBoundingClientRect();
  const targetRect = targetEl.getBoundingClientRect();
  if (stageRect.width === 0 || stageRect.height === 0) {
    return;
  }

  const xPercent = ((targetRect.left + targetRect.width / 2 - stageRect.left) / stageRect.width) * 100;
  const yPercent = ((targetRect.top + targetRect.height * 0.26 - stageRect.top) / stageRect.height) * 100;

  const particle = document.createElement("span");
  particle.className = "floating-fx" + (variantClass ? " " + variantClass : "");
  particle.textContent = text;
  particle.style.left = xPercent + "%";
  particle.style.top = yPercent + "%";

  fxLayer.appendChild(particle);
  setTimeout(function () {
    if (particle.parentNode) {
      particle.parentNode.removeChild(particle);
    }
  }, 1200);
}

// Bir elemana geçici animasyon sınıfı uygular.
function triggerAnimation(element, className) {
  if (!element) {
    return;
  }
  element.classList.remove(className);
  void element.offsetWidth;
  element.classList.add(className);
  setTimeout(function () {
    element.classList.remove(className);
  }, 600);
}

// Görsel yüklenene kadar gizler, yüklenince görünür yapar.
function bindImageState(imageEl) {
  if (!imageEl || imageEl.dataset.boundImage === "true") {
    return;
  }

  imageEl.dataset.boundImage = "true";

  function applyLoadedState() {
    if (imageEl.naturalWidth > 0) {
      imageEl.classList.add("loaded");
    } else {
      imageEl.classList.remove("loaded");
    }
  }

  imageEl.addEventListener("load", applyLoadedState);
  imageEl.addEventListener("error", function () {
    imageEl.classList.remove("loaded");
  });

  if (imageEl.getAttribute("src") && imageEl.complete) {
    applyLoadedState();
  }
}

// Görsel kaynağını günceller ve yüklenene kadar durumu sıfırlar.
function setImageSource(imageEl, srcPath) {
  if (!imageEl || imageEl.dataset.targetSrc === srcPath) {
    return;
  }

  imageEl.dataset.targetSrc = srcPath;
  imageEl.classList.remove("loaded");
  imageEl.src = srcPath;
}

// Kedi kimliği ve açlık seviyesine göre -hungry.png / -happy.png görsel yolunu döndürür.
function getCatImagePath(cat, hunger) {
  const mood = hunger > CAT_SAD_THRESHOLD ? "hungry" : "happy";
  return "assets/cats/" + cat.id + "-cat-" + mood + ".png";
}

// Hazal'ı aktif sokak sahnesinde belirtilen konuma yürütür.
function moveHazalOnStreet(leftPercent, bottomPercent, animateWalk) {
  const hazalEl = document.getElementById("hazal-street");
  if (!hazalEl) {
    return;
  }

  hazalEl.style.left = leftPercent + "%";
  hazalEl.style.bottom = bottomPercent + "%";

  if (hazalWalkTimerId !== null) {
    clearTimeout(hazalWalkTimerId);
    hazalWalkTimerId = null;
  }

  if (animateWalk) {
    hazalEl.classList.add("is-walking");
    hazalWalkTimerId = setTimeout(function () {
      hazalEl.classList.remove("is-walking");
      hazalWalkTimerId = null;
    }, 520);
  } else {
    hazalEl.classList.remove("is-walking");
  }
}

// Aktif sokak sahnesini ve o sokaktaki kediyi render eder.
function renderStreetScene() {
  const streets = getStreetScenes();
  if (streets.length === 0) {
    return;
  }

  const index = clampNumber(gameState.activeStreetIndex, 0, streets.length - 1);
  gameState.activeStreetIndex = index;
  const street = streets[index];

  const bgImage = document.getElementById("street-bg-image");
  if (bgImage) {
    bindImageState(bgImage);
    setImageSource(bgImage, street.image);
    bgImage.alt = street.title;
  }

  const titlePill = document.getElementById("street-title-pill");
  if (titlePill) {
    titlePill.textContent = street.title + " (" + (index + 1) + "/" + streets.length + ")";
  }

  if (street.hazalDefault) {
    moveHazalOnStreet(street.hazalDefault.left, street.hazalDefault.bottom, false);
  }

  renderActiveStreetCat(street.catId);
  renderRegionMenu();
}

// Aktif sokağa ait kediyi sahneye yerleştirir ve açlık/mutlu görselini günceller.
function renderActiveStreetCat(catId) {
  const layer = document.getElementById("street-cat-layer");
  if (!layer) {
    return;
  }

  const cat = findCatById(catId);
  if (!cat) {
    layer.innerHTML = "";
    return;
  }

  const hunger = getCatHunger(cat.id);
  const isHungry = hunger > CAT_SAD_THRESHOLD;
  let catEl = layer.querySelector('.street-cat[data-cat-id="' + cat.id + '"]');

  if (!catEl) {
    layer.innerHTML = "";

    catEl = document.createElement("button");
    catEl.type = "button";
    catEl.className = "street-cat " + (cat.motion === "walk" ? "motion-walk" : "motion-sit");
    catEl.dataset.catId = cat.id;
    catEl.setAttribute("aria-label", cat.name + " yanına git ve mama ver");

    if (cat.pos) {
      catEl.style.left = cat.pos.left + "%";
      catEl.style.bottom = cat.pos.bottom + "%";
      catEl.style.width = cat.pos.width + "%";
    }

    const miniHud = document.createElement("div");
    miniHud.className = "cat-mini-hud";

    const miniHeader = document.createElement("div");
    miniHeader.className = "cat-mini-header";

    const nameEl = document.createElement("span");
    nameEl.textContent = cat.name;

    const moodChip = document.createElement("span");
    moodChip.className = "cat-mood-chip";

    miniHeader.appendChild(nameEl);
    miniHeader.appendChild(moodChip);

    const barOuter = document.createElement("div");
    barOuter.className = "hunger-bar-outer";

    const barInner = document.createElement("div");
    barInner.className = "hunger-bar-inner";
    barOuter.appendChild(barInner);

    miniHud.appendChild(miniHeader);
    miniHud.appendChild(barOuter);

    const spriteWrap = document.createElement("div");
    spriteWrap.className = "cat-sprite-wrap";

    const shadow = document.createElement("span");
    shadow.className = "cat-shadow";
    shadow.setAttribute("aria-hidden", "true");

    const imageEl = document.createElement("img");
    imageEl.className = "image-content cat-image";
    imageEl.alt = cat.name;
    bindImageState(imageEl);

    spriteWrap.appendChild(shadow);
    spriteWrap.appendChild(imageEl);

    catEl.appendChild(miniHud);
    catEl.appendChild(spriteWrap);
    layer.appendChild(catEl);
  }

  catEl.classList.toggle("is-hungry", isHungry);

  const moodChip = catEl.querySelector(".cat-mood-chip");
  if (moodChip) {
    moodChip.textContent = isHungry ? "Aç " + hunger + "%" : "Mutlu " + hunger + "%";
  }

  const barInner = catEl.querySelector(".hunger-bar-inner");
  if (barInner) {
    barInner.style.width = hunger + "%";
    barInner.classList.remove("level-good", "level-warn", "level-danger");
    if (isHungry) {
      barInner.classList.add("level-danger");
    } else if (hunger > 25) {
      barInner.classList.add("level-warn");
    } else {
      barInner.classList.add("level-good");
    }
  }

  const catImage = catEl.querySelector(".cat-image");
  if (catImage) {
    setImageSource(catImage, getCatImagePath(cat, hunger));
  }
}

// Bölge Değiştir menüsünü 4 sokak ve kedilerin güncel açlık durumuyla doldurur.
function renderRegionMenu() {
  const menu = document.getElementById("region-menu");
  if (!menu) {
    return;
  }

  const streets = getStreetScenes();
  menu.innerHTML = "";

  for (let i = 0; i < streets.length; i += 1) {
    const street = streets[i];
    const cat = findCatById(street.catId);
    const hunger = cat ? getCatHunger(cat.id) : 0;
    const isHungry = hunger > CAT_SAD_THRESHOLD;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "region-option" + (i === gameState.activeStreetIndex ? " active" : "");
    btn.dataset.streetIndex = String(i);

    const meta = document.createElement("div");
    meta.className = "region-option-meta";
    const title = document.createElement("strong");
    title.textContent = street.title;
    const catLabel = document.createElement("small");
    catLabel.textContent = cat ? cat.name : "";
    meta.appendChild(title);
    meta.appendChild(catLabel);

    const badge = document.createElement("span");
    badge.className = "region-badge " + (isHungry ? "hungry" : "happy");
    badge.textContent = isHungry ? "Aç" : "Mutlu";

    btn.appendChild(meta);
    btn.appendChild(badge);
    menu.appendChild(btn);
  }
}

// Bölge Değiştir menüsünü açar veya kapatır.
function toggleRegionMenu(forceOpen) {
  const menu = document.getElementById("region-menu");
  const button = document.getElementById("btn-street-regions");
  if (!menu || !button) {
    return;
  }

  const shouldOpen = typeof forceOpen === "boolean" ? forceOpen : menu.hidden;
  menu.hidden = !shouldOpen;
  button.setAttribute("aria-expanded", String(shouldOpen));
}

// Sokaklar arasında ileri/geri geçiş yapar.
function stepStreet(delta) {
  const streets = getStreetScenes();
  if (streets.length === 0) {
    return;
  }

  const nextIndex = (gameState.activeStreetIndex + delta + streets.length) % streets.length;
  gameState.activeStreetIndex = nextIndex;
  toggleRegionMenu(false);
  hideFeedFeedback();
  saveState();
  playSound("step");
  renderStreetScene();
  showMessage(streets[nextIndex].title + " bölgesine geçildi.");
}

// Bölge listesinden seçilen sokağa doğrudan geçer.
function selectStreetByIndex(index) {
  const streets = getStreetScenes();
  if (index < 0 || index >= streets.length) {
    return;
  }

  gameState.activeStreetIndex = index;
  toggleRegionMenu(false);
  hideFeedFeedback();
  saveState();
  playSound("step");
  renderStreetScene();
  showMessage(streets[index].title + " bölgesine geçildi.");
}

// Market sahnesi için tıklanabilir bir hotspot butonu oluşturur.
function createMarketHotspot(config) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "scene-hotspot " + (config.extraClass || "");
  btn.style.left = config.left + "%";
  btn.style.top = config.top + "%";
  btn.setAttribute("aria-label", config.title);

  if (config.bagHighlight) {
    const bag = document.createElement("span");
    bag.className = "bag-highlight";
    bag.style.width = config.bagHighlight.w + "px";
    bag.style.height = config.bagHighlight.h + "px";
    btn.appendChild(bag);
  } else {
    const ring = document.createElement("span");
    ring.className = "hotspot-ring";
    const prop = document.createElement("span");
    prop.className = "hotspot-prop";
    prop.setAttribute("aria-hidden", "true");
    prop.textContent = config.icon || "➜";
    btn.appendChild(ring);
    btn.appendChild(prop);
  }

  const tag = document.createElement("span");
  tag.className = "hotspot-tag";
  const strong = document.createElement("strong");
  strong.textContent = config.title;
  tag.appendChild(strong);

  if (config.subtitle) {
    const small = document.createElement("small");
    small.textContent = config.subtitle;
    tag.appendChild(small);
  }

  btn.appendChild(tag);
  btn.addEventListener("click", function () {
    config.onClick(btn);
  });
  return btn;
}

// 5 aşamalı market keşif sahnesini ve sahneye özgü etkileşim noktalarını çizer.
function renderMarketScene() {
  const scenes = getMarketScenes();
  const node = findMarketScene(gameState.activeMarketNode);
  if (!node) {
    return;
  }

  const stepIndex = scenes.indexOf(node);
  const bgImage = document.getElementById("market-bg-image");
  if (bgImage) {
    bindImageState(bgImage);
    setImageSource(bgImage, node.image);
    bgImage.alt = node.title;
  }

  const titlePill = document.getElementById("market-title-pill");
  if (titlePill) {
    titlePill.textContent = node.title + " (" + (stepIndex + 1) + "/" + scenes.length + ")";
  }

  const stepHint = document.getElementById("market-step-hint");
  if (stepHint) {
    stepHint.textContent = node.hint;
  }

  const prevBtn = document.getElementById("btn-market-prev");
  const nextBtn = document.getElementById("btn-market-next");
  if (prevBtn) {
    prevBtn.disabled = !node.prevNode;
  }
  if (nextBtn) {
    nextBtn.disabled = !node.nextNode;
  }

  const cartPanel = document.getElementById("market-cart-panel");
  if (cartPanel) {
    cartPanel.hidden = !(node.id === "petfood" || node.id === "checkout" || gameState.cart > 0);
  }

  const hotspotsLayer = document.getElementById("market-hotspots");
  if (!hotspotsLayer) {
    return;
  }
  hotspotsLayer.innerHTML = "";

  if (node.id === "exterior") {
    hotspotsLayer.appendChild(createMarketHotspot({
      left: 44,
      top: 52,
      icon: "🚪",
      title: "İçeri Gir",
      subtitle: "Markete Adım At",
      onClick: function () { navigateMarket("entrance"); }
    }));
    hotspotsLayer.appendChild(createMarketHotspot({
      left: 82,
      top: 68,
      icon: "🐾",
      title: "Sokağa Dön",
      subtitle: "Marketten Ayrıl",
      onClick: function () { switchScreen("street"); }
    }));
  } else if (node.id === "entrance") {
    hotspotsLayer.appendChild(createMarketHotspot({
      left: 55,
      top: 54,
      icon: "⬆️",
      title: "Reyonlara İlerle",
      subtitle: "Orta Koridor",
      onClick: function () { navigateMarket("aisle"); }
    }));
    hotspotsLayer.appendChild(createMarketHotspot({
      left: 16,
      top: 56,
      icon: "🚪",
      title: "Dışarı Çık",
      subtitle: "Dış Cephe",
      onClick: function () { navigateMarket("exterior"); }
    }));
  } else if (node.id === "aisle") {
    hotspotsLayer.appendChild(createMarketHotspot({
      left: 49,
      top: 52,
      icon: "🐱",
      title: "Kedi Maması Reyonu",
      subtitle: "İleri Git",
      onClick: function () { navigateMarket("petfood"); }
    }));
  } else if (node.id === "petfood") {
    hotspotsLayer.appendChild(createMarketHotspot({
      left: 22,
      top: 32,
      extraClass: "hotspot-bag",
      bagHighlight: { w: 94, h: 72 },
      title: "Meow & Feast (+1)",
      subtitle: FOOD_PRICE + " ₺ · Sepete Ekle",
      onClick: function (el) { addToCart(1, el); }
    }));
    hotspotsLayer.appendChild(createMarketHotspot({
      left: 38,
      top: 50,
      extraClass: "hotspot-bag",
      bagHighlight: { w: 88, h: 68 },
      title: "Purr Kibble (+1)",
      subtitle: FOOD_PRICE + " ₺ · Sepete Ekle",
      onClick: function (el) { addToCart(1, el); }
    }));
    hotspotsLayer.appendChild(createMarketHotspot({
      left: 43,
      top: 82,
      extraClass: "hotspot-bag",
      bagHighlight: { w: 108, h: 52 },
      title: "Büyük Paket (+3)",
      subtitle: (FOOD_PRICE * 3) + " ₺ · Sepete Ekle",
      onClick: function (el) { addToCart(3, el); }
    }));
    hotspotsLayer.appendChild(createMarketHotspot({
      left: 85,
      top: 56,
      icon: "🧾",
      title: "Kasaya Git",
      subtitle: "Ödeme Yap",
      onClick: function () { navigateMarket("checkout"); }
    }));
  } else if (node.id === "checkout") {
    const totalCost = gameState.cart * FOOD_PRICE;
    hotspotsLayer.appendChild(createMarketHotspot({
      left: 64,
      top: 62,
      icon: "💳",
      title: "Ödeme Yap",
      subtitle: gameState.cart > 0
        ? gameState.cart + " Mama · " + totalCost + " ₺"
        : "Sepet Boş",
      onClick: function (el) { checkoutCart(el); }
    }));
    hotspotsLayer.appendChild(createMarketHotspot({
      left: 46,
      top: 43,
      icon: "🚪",
      title: "Marketten Çık",
      subtitle: "Dış Cephe",
      onClick: function () { navigateMarket("exterior"); }
    }));
  }
}

// Market içinde hedeflenen sahneye geçer.
function navigateMarket(nodeId) {
  const node = findMarketScene(nodeId);
  if (!node) {
    return;
  }

  gameState.activeMarketNode = node.id;
  saveState();
  playSound("step");
  renderMarketScene();
  showMessage(node.title + ".");
}

// Sepete kedi maması ekler.
function addToCart(quantity, sourceEl) {
  const amount = Number.isFinite(quantity) && quantity > 0 ? Math.floor(quantity) : 1;
  gameState.cart += amount;
  saveState();
  updateHeaderInfo();
  renderMarketScene();
  playSound("coin");
  showMessage("Sepete +" + amount + " mama eklendi. Ödemek için kasaya git.");

  if (sourceEl) {
    spawnFloatingFx(sourceEl, "+" + amount + " Sepete", "fx-food");
  }
}

// Sepeti temizler.
function clearCart() {
  if (gameState.cart <= 0) {
    return;
  }
  gameState.cart = 0;
  saveState();
  updateHeaderInfo();
  renderMarketScene();
  showMessage("Sepet temizlendi.");
}

// Kasada ödeme yaparak sepetteki mamaları mama stoğuna ekler.
function checkoutCart(sourceEl) {
  if (gameState.cart <= 0) {
    playSound("warn");
    showMessage("Sepetin boş! Önce kedi maması reyonundan mama ekle.");
    if (sourceEl) {
      spawnFloatingFx(sourceEl, "Sepet boş!", "fx-warn");
    }
    return;
  }

  const totalCost = gameState.cart * FOOD_PRICE;
  if (gameState.money < totalCost) {
    playSound("warn");
    showMessage("Yetersiz para (" + totalCost + " ₺ gerekli). Evde çalışarak para kazanabilirsin.");
    if (sourceEl) {
      spawnFloatingFx(sourceEl, "Yetersiz ₺!", "fx-warn");
    }
    return;
  }

  const boughtAmount = gameState.cart;
  gameState.money -= totalCost;
  gameState.food += boughtAmount;
  gameState.cart = 0;
  saveState();
  updateUI();
  playSound("buy");
  showMessage(boughtAmount + " mama satın alındı! Mama stoğun arttı.");

  if (sourceEl) {
    spawnFloatingFx(sourceEl, "+" + boughtAmount + " 🐟 Mama!", "fx-food");
  }
}

// Doğrudan mama satın alma yardımcı fonksiyonu (uyumluluk için korunur).
function buyFood(quantity) {
  const amount = Number.isFinite(quantity) && quantity > 0 ? Math.floor(quantity) : 1;
  const totalCost = FOOD_PRICE * amount;
  if (gameState.money < totalCost) {
    showMessage("Yetersiz para!");
    return;
  }
  gameState.money -= totalCost;
  gameState.food += amount;
  saveState();
  updateUI();
  showMessage(amount + " mama satın alındı.");
}

// Geçici besleme bildirimi gizler.
function hideFeedFeedback() {
  if (feedFeedbackTimerId !== null) {
    clearTimeout(feedFeedbackTimerId);
    feedFeedbackTimerId = null;
  }

  const feedbackEl = document.getElementById("feed-feedback");
  if (feedbackEl) {
    feedbackEl.textContent = "";
    feedbackEl.hidden = true;
  }
}

// Sokak ekranında kısa, neşeli besleme bildirimi gösterir.
function showFeedFeedback(text) {
  const feedbackEl = document.getElementById("feed-feedback");
  if (!feedbackEl) {
    return;
  }

  if (feedFeedbackTimerId !== null) {
    clearTimeout(feedFeedbackTimerId);
  }

  feedbackEl.textContent = text;
  feedbackEl.hidden = false;

  feedFeedbackTimerId = setTimeout(function () {
    hideFeedFeedback();
  }, FEED_FEEDBACK_DURATION_MS);
}

// Gün/Zaman döngüsü rozetini ve sahne atmosferini günceller.
function updateDayTimeDisplay() {
  const phaseIndex = clampNumber(
    Number.isFinite(gameState.timeIndex) ? gameState.timeIndex : 0,
    0,
    TIME_PHASES.length - 1
  );
  const phase = TIME_PHASES[phaseIndex];
  const day = Number.isFinite(gameState.day) && gameState.day >= 1 ? gameState.day : 1;

  const timeIconEl = document.getElementById("time-icon");
  const timeLabelEl = document.getElementById("time-label");
  const viewportEl = document.getElementById("game-viewport");

  if (timeIconEl) {
    timeIconEl.textContent = phase.icon;
  }
  if (timeLabelEl) {
    timeLabelEl.textContent = "Gün " + day + " · " + phase.label;
  }
  if (viewportEl) {
    for (let i = 0; i < TIME_PHASES.length; i += 1) {
      viewportEl.classList.remove("time-" + TIME_PHASES[i].id);
    }
    viewportEl.classList.add("time-" + phase.id);
  }
}

// Gün/Zaman döngüsünü bir sonraki aşamaya ilerletir.
function advanceTimeCycle() {
  const currentIndex = Number.isFinite(gameState.timeIndex) ? gameState.timeIndex : 0;
  const nextIndex = (currentIndex + 1) % TIME_PHASES.length;
  gameState.timeIndex = nextIndex;
  if (nextIndex === 0) {
    gameState.day = (Number.isFinite(gameState.day) ? gameState.day : 1) + 1;
  }
  updateDayTimeDisplay();
}

// Üst HUD üzerindeki para, mama, sepet ve gün bilgilerini günceller.
function updateHeaderInfo() {
  const moneyEl = document.getElementById("money-value");
  const foodEl = document.getElementById("food-value");
  const cartEl = document.getElementById("cart-value");
  const cartPill = document.getElementById("cart-pill");
  const panelCartCount = document.getElementById("panel-cart-count");
  const panelCartTotal = document.getElementById("panel-cart-total");
  const workRewardEl = document.getElementById("work-reward-label");

  if (moneyEl) {
    moneyEl.textContent = String(gameState.money);
  }
  if (foodEl) {
    foodEl.textContent = String(gameState.food);
  }
  if (cartEl) {
    cartEl.textContent = String(gameState.cart);
  }
  if (cartPill) {
    cartPill.hidden = gameState.cart <= 0;
  }
  if (panelCartCount) {
    panelCartCount.textContent = String(gameState.cart);
  }
  if (panelCartTotal) {
    panelCartTotal.textContent = String(gameState.cart * FOOD_PRICE);
  }
  if (workRewardEl) {
    workRewardEl.textContent = String(WORK_REWARD);
  }
  updateDayTimeDisplay();
}

// Seçilen ana ekranı ("home", "market", "street") görünür yapar.
function switchScreen(screenName) {
  if (!VALID_SCREENS.includes(screenName)) {
    return;
  }

  gameState.activeScreen = screenName;
  toggleRegionMenu(false);

  const screens = document.querySelectorAll(".screen");
  for (let i = 0; i < screens.length; i += 1) {
    const screen = screens[i];
    const isMatch = screen.id === "screen-" + screenName;
    screen.classList.toggle("active", isMatch);
  }

  const buttons = document.querySelectorAll(".nav-button");
  for (let i = 0; i < buttons.length; i += 1) {
    const button = buttons[i];
    const isMatch = button.dataset.screen === screenName;
    button.classList.toggle("active", isMatch);
  }

  if (screenName === "street") {
    renderStreetScene();
  } else if (screenName === "market") {
    renderMarketScene();
  }

  saveState();
}

// Tüm arayüz bileşenlerini mevcut oyun durumuyla senkronize eder.
function updateUI() {
  updateHeaderInfo();
  switchScreen(gameState.activeScreen);
}

// Evde çalışma masasından para kazandırır.
function workAtHome() {
  gameState.money += WORK_REWARD;
  saveState();
  updateHeaderInfo();
  playSound("coin");
  showMessage("Evde çalıştın! +" + WORK_REWARD + " ₺ kazandın.");

  const deskHotspot = document.getElementById("work-desk-hotspot");
  spawnFloatingFx(deskHotspot, "+" + WORK_REWARD + " ₺", "fx-coin");
}

// Kediye tıklayınca Hazal'ı yanına yürütür ve mama verir.
function approachAndFeedCat(catId) {
  const cat = findCatById(catId);
  if (!cat) {
    return;
  }

  if (cat.hazalApproach) {
    moveHazalOnStreet(cat.hazalApproach.left, cat.hazalApproach.bottom, true);
  }

  setTimeout(function () {
    feedCat(cat.id);
  }, 240);
}

// Seçili kediye mama vererek açlığını azaltır ve mutlu görseline geçirir.
function feedCat(catId) {
  const cat = findCatById(catId);
  if (!cat) {
    return;
  }

  const catEl = document.querySelector('.street-cat[data-cat-id="' + cat.id + '"]');

  if (gameState.food <= 0) {
    playSound("warn");
    triggerAnimation(catEl, "animate-nudge");
    spawnFloatingFx(catEl, "Mama yok!", "fx-warn");
    showMessage("Mama stoğun yok! Markete gidip mama almalısın.");
    return;
  }

  const currentHunger = getCatHunger(cat.id);
  if (currentHunger <= 0) {
    playSound("warn");
    triggerAnimation(catEl, "animate-nudge");
    spawnFloatingFx(catEl, "Karnım tok!", "fx-warn");
    showMessage(cat.name + " zaten tamamen tok.");
    return;
  }

  gameState.food -= 1;
  gameState.catsHunger[cat.id] = clampNumber(
    currentHunger - FEED_HUNGER_REDUCTION,
    0,
    100
  );
  saveState();
  updateHeaderInfo();

  const streets = getStreetScenes();
  const activeStreet = streets[gameState.activeStreetIndex];
  if (activeStreet && activeStreet.catId === cat.id) {
    renderActiveStreetCat(cat.id);
  }
  renderRegionMenu();

  const updatedCatEl = document.querySelector('.street-cat[data-cat-id="' + cat.id + '"]');
  playSound("purr");
  triggerAnimation(updatedCatEl, "animate-happy");
  spawnFloatingFx(updatedCatEl, "❤️ Mırıl mırıl!", "fx-heart");
  showMessage(cat.name + " beslendi.");
  showFeedFeedback(cat.name + " mamasını afiyetle yedi ve mutlu oldu!");
}

// Zamanla tüm kedilerin açlığını artırır ve gün/zaman döngüsünü ilerletir.
function increaseHunger() {
  const cats = getCatsList();
  let hungerChanged = false;

  for (let i = 0; i < cats.length; i += 1) {
    const cat = cats[i];
    const currentHunger = getCatHunger(cat.id);
    if (currentHunger < 100) {
      gameState.catsHunger[cat.id] = clampNumber(
        currentHunger + HUNGER_INCREASE_STEP,
        0,
        100
      );
      hungerChanged = true;
    }
  }

  hungerTickCount += 1;
  let timeChanged = false;
  if (hungerTickCount >= HUNGER_TICKS_PER_TIME_PHASE) {
    hungerTickCount = 0;
    advanceTimeCycle();
    timeChanged = true;
  }

  if (!hungerChanged && !timeChanged) {
    return;
  }

  saveState();

  if (hungerChanged && gameState.activeScreen === "street") {
    const streets = getStreetScenes();
    const activeStreet = streets[gameState.activeStreetIndex];
    if (activeStreet) {
      renderActiveStreetCat(activeStreet.catId);
    }
    renderRegionMenu();
  }
}

// Oyunu başlangıç değerlerine sıfırlar.
function resetGame() {
  hungerTickCount = 0;
  gameState = createDefaultState();
  hideFeedFeedback();
  saveState();
  updateUI();
  showMessage("Oyun başlangıç durumuna sıfırlandı.");
}

// Ses efektlerini açıp kapatır.
function toggleSound() {
  soundEnabled = !soundEnabled;
  const soundBtn = document.getElementById("sound-toggle-button");
  if (soundBtn) {
    soundBtn.textContent = soundEnabled ? "🔊" : "🔇";
    soundBtn.classList.toggle("muted", !soundEnabled);
  }
  showMessage(soundEnabled ? "Ses efektleri açıldı." : "Ses efektleri kapatıldı.");
}

// Tüm tıklama ve görsel yükleme olaylarını bağlar.
function bindEventListeners() {
  const navButtons = document.querySelectorAll(".nav-button");
  for (let i = 0; i < navButtons.length; i += 1) {
    navButtons[i].addEventListener("click", function (event) {
      switchScreen(event.currentTarget.dataset.screen);
    });
  }

  const workDesk = document.getElementById("work-desk-hotspot");
  if (workDesk) {
    workDesk.addEventListener("click", workAtHome);
  }

  const homeDoor = document.getElementById("home-door-hotspot");
  if (homeDoor) {
    homeDoor.addEventListener("click", function () {
      switchScreen("street");
    });
  }

  const goStreetBtn = document.getElementById("btn-go-street");
  if (goStreetBtn) {
    goStreetBtn.addEventListener("click", function () {
      switchScreen("street");
    });
  }

  const goMarketBtn = document.getElementById("btn-go-market");
  if (goMarketBtn) {
    goMarketBtn.addEventListener("click", function () {
      navigateMarket("exterior");
      switchScreen("market");
    });
  }

  const streetPrevBtn = document.getElementById("btn-street-prev");
  const streetArrowPrev = document.getElementById("street-arrow-prev");
  if (streetPrevBtn) {
    streetPrevBtn.addEventListener("click", function () { stepStreet(-1); });
  }
  if (streetArrowPrev) {
    streetArrowPrev.addEventListener("click", function () { stepStreet(-1); });
  }

  const streetNextBtn = document.getElementById("btn-street-next");
  const streetArrowNext = document.getElementById("street-arrow-next");
  if (streetNextBtn) {
    streetNextBtn.addEventListener("click", function () { stepStreet(1); });
  }
  if (streetArrowNext) {
    streetArrowNext.addEventListener("click", function () { stepStreet(1); });
  }

  const regionBtn = document.getElementById("btn-street-regions");
  if (regionBtn) {
    regionBtn.addEventListener("click", function (event) {
      event.stopPropagation();
      toggleRegionMenu();
    });
  }

  const regionMenu = document.getElementById("region-menu");
  if (regionMenu) {
    regionMenu.addEventListener("click", function (event) {
      const opt = event.target.closest(".region-option");
      if (!opt) {
        return;
      }
      selectStreetByIndex(Number.parseInt(opt.dataset.streetIndex || "0", 10));
    });
  }

  document.addEventListener("click", function (event) {
    const menu = document.getElementById("region-menu");
    const btn = document.getElementById("btn-street-regions");
    if (menu && !menu.hidden && btn && !menu.contains(event.target) && !btn.contains(event.target)) {
      toggleRegionMenu(false);
    }
  });

  const catLayer = document.getElementById("street-cat-layer");
  if (catLayer) {
    catLayer.addEventListener("click", function (event) {
      const catBtn = event.target.closest(".street-cat");
      if (!catBtn) {
        return;
      }
      approachAndFeedCat(catBtn.dataset.catId);
    });
  }

  const marketPrevBtn = document.getElementById("btn-market-prev");
  if (marketPrevBtn) {
    marketPrevBtn.addEventListener("click", function () {
      const node = findMarketScene(gameState.activeMarketNode);
      if (node && node.prevNode) {
        navigateMarket(node.prevNode);
      }
    });
  }

  const marketNextBtn = document.getElementById("btn-market-next");
  if (marketNextBtn) {
    marketNextBtn.addEventListener("click", function () {
      const node = findMarketScene(gameState.activeMarketNode);
      if (node && node.nextNode) {
        navigateMarket(node.nextNode);
      }
    });
  }

  const clearCartBtn = document.getElementById("btn-clear-cart");
  if (clearCartBtn) {
    clearCartBtn.addEventListener("click", clearCart);
  }

  const soundButton = document.getElementById("sound-toggle-button");
  if (soundButton) {
    soundButton.addEventListener("click", toggleSound);
  }

  const resetButton = document.getElementById("reset-button");
  if (resetButton) {
    resetButton.addEventListener("click", resetGame);
  }

  const images = document.querySelectorAll(".image-content");
  for (let i = 0; i < images.length; i += 1) {
    bindImageState(images[i]);
  }
}

// Periyodik açlık ve zaman döngüsü zamanlayıcısını başlatır.
function startHungerTimer() {
  if (hungerTimerId !== null) {
    clearInterval(hungerTimerId);
  }
  hungerTimerId = setInterval(increaseHunger, HUNGER_TIMER_MS);
}

// Oyunu başlatır: kayıtlı veriyi yükler, sahneleri bağlar ve zamanlayıcıyı çalıştırır.
function initGame() {
  gameState = loadState();
  bindEventListeners();
  updateUI();
  startHungerTimer();
}

document.addEventListener("DOMContentLoaded", initGame);
