const api = acquireVsCodeApi();
const field = document.getElementById("text"),
  go = document.getElementById("continue"),
  status = document.getElementById("status");
function submit() {
  if (!field.value.trim()) {
    status.textContent = "Paste or type a problem first.";
    field.focus();
    return;
  }
  go.disabled = true;
  status.textContent = "Choose how to add the problems in the dialog.";
  api.postMessage({ type: "import", text: field.value });
}
go.addEventListener("click", submit);
field.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    if (!go.disabled) submit();
  }
});
document
  .getElementById("cancel")
  .addEventListener("click", () => api.postMessage({ type: "cancel" }));
window.addEventListener("message", (e) => {
  if (e.data.type === "ready" || e.data.type === "error") {
    go.disabled = false;
    status.textContent = e.data.message || "";
  }
});
