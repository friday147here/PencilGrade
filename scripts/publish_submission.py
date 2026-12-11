#!/usr/bin/env python3
import base64
import io
import json
import os
import re
import stat
import sys
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from pathlib import Path, PurePosixPath


MAX_ATTACHMENT_BYTES = 28 * 1024 * 1024
MAX_ARCHIVE_BYTES = 100 * 1024 * 1024
MAX_ARCHIVE_FILES = 1000
MAX_TEXT_BYTES = 2 * 1024 * 1024
PROFANITY = (
    "ass", "asshole", "bastard", "bitch", "bullshit", "cock", "crap", "cunt",
    "damn", "dick", "fucked", "fucker", "fuckers", "fucking", "fuck", "hell",
    "motherfucker", "piss", "pussy", "shit", "shitty", "slut", "twat", "whore",
)
TEXT_EXTENSIONS = {
    ".cjs", ".css", ".csv", ".html", ".htm", ".js", ".json", ".jsx",
    ".md", ".mjs", ".py", ".svg", ".text", ".toml", ".ts", ".tsx",
    ".txt", ".webmanifest", ".xml", ".yaml", ".yml",
}
RESERVED_NAMES = {"_headers", "_redirects", "_routes.json", "_worker.js"}
ATTACHMENT_PATTERN = re.compile(
    r"https://github\.com/user-attachments/(?:assets|files)/[^\s)<>\"]+",
    re.IGNORECASE,
)
WORD_PATTERN = re.compile(
    r"(?<!\w)(?:" + "|".join(re.escape(word) for word in PROFANITY) + r")(?!\w)",
    re.IGNORECASE,
)


class SubmissionError(Exception):
    pass


def contains_profanity(value):
    normalized = unicodedata.normalize("NFKC", str(value)).casefold()
    return bool(WORD_PATTERN.search(normalized))


def safe_archive_path(name):
    normalized = name.replace("\\", "/")
    path = PurePosixPath(normalized)
    if path.is_absolute() or not path.parts or any(part in {"", ".", ".."} for part in path.parts):
        raise SubmissionError("The ZIP contains an unsafe file path.")
    if any(part.startswith(".") or part.casefold() in RESERVED_NAMES for part in path.parts):
        raise SubmissionError("The ZIP contains a hidden or hosting-configuration file.")
    return path


def read_limited(response, limit):
    chunks = []
    total = 0
    while True:
        chunk = response.read(min(65536, limit + 1 - total))
        if not chunk:
            return b"".join(chunks)
        total += len(chunk)
        if total > limit:
            raise SubmissionError("An attached file is larger than the allowed limit.")
        chunks.append(chunk)


def download_attachment(url):
    parsed = urllib.parse.urlsplit(url)
    if parsed.scheme != "https" or parsed.netloc != "github.com" or not parsed.path.startswith("/user-attachments/"):
        raise SubmissionError("A submission attachment link is invalid.")
    request = urllib.request.Request(url, headers={"User-Agent": "PencilGrade-submission-check"})
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            final_url = urllib.parse.urlsplit(response.geturl())
            if final_url.scheme != "https" or not (
                final_url.netloc == "github.com" or final_url.netloc.endswith(".githubusercontent.com")
            ):
                raise SubmissionError("GitHub redirected an attachment to an unsupported host.")
            return read_limited(response, MAX_ATTACHMENT_BYTES)
    except urllib.error.URLError as error:
        raise SubmissionError("A submission attachment could not be downloaded.") from error


def attachment_urls(issue_body):
    return list(dict.fromkeys(match.rstrip(".,;") for match in ATTACHMENT_PATTERN.findall(issue_body or "")))


def load_attachments(issue_body):
    json_submissions = []
    zip_files = []
    urls = attachment_urls(issue_body)
    if not urls:
        raise SubmissionError("Attach the downloaded submission JSON to the issue before submitting it.")
    for url in urls:
        content = download_attachment(url)
        if zipfile.is_zipfile(io.BytesIO(content)):
            zip_files.append(content)
            continue
        try:
            value = json.loads(content)
        except (UnicodeDecodeError, json.JSONDecodeError):
            continue
        if isinstance(value, dict) and "source" in value and "thumbnail" in value:
            json_submissions.append(value)
    if len(json_submissions) != 1:
        raise SubmissionError("Attach exactly one valid PencilGrade submission JSON file.")
    return json_submissions[0], zip_files


def validate_text_metadata(submission):
    required = ("creatorName", "gameTitle", "description")
    for field in required:
        if not isinstance(submission.get(field, ""), str):
            raise SubmissionError("Submission details must be text.")
    if not submission["creatorName"].strip() or not submission["gameTitle"].strip():
        raise SubmissionError("A creator name and game title are required.")
    if len(submission["creatorName"]) > 40 or len(submission["gameTitle"]) > 70 or len(submission["description"]) > 240:
        raise SubmissionError("The submission details exceed the allowed length.")
    return [submission["creatorName"], submission["gameTitle"], submission["description"]]


def decode_thumbnail(thumbnail):
    if not isinstance(thumbnail, dict):
        raise SubmissionError("The submission thumbnail is missing.")
    mime_type = thumbnail.get("mimeType")
    data_url = thumbnail.get("dataUrl")
    extensions = {"image/png": ".png", "image/jpeg": ".jpg", "image/webp": ".webp"}
    if mime_type not in extensions or not isinstance(data_url, str):
        raise SubmissionError("The thumbnail must be PNG, JPG, or WebP.")
    prefix = f"data:{mime_type};base64,"
    if not data_url.startswith(prefix):
        raise SubmissionError("The thumbnail data is invalid.")
    try:
        data = base64.b64decode(data_url[len(prefix):], validate=True)
    except (ValueError, base64.binascii.Error) as error:
        raise SubmissionError("The thumbnail data is invalid.") from error
    if not data or len(data) > 3 * 1024 * 1024:
        raise SubmissionError("The thumbnail must be 3 MB or smaller.")
    signatures = {
        "image/png": data.startswith(b"\x89PNG\r\n\x1a\n"),
        "image/jpeg": data.startswith(b"\xff\xd8\xff"),
        "image/webp": len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP",
    }
    if not signatures[mime_type]:
        raise SubmissionError("The thumbnail file type does not match its contents.")
    return data, extensions[mime_type]


def scan_archive(content):
    files = []
    seen_paths = set()
    texts = []
    extracted_total = 0
    try:
        archive = zipfile.ZipFile(io.BytesIO(content))
    except zipfile.BadZipFile as error:
        raise SubmissionError("The game ZIP is invalid.") from error
    with archive:
        entries = archive.infolist()
        if len(entries) > MAX_ARCHIVE_FILES:
            raise SubmissionError("The ZIP contains too many files.")
        for entry in entries:
            if entry.is_dir():
                continue
            path = safe_archive_path(entry.filename)
            mode = entry.external_attr >> 16
            if stat.S_ISLNK(mode):
                raise SubmissionError("The ZIP contains a symbolic link.")
            if entry.flag_bits & 0x1:
                raise SubmissionError("Password-protected ZIP files are not supported.")
            extracted_total += entry.file_size
            if extracted_total > MAX_ARCHIVE_BYTES:
                raise SubmissionError("The uncompressed game ZIP is too large.")
            if entry.file_size > MAX_TEXT_BYTES and path.suffix.casefold() in TEXT_EXTENSIONS:
                raise SubmissionError("A text file in the ZIP is too large to scan.")
            if path in seen_paths:
                raise SubmissionError("The ZIP contains duplicate file paths.")
            seen_paths.add(path)
            data = archive.read(entry)
            files.append((path, data))
            if path.suffix.casefold() in TEXT_EXTENSIONS:
                try:
                    texts.append(data.decode("utf-8-sig"))
                except UnicodeDecodeError as error:
                    raise SubmissionError("Text files in the ZIP must use UTF-8 encoding.") from error
            elif b"\0" not in data:
                try:
                    texts.append(data.decode("utf-8"))
                except UnicodeDecodeError:
                    pass
            else:
                texts.extend(value.decode("ascii") for value in re.findall(rb"[\x20-\x7e]{4,}", data))
    if PurePosixPath("index.html") not in seen_paths:
        raise SubmissionError("The ZIP must contain index.html at its root.")
    return files, texts


def printable_text(data):
    return [value.decode("ascii") for value in re.findall(rb"[\x20-\x7e]{4,}", data)]


def make_html(source_type, code):
    if source_type == "html":
        return code
    if source_type == "embed":
        return f"<!doctype html>\n<html><head><meta charset=\"utf-8\"></head><body>\n{code}\n</body></html>\n"
    if source_type == "javascript":
        return (
            "<!doctype html>\n<html><head><meta charset=\"utf-8\"></head><body>\n"
            f"<script>\n{code}\n</script>\n</body></html>\n"
        )
    raise SubmissionError("Only HTML, embed snippets, JavaScript, and game ZIPs can be published.")


def slugify(title, issue_number):
    slug = re.sub(r"[^a-z0-9]+", "-", title.casefold()).strip("-") or "game"
    return f"{slug[:48].rstrip('-')}-{issue_number}"


def get_host_url():
    value = os.environ.get("GAME_HOST_URL", "").strip().rstrip("/")
    try:
        parsed = urllib.parse.urlsplit(value)
    except ValueError as error:
        raise SubmissionError("GAME_HOST_URL must be an HTTPS Cloudflare Workers address.") from error
    if (
        parsed.scheme != "https"
        or not parsed.hostname
        or not parsed.hostname.endswith(".workers.dev")
        or parsed.path not in {"", "/"}
        or parsed.query
        or parsed.fragment
        or parsed.username
        or parsed.password
    ):
        raise SubmissionError("Set GAME_HOST_URL to the separate HTTPS Cloudflare Workers address for games.")
    return value


def prepare_submission():
    submission, zip_files = load_attachments(os.environ.get("ISSUE_BODY", ""))
    scan_texts = validate_text_metadata(submission)
    thumbnail_data, thumbnail_extension = decode_thumbnail(submission.get("thumbnail"))
    thumbnail_name = str(submission["thumbnail"].get("fileName", "thumbnail"))
    scan_texts.append(thumbnail_name)

    source = submission.get("source")
    if not isinstance(source, dict):
        raise SubmissionError("The game source is missing.")
    scan_texts.append(str(source.get("fileName", "")))
    source_type = source.get("type")
    if source_type == "zip":
        if len(zip_files) != 1:
            raise SubmissionError("Attach exactly one game ZIP to the issue.")
        archive_files, archive_texts = scan_archive(zip_files[0])
        scan_texts.extend(archive_texts)
        scan_texts.extend(path.as_posix() for path, _ in archive_files)
        published_files = {path.as_posix(): data for path, data in archive_files}
    else:
        if zip_files:
            raise SubmissionError("A ZIP was attached, but the submission is not marked as a ZIP game.")
        code = source.get("code")
        if source_type not in {"html", "embed", "javascript"} or not isinstance(code, str) or not code.strip():
            raise SubmissionError("Only non-empty HTML, embed snippets, JavaScript, or a ZIP can be published.")
        if len(code.encode("utf-8")) > MAX_TEXT_BYTES:
            raise SubmissionError("Pasted game code is too large.")
        scan_texts.append(code)
        published_files = {"index.html": make_html(source_type, code).encode("utf-8")}

    if any(contains_profanity(text) for text in scan_texts):
        raise SubmissionError("The submission contains common English profanity and was not published.")
    if any(contains_profanity(text) for text in printable_text(thumbnail_data)):
        raise SubmissionError("The thumbnail contains common English profanity and was not published.")

    host_url = get_host_url()
    issue_number = int(os.environ["ISSUE_NUMBER"])
    slug = slugify(submission["gameTitle"], issue_number)
    game_directory = Path("game-host") / slug
    if game_directory.exists():
        raise SubmissionError("A game with this submission number has already been published.")
    thumbnail_filename = f"pencilgrade-thumbnail{thumbnail_extension}"
    if thumbnail_filename in published_files:
        raise SubmissionError("The game ZIP uses a reserved thumbnail filename.")
    for relative_path, data in published_files.items():
        destination = game_directory / relative_path
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_bytes(data)
    (game_directory / thumbnail_filename).write_bytes(thumbnail_data)

    catalog_path = Path("published-games.json")
    if catalog_path.exists():
        try:
            catalog = json.loads(catalog_path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as error:
            raise SubmissionError("The published-games catalog could not be read.") from error
    else:
        catalog = {"version": 1, "games": []}
    if not isinstance(catalog, dict) or not isinstance(catalog.get("games"), list):
        raise SubmissionError("The published-games catalog has an invalid format.")

    catalog["games"].append({
        "slug": slug,
        "name": submission["gameTitle"].strip(),
        "category": "casual",
        "url": f"{host_url}/{slug}/index.html",
        "thumbnailUrl": f"{host_url}/{slug}/{thumbnail_filename}",
        "creatorName": submission["creatorName"].strip(),
        "description": submission["description"].strip(),
        "repositoryPath": f"game-host/{slug}",
    })
    catalog_path.write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def github_request(body):
    token = os.environ.get("GITHUB_TOKEN")
    repository = os.environ.get("GITHUB_REPOSITORY")
    issue_number = os.environ.get("ISSUE_NUMBER")
    if not token or not repository or not issue_number:
        raise RuntimeError("GitHub issue-comment settings are missing.")
    url = f"https://api.github.com/repos/{repository}/issues/{issue_number}/comments"
    data = json.dumps({"body": body}).encode("utf-8")
    request = urllib.request.Request(
        url,
        data=data,
        method="POST",
        headers={
            "Accept": "application/vnd.github+json",
            "Authorization": f"Bearer {token}",
            "X-GitHub-Api-Version": "2022-11-28",
            "Content-Type": "application/json",
            "User-Agent": "PencilGrade-submission-workflow",
        },
    )
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            return response.status
    except urllib.error.URLError as error:
        raise RuntimeError("Could not post a status comment to the GitHub issue.") from error


def comment(body):
    github_request(body)


def write_workflow_output(outcome):
    output_path = os.environ.get("GITHUB_OUTPUT")
    if output_path:
        with open(output_path, "a", encoding="utf-8") as output:
            output.write(f"outcome={outcome}\n")


def main():
    if len(sys.argv) != 2 or sys.argv[1] not in {"prepare", "published", "failed"}:
        raise RuntimeError("Usage: publish_submission.py prepare|published|failed")
    command = sys.argv[1]
    if command == "prepare":
        try:
            prepare_submission()
        except SubmissionError as error:
            comment(f"Submission not published: {error}")
            write_workflow_output("rejected")
            print(f"Submission rejected: {error}")
            return
        write_workflow_output("ready")
        print("Submission passed the language and format checks.")
    elif command == "published":
        comment("Your game passed the automatic language check and has been published.")
    else:
        comment(
            "The submission passed its checks, but automatic deployment did not finish. "
            "The site owner has been notified by this failed workflow."
        )


if __name__ == "__main__":
    main()
