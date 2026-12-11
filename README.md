# PencilGrade

PencilGrade is a fast, responsive browser gaming portal built with plain HTML, CSS, and JavaScript.

## Run locally

Open `index.html` directly, or serve the folder with:

```bash
python3 -m http.server 8080
```

Then visit `http://localhost:8080`.

## Game catalog

The game list is loaded from [`sausi-7/games`](https://github.com/sausi-7/games), whose registry lists 142 browser games. Games launch from their paths on [the collection's GitHub Pages site](https://sausi-7.github.io/games/); if a game blocks embedding, the player offers a direct new-tab link. The upstream collection declares an [MIT license](https://github.com/sausi-7/games/blob/main/LICENSE); review the upstream source and license for each game and its assets before redistributing them.

## Submitting a game

The submission page validates creator/game details, a required PNG/JPG/WebP thumbnail (up to 3 MB), and either pasted HTML/embed/JavaScript or a ZIP (up to 25 MB). It downloads a JSON file and opens a prefilled GitHub issue; attach the JSON and, for ZIP submissions, the original ZIP before submitting the issue. GitHub Actions checks the metadata and UTF-8 text files for common English profanity. Passing submissions are published automatically to a separate Cloudflare Worker serving static assets and added to `published-games.json`; submissions with detected profanity are not published. This is a best-effort word-list check, not a guarantee: it cannot inspect text embedded in images/audio or reliably detect obfuscation or other languages. Python submissions are not publishable as browser games.

Creator names are public display names. Submitters are asked not to use their real names. Submitted games run in a sandboxed iframe on a separate origin.

To enable publishing:

1. In the existing `pencilgrade` Worker’s **Settings → Builds**, use repository `friday147here/PencilGrade`, root directory `/`, build command `python3 scripts/build_site.py`, and deploy command `npx wrangler deploy`. The root `wrangler.jsonc` publishes the generated `dist/` folder and keeps `game-host/` out of the main site.
2. In Workers & Pages, create a separate static Worker for games. Its `workers.dev` address must be different from the PencilGrade site's address.
3. Add repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. Set repository variables `GAME_WORKER_NAME` to the game Worker name and `GAME_HOST_URL` to its HTTPS `workers.dev` URL.
4. Enable GitHub Actions and allow workflows to write repository contents and issues.

The GitHub workflow uses Wrangler to deploy updated game files to the separate Worker. Keep the games Worker separate from PencilGrade so submitted code has a different origin.
