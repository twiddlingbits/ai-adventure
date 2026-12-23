// A browser preference for new journeys. A saved journey owns its original name.
const key = "adventure-player-name";
const valid = name => typeof name === "string" && name.length <= 32 &&
  !/[\x00-\x1f\x7f\ud800-\udfff]/u.test(name);

export const guestNotice = "We cover the cost of play. OpenAI receives your player name, moves and story context. Turn Zero keeps your guest save for 30 days after you last play. Use this browser and keep its cookies to resume.";

export function playerNames(toolbar, providerNotice = "") {
  let choice = null;
  const edit = document.createElement("button");
  edit.type = "button";
  edit.className = "edit-player-name";
  toolbar.insertBefore(edit, toolbar.querySelector(".site-links"));

  function sync() {
    try {
      const saved = localStorage.getItem(key);
      choice = valid(saved) ? saved.trim() : null;
    } catch { /* Keep the choice in this tab if storage is unavailable. */ }
    display();
  }
  function display() {
    edit.hidden = choice === null;
    edit.textContent = choice ? "Playing as " + choice : "Playing as Traveler";
    edit.setAttribute("aria-label", edit.textContent + ". Change player name");
  }
  sync();
  window.addEventListener("storage", sync);
  window.addEventListener("pageshow", sync);

  function ask(start, onCancel) {
    const dialog = document.createElement("dialog");
    dialog.className = "player-prompt";
    dialog.setAttribute("aria-labelledby", "player-question");
    dialog.innerHTML = `
      <form>
        <button type="button" aria-label="Cancel" class="cancel-name">×</button>
        <h2 id="player-question">What should I call you?</h2>
        <label for="player-name">Your name <span>(optional)</span></label>
        <input id="player-name" maxlength="32" placeholder="Traveler" autocomplete="nickname"
          aria-describedby="player-help" autofocus>
        <p id="player-help">Use a nickname or leave this blank for Traveler. This browser remembers your choice for new adventures.</p>
        <button type="submit" class="accept-name"></button>
      </form>`;
    const input = dialog.querySelector("input");
    if (providerNotice) dialog.querySelector("#player-help").append(" " + providerNotice);
    input.value = choice ?? "";
    input.oninput = () => input.setCustomValidity("");
    dialog.querySelector(".accept-name").textContent = start ? "Begin the story" : "Save name";
    dialog.querySelector(".cancel-name").onclick = () => dialog.close();
    dialog.onclose = () => {
      dialog.remove();
      if (!dialog.returnValue) onCancel?.();
    };
    dialog.querySelector("form").onsubmit = event => {
      event.preventDefault();
      if (!valid(input.value)) {
        input.setCustomValidity("Choose a name of up to 32 characters without control characters.");
        input.reportValidity();
        return;
      }
      // An empty string means the player chose the default. Only null means unasked.
      choice = input.value.trim();
      try { localStorage.setItem(key, choice); } catch { /* Keep the in-memory choice. */ }
      display();
      dialog.close("saved");
      start?.(choice || "Traveler");
    };
    document.body.append(dialog);
    dialog.showModal();
    input.select();
  }
  edit.onclick = () => ask();
  return (start, onCancel = () => {}) => choice === null ? ask(start, onCancel) : start(choice || "Traveler");
}
