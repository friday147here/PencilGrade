# PencilGrade

PencilGrade is a fast, responsive browser gaming portal built with plain HTML, CSS, and JavaScript.

## Run locally

Open `index.html` directly, or serve the folder with:

```bash
python3 -m http.server 8080
```

Then visit `http://localhost:8080`.

## Features

- Responsive layout with searchable game cards and dynamically loaded categories
- Catalog of 142 playable HTML5/browser games
- Locally hosted game pages from the upstream collection's GitHub Pages deployment, avoiding third-party demo iframe restrictions
- Native dialog player with a direct new-tab fallback for games that deny embedding
- Upstream source links and collection license information

## Game catalog and attribution

The game list and metadata are loaded from [`sausi-7/games`](https://github.com/sausi-7/games), whose registry currently lists 142 browser games. Games are launched from their individual paths on [the collection's GitHub Pages site](https://sausi-7.github.io/games/) rather than unrelated third-party demo hosts. This avoids many common **“refused to connect”** errors caused by sites that prohibit framing. A game's upstream host can still change its frame policy; use **Open game in new tab** in that case.

The upstream project declares an [MIT license](https://github.com/sausi-7/games/blob/main/LICENSE). Review the upstream source and license for the individual game and its assets before redistributing or rehosting it. PencilGrade does not bundle the upstream game files; it loads their hosted pages.

The catalog is fetched from the upstream raw GitHub registry at runtime, so it can reflect additions without copying 142 entries into this repository. If the registry cannot be reached, the page displays a link to browse the upstream collection directly.
