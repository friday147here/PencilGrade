#!/usr/bin/env python3
import shutil
from pathlib import Path


SITE_FILES = (
    "favicon.svg",
    "game-player.css",
    "index.html",
    "published-games.json",
    "script.js",
    "styles.css",
    "submit.css",
    "submit.html",
    "submit.js",
)


def build_site(source_root, output_directory):
    source_root = Path(source_root)
    output_directory = Path(output_directory)
    output_directory.mkdir(parents=True, exist_ok=True)
    for filename in SITE_FILES:
        source = source_root / filename
        if not source.is_file():
            raise FileNotFoundError(f"Required site file is missing: {source}")
        shutil.copy2(source, output_directory / filename)


if __name__ == "__main__":
    repository_root = Path(__file__).resolve().parents[1]
    build_site(repository_root, repository_root / "dist")
