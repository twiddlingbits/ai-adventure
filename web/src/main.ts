import "./style.css";

import type { GameView as Game, GameRequest as Request } from "../../contracts/game.ts";
const $ = <T extends Element>(selector: string) => document.querySelector<T>(selector)!;
const transcript = $("#transcript"),
  input = $<HTMLInputElement>("#command"),
  form = $<HTMLFormElement>("#command-form"),
  notice = $("#notice"),
  retryArea = $<HTMLElement>("#retry-area"),
  editMove = $<HTMLButtonElement>("#edit-move"),
  send = $<HTMLButtonElement>("#send"),
  playAgain = $<HTMLButtonElement>("#play-again");
const inviteDialog = $<HTMLDialogElement>("#invite-dialog"),
  inviteCode = $<HTMLInputElement>("#invite-code");
const help = $<HTMLDialogElement>("#help-dialog"),
  restart = $<HTMLDialogElement>("#restart-dialog");
let game: Game | undefined,
  pending: Request | undefined,
  busy = false;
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
  const row = turnRow(request.revision, request.text, reply);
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
function render() {
  if (!game) return;
  const scene = game.scene;
  $("#location").textContent = scene.location;
  $("#exits").textContent = scene.exits.join(" · ") || "None";
  $("#inventory").textContent = scene.inventory.join(", ") || "Empty";
  $("#objective").textContent = scene.objective;
  $("#service").textContent = game.mode === "local" ? "LOCAL / SCRIPTED" : "LIVE SESSION";
  $("#turn-count").textContent = "TURN " + String(game.revision).padStart(2, "0");
  historyIndex = game.transcript.length;
  draft = "";
  if (transcript.getAttribute("data-run") !== game.runId) {
    document.title = game.title + " · AI Adventure";
    const title = game.title.split(" ");
    const last = document.createElement("em");
    last.textContent = title.pop()!;
    $("h1").replaceChildren(title.length ? title.join(" ") + " " : "", last);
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
  const displayed = transcript.children.length - 1;
  game.transcript.forEach((turn, index) => {
    if (index < displayed) return;
    transcript.append(turnRow(index, turn.input, paragraph("reply", turn.reply)));
  });
  form.hidden = scene.won;
  playAgain.hidden = !scene.won;
  if (scene.won) notice.textContent = "JOURNEY COMPLETE  ✳";
  if (!game.revision) window.scrollTo(0, 0);
  else requestAnimationFrame(() => (scene.won ? playAgain : form).scrollIntoView({ block: "end" }));
}
function setBusy(value: boolean) {
  busy = value;
  input.disabled = value || !!pending;
  send.disabled = value || !!pending;
  playAgain.disabled = value || !!pending;
  $("#retry").toggleAttribute("disabled", value);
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
    const data = (await response.json()) as Game & { error?: string; reference?: string; category?: string };
    move?.remove();
    if (response.status === 401) {
      pending = undefined;
      retryArea.hidden = true;
      notice.textContent = "";
      inviteCode.value = "";
      if (request.action !== "start") {
        notice.textContent = "Your session expired. Reload for a new game.";
        return;
      }
      if (!inviteDialog.open) inviteDialog.showModal();
      if (request.action === "start" && request.invite) {
        inviteCode.setCustomValidity("That invitation was not accepted.");
        inviteCode.reportValidity();
      }
      return;
    }
    if (!response.ok) {
      if (response.status === 409) {
        pending = undefined;
        retryArea.hidden = true;
        notice.textContent = data.error || "This journey has changed. Refresh to see its current state.";
        if (game) await refreshAfterStale();
        return;
      }
      if (response.status >= 500) {
        pending = request;
        retryArea.hidden = false;
        // Editing starts a new request. Only offer it after a confirmed rejection.
        const rejected =
          request.action === "submit" &&
          ["model_timeout", "provider_refusal", "invalid_reply", "reply_truncated", "gateway"].includes(
            data.category ?? "",
          );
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
      return;
    }
    if (request.action === "submit" && game && (data.runId !== game.runId || data.revision < game.revision))
      return;
    game = data;
    pending = undefined;
    retryArea.hidden = true;
    notice.textContent = "";
    if (request.action === "submit" || request.action === "restart") input.value = "";
    render();
  } catch {
    pending = request;
    retryArea.hidden = false;
    retryArea.querySelector("p")!.textContent = "Retry the same move to check its result.";
    const reference = request.action === "start" ? crypto.randomUUID() : request.requestId;
    notice.textContent =
      "Connection interrupted. We couldn't confirm your move. Retry to check the result. Reference: " +
      reference.slice(0, 8) +
      ".";
  } finally {
    move?.remove();
    form.removeAttribute("aria-busy");
    setBusy(false);
    if (pending && !retryArea.hidden) {
      $<HTMLButtonElement>("#retry").focus({ preventScroll: true });
      retryArea.scrollIntoView({ block: "nearest" });
    }
    if (!pending && game) (game.scene.won ? playAgain : input).focus({ preventScroll: true });
  }
}
async function refreshAfterStale() {
  if (!game) return;
  try {
    const response = await fetch("/api/game", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "start" }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error();
    game = (await response.json()) as Game;
    render();
    notice.textContent = "Journey refreshed. Review your move before sending it again.";
  } catch {
    notice.textContent = "Could not refresh the journey. Please reload to start again.";
  }
}
function request(action: "submit" | "restart", text?: string): Request {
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
  if (!game || event.isComposing || !["ArrowUp", "ArrowDown"].includes(event.key)) return;
  event.preventDefault();
  if (historyIndex === game.transcript.length) draft = input.value;
  historyIndex = Math.max(
    0,
    Math.min(game.transcript.length, historyIndex + (event.key === "ArrowUp" ? -1 : 1)),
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
    help.showModal();
    return;
  }
  if (/^(i|inv|inventory)$/i.test(text)) {
    input.value = "";
    notice.textContent = `Inventory: ${game.scene.inventory.join(", ") || "Empty"}.`;
    return;
  }
  if (/^restart$/i.test(text)) {
    input.value = "";
    restart.showModal();
    return;
  }
  void dispatch(request("submit", text));
});
$("#invite-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const invite = inviteCode.value;
  inviteCode.value = "";
  inviteDialog.close();
  void dispatch({ action: "start", invite });
});
$("#help").addEventListener("click", () => help.showModal());
playAgain.addEventListener("click", () => {
  if (game) void dispatch(request("restart"));
});
$("#confirm-restart").addEventListener("click", () => {
  restart.close();
  if (game) void dispatch(request("restart"));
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
document.querySelectorAll<HTMLButtonElement>("dialog .close").forEach((button) =>
  button.addEventListener("click", () => {
    button.closest("dialog")?.close();
    input.focus();
  }),
);
void dispatch({ action: "start" });
