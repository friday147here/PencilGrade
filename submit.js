const form = document.querySelector("#submissionForm");
const codeFields = document.querySelector("#codeFields");
const zipFields = document.querySelector("#zipFields");
const codeInput = document.querySelector("#gameCode");
const zipInput = document.querySelector("#gameZip");
const thumbnailInput = document.querySelector("#gameThumbnail");
const thumbnailPreview = document.querySelector("#thumbnailPreview");
const result = document.querySelector("#submissionResult");
const MAX_ZIP_SIZE = 25 * 1024 * 1024;
const MAX_THUMBNAIL_SIZE = 3 * 1024 * 1024;
const ALLOWED_THUMBNAIL_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
let thumbnailPreviewUrl = null;

function selectedSourceType() {
  return form.querySelector('input[name="sourceType"]:checked').value;
}

function updateSourceFields() {
  const useZip = selectedSourceType() === "zip";
  codeFields.hidden = useZip;
  zipFields.hidden = !useZip;
  codeInput.required = !useZip;
  zipInput.required = useZip;
  if (useZip) codeInput.setCustomValidity("");
  else zipInput.setCustomValidity("");
}

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(reader.result));
    reader.addEventListener("error", () => reject(new Error("Could not read the thumbnail file.")));
    reader.readAsDataURL(file);
  });
}

function safeFileName(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "game";
}

form.querySelectorAll('input[name="sourceType"]').forEach(input => {
  input.addEventListener("change", updateSourceFields);
});

thumbnailInput.addEventListener("change", () => {
  thumbnailInput.setCustomValidity("");
  if (thumbnailPreviewUrl) URL.revokeObjectURL(thumbnailPreviewUrl);
  thumbnailPreviewUrl = null;
  thumbnailPreview.hidden = true;
  thumbnailPreview.removeAttribute("src");

  const file = thumbnailInput.files[0];
  if (!file) return;
  if (!ALLOWED_THUMBNAIL_TYPES.has(file.type)) {
    thumbnailInput.setCustomValidity("Choose a PNG, JPG, or WebP image.");
    thumbnailInput.reportValidity();
    thumbnailInput.value = "";
    return;
  }
  if (file.size > MAX_THUMBNAIL_SIZE) {
    thumbnailInput.setCustomValidity("The thumbnail must be 3 MB or smaller.");
    thumbnailInput.reportValidity();
    thumbnailInput.value = "";
    return;
  }
  thumbnailPreviewUrl = URL.createObjectURL(file);
  thumbnailPreview.src = thumbnailPreviewUrl;
  thumbnailPreview.hidden = false;
});

zipInput.addEventListener("change", () => zipInput.setCustomValidity(""));

form.addEventListener("submit", async event => {
  event.preventDefault();
  result.hidden = true;
  result.replaceChildren();

  const sourceType = selectedSourceType();
  const zipFile = zipInput.files[0];
  const thumbnailFile = thumbnailInput.files[0];

  if (!thumbnailFile) {
    thumbnailInput.setCustomValidity("Upload a game thumbnail to continue.");
    thumbnailInput.reportValidity();
    return;
  }
  if (!ALLOWED_THUMBNAIL_TYPES.has(thumbnailFile.type)) {
    thumbnailInput.setCustomValidity("Choose a PNG, JPG, or WebP image.");
    thumbnailInput.reportValidity();
    return;
  }
  if (thumbnailFile.size > MAX_THUMBNAIL_SIZE) {
    thumbnailInput.setCustomValidity("The thumbnail must be 3 MB or smaller.");
    thumbnailInput.reportValidity();
    return;
  }

  if (sourceType === "zip") {
    if (!zipFile || !zipFile.name.toLowerCase().endsWith(".zip")) {
      zipInput.setCustomValidity("Choose a .zip file containing your game.");
      zipInput.reportValidity();
      return;
    }
    if (zipFile.size > MAX_ZIP_SIZE) {
      zipInput.setCustomValidity("The ZIP must be 25 MB or smaller.");
      zipInput.reportValidity();
      return;
    }
    zipInput.setCustomValidity("");
  }
  if (!form.reportValidity()) return;

  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  submitButton.textContent = "Preparing…";

  try {
    const submission = {
      creatorName: form.elements.creatorName.value.trim(),
      gameTitle: form.elements.gameTitle.value.trim(),
      description: form.elements.gameDescription.value.trim(),
      submittedAt: new Date().toISOString(),
      thumbnail: {
        fileName: thumbnailFile.name,
        mimeType: thumbnailFile.type,
        dataUrl: await readAsDataUrl(thumbnailFile)
      },
      source: sourceType === "code"
        ? { type: form.elements.codeType.value, code: codeInput.value }
        : { type: "zip", fileName: zipFile.name, attachSeparately: true }
    };

    const blob = new Blob([JSON.stringify(submission, null, 2)], { type: "application/json" });
    const downloadUrl = URL.createObjectURL(blob);
    const downloadLink = document.createElement("a");
    downloadLink.href = downloadUrl;
    downloadLink.download = `${safeFileName(submission.gameTitle)}-submission.json`;
    document.body.append(downloadLink);
    downloadLink.click();
    downloadLink.remove();
    setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);

    const issueTitle = encodeURIComponent(`Game submission: ${submission.gameTitle}`);
    const issueBody = encodeURIComponent([
      "I have downloaded my submission JSON and will attach it before submitting this issue.",
      `Creator display name: ${submission.creatorName}`,
      `Game title: ${submission.gameTitle}`,
      sourceType === "zip" ? `I will also attach the game ZIP file: ${zipFile.name}` : "The submission JSON includes my pasted source code.",
      `The submission JSON includes the uploaded thumbnail: ${thumbnailFile.name}`,
      "",
      "The submission will be checked for common English profanity. If it passes, it will be published automatically."
    ].join("\n"));
    const issueUrl = `https://github.com/friday147here/PencilGrade/issues/new?title=${issueTitle}&body=${issueBody}`;

    const message = document.createElement("p");
    message.textContent = sourceType === "zip"
      ? "Your submission JSON (including the thumbnail) was downloaded. Attach it and your original game ZIP to the GitHub issue before submitting. If the automatic language check passes, your game will be published."
      : "Your submission JSON (including the thumbnail and pasted code) was downloaded. Attach it to the GitHub issue before submitting. If the automatic language check passes, your game will be published.";
    const issueLink = document.createElement("a");
    issueLink.href = issueUrl;
    issueLink.target = "_blank";
    issueLink.rel = "noopener noreferrer";
    issueLink.className = "play-button issue-button";
    issueLink.textContent = "Continue to submit on GitHub ↗";
    result.append(message, issueLink);
    result.hidden = false;
  } catch (error) {
    console.error("Could not prepare submission", error);
    const message = document.createElement("p");
    message.textContent = "We could not prepare the submission file. Please check the selected files and try again.";
    result.append(message);
    result.hidden = false;
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Prepare submission";
  }
});

updateSourceFields();
