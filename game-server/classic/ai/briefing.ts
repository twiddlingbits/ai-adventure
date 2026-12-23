import type { Briefing, GameMaster, InterpretationInput, NarrationInput } from "../../../engine/classic/index.ts";

type Exchange = { input: string; reply: string };

export const promptCharacterLimit = 9_000;

export class PromptBudgetError extends Error {
  readonly characters: number;
  constructor(characters: number) {
    super("Required briefing exceeds the model budget.");
    this.name = "PromptBudgetError";
    this.characters = characters;
  }
}

// Project the observable scene separately from interpretation's action vocabulary.
// No author-only rules, undiscovered clues or state snapshot go on the wire.
function present(b: Briefing) {
  const { location, inventory, description, exits, objective, score, maxScore, rank, quit } = b.scene;
  return {
    mode: b.mode,
    ...(b.dark && { dark: true }),
    playerName: b.playerName,
    worldPremise: b.premise,
    voice: b.voice,
    gameMasterName: b.gameMasterName,
    locationVisitCount: b.visit,
    currentLocationFacts: [`Location: ${location}.`, description].filter(Boolean).join(" "),
    carrying: inventory.join(", ") || "nothing",
    exits,
    objective,
    ...(score !== undefined && { score, maxScore, rank }),
    ...(quit && { quit }),
    ...(b.scene.optionalObjectives && { optionalObjectives: b.scene.optionalObjectives }),
    knownClues: b.knownClues,
  };
}

export function interpretationBriefing(b: Briefing) {
  return {
    ...present(b),
    objects: b.objects,
    storyActions: b.actions.map(({ available, parameters, ...action }) => ({
      ...action,
      // The common target enum also includes inventory. Show the exact remote
      // call so an offered item doesn't stand in for its absent recipient.
      ...(!action.targetId && !action.targetless && !b.freeRefusals?.[action.verb] && {
        meaning: `No target here. For an attempt call ${JSON.stringify({ verb: action.verb })} only.`,
      }),
      ...(parameters && { parameterNames: Object.keys(parameters) }),
      preconditionsMet: available,
    })),
    routes: b.routes.map(({ blocked, ...route }) => ({ ...route, blockedReason: blocked })),
    focusObjectId: b.focus,
    pendingChoices: b.pending.map(({ target, ...choice }) => ({ ...choice, targetId: target })),
  };
}

export function callableBriefing(briefing: Briefing, abbreviated = false) {
  const facts = interpretationBriefing(briefing);
  if (abbreviated) {
    const held = new Set(facts.objects.filter(o => o.held).map(o => o.id));
    return {
      ...facts,
      inventoryComplete: false,
      carrying: "Use inspect inventory for the full list.",
      objects: facts.objects.filter(o => !o.held && !(o.inside && held.has(o.inside))),
    };
  }
  return { ...facts, inventoryComplete: true, remoteRefusalsWithoutCall: briefing.freeRefusals };
}

export function callableOpening({ briefing, text }: InterpretationInput, history: Exchange[]) {
  const opening = { briefing: callableBriefing(briefing), text };
  // Trim history first. If the mandatory scene still exceeds the limit,
  // abbreviate carried items because inspect can return the complete pack.
  const abbreviated =
    JSON.stringify({ recent: [], ...opening }).length > promptCharacterLimit &&
    briefing.objects.some((object) => object.held);
  return serializePrompt(
    abbreviated ? { briefing: callableBriefing(briefing, true), text } : opening,
    history,
  );
}

export function narrationBriefing(input: NarrationInput, style: GameMaster["presentation"]) {
  const { briefing, outcome, text, action, conversational, observations, literal, guidance } = input;
  const baseline = !style || style === "baseline";
  return {
    text,
    action,
    outcome,
    briefing: present(briefing),
    // Internal action availability can give away an undiscovered solution.
    // Send the confirmed observations, never the private reasoning behind them.
    observations,
    discovery: input.discovery,
    steps: input.steps,
    notices: input.notices,
    unattempted: input.unattempted,
    warningsShownAfterReply: input.warnings?.length ? input.warnings : undefined,
    changed: input.facts.changed,
    unchanged: input.facts.unchanged,
    literal,
    conversational,
    guidance: style === "guided" ? guidance : undefined,
    // Only the comparison mode adds a reaction to an already displayed line.
    consequence: baseline && !(conversational && outcome === "no_action") ? input.consequence : undefined,
  };
}

// Measure the wire representation, including escaping. A large prior response
// must never strand a session by preventing its next successful interpretation.
export function serializePrompt(current: object, history: Exchange[]) {
  const recent = history.slice(-3);
  for (;;) {
    const prompt = JSON.stringify({ recent, ...current });
    if (prompt.length <= promptCharacterLimit) return prompt;
    if (!recent.length) throw new PromptBudgetError(prompt.length);
    recent.shift();
  }
}
