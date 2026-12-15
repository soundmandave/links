/* =============================
   STUDIO TERMINAL ENGINE
   All content comes from pads.json
============================= */

let selectedPadElement = null;

const padGrid = document.getElementById("padGrid");
const tabBar = document.getElementById("tabBar");
const utilityStrip = document.getElementById("utilityStrip");
const display = document.getElementById("mpcDisplay");
const terminalTitle = document.getElementById("terminalTitle");
const displayMenuContainer = document.getElementById("displayMenu");

/* ---------- helpers ---------- */

// Adds https:// if missing; returns null for empty links
function normaliseUrl(url) {
  if (!url || !url.trim()) return null;
  url = url.trim();
  if (/^(https?:|mailto:|tel:)/i.test(url)) return url;
  return "https://" + url;
}

// Opens in a new tab straight away (mailto/tel use the default app)
function openLink(url) {
  if (/^(mailto:|tel:)/i.test(url)) {
    window.location.href = url;
  } else {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

function playSound(file) {
  if (!file) return;
  if (!/\.[a-z0-9]{2,4}$/i.test(file)) file += ".wav"; // default extension
  new Audio(encodeURI("sounds/" + file)).play().catch(() => {});
}

function showInDisplay(html) {
  display.innerHTML = html;
}

/* ---------- load JSON ---------- */

fetch("pads.json")
  .then(res => {
    if (!res.ok) throw new Error("pads.json not found");
    return res.json();
  })
  .then(data => {
    // ignore blank/unnamed banks
    data.categories = (data.categories || []).filter(c => c.name);

    terminalTitle.textContent = data.headerTitle || "STUDIO TERMINAL";

    showInDisplay(`
      <h1>${data.landingTitle || data.artistName || ""}</h1>
      <p>${data.landingContent || data.tagline || ""}</p>
    `);

    buildDisplayMenu(data);
    buildUtilityButtons(data);
    buildTabs(data);

    if (data.categories.length > 0) {
      buildPads(data.categories[0].pads || [], data.artistName);
      applyTheme(data.categories[0]);
    }
  })
  .catch(err => {
    showInDisplay("<h1>Could not load pads.json</h1>");
    console.error(err);
  });

/* ---------- top display menu ---------- */

function showBank(bank, data, showBankText) {
  buildPads(bank.pads || [], data.artistName);
  applyTheme(bank);
  setActiveTab(bank.name);

  if (showBankText) {
    showInDisplay(`
      <h1>${bank.bankLabel || bank.name}</h1>
      <p class="pad-content">${bank.bankContent || ""}</p>
    `);
  }
}

function buildDisplayMenu(data) {
  displayMenuContainer.innerHTML = "";
  if (!data.displayMenu) return;

  data.displayMenu.forEach(menuItem => {
    const span = document.createElement("span");
    span.textContent = menuItem.label;

    span.addEventListener("click", () => {
      if (menuItem.type === "content") {
        showInDisplay(`
          <h1>${menuItem.title || menuItem.label}</h1>
          <p class="pad-content">${menuItem.content || ""}</p>
        `);
      }

      if (menuItem.bankName) {
        const bank = data.categories.find(c => c.name === menuItem.bankName);
        if (bank) showBank(bank, data, menuItem.type !== "content");
      }
    });

    displayMenuContainer.appendChild(span);
  });
}

/* ---------- utility buttons ---------- */

function buildUtilityButtons(data) {
  utilityStrip.innerHTML = "";
  if (!data.utilityButtons) return;

  data.utilityButtons.forEach(btn => {
    const url = normaliseUrl(btn.url);
    if (!url) return;
    const a = document.createElement("a");
    a.classList.add("utility-btn");
    a.textContent = btn.label;
    a.href = url;
    if (!/^(mailto:|tel:)/i.test(url)) {
      a.target = "_blank";
      a.rel = "noopener noreferrer";
    }
    utilityStrip.appendChild(a);
  });
}

/* ---------- bank tabs ---------- */

function buildTabs(data) {
  tabBar.innerHTML = "";

  data.categories.forEach((category, index) => {
    const tab = document.createElement("button");
    tab.classList.add("tab-button");
    tab.dataset.bank = category.name;
    tab.textContent = category.tabLabel || category.name; // optional short name
    if (index === 0) tab.classList.add("active");

    tab.addEventListener("click", () => showBank(category, data, true));
    tabBar.appendChild(tab);
  });
}

function setActiveTab(name) {
  document.querySelectorAll(".tab-button").forEach(t => {
    t.classList.toggle("active", t.dataset.bank === name);
  });
}

/* ---------- pads ---------- */

function buildPads(pads, artistName) {
  padGrid.innerHTML = "";
  selectedPadElement = null;

  const count = pads.length;
  let displayCount;
  if (count <= 8) displayCount = 8;
  else if (count <= 12) displayCount = 12;
  else displayCount = 16;

  const padded = [...pads];
  while (padded.length < displayCount) padded.push({});

  padded.forEach((pad, index) => {
    const link = normaliseUrl(pad.link);
    const isEmpty = !pad.padLabel && !pad.thumbnail && !link;

    const padElement = document.createElement("div");
    padElement.classList.add("pad");
    if (isEmpty) padElement.classList.add("empty");
    if (link) padElement.classList.add("has-link");
    padElement.tabIndex = 0;
    padElement.setAttribute("role", "button");

    if (pad.thumbnail) {
      const img = document.createElement("img");
      img.src = "images/" + pad.thumbnail;
      img.alt = "";
      img.classList.add("pad-img");
      padElement.appendChild(img);
    }

    const label = document.createElement("div");
    label.classList.add("pad-label");
    label.textContent = pad.padLabel || `PAD ${index + 1}`;
    padElement.appendChild(label);

    const activate = () => {
      if (isEmpty) return;

      if (selectedPadElement) selectedPadElement.classList.remove("selected");
      selectedPadElement = padElement;
      padElement.classList.add("selected");

      playSound(pad.sound);

      // Open the link first (must happen inside the tap)
      if (link) openLink(link);

      showInDisplay(`
        <h1>${artistName || ""}</h1>
        <p>${pad.padLabel || ""}</p>
        <p class="pad-content">${pad.PadContent || pad.displayTitle || ""}</p>
      `);

      // No link = info pad: make sure the display is visible on phones
      if (!link) {
        display.closest(".mpc-display")
          .scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    };

    padElement.addEventListener("click", activate);
    padElement.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        activate();
      }
    });

    padGrid.appendChild(padElement);
  });
}

/* ---------- theme ---------- */

function applyTheme(bank) {
  if (!bank.theme) return;
  const root = document.documentElement;

  if (bank.theme.primary) root.style.setProperty("--primary-color", bank.theme.primary);
  if (bank.theme.displayBg) root.style.setProperty("--display-bg", bank.theme.displayBg);
  if (bank.theme.backgroundImage) {
    root.style.setProperty("--theme-image", `url(images/${bank.theme.backgroundImage})`);
  }
}
