import "../shared/style.css";
const initialTitle = document.title;
const siteName = initialTitle.split(/ [·|] /)[0];
import { playerNames } from "../shared/player-name.js";
import { journeyAction, classicReplayToken } from "../shared/story-card.js";

import type {
  GameView,
  GameRequest as Request,
  CatalogView,
} from "../../game-server/classic/protocol.ts";
type Game = GameView & { rehearsalNext?: string | null };
const preview = import.meta.env.MODE === "toolkit";
const assistant = preview && document.documentElement.dataset.gm === "assistant";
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
  saveDialog = $<HTMLDialogElement>("#save-dialog"),
  savesDialog = $<HTMLDialogElement>("#saves-dialog"),
  restoreChoiceDialog = $<HTMLDialogElement>("#restore-choice-dialog");
let overwriteName: string | undefined;
type RestoreTarget = { action: "restore"; saveName: string } | { action: "restoreStart" };
let restoreTarget: RestoreTarget | undefined;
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
  const reply = paragraph("reply thinking", assistant ? "Waiting for your coding assistant" : "The Game Master is thinking");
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
function renderList(selector: string, entries: string[], empty: string) {
  const list = $(selector);
  list.replaceChildren(...(entries.length ? entries : [empty]).map(text => {
    const row = document.createElement("li");
    row.textContent = text;
    if (!entries.length) row.className = "empty";
    return row;
  }));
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
  $("#traveler-name").textContent = `Playing as ${game.playerName}`;
  renderList("#exits", scene.exits, "None");
  renderList("#location-items", scene.locationItems ?? [], scene.canSee ? "Nothing in sight" : "Too dark to see");
  renderList("#inventory", scene.inventory, "Empty");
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
  $<HTMLElement>("#service").hidden = game.mode !== "local";
  $("#turn-count").textContent =
    "TURN " + String(game.offset + game.transcript.length).padStart(2, "0");
  historyIndex = game.transcript.length;
  draft = "";
  input.readOnly = game.mode === "local";
  if (input.readOnly) input.value = game.rehearsalNext ?? "";
  // A bookmark can restore another randomized opening within the same run.
  if (transcript.getAttribute("data-run") !== game.runId ||
      transcript.querySelector(".opening-text")?.textContent !== game.opening) {
    document.title = game.title + (preview ? " · Local preview" : " · " + siteName);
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
  $<HTMLButtonElement>("#save").hidden = ended;
  const outcome = $<HTMLElement>("#outcome");
  outcome.hidden = !ended;
  form.hidden = ended;
  journeyControls.hidden = ended;
  backToGame.setAttribute("aria-expanded", "false");
  $("#restart-button").textContent = ended ? "PLAY AGAIN" : "START AGAIN";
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
const sharedMenu = import.meta.env.PROD || location.pathname === "/classic";
const withPlayerName = playerNames($(".header-right"));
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
  $<HTMLButtonElement>(".edit-player-name").disabled = value || !!pending;
  $<HTMLButtonElement>("#catalog-retry").disabled = value;
  for (const id of ["#save", "#restore-list", "#undo", "#restart-button", "#back-catalog", "#ending-catalog"])
    $<HTMLButtonElement>(id).disabled =
      value ||
      !!pending ||
      (id === "#undo" && !game?.canUndo);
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
    const response = await fetch("/api/classic", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(assistant ? 16 * 60_000 : 34_000),
    });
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
      if (import.meta.env.PROD && data.error !== "A private tester invitation is required.") {
        location.replace("/#adventures");
        return;
      }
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
          ? "Journey restored."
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
    const response = await fetch("/api/classic", {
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
    notice.textContent = "Try LOOK, INVENTORY or a direction. Type HINT for a clue or SAVE to bookmark your place. UNDO takes you back one move at a time, up to 40 moves." +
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
function restartRequest({runId, revision}: Pick<Game, "runId" | "revision">): Extract<Request, { runId: string }> {
  return {action: "restart", runId, revision, requestId: crypto.randomUUID()};
}
$("#confirm-restart").addEventListener("click", () => {
  const target = replacement;
  if (game || target) {
    restart.close();
    replacement = undefined;
    const command = target ? restartRequest(target) : request("restart");
    withPlayerName((playerName: string) => void dispatch({ ...command, playerName }));
  }
});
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
function renderCatalog() {
  if (!catalog) return;
  catalogView.hidden = false;
  document.title = preview ? "Local preview" : initialTitle;
  storyView.hidden = true;
  document.body.dataset.theme = "";
  $("#catalog-status").textContent = "";
  $<HTMLButtonElement>("#catalog-retry").hidden = true;
  if (!preview) $("#disclosure").textContent =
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
    const action = journeyAction(story);
    const saved = story.saved;
    const confirmReplacement = () => {
      if (busy || pending || !saved) return;
      replacement = {runId: saved.runId, revision: saved.revision, title: story.title};
      openRestart();
    };
    button.textContent = action === "resume" && saved
      ? `RESUME · ${saved.location}`
      : "BEGIN THE STORY";
    button.setAttribute(
      "aria-label",
      `${action === "resume" ? "Resume" : "Begin"} ${story.title}`,
    );
    button.addEventListener("click", () => {
      if (busy || pending) return;
      const start = (playerName?: string) =>
        void dispatch({action:"start",storyId:story.id,...(playerName ? {playerName} : {})});
      if (action === "resume") start();
      else if (action === "replay") confirmReplacement();
      else withPlayerName(start);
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
    if (action === "resume" && saved) {
      const fresh = document.createElement("button");
      fresh.type = "button";
      fresh.className = "new-game";
      fresh.textContent = "NEW GAME";
      fresh.setAttribute("aria-label", `Start a new game of ${story.title}`);
      fresh.addEventListener("click", confirmReplacement);
      card.append(fresh);
    }
    list.append(card);
  });
}
function showCatalog() {
  if (busy || pending) return;
  if (sharedMenu) location.assign("/#adventures");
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
  if (!game.canRestore && !game.saves?.length) {
    notice.textContent = "There’s no earlier progress to restore yet.";
    return;
  }
  const list = $("#save-list");
  list.replaceChildren();
  const add = (label: string, target: RestoreTarget) => {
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
  void dispatch({ ...request(target.action), ...target });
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
restart.addEventListener("close", () => {
  replacement = undefined;
});
// The shared menu links directly to the selected Classic journey. Start is
// also the server's resume operation for a compatible save.
const selected = sharedMenu && new URLSearchParams(location.search).get("story");
async function openSelected(storyId: string) {
  catalogView.hidden = true;
  const name = sessionStorage.getItem("classic-player-name");
  const replay = sessionStorage.getItem("classic-replay");
  sessionStorage.removeItem("classic-player-name");
  sessionStorage.removeItem("classic-replay");
  const home = () => location.replace("/#adventures");
  const failed = () => {
    sessionStorage.setItem("classic-start-error","1");
    home();
  };
  const start = async (playerName?: string) => {
    await dispatch({action:"start",storyId,...(playerName ? {playerName} : {})});
    if (!game) failed();
  };
  if (name && !replay) return start(name);
  // A bookmark or a reload may arrive without a handoff from the picker.
  await dispatch({action:"catalog"});
  catalogView.hidden = true;
  const entry = catalog?.stories.find(item => item.id === storyId);
  if (!entry) return failed();
  if (replay) {
    if (!name || !entry.saved || classicReplayToken(entry) !== replay) return failed();
    await dispatch({...restartRequest(entry.saved), playerName: name});
    if (!game) failed();
    return;
  }
  if (entry.saved) return start();
  withPlayerName(start, home);
}
if (selected) void openSelected(selected);
else if (import.meta.env.PROD && (preview || !new URLSearchParams(location.search).has("preview"))) location.replace("/#adventures");
else void dispatch({ action: "catalog" });
