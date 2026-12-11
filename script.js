const CATALOG_URL = "https://raw.githubusercontent.com/sausi-7/games/main/games/registry.json";
const GAME_HOST = "https://sausi-7.github.io/games/";
const SOURCE_REPO = "https://github.com/sausi-7/games";
const PUBLISHED_CATALOG_URL = "published-games.json";
const CATEGORY_STYLE = {
  puzzle: ["#e3e1f1", "#7768b5", "🧩"],
  arcade: ["#f4dfeb", "#c05b91", "🕹️"],
  shooter: ["#f0dedd", "#b94d48", "🎯"],
  racing: ["#e8e4d7", "#c35f48", "🏎️"],
  sports: ["#dce9df", "#4e8d68", "⚽"],
  platformer: ["#dce8ed", "#4d8da0", "🏃"],
  casual: ["#f3e5e9", "#bd6e8b", ""],
  board: ["#e6e2d9", "#82785e", "♟️"],
  "word-quiz": ["#e1e8f4", "#5879b0", "📝"],
  "3d": ["#e5ddf0", "#7956a6", "🌐"]
};

const grid = document.querySelector("#games");
const categoryList = document.querySelector(".category-list");
const searchPanel = document.querySelector("#searchPanel");
const searchInput = document.querySelector("#searchInput");
const dialog = document.querySelector("#playerDialog");
const frame = document.querySelector("#gameFrame");
const gameStage = document.querySelector("#gameStage");
const fullscreenButton = document.querySelector("#fullscreenButton");
const exitFullscreenButton = document.querySelector("#exitFullscreenButton");
const stageContent = document.querySelector("#stageContent");
const stagePlay = document.querySelector("#stagePlay");
const sourceLink = document.querySelector("#gameSource");
const playableLink = document.querySelector("#gameNewTab");
const licenseLink = document.querySelector("#gameLicense");
const status = document.querySelector("#catalogStatus");
let games = [];
let activeCategory = "all";
let ascending = true;
let selectedGame = null;

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
  })[character]);
}

function safeGameUrl(game) {
  if (game.creatorName && typeof game.url === "string") {
    try {
      const url = new URL(game.url);
      return url.protocol === "https:" && url.origin !== window.location.origin ? url.href : null;
    } catch {
      return null;
    }
  }
  if (typeof game.path !== "string" || !game.path.startsWith("games/") || game.path.split("/").includes("..")) return null;
  return new URL(game.path, GAME_HOST).href;
}

function safeThumbnailUrl(game) {
  if (!game.creatorName || typeof game.thumbnailUrl !== "string") return null;
  try {
    const url = new URL(game.thumbnailUrl);
    return url.protocol === "https:" && url.origin !== window.location.origin ? url.href : null;
  } catch {
    return null;
  }
}

function setCategories(categories) {
  const allButton = '<button class="category active" type="button" data-category="all">All Games</button>';
  const categoryButtons = categories.map(category => `
    <button class="category" type="button" data-category="${escapeHTML(category.id)}">${escapeHTML(category.label)}</button>
  `).join("");
  categoryList.innerHTML = allButton + categoryButtons;
  categoryList.querySelectorAll(".category").forEach(button => button.addEventListener("click", () => {
    categoryList.querySelectorAll(".category").forEach(item => item.classList.remove("active"));
    button.classList.add("active");
    activeCategory = button.dataset.category;
    renderGames();
  }));
}

function renderGames() {
  const query = searchInput.value.trim().toLowerCase();
  const visible = games
    .filter(game => activeCategory === "all" || game.category === activeCategory)
    .filter(game => !query || `${game.name} ${game.category} ${(game.tags || []).join(" ")} ${game.description}`.toLowerCase().includes(query))
    .sort((a, b) => ascending ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name));

  grid.innerHTML = visible.map(game => {
    const [bg, shape, icon] = CATEGORY_STYLE[game.category] || ["#e4e6df", "#758276", "🎮"];
    const thumbnailUrl = safeThumbnailUrl(game);
    const artwork = thumbnailUrl
      ? `<img class="game-thumbnail" src="${escapeHTML(thumbnailUrl)}" alt="" loading="lazy">`
      : `<span class="shape-main" aria-hidden="true">${icon || "🎈"}</span>`;
    return `
      <button class="game-card" type="button" data-slug="${escapeHTML(game.slug)}" aria-label="Play ${escapeHTML(game.name)}">
        <div class="game-art" style="--card-bg:${bg};--shape:${shape};--tilt:0deg">
          ${artwork}
          <span class="game-art-label">Play now ↗</span>
        </div>
        <div class="game-info"><h2>${escapeHTML(game.name)}</h2><span>${escapeHTML(game.category)}</span></div>
        <p class="game-description">${escapeHTML(game.description || "Play this browser game.")}</p>
        <span class="license-tag">${game.creatorName
          ? `By ${escapeHTML(game.creatorName)}`
          : `MIT collection · ${escapeHTML(game.tech || "HTML5")}`}</span>
      </button>
    `;
  }).join("") || `<p class="empty-state">No games found. Try another search or category.</p>`;

  grid.querySelectorAll(".game-card").forEach(card => {
    card.addEventListener("click", () => openPlayer(games.find(game => game.slug === card.dataset.slug)));
  });
  status.textContent = `${visible.length} of ${games.length} games`;
}

function openPlayer(game) {
  const gameUrl = game && safeGameUrl(game);
  if (!gameUrl) return;
  selectedGame = game;
  document.querySelector("#playerTitle").textContent = game.name;
  document.querySelector("#playerCategory").textContent = game.creatorName
    ? `${game.category} · by ${game.creatorName}`
    : `${game.category} · Open-source collection`;
  document.querySelector("#stageTitle").textContent = "Ready to play";
  document.querySelector("#stageDescription").textContent = `${game.description || "Play this browser game."} If embedding is blocked, open the game directly in a new tab.`;
  sourceLink.href = game.creatorName
    ? `https://github.com/friday147here/PencilGrade/tree/main/${game.repositoryPath}`
    : `${SOURCE_REPO}/tree/main/${game.path.split("/").slice(0, -1).join("/")}`;
  licenseLink.hidden = Boolean(game.creatorName);
  playableLink.href = gameUrl;
  frame.src = "about:blank";
  frame.hidden = true;
  stageContent.hidden = false;
  stagePlay.disabled = false;
  stagePlay.textContent = "Start game";
  fullscreenButton.disabled = true;
  dialog.showModal();
}

async function loadCatalog() {
  try {
    const response = await fetch(CATALOG_URL, { cache: "no-cache" });
    if (!response.ok) throw new Error(`Catalog request failed (${response.status})`);
    const catalog = await response.json();
    if (!Array.isArray(catalog.games) || catalog.games.length < 100) throw new Error("The catalog did not contain at least 100 games.");
    let publishedGames = [];
    try {
      const publishedResponse = await fetch(PUBLISHED_CATALOG_URL, { cache: "no-cache" });
      if (publishedResponse.ok) {
        const publishedCatalog = await publishedResponse.json();
        if (!Array.isArray(publishedCatalog.games)) throw new Error("The published-games catalog is invalid.");
        publishedGames = publishedCatalog.games;
      } else if (publishedResponse.status !== 404) {
        throw new Error(`Published-games request failed (${publishedResponse.status})`);
      }
    } catch (error) {
      console.error("Could not load published games:", error);
    }
    games = [...catalog.games, ...publishedGames].filter(game => game && game.slug && game.name && safeGameUrl(game));
    if (games.length < 100) throw new Error("Fewer than 100 playable game entries were valid.");
    setCategories(catalog.categories || []);
    renderGames();
  } catch (error) {
    console.error("Could not load the game catalog:", error);
    status.innerHTML = `Could not load the 100+ game catalog. <a href="${SOURCE_REPO}" target="_blank" rel="noopener noreferrer">Browse the collection on GitHub</a>.`;
    grid.innerHTML = '<p class="empty-state">The catalog could not be loaded. Please try again or browse the linked collection.</p>';
  }
}

document.querySelector("#searchButton").addEventListener("click", () => {
  searchPanel.classList.toggle("open");
  searchPanel.setAttribute("aria-hidden", String(!searchPanel.classList.contains("open")));
  if (searchPanel.classList.contains("open")) searchInput.focus();
});
searchInput.addEventListener("input", renderGames);

document.querySelector("#sortButton").addEventListener("click", event => {
  ascending = !ascending;
  event.currentTarget.firstChild.textContent = ascending ? "A–Z " : "Z–A ";
  renderGames();
});

document.querySelector("#closePlayer").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", event => {
  if (event.target === dialog) dialog.close();
});
dialog.addEventListener("close", () => {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  frame.src = "about:blank";
  selectedGame = null;
  fullscreenButton.disabled = true;
});
stagePlay.addEventListener("click", () => {
  if (!selectedGame) return;
  frame.setAttribute("sandbox", selectedGame.creatorName
    ? "allow-scripts allow-forms allow-pointer-lock allow-popups allow-popups-to-escape-sandbox"
    : "allow-scripts allow-same-origin allow-forms allow-pointer-lock allow-popups allow-popups-to-escape-sandbox");
  frame.src = safeGameUrl(selectedGame);
  frame.hidden = false;
  stageContent.hidden = true;
  fullscreenButton.disabled = false;
});
fullscreenButton.addEventListener("click", async () => {
  if (!selectedGame) return;
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await gameStage.requestFullscreen();
  } catch (error) {
    console.warn("Fullscreen is not available in this browser.", error);
    playableLink.click();
  }
});
exitFullscreenButton.addEventListener("click", async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
  } catch (error) {
    console.warn("Could not exit fullscreen.", error);
  }
});
document.addEventListener("fullscreenchange", () => {
  const isFullscreen = document.fullscreenElement === gameStage;
  exitFullscreenButton.hidden = !isFullscreen;
  fullscreenButton.setAttribute("aria-label", isFullscreen ? "Exit fullscreen" : "View game fullscreen");
  fullscreenButton.title = isFullscreen ? "Exit fullscreen" : "View game fullscreen";
  fullscreenButton.querySelector("span").textContent = isFullscreen ? "Exit fullscreen" : "Fullscreen";
});

loadCatalog();
