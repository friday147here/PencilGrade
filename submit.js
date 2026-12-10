const form = document.querySelector("#submissionForm");
const codeFields = document.querySelector("#codeFields");
const zipFields = document.querySelector("#zipFields");
const codeInput = document.querySelector("#gameCode");
const zipInput = document.querySelector("#gameZip");
const result = document.querySelector("#submissionResult");
const MAX_ZIP_SIZE = 25 * 1024 * 1024;

function selectedSourceType() {
  return form.querySelector('input[name="sourceType"]:checked').value;
}

function updateSourceFields() {
  const useZip = selectedSourceType() === "zip";
  codeFields.hidden = useZip;
  zipFields.hidden = !useZip;
  codeInput.required = !useZip;
  zipInput.required = useZip;
}

form.querySelectorAll('input[name="sourceType"]').forEach(input => {
  input.addEventListener("change", updateSourceFields);
});

form.addEventListener("submit", event => {
  event.preventDefault();
  result.hidden = true;
  result.textContent = "";

  const sourceType = selectedSourceType();
  const file = zipInput.files[0];
  if (sourceType === "zip") {
    if (!file || !file.name.toLowerCase().endsWith(".zip")) {
      zipInput.setCustomValidity("Choose a .zip file containing your game.");
      zipInput.reportValidity();
      return;
    }
    if (file.size > MAX_ZIP_SIZE) {
      zipInput.setCustomValidity("The ZIP must be 25 MB or smaller.");
      zipInput.reportValidity();
      return;
    }
    zipInput.setCustomValidity("");
  }
  if (!form.reportValidity()) return;

  const submission = {
    creatorName: form.elements.creatorName.value.trim(),
    gameTitle: form.elements.gameTitle.value.trim(),
    description: form.elements.gameDescription.value.trim(),
    submittedAt: new Date().toISOString(),
    source: sourceType === "code"
      ? { type: form.elements.codeType.value, code: codeInput.value }
      : { type: "zip", fileName: file.name, note: "Attach the original ZIP file to the GitHub issue along with this submission JSON." }
  };

  const json = JSON.stringify(submission, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const downloadUrl = URL.createObjectURL(blob);
  const downloadLink = document.createElement("a");
  downloadLink.href = downloadUrl;
  downloadLink.download = `${submission.gameTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "game"}-submission.json`;
  document.body.append(downloadLink);
  downloadLink.click();
  downloadLink.remove();
  URL.revokeObjectURL(downloadUrl);

  const issueTitle = encodeURIComponent(`Game submission: ${submission.gameTitle}`);
  const issueBody = encodeURIComponent([
    "I have prepared my submission JSON file and will attach it to this issue.",
    sourceType === "zip" ? `I will also attach the game ZIP: ${file.name}` : "The submission JSON includes my pasted source code.",
    "",
    "Please review the attached submission. I understand the game will be reviewed before publication."
  ].join("\n"));
  const issueUrl = `https://github.com/friday147here/PencilGrade/issues/new?title=${issueTitle}&body=${issueBody}`;

  result.innerHTML = "";
  const message = document.createElement("p");
  message.textContent = sourceType === "zip"
    ? "Your submission details were downloaded. Attach both the JSON file and your original ZIP to the GitHub issue."
    : "Your submission and pasted code were downloaded as JSON. Attach that file to the GitHub issue.";
  const issueLink = document.createElement("a");
  issueLink.href = issueUrl;
  issueLink.target = "_blank";
  issueLink.rel = "noopener noreferrer";
  issueLink.className = "play-button issue-button";
  issueLink.textContent = "Continue to submit on GitHub ↗";
  result.append(message, issueLink);
  result.hidden = false;
});

zipInput.addEventListener("change", () => zipInput.setCustomValidity(""));
updateSourceFields();
