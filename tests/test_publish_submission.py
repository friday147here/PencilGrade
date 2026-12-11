import base64
import io
import json
import os
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch

from scripts.build_site import build_site
from scripts.publish_submission import (
    SubmissionError,
    contains_profanity,
    prepare_submission,
    scan_archive,
    safe_archive_path,
    slugify,
)


class SubmissionFilterTests(unittest.TestCase):
    def make_submission(self, creator_name="PixelFox", code="<h1>Clean game</h1>"):
        thumbnail_data = base64.b64encode(b"\x89PNG\r\n\x1a\n").decode("ascii")
        return {
            "creatorName": creator_name,
            "gameTitle": "Clean Game",
            "description": "A simple game.",
            "thumbnail": {
                "fileName": "thumbnail.png",
                "mimeType": "image/png",
                "dataUrl": f"data:image/png;base64,{thumbnail_data}",
            },
            "source": {"type": "html", "code": code},
        }

    def test_detects_common_english_profanity_case_insensitively(self):
        self.assertTrue(contains_profanity("A SHITTY game"))
        self.assertTrue(contains_profanity("what the FUCK"))

    def test_does_not_match_profane_text_inside_other_words(self):
        self.assertFalse(contains_profanity("classic gameplay"))
        self.assertFalse(contains_profanity("assistant"))

    def test_rejects_archive_traversal_and_host_configuration_files(self):
        for path in ("../escape.html", "/root.html", "sub/../../escape", "_headers"):
            with self.subTest(path=path), self.assertRaises(SubmissionError):
                safe_archive_path(path)

    def test_slug_is_unique_by_issue_number_and_safe_for_paths(self):
        self.assertEqual(slugify("My Cool Game!", 42), "my-cool-game-42")

    def test_scans_text_files_inside_game_zip(self):
        archive_data = io.BytesIO()
        with zipfile.ZipFile(archive_data, "w") as archive:
            archive.writestr("index.html", "<h1>clean</h1>")
            archive.writestr("assets/game.js", "const message = 'shit';")
        _, texts = scan_archive(archive_data.getvalue())
        self.assertTrue(any(contains_profanity(text) for text in texts))

    def test_requires_index_html_at_zip_root(self):
        archive_data = io.BytesIO()
        with zipfile.ZipFile(archive_data, "w") as archive:
            archive.writestr("my-game/index.html", "<h1>Game</h1>")
        with self.assertRaises(SubmissionError):
            scan_archive(archive_data.getvalue())

    def test_prepare_publishes_clean_submission_to_separate_host(self):
        submission = self.make_submission()
        with tempfile.TemporaryDirectory() as directory:
            previous_directory = os.getcwd()
            try:
                os.chdir(directory)
                with patch.dict(os.environ, {"GAME_HOST_URL": "https://games.workers.dev", "ISSUE_NUMBER": "42"}), \
                     patch("scripts.publish_submission.load_attachments", return_value=(submission, [])):
                    prepare_submission()
            finally:
                os.chdir(previous_directory)

            catalog = json.loads((Path(directory) / "published-games.json").read_text(encoding="utf-8"))
            game = catalog["games"][0]
            self.assertEqual(game["url"], "https://games.workers.dev/clean-game-42/index.html")
            self.assertTrue(os.path.isfile(os.path.join(directory, "game-host", "clean-game-42", "index.html")))

    def test_prepare_rejects_profanity_before_writing_game(self):
        submission = self.make_submission(creator_name="damn")
        with tempfile.TemporaryDirectory() as directory:
            previous_directory = os.getcwd()
            try:
                os.chdir(directory)
                with patch.dict(os.environ, {"GAME_HOST_URL": "https://games.workers.dev", "ISSUE_NUMBER": "43"}), \
                     patch("scripts.publish_submission.load_attachments", return_value=(submission, [])), \
                     self.assertRaises(SubmissionError):
                    prepare_submission()
                self.assertFalse(os.path.exists("game-host"))
            finally:
                os.chdir(previous_directory)

    def test_site_build_excludes_game_host_files(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            for filename in (
                "favicon.svg",
                "game-player.css",
                "index.html",
                "published-games.json",
                "script.js",
                "styles.css",
                "submit.css",
                "submit.html",
                "submit.js",
            ):
                (root / filename).write_text("site", encoding="utf-8")
            private_game = root / "game-host" / "sample" / "index.html"
            private_game.parent.mkdir(parents=True)
            private_game.write_text("game", encoding="utf-8")

            build_site(root, root / "dist")

            self.assertTrue((root / "dist" / "index.html").is_file())
            self.assertFalse((root / "dist" / "game-host").exists())


if __name__ == "__main__":
    unittest.main()
