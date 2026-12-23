import type { Diagnose } from "./ai/diagnostic.ts";
import { finished, play, scene, type Adventure, type GameMaster, type GameState } from "../../engine/classic/index.ts";
import { TurnError } from "../shared/failure.ts";
import { SESSION_TTL_MS, type Store } from "../storage/index.ts";
import {
  advance,
  definition,
  fresh,
  restart,
  save,
  rewind,
  same,
  view,
  type Command,
  type Run,
  type Session,
  type Turn,
} from "./playthrough.ts";
import type { CatalogView, GameView } from "./protocol.ts";

export type { Session } from "./playthrough.ts";

const uuid = () => crypto.randomUUID();
const idPattern = /^[a-zA-Z0-9_-]{1,80}$/;

interface Settings {
  adventures: Adventure[];
  store: Store<Session>;
  now?: () => number;
  origin: string;
  mode: "local" | "live";
  provider?: CatalogView["provider"];
  cookieSuffix?: "_tools" | "_openai";
  localAssistant?: boolean;
  invitation?: string;
  publicGuests?: { newGuest?: () => Promise<boolean>; reserve: () => Promise<boolean> };
  master: (reserve: () => Promise<void>, history: Turn[], diagnose: Diagnose) => GameMaster;
  maxCalls?: number;
  guestCallLimit?: number;
}

class Failure extends Error {
  status: number;
  readonly reference?: string;
  readonly category?: string;
  constructor(status: number, message: string, reference?: string, category?: string) {
    super(message);
    this.status = status;
    this.reference = reference;
    this.category = category;
  }
}

const conflict = () => new Failure(409, "This game has changed. Refresh to see the latest turn.");
const busy = () => new Failure(503, "The game is busy. Please retry this turn.");

function name(value: unknown) {
  if (value === undefined || value === "") return;
  if (typeof value !== "string" || value.length > 32 || /[\u0000-\u001f\u007f\p{Cs}]/u.test(value))
    throw new Failure(400, "Choose a name of up to 32 characters.");
  return value.trim() || undefined;
}

function parseCommand(value: Record<string, unknown>): Command {
  const { action, runId, revision, requestId } = value;
  const text = typeof value.text === "string" ? value.text.trim() : "";
  if (
    (action !== "submit" &&
      action !== "restart" &&
      action !== "refresh" &&
      action !== "undo" &&
      action !== "save" &&
      action !== "restoreStart" &&
      action !== "restore") ||
    typeof runId !== "string" ||
    !idPattern.test(runId) ||
    typeof requestId !== "string" ||
    !idPattern.test(requestId) ||
    typeof revision !== "number" ||
    !Number.isSafeInteger(revision) ||
    revision < 0 ||
    text.length > 500 ||
    /[\u0000\p{Cs}]/u.test(text) ||
    (action === "submit" && !text)
  ) {
    throw new Failure(400, "Send one command of up to 500 characters.");
  }
  const saveName = typeof value.saveName === "string" ? value.saveName.trim() : "";
  if (
    ((action === "save" || action === "restore" || "saveName" in value) &&
      ((action !== "save" && action !== "restore") || !saveName || saveName.length > 32 ||
        /[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/u.test(saveName))) ||
    ("overwrite" in value && (action !== "save" || typeof value.overwrite !== "boolean"))
  ) throw new Failure(400, "Choose a save name of 1 to 32 characters.");
  return {
    action,
    saveName: saveName || undefined,
    overwrite: value.overwrite === true || undefined,
    runId,
    revision,
    requestId,
    text,
    playerName: action === "restart" ? name(value.playerName) : undefined,
  };
}

function active(session: Session | null) {
  if (!session) throw new Failure(401, "Session expired. Reload to start again.");
  return session;
}

function findGame(session: Session, command: Command) {
  const run = session.runs.find(
    (r) =>
      r.runId === command.runId ||
      (command.action === "restart" && r.receipts.some(({ command: old }) => same(old, command))),
  );
  if (!run) throw conflict();
  return run;
}

async function submit(settings: Settings, key: string, command: Command) {
  const { store, adventures, now = Date.now } = settings;
  const lease = uuid();
  const started = Date.now();
  // The browser sends a random UUID. Never log arbitrary caller-supplied text.
  const reference = /^[a-f0-9]{8}-[a-f0-9-]{27}$/.test(command.requestId)
    ? command.requestId.slice(0, 8)
    : uuid().slice(0, 8);
  const attemptId = uuid();
  const log = (details: object) =>
    console.info(JSON.stringify({ reference, attemptId, elapsedMs: Date.now() - started, ...details }));
  const diagnostic = (phase: string, category: string, recovered = false) =>
    log({ phase, category, recovered });

  type Ready = ReturnType<typeof view>;
  type Reserved =
    { ready: Ready } | { state: GameState; history: Turn[]; player: string; adventure: Adventure };
  const reservation = await store.update<Reserved>(key, (value) => {
    const guest = active(value);
    const run = findGame(guest, command);
    const adventure = adventures.find((a) => a.id === run.storyId);
    if (!adventure || run.definition !== definition(adventure))
      throw new Failure(410, "This adventure has changed. Reload to start a fresh run.");
    guest.touched = now();
    const send = (next: Run, ready = view(adventure, next)) => {
      guest.runs[guest.runs.indexOf(run)] = next;
      return { value: guest, result: { ready } };
    };
    if (command.action === "refresh") return send(run);
    const receipt = run.receipts.find((r) => r.command.requestId === command.requestId);
    if (receipt) {
      if (!same(receipt.command, command)) throw conflict();
      diagnostic("receipt", "recovered", true);
      return send(run, view(adventure, run, receipt));
    }
    if (run.runId !== command.runId || command.revision !== run.revision) throw conflict();
    if (command.action === "restart") return send(restart(adventure, run, command));
    if (command.action === "save") {
      if (run.pending && run.pending.expires > now()) throw busy();
      const next = save(adventure, run, command);
      if (!next) throw new Failure(400, "Use a free slot or confirm which save to replace.");
      return send(next);
    }
    if (command.action === "undo" || command.action === "restore" || command.action === "restoreStart") {
      const next = rewind(adventure, run, command);
      if (!next) throw new Failure(400, command.saveName ? "Save not found." : "No earlier move is available.");
      return send(next);
    }
    if (run.pending && run.pending.expires > now()) throw busy();
    if (finished(run.state)) return send(run);
    // A coding assistant may need several interactive exchanges for one turn.
    run.pending = { lease, expires: now() + (settings.localAssistant ? 16 * 60_000 : 35_000) };
    const history = run.history.slice(-3).map(({ input, reply, event }) => ({
      input, reply, ...(event?.drops && { drops: event.drops }),
    }));
    return { value: guest, result: { state: run.state, history, player: run.playerName, adventure } };
  });
  if ("ready" in reservation) return reservation.ready;
  const { adventure, player } = reservation;

  function pending(guest: Session | null) {
    const run = findGame(active(guest), command);
    if (run.pending?.lease !== lease || run.pending.expires <= now() || run.revision !== command.revision)
      throw conflict();
    return run;
  }

  let pause: string | undefined;
  const unavailable = (scope: "session" | "server") => {
    diagnostic("reservation", scope + "_call_limit");
    pause = scope === "session" ? "This session reached its model call limit." : "The server reached its model call limit.";
    return new Failure(429, pause + " Live play is paused.");
  };
  const reserve = async () => {
    try {
      if (settings.publicGuests) {
        // A rewind or restart may have cancelled the turn between tool calls.
        // Check the lease before drawing on the shared public budget.
        await store.update(key, session => {
          pending(session);
          return { value: session, result: null };
        });
        if (await settings.publicGuests.reserve() !== true) throw unavailable("server");
        return;
      }
      const cap = settings.maxCalls ?? 0;
      if (cap <= 0) throw unavailable("server");
      await store.update(key, (session) => {
        pending(session);
        if (!session) throw conflict();
        if (session.calls >= (settings.guestCallLimit ?? 100)) throw unavailable("session");
        return { value: { ...session, calls: session.calls + 1 }, result: null };
      });
      if (!(await store.reserveCall(cap))) {
        // Only unwind a definitive rejection. An uncertain reservation
        // stays charged, just like a network call without a receipt.
        await store.update(key, session => {
          pending(session);
          const guest = active(session);
          return { value: { ...guest, calls: guest.calls - 1 }, result: null };
        });
        throw unavailable("server");
      }
    } catch (error) {
      if (error instanceof Failure) throw error;
      diagnostic("reservation", "storage");
      throw new Failure(
        503,
        "The game store is unavailable. Nothing changed. Try again.",
        reference,
        "storage",
      );
    }
  };

  let phase: "interpretation" | "commit" = "interpretation";
  try {
    const gm = settings.master(reserve, reservation.history, log);
    const turn = await play(adventure, reservation.state, command.text, {
      ...gm,
      converse:
        gm.converse &&
        ((input, perform) =>
          gm.converse!({ ...input, briefing: { ...input.briefing, playerName: player } }, perform)),
      narrate:
        gm.narrate &&
        ((input) => gm.narrate!({ ...input, briefing: { ...input.briefing, playerName: player } })),
      onFallback: () => {
        diagnostic("narration", "fallback");
        gm.onFallback?.();
      },
    });
    phase = "commit";
    return await store.update(key, (value) => {
      const guest = active(value);
      const run = pending(guest);
      const next = advance(adventure, run, command, turn, pause);
      guest.runs[guest.runs.indexOf(run)] = next;
      guest.touched = now();
      return { value: guest, result: view(adventure, next) };
    });
  } catch (error) {
    try {
      await store.update(key, (value) => {
        const run = value?.runs.find((r) => r.pending?.lease === lease);
        if (run) delete run.pending;
        return { value, result: null };
      });
    } catch {
      diagnostic("cleanup", "storage");
      throw new Failure(
        503,
        "We couldn't confirm your move. Retry to check the result.",
        reference,
        "uncertain_commit",
      );
    }
    if (error instanceof Failure) throw error;
    const category =
      phase === "commit"
        ? "uncertain_commit"
        : error instanceof TurnError
          ? error.category
          : error instanceof Error && error.name === "InvalidProposal"
            ? "invalid_reply"
            : "gateway";
    diagnostic(
      phase,
      error instanceof Error && error.name === "InvalidProposal" ? "invalid_proposal" : category,
    );
    const messages: Record<string, string> = {
      model_timeout: "The Game Master took too long. Nothing changed. Try again.",
      provider_refusal: "The Game Master could not respond. Nothing changed. Try again.",
      reply_truncated: "The Game Master's reply was cut short. Nothing changed. Try again.",
      invalid_reply: "The Game Master's reply could not be understood. Nothing changed. Try again.",
      gateway: "The Game Master is unavailable. Nothing changed. Try again.",
      uncertain_commit: "We couldn't confirm your move. Retry to check the result.",
    };
    throw new Failure(503, messages[category], reference, category);
  }
}

export function gameHandler(settings: Settings) {
  const { adventures, now = Date.now } = settings;
  if (settings.publicGuests && (
    settings.mode !== "live" || !settings.origin.startsWith("https:") ||
    new URL(settings.origin).origin !== settings.origin || typeof settings.publicGuests.reserve !== "function"
  )) throw new Error("Public guest play requires HTTPS and a call budget.");
  const sessionCookie = settings.publicGuests
    ? "__Host-classic_guest"
    : "adventure_guest_" + settings.mode + (settings.cookieSuffix ?? "");
  // A trusted desktop protocol or a local preview can run without an invitation.
  const local = settings.origin === "adventure://game" || /^http:\/\/127\.0\.0\.1:\d+$/.test(settings.origin);
  if (settings.localAssistant && !local) throw new Error("Assistant play requires loopback or the desktop protocol.");
  return async (request: Request): Promise<Response> => {
    const started = Date.now();
    const headers = new Headers({ "Cache-Control": "no-store" });
    try {
      if (request.method !== "POST") throw new Failure(405, "Use POST.");
      if (request.headers.get("origin") !== settings.origin) throw new Failure(403, "Origin denied.");
      if (
        request.headers.get("content-type")?.split(";")[0] !== "application/json" ||
        Number(request.headers.get("content-length")) > 4096
      )
        throw new Failure(400, "Invalid request.");
      const reader = request.body?.getReader();
      if (!reader) throw new Failure(400, "Invalid request.");
      const buffer = new Uint8Array(4096);
      let length = 0;
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        if (length + value.length > buffer.length) {
          await reader.cancel();
          throw new Failure(413, "Request too large.");
        }
        buffer.set(value, length);
        length += value.length;
      }
      const raw = new TextDecoder().decode(buffer.subarray(0, length));
      const body = JSON.parse(raw) as Record<string, unknown>;
      if (!body || typeof body !== "object") throw new Failure(400, "Invalid request.");
      const cookie = request.headers
        .get("cookie")
        ?.split(";")
        .map((part) => part.trim())
        .find((part) => part.startsWith(sessionCookie + "="))
        ?.split("=")[1];
      if (cookie && !/^[\da-f-]{36}$/.test(cookie)) throw new Failure(401, "Invalid session.");
      let key = cookie;
      let result: Omit<GameView, "mode"> | Omit<CatalogView, "mode">;
      if (body.action === "start" || body.action === "catalog") {
        const open = (guest: Session) => {
          guest.touched = now();
          if (body.action === "catalog") {
            const stories = adventures.map((a) => {
              const previous = guest.runs.find((r) => r.storyId === a.id);
              const run = previous?.definition === definition(a) ? previous : undefined;
              const saved = run && {
                runId: run.runId,
                playerName: run.playerName,
                revision: run.revision,
                location: scene(a, run.state).location,
                won: run.state.won,
                ...(run.state.lost && { lost: true }),
                ...(run.state.quit && { quit: true }),
              };
              return {
                id: a.id,
                title: a.title,
                theme: a.theme,
                mode: a.mode,
                premise: a.menuDescription ?? a.premise,
                difficulty: a.difficulty,
                duration: a.duration,
                updated: previous && !run,
                saved,
              };
            });
            return { stories, provider: settings.provider };
          }
          const adventure = adventures.find((a) => a.id === (body.storyId ?? adventures[0].id));
          if (!adventure) throw new Failure(404, "Adventure unavailable.");
          const version = definition(adventure);
          // Replace an obsolete private save only when opening that title.
          guest.runs = guest.runs.filter((r) => r.storyId !== adventure.id || r.definition === version);
          let run = guest.runs.find((r) => r.storyId === adventure.id);
          if (!run) {
            run = fresh(adventure, name(body.playerName) ?? "Traveler");
            guest.runs.push(run);
          }
          return view(adventure, run);
        };
        const existing = key
          ? await settings.store.update(key, (value) => ({
              value,
              result: value ? open(value) : null,
            }))
          : null;
        if (existing) result = existing;
        else {
          if (
            settings.mode === "live" &&
            !local &&
            !settings.publicGuests &&
            (!settings.invitation || body.invite !== settings.invitation)
          )
            throw new Failure(401, "A private tester invitation is required.");
          if (settings.publicGuests?.newGuest && !await settings.publicGuests.newGuest()) throw busy();
          key = uuid();
          const guest = { runs: [], calls: 0, touched: now() };
          result = open(guest);
          await settings.store.update(key, () => ({ value: guest, result: null }));
        }
      } else {
        if (!key) throw new Failure(401, "Session expired. Reload to start again.");
        result = await submit(settings, key, parseCommand(body));
      }
      headers.set(
        "Set-Cookie",
        sessionCookie +
          "=" +
          key +
          "; HttpOnly; SameSite=Strict; Path=/; Max-Age=" +
          SESSION_TTL_MS / 1000 +
          (settings.origin.startsWith("https:") ? "; Secure" : ""),
      );
      return Response.json({ ...result, mode: settings.mode } satisfies GameView | CatalogView, { headers });
    } catch (error) {
      if (!(error instanceof Failure) && !(error instanceof SyntaxError)) {
        const reference = uuid().slice(0, 8);
        console.info(
          JSON.stringify({
            reference,
            phase: "storage",
            elapsedMs: Date.now() - started,
            category: "storage",
            recovered: false,
          }),
        );
        return Response.json(
          {
            error: "We couldn't confirm your move. Retry to check the result.",
            reference,
            category: "storage",
          },
          { status: 503, headers },
        );
      }
      const failure =
        error instanceof Failure
          ? error
          : error instanceof SyntaxError
            ? new Failure(400, "Invalid request.")
            : busy();
      return Response.json(
        {
          error: failure.message,
          ...(failure.reference ? { reference: failure.reference, category: failure.category } : {}),
        },
        { status: failure.status, headers },
      );
    }
  };
}
