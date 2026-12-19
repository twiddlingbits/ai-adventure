import {
  initialState,
  play,
  scene,
  type Adventure,
  type GameMaster,
  type GameState,
} from "../engine/index.ts";
import { TurnError } from "./failure.ts";
import type { Store } from "./storage/index.ts";
import type { GameRequest, GameView } from "../contracts/game.ts";

const uuid = () => crypto.randomUUID();
const idPattern = /^[a-zA-Z0-9_-]{1,80}$/;

type Command = Required<Exclude<GameRequest, { action: "start" }>>;

interface Turn {
  input: string;
  reply: string;
}

interface Receipt {
  command: Command;
  scene: ReturnType<typeof scene>;
}

export interface Session {
  definition: string;
  runId: string;
  state: GameState;
  transcript: Turn[];
  receipts: Receipt[];
  restart?: Command;
  pending?: { lease: string; expires: number };
  calls: number;
}

interface Settings {
  adventure: Adventure;
  store: Store<Session>;
  now?: () => number;
  origin: string;
  mode: "local" | "live";
  invitation?: string;
  master: (reserve: () => Promise<void>, history: Turn[]) => GameMaster;
  maxCalls?: number;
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
const unavailable = () => new Failure(429, "The model call limit has been reached. Live play is paused.");

function parseCommand(value: Record<string, unknown>): Command {
  const { action, runId, revision, requestId } = value;
  const text = typeof value.text === "string" ? value.text.trim() : "";
  if (
    (action !== "submit" && action !== "restart" && action !== "refresh") ||
    typeof runId !== "string" ||
    !idPattern.test(runId) ||
    typeof requestId !== "string" ||
    !idPattern.test(requestId) ||
    typeof revision !== "number" ||
    !Number.isSafeInteger(revision) ||
    revision < 0 ||
    (action === "submit" && (!text || text.length > 500))
  ) {
    throw new Failure(400, "Send one command of up to 500 characters.");
  }
  return { action, runId, revision, requestId, text };
}

function definition(adventure: Adventure) {
  return JSON.stringify([adventure.id, adventure.formatVersion, adventure.contentVersion]);
}

function checkVersion(session: Session, adventure: Adventure) {
  if (session.definition !== definition(adventure)) {
    throw new Failure(410, "This test adventure has changed. Reload to start a fresh run.");
  }
}

function fresh(adventure: Adventure): Session {
  return {
    definition: definition(adventure),
    runId: uuid(),
    state: initialState(adventure),
    transcript: [],
    receipts: [],
    calls: 0,
  };
}

function view(adventure: Adventure, session: Session, revision = session.transcript.length) {
  const opening = scene(adventure, initialState(adventure));
  return {
    runId: session.runId,
    revision,
    title: adventure.title,
    opening: opening.description,
    scene: revision ? session.receipts[revision - 1].scene : opening,
    transcript: session.transcript.slice(0, revision),
  };
}

function same(a: Command, b: Command) {
  return (
    a.runId === b.runId &&
    a.revision === b.revision &&
    a.requestId === b.requestId &&
    a.text === b.text &&
    a.action === b.action
  );
}

async function submit(settings: Settings, key: string, command: Command) {
  const { store, adventure, now = Date.now } = settings;
  const lease = uuid();
  const started = Date.now();
  // The browser sends a random UUID. Never log arbitrary caller-supplied text.
  const reference = /^[a-f0-9]{8}-[a-f0-9-]{27}$/.test(command.requestId)
    ? command.requestId.slice(0, 8)
    : uuid().slice(0, 8);
  const diagnostic = (phase: string, category: string, recovered = false) =>
    console.info(JSON.stringify({ reference, phase, elapsedMs: Date.now() - started, category, recovered }));
  type Reserved = { ready: ReturnType<typeof view> } | { state: GameState; history: Turn[] };

  // Hold a DB lock only for the reservation and commit, never during inference.
  const reservation = await store.update<Reserved>(key, (current) => {
    if (!current) throw new Failure(401, "Start a new session to continue.");
    checkVersion(current, adventure);
    const send = (value: Session, revision?: number) => ({
      value,
      result: { ready: view(adventure, value, revision) },
    });
    if (current.restart && same(current.restart, command)) return send(current, 0);
    if (command.runId !== current.runId) throw conflict();
    if (command.action === "refresh") return send(current);
    const index = current.receipts.findIndex((r) => r.command.requestId === command.requestId);
    if (index >= 0) {
      if (!same(current.receipts[index].command, command)) throw conflict();
      diagnostic("receipt", "recovered", true);
      return send(current, index + 1);
    }
    if (current.transcript.length !== command.revision) throw conflict();
    if (command.action === "restart")
      return send({ ...fresh(adventure), restart: command, calls: current.calls });
    if (current.pending && current.pending.expires > now()) throw busy();
    if (current.state.won) return send(current);
    if (current.transcript.length >= 80) throw new Failure(429, "Restart to begin a fresh playthrough.");
    return {
      value: { ...current, pending: { lease, expires: now() + 35_000 } },
      result: { state: current.state, history: current.transcript.slice(-3) },
    };
  });
  if ("ready" in reservation) return reservation.ready;

  const reserve = async () => {
    const cap = settings.maxCalls ?? 0;
    if (cap <= 0) throw unavailable();
    try {
      await store.update(key, (session) => {
        if (session?.pending?.lease !== lease || session.pending.expires <= now()) throw conflict();
        if (session.calls >= 100) throw unavailable();
        return { value: { ...session, calls: session.calls + 1 }, result: null };
      });
      if (!(await store.reserveCall(cap))) throw unavailable();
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
    const gm = settings.master(reserve, reservation.history);
    const turn = await play(adventure, reservation.state, command.text, {
      ...gm,
      onFallback: () => {
        diagnostic("narration", "fallback");
        gm.onFallback?.();
      },
    });
    phase = "commit";
    return await store.update(key, (current) => {
      if (current?.pending?.lease !== lease || current.pending.expires <= now()) throw conflict();
      const next: Session = {
        ...current,
        state: turn.state,
        pending: undefined,
        transcript: [...current.transcript, { input: command.text, reply: turn.reply }],
        receipts: [...current.receipts, { command, scene: scene(adventure, turn.state) }],
      };
      return { value: next, result: view(adventure, next) };
    });
  } catch (error) {
    // An uncertain commit may already have succeeded. Never replace its receipt.
    try {
      await store.update(key, (current) => ({
        value: current?.pending?.lease === lease ? { ...current, pending: undefined } : current,
        result: null,
      }));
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
  const { adventure } = settings;
  const sessionCookie = "adventure_" + settings.mode;
  // Only the local development server binds to IPv4 loopback. Hosted origins use HTTPS.
  const loopback = /^http:\/\/127\.0\.0\.1:\d+$/.test(settings.origin);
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
      let result;
      if (body.action === "start") {
        const existing =
          cookie && (await settings.store.update(cookie, (current) => ({ value: current, result: current })));
        if (existing) {
          checkVersion(existing, adventure);
          result = view(adventure, existing);
        } else {
          if (
            settings.mode === "live" &&
            !loopback &&
            (!settings.invitation || body.invite !== settings.invitation)
          ) {
            throw new Failure(401, "A private tester invitation is required.");
          }
          const key = uuid();
          const session = fresh(adventure);
          await settings.store.update(key, () => ({ value: session, result: null }));
          headers.set(
            "Set-Cookie",
            sessionCookie +
              "=" +
              key +
              "; HttpOnly; SameSite=Strict; Path=/; Max-Age=5400" +
              (settings.origin.startsWith("https:") ? "; Secure" : ""),
          );
          result = view(adventure, session);
        }
      } else {
        if (!cookie) throw new Failure(401, "Session expired. Reload to start again.");
        result = await submit(settings, cookie, parseCommand(body));
      }
      return Response.json({ ...result, mode: settings.mode } satisfies GameView, { headers });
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
      if (failure.status === 410) {
        headers.set(
          "Set-Cookie",
          sessionCookie +
            "=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0" +
            (settings.origin.startsWith("https:") ? "; Secure" : ""),
        );
      }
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
