const STORAGE_KEY = "street_cats_state";
const INITIAL_MONEY = 50;
const INITIAL_FOOD = 0;
const DEFAULT_INITIAL_HUNGER = 40;
const FOOD_PRICE = 10;
const FEED_HUNGER_REDUCTION = 20;
const HUNGER_INCREASE_STEP = 1;
const HUNGER_TIMER_MS = 3000;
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
    activeScreen: "home"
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
      activeScreen: activeScreen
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

// Displays a short status message in the bottom panel.
function showMessage(text) {
  const messageEl = document.getElementById("status-message");
  if (messageEl) {
    messageEl.textContent = text;
  }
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

// Reveals an image when loaded or keeps it hidden so the grey placeholder stays visible.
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

// Renders the four cat cards inside the street screen grid.
function renderCats() {
  const catsGrid = document.getElementById("cats-grid");
  if (!catsGrid) {
    return;
  }

  catsGrid.innerHTML = "";
  const cats = getCatsList();

  for (let i = 0; i < cats.length; i += 1) {
    const cat = cats[i];

    const card = document.createElement("article");
    card.className = "cat-card";
    card.dataset.catId = cat.id;

    const nameEl = document.createElement("h3");
    nameEl.className = "cat-name";
    nameEl.textContent = cat.name;

    const imageBox = document.createElement("div");
    imageBox.className = "image-box cat-image-box";
    imageBox.setAttribute("aria-label", cat.name + " image");

    const imageEl = document.createElement("img");
    imageEl.className = "image-content cat-image";
    imageEl.alt = cat.name;
    bindImageState(imageEl);
    imageBox.appendChild(imageEl);

    const hungerSection = document.createElement("div");
    hungerSection.className = "hunger-section";

    const hungerHeader = document.createElement("div");
    hungerHeader.className = "hunger-header";

    const hungerLabel = document.createElement("span");
    hungerLabel.textContent = "Hunger";

    const hungerValue = document.createElement("strong");
    hungerValue.className = "cat-hunger-value";

    hungerHeader.appendChild(hungerLabel);
    hungerHeader.appendChild(hungerValue);

    const barOuter = document.createElement("div");
    barOuter.className = "hunger-bar-outer";

    const barInner = document.createElement("div");
    barInner.className = "hunger-bar-inner";
    barOuter.appendChild(barInner);

    hungerSection.appendChild(hungerHeader);
    hungerSection.appendChild(barOuter);

    const feedButton = document.createElement("button");
    feedButton.type = "button";
    feedButton.className = "primary-button feed-button";
    feedButton.dataset.catId = cat.id;
    feedButton.textContent = "Feed";

    card.appendChild(nameEl);
    card.appendChild(imageBox);
    card.appendChild(hungerSection);
    card.appendChild(feedButton);

    catsGrid.appendChild(card);
  }
}

// Updates the hunger values, progress bars, and mood images for all cats on the street screen.
function updateCatsDisplay() {
  const catsGrid = document.getElementById("cats-grid");
  if (!catsGrid) {
    return;
  }

  const cats = getCatsList();
  for (let i = 0; i < cats.length; i += 1) {
    const cat = cats[i];
    const card = catsGrid.querySelector('.cat-card[data-cat-id="' + cat.id + '"]');
    if (!card) {
      continue;
    }

    const hunger = getCatHunger(cat.id);
    const hungerEl = card.querySelector(".cat-hunger-value");
    const hungerBar = card.querySelector(".hunger-bar-inner");
    const catImage = card.querySelector(".cat-image");

    if (hungerEl) {
      hungerEl.textContent = hunger + " / 100";
    }
    if (hungerBar) {
      hungerBar.style.width = hunger + "%";
    }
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

// Makes the selected screen visible and updates the active navigation button.
function switchScreen(screenName) {
  if (!VALID_SCREENS.includes(screenName)) {
    return;
  }

  gameState.activeScreen = screenName;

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

// Updates the money, food stock, and price labels in the UI.
function updateHeaderInfo() {
  const moneyEl = document.getElementById("money-value");
  const foodEl = document.getElementById("food-value");
  const priceEl = document.getElementById("food-price-label");

  if (moneyEl) {
    moneyEl.textContent = String(gameState.money);
  }
  if (foodEl) {
    foodEl.textContent = String(gameState.food);
  }
  if (priceEl) {
    priceEl.textContent = String(FOOD_PRICE);
  }
}

// Refreshes all UI components to match the current game state.
function updateUI() {
  updateHeaderInfo();
  updateCatsDisplay();
  switchScreen(gameState.activeScreen);
}

// Deducts money and increases food stock by one if the player can afford it.
function buyFood() {
  if (gameState.money < FOOD_PRICE) {
    showMessage("Not enough money!");
    return;
  }

  gameState.money -= FOOD_PRICE;
  gameState.food += 1;
  saveState();
  updateUI();
  showMessage("Bought 1 cat food.");
}

// Uses one food item to reduce the selected cat's hunger when available.
function feedCat(catId) {
  const cat = findCatById(catId);
  if (!cat) {
    return;
  }

  if (gameState.food <= 0) {
    showMessage("You have no food! Buy some at the market.");
    return;
  }

  const currentHunger = getCatHunger(cat.id);
  if (currentHunger <= 0) {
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
  showMessage("Fed " + cat.name + ".");
  showFeedFeedback(cat.name + " purred happily and ate its food!");
}

// Gradually increases each cat's hunger over time.
function increaseHunger() {
  const cats = getCatsList();
  let changed = false;

  for (let i = 0; i < cats.length; i += 1) {
    const cat = cats[i];
    const currentHunger = getCatHunger(cat.id);
    if (currentHunger < 100) {
      gameState.catsHunger[cat.id] = clampNumber(
        currentHunger + HUNGER_INCREASE_STEP,
        0,
        100
      );
      changed = true;
    }
  }

  if (!changed) {
    return;
  }

  saveState();
  updateCatsDisplay();
}

// Resets the game state back to default values and updates storage.
function resetGame() {
  gameState = createDefaultState();
  hideFeedFeedback();
  saveState();
  updateUI();
  showMessage("Game reset to initial state.");
}

// Switches to the target screen when a navigation button is clicked.
function handleNavClick(event) {
  const selectedScreen = event.currentTarget.dataset.screen;
  switchScreen(selectedScreen);
}

// Handles clicks on individual cat feed buttons inside the street grid.
function handleCatsGridClick(event) {
  const feedButton = event.target.closest(".feed-button");
  if (!feedButton) {
    return;
  }

  feedCat(feedButton.dataset.catId);
}

// Binds click and image load/error listeners across the page.
function bindEventListeners() {
  const navButtons = document.querySelectorAll(".nav-button");
  for (let i = 0; i < navButtons.length; i += 1) {
    navButtons[i].addEventListener("click", handleNavClick);
  }

  const buyFoodButton = document.getElementById("buy-food-button");
  if (buyFoodButton) {
    buyFoodButton.addEventListener("click", buyFood);
  }

  const catsGrid = document.getElementById("cats-grid");
  if (catsGrid) {
    catsGrid.addEventListener("click", handleCatsGridClick);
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

// Loads saved state, renders cat cards, attaches listeners, and starts the timer.
function initGame() {
  gameState = loadState();
  renderCats();
  bindEventListeners();
  updateUI();
  startHungerTimer();
}

document.addEventListener("DOMContentLoaded", initGame);
