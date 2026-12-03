export function createOverlay(root) {
  const button = root.querySelector("#play");
  const status = root.querySelector("#status");
  let onPlay = () => {};

  button.addEventListener("click", () => onPlay());

  function setMode(mode, message) {
    const hidden = mode === "hidden";
    root.hidden = hidden;
    button.hidden = mode === "loading";
    status.textContent = message || "";
    if (mode === "start") button.textContent = "Start";
    if (mode === "replay") button.textContent = "Replay";
    if (mode === "error") button.textContent = "Retry";
    button.disabled = mode === "loading";
  }

  return {
    setMode,
    onPlay(handler) { onPlay = handler; },
  };
}
