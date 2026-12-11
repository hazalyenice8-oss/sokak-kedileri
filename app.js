const STORAGE_KEY = "street_cats_state";
const INITIAL_MONEY = 50;
const INITIAL_FOOD = 0;
const DEFAULT_INITIAL_HUNGER = 40;
const FOOD_PRICE = 10;
const WORK_REWARD = 10;
const FEED_HUNGER_REDUCTION = 20;
const HUNGER_INCREASE_STEP = 1;
const HUNGER_TIMER_MS = 3000;
const HUNGER_TICKS_PER_TIME_PHASE = 4;
const TIME_PHASES = [
  { id: "morning", label: "Morning", icon: "☀️" },
  { id: "afternoon", label: "Afternoon", icon: "🌤️" },
  { id: "evening", label: "Evening", icon: "🌅" },
  { id: "night", label: "Night", icon: "🌙" }
];
const VALID_SCREENS = ["home", "market", "street"];
const CAT_SAD_THRESHOLD = 50;
const FEED_FEEDBACK_DURATION_MS = 2500;
const CAT_IMAGE_OVERRIDES = {
  "black-sad": {
    primary: "assets/cats/cat-black-sad (2).png",
    fallback: "assets/cats/cat-black-sad.png"
  }
};

let gameState = createDefaultState();
let hungerTimerId = null;
let feedFeedbackTimerId = null;
let hungerTickCount = 0;
let soundEnabled = true;
let audioCtx = null;

// Returns the configured list of cats from data.js.
function getCatsList() {
  if (typeof CATS_DATA !== "undefined" && Array.isArray(CATS_DATA)) {
    return CATS_DATA;
  }
  return [];
}

// Finds a cat definition by its unique id.
function findCatById(catId) {
  const cats = getCatsList();
  for (let i = 0; i < cats.length; i += 1) {
    if (cats[i].id === catId) {
      return cats[i];
    }
  }
  return null;
}

// Clamps a number between the specified minimum and maximum bounds.
function clampNumber(value, min, max) {
  if (value < min) {
    return min;
  }
  if (value > max) {
    return max;
  }
  return value;
}

// Creates the default hunger map keyed by each cat's id.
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

// Creates the initial game state with default values.
function createDefaultState() {
  return {
    money: INITIAL_MONEY,
    food: INITIAL_FOOD,
    catsHunger: createDefaultCatsHunger(),
    activeScreen: "home",
    day: 1,
    timeIndex: 0
  };
}

// Safely loads the saved game state from localStorage.
function loadState() {
  try {
    const savedText = localStorage.getItem(STORAGE_KEY);
    if (!savedText) {
      return createDefaultState();
    }

    const data = JSON.parse(savedText);
    const defaults = createDefaultState();

    const money = Number.isFinite(data.money) ? Math.max(0, data.money) : defaults.money;
    const food = Number.isFinite(data.food) ? Math.max(0, data.food) : defaults.food;
    const activeScreen = VALID_SCREENS.includes(data.activeScreen)
      ? data.activeScreen
      : defaults.activeScreen;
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
      } else if (!savedCatsHunger && cat.id === "orange" && Number.isFinite(data.hunger)) {
        catsHunger[cat.id] = clampNumber(data.hunger, 0, 100);
      }
    }

    return {
      money: money,
      food: food,
      catsHunger: catsHunger,
      activeScreen: activeScreen,
      day: day,
      timeIndex: timeIndex
    };
  } catch (error) {
    return createDefaultState();
  }
}

// Saves the current game state to localStorage.
function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(gameState));
  } catch (error) {
    // Continue silently if storage is unavailable.
  }
}

// Returns the current clamped hunger value for a given cat id.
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

// Lazily initializes a Web Audio context for lightweight synthesized sound effects.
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

// Plays a short synthesized sound cue ("purr", "coin", "buy", or "warn").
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
      osc.frequency.setValueAtTime(880, now + 0.07);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.start(now);
      osc.stop(now + 0.23);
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
    // Ignore audio synthesis errors silently.
  }
}

// Displays a short status message in the bottom stage pill.
function showMessage(text) {
  const messageEl = document.getElementById("status-message");
  if (messageEl) {
    messageEl.textContent = text;
  }
}

// Spawns a floating particle text above a target element inside the stage.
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
  const yPercent = ((targetRect.top + targetRect.height * 0.28 - stageRect.top) / stageRect.height) * 100;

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

// Triggers a temporary CSS animation class on an element.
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

// Attempts a fallback image source if defined, otherwise hides the broken image.
function handleImageError(imageEl) {
  const fallbackSrc = imageEl.dataset.fallbackSrc;
  if (fallbackSrc && imageEl.dataset.fallbackTried !== "true") {
    imageEl.dataset.fallbackTried = "true";
    imageEl.classList.remove("loaded");
    imageEl.src = fallbackSrc;
    return;
  }

  imageEl.classList.remove("loaded");
}

// Reveals an image when loaded or keeps it hidden until ready.
function bindImageState(imageEl) {
  if (!imageEl || imageEl.dataset.boundImage === "true") {
    return;
  }

  imageEl.dataset.boundImage = "true";

  function applyLoadedState() {
    if (imageEl.naturalWidth > 0) {
      imageEl.classList.add("loaded");
    } else {
      handleImageError(imageEl);
    }
  }

  imageEl.addEventListener("load", applyLoadedState);
  imageEl.addEventListener("error", function () {
    handleImageError(imageEl);
  });

  if (imageEl.getAttribute("src") && imageEl.complete) {
    applyLoadedState();
  }
}

// Resolves primary and optional fallback image paths for a cat's color and hunger level.
function getCatImageSources(cat, hunger) {
  const mood = hunger > CAT_SAD_THRESHOLD ? "sad" : "happy";
  const key = cat.color + "-" + mood;

  if (CAT_IMAGE_OVERRIDES[key]) {
    return CAT_IMAGE_OVERRIDES[key];
  }

  return {
    primary: "assets/cats/cat-" + cat.color + "-" + mood + ".png",
    fallback: ""
  };
}

// Updates an image element source and resets loaded state until the new image loads.
function setImageSource(imageEl, primarySrc, fallbackSrc) {
  if (!imageEl || imageEl.dataset.targetSrc === primarySrc) {
    return;
  }

  imageEl.dataset.targetSrc = primarySrc;
  imageEl.dataset.fallbackSrc = fallbackSrc || "";
  imageEl.dataset.fallbackTried = "false";
  imageEl.classList.remove("loaded");
  imageEl.src = primarySrc;
}

// Renders the four interactive cats directly on the Street pavement and sidewalks.
function renderCats() {
  const catsScene = document.getElementById("cats-scene");
  if (!catsScene) {
    return;
  }

  catsScene.innerHTML = "";
  const cats = getCatsList();

  for (let i = 0; i < cats.length; i += 1) {
    const cat = cats[i];

    const catButton = document.createElement("button");
    catButton.type = "button";
    catButton.className = "street-cat";
    catButton.dataset.catId = cat.id;
    catButton.setAttribute("aria-label", "Feed " + cat.name);

    const miniHud = document.createElement("div");
    miniHud.className = "cat-mini-hud";

    const miniHeader = document.createElement("div");
    miniHeader.className = "cat-mini-header";

    const nameEl = document.createElement("span");
    nameEl.className = "cat-name";
    nameEl.textContent = cat.name.replace(" Cat", "");

    const hungerValue = document.createElement("span");
    hungerValue.className = "cat-hunger-value";

    miniHeader.appendChild(nameEl);
    miniHeader.appendChild(hungerValue);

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

    catButton.appendChild(miniHud);
    catButton.appendChild(spriteWrap);

    catsScene.appendChild(catButton);
  }
}

// Updates hunger values, mini progress bars, and mood images for all street cats.
function updateCatsDisplay() {
  const catsScene = document.getElementById("cats-scene");
  if (!catsScene) {
    return;
  }

  const cats = getCatsList();
  for (let i = 0; i < cats.length; i += 1) {
    const cat = cats[i];
    const catEl = catsScene.querySelector('.street-cat[data-cat-id="' + cat.id + '"]');
    if (!catEl) {
      continue;
    }

    const hunger = getCatHunger(cat.id);
    const hungerEl = catEl.querySelector(".cat-hunger-value");
    const hungerBar = catEl.querySelector(".hunger-bar-inner");
    const catImage = catEl.querySelector(".cat-image");

    if (hungerEl) {
      hungerEl.textContent = hunger + "%";
    }
    if (hungerBar) {
      hungerBar.style.width = hunger + "%";
      hungerBar.classList.remove("level-good", "level-warn", "level-danger");
      if (hunger > CAT_SAD_THRESHOLD) {
        hungerBar.classList.add("level-danger");
      } else if (hunger > 25) {
        hungerBar.classList.add("level-warn");
      } else {
        hungerBar.classList.add("level-good");
      }
    }

    catEl.classList.toggle("is-hungry", hunger > CAT_SAD_THRESHOLD);

    if (catImage) {
      const sources = getCatImageSources(cat, hunger);
      setImageSource(catImage, sources.primary, sources.fallback);
    }
  }
}

// Hides the temporary feeding feedback message on the street screen.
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

// Shows a short, cheerful feeding feedback message on the street screen.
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

// Opens or closes the Home door destination menu.
function toggleDoorMenu(forceOpen) {
  const doorMenu = document.getElementById("door-menu");
  const doorHotspot = document.getElementById("door-hotspot");
  if (!doorMenu || !doorHotspot) {
    return;
  }

  const shouldOpen = typeof forceOpen === "boolean" ? forceOpen : doorMenu.hidden;
  doorMenu.hidden = !shouldOpen;
  doorHotspot.setAttribute("aria-expanded", String(shouldOpen));
}

// Makes the selected scene visible and updates the active HUD navigation button.
function switchScreen(screenName) {
  if (!VALID_SCREENS.includes(screenName)) {
    return;
  }

  gameState.activeScreen = screenName;
  toggleDoorMenu(false);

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

  saveState();
}

// Updates the day/time cycle indicator and subtle atmospheric scene class.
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
    timeLabelEl.textContent = "Day " + day + " · " + phase.label;
  }
  if (viewportEl) {
    for (let i = 0; i < TIME_PHASES.length; i += 1) {
      viewportEl.classList.remove("time-" + TIME_PHASES[i].id);
    }
    viewportEl.classList.add("time-" + phase.id);
  }
}

// Advances the subtle day/time cycle to the next phase.
function advanceTimeCycle() {
  const currentIndex = Number.isFinite(gameState.timeIndex) ? gameState.timeIndex : 0;
  const nextIndex = (currentIndex + 1) % TIME_PHASES.length;
  gameState.timeIndex = nextIndex;
  if (nextIndex === 0) {
    gameState.day = (Number.isFinite(gameState.day) ? gameState.day : 1) + 1;
  }
  updateDayTimeDisplay();
}

// Updates the money, food stock, work reward, and price labels in the UI.
function updateHeaderInfo() {
  const moneyEl = document.getElementById("money-value");
  const foodEl = document.getElementById("food-value");
  const priceEl = document.getElementById("food-price-label");
  const workRewardEl = document.getElementById("work-reward-label");

  if (moneyEl) {
    moneyEl.textContent = String(gameState.money);
  }
  if (foodEl) {
    foodEl.textContent = String(gameState.food);
  }
  if (priceEl) {
    priceEl.textContent = String(FOOD_PRICE);
  }
  if (workRewardEl) {
    workRewardEl.textContent = String(WORK_REWARD);
  }
  updateDayTimeDisplay();
}

// Refreshes all UI components to match the current game state.
function updateUI() {
  updateHeaderInfo();
  updateCatsDisplay();
  switchScreen(gameState.activeScreen);
}

// Earns money by working at the Home desk/laptop hotspot.
function workAtHome() {
  gameState.money += WORK_REWARD;
  saveState();
  updateHeaderInfo();
  playSound("coin");
  showMessage("Worked on laptop! Earned +" + WORK_REWARD + " money.");

  const laptopHotspot = document.getElementById("work-laptop-hotspot");
  spawnFloatingFx(laptopHotspot, "+" + WORK_REWARD + " 🪙", "fx-coin");
}

// Deducts money and increases food stock when clicking food bags at the Market.
function buyFood(quantity, sourceEl) {
  const amount = Number.isFinite(quantity) && quantity > 0 ? Math.floor(quantity) : 1;
  const totalCost = FOOD_PRICE * amount;

  if (gameState.money < totalCost) {
    playSound("warn");
    showMessage("Not enough money! Need " + totalCost + " money (work at Home to earn more).");
    if (sourceEl) {
      spawnFloatingFx(sourceEl, "Need " + totalCost + " 🪙", "fx-warn");
    }
    return;
  }

  gameState.money -= totalCost;
  gameState.food += amount;
  saveState();
  updateUI();
  playSound("buy");
  showMessage("Bought " + amount + " cat food for " + totalCost + " money.");

  if (sourceEl) {
    spawnFloatingFx(sourceEl, "+" + amount + " 🐟", "fx-food");
  }
}

// Uses one food item to reduce the selected cat's hunger when clicked on the Street.
function feedCat(catId) {
  const cat = findCatById(catId);
  if (!cat) {
    return;
  }

  const catEl = document.querySelector('.street-cat[data-cat-id="' + cat.id + '"]');

  if (gameState.food <= 0) {
    playSound("warn");
    triggerAnimation(catEl, "animate-nudge");
    spawnFloatingFx(catEl, "No food!", "fx-warn");
    showMessage("You have no food! Visit the Market to buy some.");
    return;
  }

  const currentHunger = getCatHunger(cat.id);
  if (currentHunger <= 0) {
    playSound("warn");
    triggerAnimation(catEl, "animate-nudge");
    spawnFloatingFx(catEl, "I'm full!", "fx-warn");
    showMessage(cat.name + " is already completely full.");
    return;
  }

  gameState.food -= 1;
  gameState.catsHunger[cat.id] = clampNumber(
    currentHunger - FEED_HUNGER_REDUCTION,
    0,
    100
  );
  saveState();
  updateUI();

  playSound("purr");
  triggerAnimation(catEl, "animate-happy");
  spawnFloatingFx(catEl, "❤️ Purr~", "fx-heart");
  showMessage("Fed " + cat.name + ".");
  showFeedFeedback(cat.name + " purred happily and ate its food!");
}

// Gradually increases each cat's hunger over time and advances the day/time cycle.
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
  if (hungerChanged) {
    updateCatsDisplay();
  }
}

// Resets the game state back to default values and updates storage.
function resetGame() {
  hungerTickCount = 0;
  gameState = createDefaultState();
  hideFeedFeedback();
  saveState();
  updateUI();
  showMessage("Game reset to initial state.");
}

// Toggles synthesized sound effects on or off.
function toggleSound() {
  soundEnabled = !soundEnabled;
  const soundBtn = document.getElementById("sound-toggle-button");
  if (soundBtn) {
    soundBtn.textContent = soundEnabled ? "🔊" : "🔇";
    soundBtn.classList.toggle("muted", !soundEnabled);
  }
  showMessage(soundEnabled ? "Sound effects enabled." : "Sound effects muted.");
}

// Switches to the target screen when a HUD navigation button is clicked.
function handleNavClick(event) {
  const selectedScreen = event.currentTarget.dataset.screen;
  switchScreen(selectedScreen);
}

// Handles direct clicks on cats placed in the Street scene.
function handleCatsSceneClick(event) {
  const catButton = event.target.closest(".street-cat");
  if (!catButton) {
    return;
  }

  feedCat(catButton.dataset.catId);
}

// Binds click, scene hotspot, and image load/error listeners across the stage.
function bindEventListeners() {
  const navButtons = document.querySelectorAll(".nav-button");
  for (let i = 0; i < navButtons.length; i += 1) {
    navButtons[i].addEventListener("click", handleNavClick);
  }

  const laptopHotspot = document.getElementById("work-laptop-hotspot");
  if (laptopHotspot) {
    laptopHotspot.addEventListener("click", workAtHome);
  }

  const doorHotspot = document.getElementById("door-hotspot");
  if (doorHotspot) {
    doorHotspot.addEventListener("click", function (event) {
      event.stopPropagation();
      toggleDoorMenu();
    });
  }

  const doorOptions = document.querySelectorAll(".door-option");
  for (let i = 0; i < doorOptions.length; i += 1) {
    doorOptions[i].addEventListener("click", function (event) {
      const targetScreen = event.currentTarget.dataset.goScreen;
      switchScreen(targetScreen);
    });
  }

  document.addEventListener("click", function (event) {
    const doorZone = document.getElementById("door-zone");
    if (doorZone && !doorZone.contains(event.target)) {
      toggleDoorMenu(false);
    }
  });

  const marketBags = document.querySelectorAll(".hotspot-bag");
  for (let i = 0; i < marketBags.length; i += 1) {
    marketBags[i].addEventListener("click", function (event) {
      const button = event.currentTarget;
      const amount = Number.parseInt(button.dataset.buyAmount || "1", 10);
      buyFood(amount, button);
    });
  }

  const catsScene = document.getElementById("cats-scene");
  if (catsScene) {
    catsScene.addEventListener("click", handleCatsSceneClick);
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

// Starts the periodic timer that increases hunger over time.
function startHungerTimer() {
  if (hungerTimerId !== null) {
    clearInterval(hungerTimerId);
  }
  hungerTimerId = setInterval(increaseHunger, HUNGER_TIMER_MS);
}

// Loads saved state, renders street cats, attaches listeners, and starts the timer.
function initGame() {
  gameState = loadState();
  renderCats();
  bindEventListeners();
  updateUI();
  startHungerTimer();
}

document.addEventListener("DOMContentLoaded", initGame);
