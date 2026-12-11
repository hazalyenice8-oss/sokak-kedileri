const STORAGE_KEY = "street_cats_state";
const INITIAL_MONEY = 50;
const INITIAL_FOOD = 0;
const INITIAL_HUNGER = 40;
const FOOD_PRICE = 10;
const FEED_HUNGER_REDUCTION = 20;
const HUNGER_INCREASE_STEP = 1;
const HUNGER_TIMER_MS = 3000;
const VALID_SCREENS = ["home", "market", "street"];
const CAT_HAPPY_IMAGE = "assets/cats/cat-orange-happy.png";
const CAT_SAD_IMAGE = "assets/cats/cat-orange-sad.png";
const CAT_SAD_THRESHOLD = 50;
const FEED_FEEDBACK_DURATION_MS = 2500;

let gameState = createDefaultState();
let hungerTimerId = null;
let feedFeedbackTimerId = null;

// Creates the initial game state with default values.
function createDefaultState() {
  return {
    money: INITIAL_MONEY,
    food: INITIAL_FOOD,
    hunger: INITIAL_HUNGER,
    activeScreen: "home"
  };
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
    const hunger = Number.isFinite(data.hunger)
      ? clampNumber(data.hunger, 0, 100)
      : defaults.hunger;
    const activeScreen = VALID_SCREENS.includes(data.activeScreen)
      ? data.activeScreen
      : defaults.activeScreen;

    return {
      money: money,
      food: food,
      hunger: hunger,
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

// Displays a short status message in the bottom panel.
function showMessage(text) {
  const messageEl = document.getElementById("status-message");
  if (messageEl) {
    messageEl.textContent = text;
  }
}

// Reveals an image when loaded or keeps it hidden so the grey placeholder stays visible.
function bindImageState(imageEl) {
  if (!imageEl) {
    return;
  }

  function applyLoadedState() {
    imageEl.classList.toggle("loaded", imageEl.naturalWidth > 0);
  }

  imageEl.addEventListener("load", applyLoadedState);

  imageEl.addEventListener("error", function () {
    imageEl.classList.remove("loaded");
  });

  if (imageEl.getAttribute("src") && imageEl.complete) {
    applyLoadedState();
  }
}

// Selects the happy or sad cat image based on the current hunger value.
function updateCatImage() {
  const catImage = document.getElementById("cat-image");
  if (!catImage) {
    return;
  }

  const targetSrc = gameState.hunger > CAT_SAD_THRESHOLD ? CAT_SAD_IMAGE : CAT_HAPPY_IMAGE;
  if (catImage.dataset.targetSrc === targetSrc) {
    return;
  }

  catImage.dataset.targetSrc = targetSrc;
  catImage.classList.remove("loaded");
  catImage.src = targetSrc;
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

// Updates the hunger text, progress bar, and cat image on the street screen.
function updateHungerDisplay() {
  const hungerEl = document.getElementById("hunger-value");
  const hungerBar = document.getElementById("hunger-bar-inner");

  if (hungerEl) {
    hungerEl.textContent = gameState.hunger + " / 100";
  }
  if (hungerBar) {
    hungerBar.style.width = gameState.hunger + "%";
  }

  updateCatImage();
}

// Refreshes all UI components to match the current game state.
function updateUI() {
  updateHeaderInfo();
  updateHungerDisplay();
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

// Uses one food item to reduce the cat's hunger when available.
function feedCat() {
  if (gameState.food <= 0) {
    showMessage("You have no food! Buy some at the market.");
    return;
  }

  if (gameState.hunger <= 0) {
    showMessage("The cat is already completely full.");
    return;
  }

  gameState.food -= 1;
  gameState.hunger = clampNumber(gameState.hunger - FEED_HUNGER_REDUCTION, 0, 100);
  saveState();
  updateUI();
  showMessage("Cat fed.");
  showFeedFeedback("Purred happily and ate its food!");
}

// Gradually increases the cat's hunger over time.
function increaseHunger() {
  if (gameState.hunger >= 100) {
    return;
  }

  gameState.hunger = clampNumber(gameState.hunger + HUNGER_INCREASE_STEP, 0, 100);
  saveState();
  updateHungerDisplay();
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

  const feedButton = document.getElementById("feed-button");
  if (feedButton) {
    feedButton.addEventListener("click", feedCat);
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

// Loads saved state, attaches listeners, renders the UI, and starts the timer.
function initGame() {
  gameState = loadState();
  bindEventListeners();
  updateUI();
  startHungerTimer();
}

document.addEventListener("DOMContentLoaded", initGame);
