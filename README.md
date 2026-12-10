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

The submission page validates the creator display name, game details, a required PNG/JPG/WebP thumbnail (up to 3 MB), and either pasted code or a ZIP (up to 25 MB). **It does not upload submissions automatically:** because this static site has no submission server, it downloads a JSON file (with the thumbnail and pasted code) and opens a prefilled GitHub issue. To finish, attach the downloaded JSON to the issue and submit it; for ZIP submissions, attach the original ZIP as well. Submissions must be reviewed before publication.

Creator names are public display names. Submitters are asked not to use their real names.
