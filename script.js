const games = [
  { title: "Neon Dash", category: "action", icon: "◆", bg: "#dfe8da", shape: "#7e9f80", tilt: "8deg" },
  { title: "Tile Logic", category: "puzzle", icon: "▦", bg: "#e8e3d5", shape: "#c39b66", tilt: "-4deg" },
  { title: "Pocket Racer", category: "racing", icon: "▲", bg: "#d8e2e4", shape: "#738f94", tilt: "12deg" },
  { title: "Orbit", category: "arcade", icon: "○", bg: "#e1dbe7", shape: "#8e7f9b", tilt: "0deg" },
  { title: "Block Summit", category: "puzzle", icon: "▰", bg: "#e8dfd4", shape: "#ad7d56", tilt: "-8deg" },
  { title: "Field Notes", category: "strategy", icon: "✦", bg: "#dde7d9", shape: "#83996f", tilt: "4deg" },
  { title: "Red Shift", category: "racing", icon: "▶", bg: "#e6dad6", shape: "#a97568", tilt: "-12deg" },
  { title: "Jump Study", category: "action", icon: "↗", bg: "#dde2eb", shape: "#72829e", tilt: "6deg" },
  { title: "Number Garden", category: "strategy", icon: "✿", bg: "#dfe5cf", shape: "#81946a", tilt: "0deg" },
  { title: "Soft Bounce", category: "arcade", icon: "●", bg: "#e7dfeb", shape: "#9a839f", tilt: "10deg" },
  { title: "Grid Runner", category: "arcade", icon: "▥", bg: "#d6e3df", shape: "#718e87", tilt: "-5deg" },
  { title: "Stone Match", category: "puzzle", icon: "◈", bg: "#e6e1d8", shape: "#9b927b", tilt: "5deg" }
];

const grid = document.querySelector("#games");
const categoryButtons = document.querySelectorAll(".category");
const searchPanel = document.querySelector("#searchPanel");
const searchInput = document.querySelector("#searchInput");
const dialog = document.querySelector("#playerDialog");
let activeCategory = "all";
let ascending = true;

function renderGames() {
  const query = searchInput.value.trim().toLowerCase();
  const visible = games
    .filter(game => activeCategory === "all" || game.category === activeCategory)
    .filter(game => !query || `${game.title} ${game.category}`.toLowerCase().includes(query))
    .sort((a, b) => ascending ? a.title.localeCompare(b.title) : b.title.localeCompare(a.title));

  grid.innerHTML = visible.map(game => `
    <button class="game-card" data-title="${game.title}" data-category="${game.category}" data-icon="${game.icon}">
      <div class="game-art" style="--card-bg:${game.bg};--shape:${game.shape};--tilt:${game.tilt}">
        <span class="shape-main"></span>
      </div>
      <div class="game-info"><h2>${game.title}</h2><span>${game.category}</span></div>
    </button>
  `).join("") || `<p>No games found.</p>`;

  document.querySelectorAll(".game-card").forEach(card => {
    card.addEventListener("click", () => openPlayer(card));
  });
}

function openPlayer(card) {
  const title = card.dataset.title;
  const category = card.dataset.category;
  document.querySelector("#playerTitle").textContent = title;
  document.querySelector("#playerCategory").textContent = category;
  document.querySelector("#stageTitle").textContent = "Ready to play";
  document.querySelector("#stageDescription").textContent = `${title} is ready for instant play.`;
  document.querySelector("#stageIcon").textContent = card.dataset.icon;
  document.querySelector("#stagePlay").textContent = "Start game";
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
  event.currentTarget.firstChild.textContent = ascending ? "Popular " : "A–Z ";
  renderGames();
});

document.querySelector("#closePlayer").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", event => {
  if (event.target === dialog) dialog.close();
});
document.querySelector("#stagePlay").addEventListener("click", event => {
  event.currentTarget.textContent = "Playing…";
  document.querySelector("#stageTitle").textContent = "Game started";
  document.querySelector("#stageDescription").textContent = "Enjoy your session.";
});

renderGames();
