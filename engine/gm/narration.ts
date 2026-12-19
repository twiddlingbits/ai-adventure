import type { GameMaster, NarrationInput } from './contract.ts';

// The engine prints the confirmed result. The narrator can add a reaction, never a state change.
export async function narrate(gm: GameMaster, input: NarrationInput): Promise<string> {
  const { consequence, outcome, conversational, banter } = input;
  if (!gm.narrate) return consequence;
  try {
    const reply = await gm.narrate(input);
    if (!reply || typeof reply !== 'object' || !('outcome' in reply) || reply.outcome !== outcome ||
        !('line' in reply) || typeof reply.line !== 'string') return consequence;
    const line = reply.line.trim();
    if (!line || line.length > 180 || /[\r\n]/.test(line)) return consequence;
    if (outcome === 'no_action' && conversational) {
      if (banter && 'spoken' in reply && reply.spoken === true) return `${banter.prefix}, “${line}”`;
      return line;
    }
    return `${consequence} ${line}`;
  } catch {
    return consequence;
  }
}
