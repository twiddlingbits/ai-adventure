import type { Briefing, GameMaster, NarrationInput } from "../../engine/index.ts";

type Exchange = { input: string; reply: string };

// Project the observable scene separately from interpretation's action vocabulary.
// No author-only rules, undiscovered clues or state snapshot go on the wire.
function present(b: Briefing) {
  const { location, inventory, description, exits, objective } = b.scene;
  return {
    mode: b.mode,
    ...(b.dark && { dark: true }),
    playerName: b.playerName,
    worldPremise: b.premise,
    voice: b.voice,
    gameMasterName: b.gameMasterName,
    locationVisitCount: b.visit,
    locationDescription: [`Location: ${location}.`, b.posture, description].filter(Boolean).join(" "),
    carrying: inventory.join(", ") || "nothing",
    exits,
    objective,
    ...(b.scene.quest && { sideQuest: b.scene.quest }),
    knownClues: b.knownClues,
  };
}

export function interpretationBriefing(b: Briefing) {
  return {
    ...present(b),
    objects: b.objects,
    storyActions: b.actions.map(({ available, ...action }) => ({ ...action, preconditionsMet: available })),
    routes: b.routes.map(({ blocked, ...route }) => ({ ...route, blockedReason: blocked })),
    focusObjectId: b.focus,
    pendingChoices: b.pending,
  };
}

export function narrationBriefing(input: NarrationInput, style: GameMaster["presentation"]) {
  const { briefing, outcome, text, action, conversational, observations, literal, guidance, banter } = input;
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
    banterVoice: conversational ? banter?.voice : undefined,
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
    if (prompt.length <= 9000) return prompt;
    if (!recent.length) throw new Error("Required briefing exceeds the model budget.");
    recent.shift();
  }
}
