# PencilGrade

PencilGrade is a fast, responsive browser gaming portal built with plain HTML, CSS, and JavaScript.

## Run locally

Open `index.html` directly, or serve the folder with:

```bash
python3 -m http.server 8080
```

Then visit `http://localhost:8080`.

## Features

- Responsive layout with searchable, filterable game cards
- Five open-source games with verified repository license metadata
- Native dialog player with an official-demo iframe and new-tab fallback
- Source repository and license shown for each title
- Pencil SVG favicon and SEO metadata

## Catalog and licensing

Games are played from their official hosted demos and are not bundled into this repository. Their source and license are maintained by the respective upstream projects. Check the linked source repository for full license terms and attribution requirements:

| Game | Source | License |
| --- | --- | --- |
| 2048 | [gabrielecirulli/2048](https://github.com/gabrielecirulli/2048) | MIT |
| Floppy Bird | [nebez/floppybird](https://github.com/nebez/floppybird) | Apache-2.0 |
| JavaScript Tetris | [jakesgordon/javascript-tetris](https://github.com/jakesgordon/javascript-tetris) | MIT |
| JavaScript Racer | [jakesgordon/javascript-racer](https://github.com/jakesgordon/javascript-racer) | MIT |
| HTML5 Asteroids | [dmcinnes/HTML5-Asteroids](https://github.com/dmcinnes/HTML5-Asteroids) | MIT |

External sites control their own availability and iframe policies. If a demo blocks embedding, use the **Open official demo in new tab** link in the player.
