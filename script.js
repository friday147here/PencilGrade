const games = [
  {
    title: "2048",
    category: "puzzle",
    icon: "▦",
    bg: "#eee4da",
    shape: "#edc22e",
    tilt: "0deg",
    playableUrl: "https://gabrielecirulli.github.io/2048/",
    sourceUrl: "https://github.com/gabrielecirulli/2048",
    license: "MIT",
    description: "Combine matching tiles to reach 2048."
  },
  {
    title: "Floppy Bird",
    category: "arcade",
    icon: "🐤",
    bg: "#d8edf2",
    shape: "#e4ad43",
    tilt: "-8deg",
    playableUrl: "https://nebez.github.io/floppybird/",
    sourceUrl: "https://github.com/nebez/floppybird",
    license: "Apache-2.0",
    description: "Guide the bird through the pipes in this browser arcade game."
  },
  {
    title: "JavaScript Tetris",
    category: "puzzle",
    icon: "▰",
    bg: "#e3e1f1",
    shape: "#7768b5",
    tilt: "0deg",
    playableUrl: "https://jakesgordon.com/writing/javascript-tetris/",
    sourceUrl: "https://github.com/jakesgordon/javascript-tetris",
    license: "MIT",
    description: "Arrange falling blocks and clear complete rows."
  },
  {
    title: "JavaScript Racer",
    category: "racing",
    icon: "▶",
    bg: "#e8e4d7",
    shape: "#c35f48",
    tilt: "12deg",
    playableUrl: "https://jakesgordon.com/writing/javascript-racer/",
    sourceUrl: "https://github.com/jakesgordon/javascript-racer",
    license: "MIT",
    description: "A classic pseudo-3D, OutRun-style racing game."
  },
  {
    title: "HTML5 Asteroids",
    category: "arcade",
    icon: "✦",
    bg: "#dce4e8",
    shape: "#566d84",
    tilt: "18deg",
    playableUrl: "https://dmcinnes.github.io/HTML5-Asteroids/",
    sourceUrl: "https://github.com/dmcinnes/HTML5-Asteroids",
    license: "MIT",
    description: "Pilot your ship, blast asteroids, and stay alive."
  }
];

const grid = document.querySelector("#games");
const categoryButtons = document.querySelectorAll(".category");
const searchPanel = document.querySelector("#searchPanel");
const searchInput = document.querySelector("#searchInput");
const dialog = document.querySelector("#playerDialog");
const frame = document.querySelector("#gameFrame");
const stageContent = document.querySelector("#stageContent");
const stagePlay = document.querySelector("#stagePlay");
const sourceLink = document.querySelector("#gameSource");
const playableLink = document.querySelector("#gameNewTab");
let activeCategory = "all";
let ascending = true;
let selectedGame = null;

function renderGames() {
  const query = searchInput.value.trim().toLowerCase();
  const visible = games
    .filter(game => activeCategory === "all" || game.category === activeCategory)
    .filter(game => !query || `${game.title} ${game.category} ${game.description}`.toLowerCase().includes(query))
    .sort((a, b) => ascending ? a.title.localeCompare(b.title) : b.title.localeCompare(a.title));

  grid.innerHTML = visible.map(game => `
    <button class="game-card" type="button" data-title="${game.title}">
      <div class="game-art" style="--card-bg:${game.bg};--shape:${game.shape};--tilt:${game.tilt}">
        <span class="shape-main" aria-hidden="true">${game.icon}</span>
        <span class="game-art-label">Play now ↗</span>
      </div>
      <div class="game-info"><h2>${game.title}</h2><span>${game.category}</span></div>
      <p class="game-description">${game.description}</p>
      <span class="license-tag">${game.license}</span>
    </button>
  `).join("") || `<p class="empty-state">No games found. Try another search or category.</p>`;

  grid.querySelectorAll(".game-card").forEach(card => {
    card.addEventListener("click", () => openPlayer(games.find(game => game.title === card.dataset.title)));
  });
}

function openPlayer(game) {
  if (!game) return;
  selectedGame = game;
  document.querySelector("#playerTitle").textContent = game.title;
  document.querySelector("#playerCategory").textContent = `${game.category} · ${game.license}`;
  document.querySelector("#stageTitle").textContent = "Ready to play";
  document.querySelector("#stageDescription").textContent = `${game.description} The game loads from its official demo site.`;
  document.querySelector("#stageIcon").textContent = game.icon;
  sourceLink.href = game.sourceUrl;
  playableLink.href = game.playableUrl;
  frame.src = "about:blank";
  frame.hidden = true;
  stageContent.hidden = false;
  stagePlay.disabled = false;
  stagePlay.textContent = "Start game";
  dialog.showModal();
}

document.querySelector("#searchButton").addEventListener("click", () => {
  searchPanel.classList.toggle("open");
  searchPanel.setAttribute("aria-hidden", String(!searchPanel.classList.contains("open")));
  if (searchPanel.classList.contains("open")) searchInput.focus();
});
searchInput.addEventListener("input", renderGames);

categoryButtons.forEach(button => button.addEventListener("click", () => {
  categoryButtons.forEach(item => item.classList.remove("active"));
  button.classList.add("active");
  activeCategory = button.dataset.category;
  renderGames();
}));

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
  frame.src = "about:blank";
  selectedGame = null;
});
stagePlay.addEventListener("click", () => {
  if (!selectedGame) return;
  frame.src = selectedGame.playableUrl;
  frame.hidden = false;
  stageContent.hidden = true;
});

renderGames();
