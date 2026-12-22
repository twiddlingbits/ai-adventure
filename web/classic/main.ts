import "../shared/style.css";
import { storyCard } from "../shared/story-card.js";

import type {
  GameView,
  GameRequest as Request,
  CatalogView,
} from "../../contracts/classic/game.ts";
type Game = GameView & { rehearsalNext?: string | null };
const $ = <T extends Element>(selector: string) =>
  document.querySelector<T>(selector)!;
const transcript = $("#transcript"),
  input = $<HTMLInputElement>("#command"),
  form = $<HTMLFormElement>("#command-form"),
  notice = $("#notice"),
  retryArea = $<HTMLElement>("#retry-area"),
  editMove = $<HTMLButtonElement>("#edit-move"),
  send = $<HTMLButtonElement>("#send"),
  backToGame = $<HTMLButtonElement>("#back-to-game"),
  journeyControls = $<HTMLElement>("#journey-controls");
const inviteDialog = $<HTMLDialogElement>("#invite-dialog"),
  inviteCode = $<HTMLInputElement>("#invite-code");
const restart = $<HTMLDialogElement>("#restart-dialog"),
  restoreDialog = $<HTMLDialogElement>("#restore-dialog"),
  saveDialog = $<HTMLDialogElement>("#save-dialog"),
  savesDialog = $<HTMLDialogElement>("#saves-dialog"),
  restoreChoiceDialog = $<HTMLDialogElement>("#restore-choice-dialog");
let overwriteName: string | undefined;
let restoreTarget: { action: "restore" | "restoreStart"; saveName?: string } | undefined;
let game: Game | undefined,
  pending: Request | undefined,
  busy = false;
let catalog: CatalogView | undefined;
let replacement: { runId: string; revision: number; title: string } | undefined;
const catalogView = $<HTMLElement>("#catalog"),
  storyView = $<HTMLElement>("#story");
function paragraph(className: string, text: string) {
  const p = document.createElement("p");
  p.className = className;
  p.textContent = text;
  return p;
}
function turnRow(index: number, command: string, reply: HTMLElement) {
  const block = document.createElement("article");
  block.className = "turn";
  const number = document.createElement("div");
  number.className = "turn-number";
  number.textContent = String(index + 1).padStart(2, "0");
  const body = document.createElement("div");
  body.append(paragraph("player-line", `›  ${command}`), reply);
  block.append(number, body);
  return block;
}

// Render a provisional turn only in the browser. A retry uses the same command
// and the saved transcript remains the sole source of confirmed turns.
function showMove(request: Request) {
  if (request.action !== "submit" || !request.text) return;
  const reply = paragraph("reply thinking", "The Game Master is thinking");
  const dots = document.createElement("span");
  dots.className = "thinking-dots";
  dots.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 3; i++) dots.append(document.createElement("span"));
  reply.append(dots);
  const row = turnRow(
    game!.offset + game!.transcript.length,
    request.text,
    reply,
  );
  row.classList.add("pending-turn");
  transcript.append(row);
  retryArea.hidden = true;
  form.setAttribute("aria-busy", "true");
  requestAnimationFrame(() => {
    if (row.isConnected) form.scrollIntoView({ block: "nearest" });
  });
  return row;
}

let historyIndex = 0;
let draft = "";
function visualTheme(value: unknown): "lantern" | "railway" | "" {
  return value === "lantern" || value === "railway" ? value : "";
}
function hasEnded(scene: GameView["scene"]) {
  return scene.won || !!scene.lost || !!scene.quit;
}
function render() {
  if (!game) return;
  document.body.dataset.theme = visualTheme(game.theme);
  const scene = game.scene;
  const ended = hasEnded(scene);
  const scoreText = scene.score === undefined ? "" :
    String(scene.score) + (scene.maxScore === undefined ? "" : ` of ${scene.maxScore}`) +
    (scene.rank ? ` · ${scene.rank}` : "");
  $<HTMLElement>("#score-panel").hidden = ended || !scoreText;
  $("#score").textContent = scoreText;
  $("#location").textContent = scene.location;
  $("#traveler-name").textContent = `PLAYING AS / ${game.playerName}`;
  $("#exits").textContent = scene.exits.join(" · ") || "None";
  $("#inventory").textContent = scene.inventory.join(", ") || "Empty";
  $("#objective").textContent = scene.objective;
  const optionalObjectives = scene.optionalObjectives ?? [];
  $("#objective-label").textContent = optionalObjectives.length
    ? "MAIN OBJECTIVE"
    : "OBJECTIVE";
  const optionalPanel = $<HTMLElement>("#optional-objectives-panel");
  optionalPanel.hidden = optionalObjectives.length === 0;
  const optionalList = $("#optional-objectives");
  optionalList.replaceChildren(...optionalObjectives.map((objective) => {
    const item = document.createElement("li");
    const status = document.createElement("span");
    status.className = "optional-objective-status";
    status.textContent = objective.completed ? "Complete" : "Not complete";
    const text = document.createElement("span");
    text.textContent = objective.text;
    item.append(status, text);
    return item;
  }));
  const rehearsal = $<HTMLElement>("#rehearsal-next");
  rehearsal.hidden = game.mode !== "local" || ended;
  if (!rehearsal.hidden) {
    rehearsal.textContent = game.rehearsalNext
      ? "Recorded walkthrough. Press Enter or Send to play the next line."
      : "This rehearsal has left its recorded path. Start again to replay it.";
  }
  $("#service").textContent =
    game.mode === "local" ? "OFFLINE / RECORDED" : "LIVE SESSION";
  $("#turn-count").textContent =
    "TURN " + String(game.offset + game.transcript.length).padStart(2, "0");
  historyIndex = game.transcript.length;
  draft = "";
  input.readOnly = game.mode === "local";
  if (input.readOnly) input.value = game.rehearsalNext ?? "";
  // A bookmark can restore another randomized opening within the same run.
  if (transcript.getAttribute("data-run") !== game.runId ||
      transcript.querySelector(".opening-text")?.textContent !== game.opening) {
    document.title = game.title + " · Take a Lantern";
    const title = game.title.split(" ");
    const last = document.createElement("em");
    last.textContent = title.pop()!;
    $("#story h1").replaceChildren(
      title.length ? title.join(" ") + " " : "",
      last,
    );
    for (const label of document.querySelectorAll("[data-story]"))
      label.textContent = game.title.toUpperCase();
    transcript.setAttribute("data-run", game.runId);
    transcript.replaceChildren();
    const openingBlock = document.createElement("article");
    openingBlock.className = "opening";
    const label = document.createElement("div");
    label.className = "scene-label";
    label.textContent = "✳  THE STORY BEGINS";
    openingBlock.append(label, paragraph("opening-text", game.opening));
    transcript.append(openingBlock);
  }
  const previous = Array.from(
    transcript.querySelectorAll<HTMLElement>(".turn"),
  ).map((row) => row.dataset.turn);
  const next = game.transcript.map((turn) =>
    JSON.stringify([turn.input, turn.reply]),
  );
  if (
    transcript.getAttribute("data-offset") !== String(game.offset) ||
    previous.some((v, i) => v !== next[i])
  )
    transcript.querySelectorAll(".turn").forEach((row) => row.remove());
  transcript.setAttribute("data-offset", String(game.offset));
  const displayed = transcript.querySelectorAll(".turn").length;
  game.transcript.forEach((turn, index) => {
    if (index < displayed) return;
    const row = turnRow(
      game!.offset + index,
      turn.input,
      paragraph("reply", turn.reply),
    );
    row.dataset.turn = JSON.stringify([turn.input, turn.reply]);
    transcript.append(row);
  });
  $<HTMLButtonElement>("#undo").disabled = !game.canUndo || busy || !!pending;
  $<HTMLButtonElement>("#restore").disabled =
    !game.canRestore || busy || !!pending;
  $<HTMLButtonElement>("#save").hidden = ended;
  const outcome = $<HTMLElement>("#outcome");
  outcome.hidden = !ended;
  form.hidden = ended;
  journeyControls.hidden = ended;
  backToGame.setAttribute("aria-expanded", "false");
  $("#restart-button").textContent = ended ? "PLAY AGAIN" : "START AGAIN";
  $("#restore").textContent = ended ? "↺ RESTORE AUTOSAVE" : "↺ RETURN TO LAST SAFE AUTOSAVE";
  if (ended) {
    $("#outcome-label").textContent = scene.won ? "Victory" : scene.quit ? "You quit" : "Defeat";
    $("#outcome-title").textContent = scene.won ? scene.objective : "Journey ended";
    const score = $<HTMLElement>("#outcome-score");
    score.hidden = !scoreText;
    score.textContent = scoreText ? `SCORE / ${scoreText}` : "";
  }
  if (!game.revision) window.scrollTo(0, 0);
  else
    requestAnimationFrame(() => {
      if (ended) (transcript.lastElementChild ?? outcome).scrollIntoView({ block: "start" });
      else form.scrollIntoView({ block: "end" });
    });
}
function setBusy(value: boolean) {
  busy = value;
  input.disabled = value || !!pending;
  send.disabled = value || !!pending;
  backToGame.disabled = value || !!pending;
  $("#retry").toggleAttribute("disabled", value);
  catalogView.setAttribute("aria-busy", String(value));
  catalogView
    .querySelectorAll<HTMLButtonElement>("#catalog-list button")
    .forEach((button) => {
      button.disabled = value || !!pending;
    });
  $<HTMLInputElement>("#player-name").disabled = value || !!pending;
  $<HTMLButtonElement>("#catalog-retry").disabled = value;
  for (const id of ["#save", "#restore-list", "#undo", "#restore", "#restart-button", "#back-catalog", "#ending-catalog"])
    $<HTMLButtonElement>(id).disabled =
      value ||
      !!pending ||
      (id === "#undo" && !game?.canUndo) ||
      (id === "#restore" && !game?.canRestore);
}
async function dispatch(request: Request) {
  if (busy) return;
  setBusy(true);
  editMove.hidden = true;
  const move = showMove(request);
  notice.textContent = move
    ? ""
    : request.action === "start"
      ? "Opening the adventure…"
      : "The story is unfolding…";
  try {
    const response = await fetch("/api/game", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(34_000),
    });
    if (import.meta.env.PROD && request.action === "catalog" && [404,405,503].includes(response.status)) {
      await showPublicCatalog();
      pending = undefined;
      notice.textContent = "";
      return;
    }
    const data = (await response.json()) as Game & {
      error?: string;
      reference?: string;
      category?: string;
    };
    move?.remove();
    if (response.status === 401) {
      pending = undefined;
      retryArea.hidden = true;
      notice.textContent = "";
      inviteCode.value = "";
      if (request.action !== "catalog") {
        game = undefined;
        catalogView.hidden = false;
        storyView.hidden = true;
        notice.textContent = "Your session expired. Reconnect to continue.";
        $("#catalog-status").textContent = notice.textContent;
        pending = { action: "catalog" };
        $<HTMLButtonElement>("#catalog-retry").hidden = false;
        return;
      }
      $("#catalog-list").replaceChildren();
      $("#catalog-status").textContent =
        "An invitation is required to reconnect.";
      if (!inviteDialog.open) inviteDialog.showModal();
      if (request.action === "catalog" && request.invite) {
        inviteCode.setCustomValidity("That invitation was not accepted.");
        inviteCode.reportValidity();
      }
      return;
    }
    if (!response.ok) {
      if (response.status === 409) {
        pending = undefined;
        retryArea.hidden = true;
        notice.textContent =
          data.error ||
          "This journey has changed. Refresh to see its current state.";
        await refreshAfterStale();
        return;
      }
      if (response.status >= 500) {
        pending = request;
        retryArea.hidden = false;
        // Editing starts a new request. Only offer it after a confirmed rejection.
        const rejected =
          request.action === "submit" &&
          [
            "model_timeout",
            "provider_refusal",
            "invalid_reply",
            "reply_truncated",
            "gateway",
          ].includes(data.category ?? "");
        editMove.hidden = !rejected;
        retryArea.querySelector("p")!.textContent = rejected
          ? "Retry this move or change what you typed."
          : "Retry the same move to check its result.";
        notice.textContent = `${data.error || "We couldn't confirm your move. Retry to check the result."}${data.reference ? ` Reference: ${data.reference}.` : ""}`;
        return;
      }
      pending = undefined;
      retryArea.hidden = true;
      notice.textContent = data.error || "That move could not be sent.";
      if (storyView.hidden)
        $("#catalog-status").textContent = notice.textContent;
      return;
    }
    if (
      request.action === "submit" &&
      game &&
      (data.runId !== game.runId || data.revision < game.revision)
    )
      return;
    if (request.action === "catalog") {
      catalog = data as unknown as CatalogView;
      pending = undefined;
      retryArea.hidden = true;
      renderCatalog();
      return;
    }
    setGame(data);
    pending = undefined;
    retryArea.hidden = true;
    notice.textContent =
      request.action === "undo"
        ? "Last change undone."
        : request.action === "save"
          ? "Saved."
        : request.action === "restore" || request.action === "restoreStart"
          ? "Checkpoint restored."
          : request.action === "start" && data.transcript.length && !hasEnded(data.scene)
            ? "Journey resumed."
            : request.action === "restart"
              ? "A new journey begins."
              : "";
    catalogView.hidden = true;
    storyView.hidden = false;
    if (request.action === "submit" || request.action === "restart")
      input.value = "";
    render();
  } catch {
    pending = request;
    retryArea.hidden = false;
    retryArea.querySelector("p")!.textContent =
      "Retry the same move to check its result.";
    const reference =
      request.action === "start" || request.action === "catalog"
        ? crypto.randomUUID()
        : request.requestId;
    notice.textContent =
      "Connection interrupted. We couldn't confirm your move. Retry to check the result. Reference: " +
      reference.slice(0, 8) +
      ".";
  } finally {
    move?.remove();
    form.removeAttribute("aria-busy");
    setBusy(false);
    if (pending && storyView.hidden) {
      $("#catalog-status").textContent = notice.textContent;
      $<HTMLButtonElement>("#catalog-retry").hidden = false;
    }
    if (pending && !retryArea.hidden && !storyView.hidden) {
      $<HTMLButtonElement>("#retry").focus({ preventScroll: true });
      retryArea.scrollIntoView({ block: "nearest" });
    }
    if (!pending && game && !storyView.hidden)
      (hasEnded(game.scene)
        ? $<HTMLElement>("#outcome-title")
        : input
      ).focus({ preventScroll: true });
  }
}
async function refreshAfterStale() {
  try {
    const fromCatalog = storyView.hidden;
    const response = await fetch("/api/game", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        fromCatalog
          ? { action: "catalog" }
          : { action: "start", storyId: game!.storyId },
      ),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error();
    if (fromCatalog) {
      catalog = (await response.json()) as CatalogView;
      renderCatalog();
      $("#catalog-status").textContent =
        "This saved journey changed. Review it before starting again.";
    } else {
      setGame((await response.json()) as Game);
      render();
      notice.textContent =
        "Journey refreshed. Review your move before sending it again.";
    }
  } catch {
    if (storyView.hidden) {
      notice.textContent = "Could not refresh the catalog. Try again.";
      $("#catalog-status").textContent = notice.textContent;
      pending = { action: "catalog" };
      $<HTMLButtonElement>("#catalog-retry").hidden = false;
    } else {
      notice.textContent = "Could not refresh the journey. Retry to reconnect.";
      pending = { action: "start", storyId: game!.storyId };
      retryArea.hidden = false;
      retryArea.querySelector("p")!.textContent =
        "Retry to load the current journey.";
    }
  }
}
function setGame(next: Game) {
  if (!game || game.runId !== next.runId || game.storyId !== next.storyId) {
    input.value = "";
    draft = "";
    const name = $<HTMLInputElement>("#restart-name");
    name.value = "";
    name.setCustomValidity("");
  }
  game = next;
}
function request(
  action: "submit" | "restart" | "undo" | "restore" | "restoreStart" | "save",
  text?: string,
): Extract<Request, { runId: string }> {
  return {
    action,
    runId: game!.runId,
    revision: game!.revision,
    requestId: crypto.randomUUID(),
    ...(text ? { text } : {}),
  };
}
inviteCode.addEventListener("input", () => inviteCode.setCustomValidity(""));
input.addEventListener("keydown", (event) => {
  if (
    input.readOnly ||
    !game ||
    event.isComposing ||
    !["ArrowUp", "ArrowDown"].includes(event.key)
  )
    return;
  event.preventDefault();
  if (historyIndex === game.transcript.length) draft = input.value;
  historyIndex = Math.max(
    0,
    Math.min(
      game.transcript.length,
      historyIndex + (event.key === "ArrowUp" ? -1 : 1),
    ),
  );
  input.value = game.transcript[historyIndex]?.input ?? draft;
  input.setSelectionRange(input.value.length, input.value.length);
});
form.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text || !game || busy || pending) return;
  if (/^help$/i.test(text)) {
    input.value = "";
    notice.textContent = "Try LOOK, INVENTORY or a direction. Type HINT for a clue, UNDO to go back or SAVE to bookmark your place." +
      (game.scene.score === undefined ? "" : " SCORE shows your current score.") +
      (game.scene.canQuit ? " QUIT is an action in this adventure. Use All adventures to return home." : "");
    return;
  }
  if (/^(i|inv|inventory)$/i.test(text)) {
    input.value = "";
    notice.textContent = `Inventory: ${game.scene.inventory.join(", ") || "Empty"}.`;
    return;
  }
  if (/^undo$/i.test(text)) {
    if (!game.canUndo) { notice.textContent = "There are no moves to undo."; return; }
    input.value = "";
    void dispatch(request("undo"));
    return;
  }
  if (/^restore$/i.test(text)) { input.value = ""; openSaves(); return; }
  const saveCommand = /^save(?:\s+(.+))?$/i.exec(text);
  if (saveCommand) { input.value = ""; openSave(saveCommand[1] ?? ""); return; }
  if (!game.scene.canQuit && /^quit$/i.test(text)) { input.value = ""; showCatalog(); return; }
  if (/^restart$/i.test(text)) {
    input.value = "";
    openRestart();
    return;
  }
  if (game.mode === "local") {
    if (!game.rehearsalNext) {
      notice.textContent = "Start again to replay the recorded case.";
      return;
    }
    void dispatch(request("submit", game.rehearsalNext));
    return;
  }
  void dispatch(request("submit", text));
});
$("#invite-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const invite = inviteCode.value;
  inviteCode.value = "";
  inviteDialog.close();
  void dispatch({ action: "catalog", invite });
});
backToGame.addEventListener("click", () => {
  journeyControls.hidden = !journeyControls.hidden;
  backToGame.setAttribute("aria-expanded", String(!journeyControls.hidden));
  if (!journeyControls.hidden) journeyControls.scrollIntoView({ block: "nearest" });
});
$("#confirm-restart").addEventListener("click", () => {
  const target = replacement;
  if (game || target) {
    const name = $<HTMLInputElement>("#restart-name");
    if (/[\x00-\x1f\x7f]/.test(name.value)) {
      name.setCustomValidity("Please use a name without control characters.");
      name.reportValidity();
      return;
    }
    restart.close();
    replacement = undefined;
    const command: Request = target
      ? {
          action: "restart",
          runId: target.runId,
          revision: target.revision,
          requestId: crypto.randomUUID(),
        }
      : request("restart");
    void dispatch({
      ...command,
      ...(name.value.trim() ? { playerName: name.value.trim() } : {}),
    });
  }
});
$("#restart-name").addEventListener("input", () =>
  $<HTMLInputElement>("#restart-name").setCustomValidity(""),
);
editMove.addEventListener("click", () => {
  if (busy || editMove.hidden || pending?.action !== "submit") return;
  pending = undefined;
  retryArea.hidden = true;
  notice.textContent = "";
  setBusy(false);
  input.focus();
  input.select();
});
$("#retry").addEventListener("click", () => {
  if (pending) void dispatch(pending);
});
document
  .querySelectorAll<HTMLButtonElement>("dialog .close")
  .forEach((button) =>
    button.addEventListener("click", () => {
      button.closest("dialog")?.close();
    }),
  );
// The published starter has no paid play service. Keep the catalog readable
// without a session, and omit controls that would submit an unavailable move.
async function showPublicCatalog() {
  const response = await fetch("/catalog.json");
  if (!response.ok) throw Error("Catalog unavailable");
  const cards = await response.json();
  const shelves = document.createDocumentFragment();
  for (const [key, title] of [["thinking", "Thinking"], ["classic", "Classic"]]) {
    if (!cards[key].length) continue;
    const heading = document.createElement("h2");
    heading.className = "shelf-heading";
    heading.textContent = title;
    const list = document.createElement("div");
    list.className = "story-grid";
    for (const story of cards[key]) list.append(storyCard(story, title, false, null));
    shelves.append(heading, list);
  }
  $<HTMLElement>(".catalog-foot").hidden = true;
  $(".catalog-intro > p").textContent = "Explore the collection. Online play is coming soon.";
  $("#catalog-list").className = "";
  $("#catalog-list").replaceChildren(shelves);
  $("#catalog-status").textContent = "";
  $<HTMLButtonElement>("#catalog-retry").hidden = true;
}
function renderCatalog() {
  if (!catalog) return;
  catalogView.hidden = false;
  document.title = "Take a Lantern · Adventure Next level";
  storyView.hidden = true;
  document.body.dataset.theme = "";
  $("#catalog-status").textContent = "";
  $<HTMLButtonElement>("#catalog-retry").hidden = true;
  $("#disclosure").textContent =
    catalog.mode === "live"
      ? "Your name, moves, recent turns and relevant scene context are sent to " +
        (catalog.provider === "openai" ? "OpenAI." :
          catalog.provider === "vertex" ? "Gemini through Google Cloud." :
          catalog.provider === "turnzero" ? "Gemini through Turn Zero." : "Gemini.") +
        " Saves expire after 30 days of inactivity in this browser."
      : "Offline developer rehearsal using one recorded case. Each submitted line advances the next recorded step. Wording is not checked. Saves expire after 30 days of inactivity in this browser.";
  const list = $("#catalog-list");
  list.replaceChildren();
  catalog.stories.forEach((story) => {
    const card = document.createElement("article");
    card.className = "book";
    card.dataset.theme = visualTheme(story.theme);
    const art = document.createElement("div");
    art.className = "book-art";
    art.setAttribute("aria-hidden", "true");
    const heading = document.createElement("h2");
    heading.textContent = story.title;
    const premise = paragraph("book-premise", story.premise);
    const meta = paragraph(
      "book-meta",
      [story.difficulty, story.duration, "Text only"].filter(Boolean).join(" · "),
    );
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = story.saved
      ? `RESUME · ${story.saved.location}`
      : "BEGIN THE STORY";
    button.setAttribute(
      "aria-label",
      `${story.saved ? "Resume" : "Begin"} ${story.title}`,
    );
    button.addEventListener("click", () => {
      if (busy || pending) return;
      const name = $<HTMLInputElement>("#player-name");
      if (/[\x00-\x1f\x7f]/.test(name.value)) {
        name.setCustomValidity("Please use a name without control characters.");
        name.reportValidity();
        return;
      }
      void dispatch({
        action: "start",
        storyId: story.id,
        ...(name.value.trim() && !story.saved
          ? { playerName: name.value.trim() }
          : {}),
      });
    });
    card.append(art, paragraph("book-number","A CLASSIC ADVENTURE"), heading, meta, premise);
    if (story.updated) {
      card.append(
        paragraph(
          "book-update",
          "This story has been updated. Begin a fresh journey.",
        ),
      );
    }
    card.append(button);
    if (story.saved) {
      const saved = story.saved;
      const fresh = document.createElement("button");
      fresh.type = "button";
      fresh.className = "new-game";
      fresh.textContent = "NEW GAME";
      fresh.setAttribute("aria-label", `Start a new game of ${story.title}`);
      fresh.addEventListener("click", () => {
        if (busy || pending) return;
        replacement = {
          runId: saved.runId,
          revision: saved.revision,
          title: story.title,
        };
        $<HTMLInputElement>("#restart-name").value = "";
        openRestart();
      });
      card.append(fresh);
    }
    list.append(card);
  });
}
$("#player-name").addEventListener("input", () =>
  $<HTMLInputElement>("#player-name").setCustomValidity(""),
);
function showCatalog() {
  if (busy || pending) return;
  if (import.meta.env.DEV && sharedMenu) location.assign("/#adventures");
  else void dispatch({ action: "catalog" });
}
$("#back-catalog").addEventListener("click", showCatalog);
$("#ending-catalog").addEventListener("click", showCatalog);
$("#catalog-retry").addEventListener("click", () => {
  if (pending) {
    $<HTMLButtonElement>("#catalog-retry").hidden = true;
    void dispatch(pending);
  }
});
$("#undo").addEventListener("click", () => {
  if (game?.canUndo) void dispatch(request("undo"));
});
function openSave(name = "") {
  if (!game || busy || pending) return;
  overwriteName = undefined;
  const field = $<HTMLInputElement>("#save-name");
  field.value = name;
  field.setCustomValidity("");
  $("#save-message").textContent = "Up to five named saves.";
  $("#save-confirm").textContent = "SAVE";
  saveDialog.showModal();
  field.focus();
}
$("#save").addEventListener("click", () => openSave());
$("#save-name").addEventListener("input", () => {
  overwriteName = undefined;
  $<HTMLInputElement>("#save-name").setCustomValidity("");
  $("#save-message").textContent = "Up to five named saves.";
  $("#save-confirm").textContent = "SAVE";
});
$("#save-form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (!game || busy || pending) return;
  const field = $<HTMLInputElement>("#save-name");
  const name = field.value.trim();
  if (!name || name.length > 32 || /[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/u.test(name)) {
    field.setCustomValidity("Enter a printable name of 1 to 32 characters."); field.reportValidity(); return;
  }
  const existing = (game.saves ?? []).find((save) => save.name.toLowerCase() === name.toLowerCase());
  if (existing && overwriteName !== existing.name) {
    overwriteName = existing.name;
    $("#save-message").textContent = `Replace “${existing.name}”? Select Replace save to confirm.`;
    $("#save-confirm").textContent = "REPLACE SAVE";
    return;
  }
  if (!existing && (game.saves ?? []).length >= 5) {
    $("#save-message").textContent = "All five slots are full. Enter an existing name to replace it."; return;
  }
  saveDialog.close();
  void dispatch({ ...request("save"), saveName: name, ...(existing ? { overwrite: true } : {}) });
});
function openSaves() {
  if (!game || busy || pending) return;
  const list = $("#save-list");
  list.replaceChildren();
  const add = (label: string, target: { action: "restore" | "restoreStart"; saveName?: string }) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", () => {
      restoreTarget = target;
      $("#restore-choice-description").textContent = label;
      restoreChoiceDialog.showModal();
    });
    list.append(button);
  };
  if (game.canRestore) add(`Last safe autosave · ${game.safePoint.location} · turn ${game.safePoint.turn}`, { action: "restore" });
  if (game.canRestore) add("Starting point", { action: "restoreStart" });
  for (const save of game.saves ?? []) add(`${save.name} · ${save.location} · turn ${save.turn}`, { action: "restore", saveName: save.name });
  savesDialog.showModal();
}
$("#restore-list").addEventListener("click", openSaves);
$("#restore-choice-confirm").addEventListener("click", () => {
  if (!restoreTarget || !game || busy || pending) return;
  const target = restoreTarget;
  restoreChoiceDialog.close();
  savesDialog.close();
  void dispatch({ ...request(target.action), ...(target.saveName ? { saveName: target.saveName } : {}) });
});
$("#restore").addEventListener("click", () => {
  if (game?.canRestore && !busy && !pending) restoreDialog.showModal();
});
$("#restart-button").addEventListener("click", () => {
  replacement = undefined;
  openRestart();
});
function openRestart() {
  const title = replacement?.title ?? game?.title ?? "this adventure";
  $("#restart-description").textContent =
    `Your saved journey in ${title} and its transcript will be replaced with a fresh start.`;
  restart.showModal();
}
$("#confirm-restore").addEventListener("click", () => {
  restoreDialog.close();
  if (game?.canRestore && !busy && !pending) void dispatch(request("restore"));
});
restart.addEventListener("close", () => {
  replacement = undefined;
});
// The private menu links directly to the selected Classic journey. Start is
// also the server's resume operation for a compatible save.
const sharedMenu = import.meta.env.DEV && location.pathname === "/classic";
const selected = sharedMenu && new URLSearchParams(location.search).get("story");
if (import.meta.env.DEV && selected) {
  catalogView.hidden = true;
  const name = sessionStorage.getItem("classic-player-name");
  sessionStorage.removeItem("classic-player-name");
  void dispatch({action:"start",storyId:selected,...(name ? {playerName:name} : {})})
    .then(()=>{
      if (!game) {
        sessionStorage.setItem("classic-start-error","1");
        location.replace("/#adventures");
      }
    });
} else void dispatch({ action: "catalog" });
