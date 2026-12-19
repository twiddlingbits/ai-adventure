import type { GameMaster, NarrationInput } from './contract.ts';

// One resolved turn, whether or not the Game Master can tell its story.
export async function narrate(gm: GameMaster, input: NarrationInput): Promise<string> {
  const { consequence, outcome, conversational, banter, literal } = input;
  if (!gm.narrate) return consequence;
  const fallback = () => {
    gm.onFallback?.();
    return consequence;
  };
  const whole = gm.presentation === 'world' || gm.presentation === 'guided';
  let reply: unknown;
  try {
    reply = await gm.narrate(input);
  } catch {
    return fallback();
  }
  if (
    !reply ||
    typeof reply !== 'object' ||
    Array.isArray(reply) ||
    !('outcome' in reply) ||
    reply.outcome !== outcome ||
    !('line' in reply) ||
    typeof reply.line !== 'string' ||
    ('spoken' in reply && typeof reply.spoken !== 'boolean') ||
    Object.keys(reply).some((key) => !['outcome', 'line', 'spoken'].includes(key))
  )
    return fallback();

  const line = reply.line.trim();
  if (line.length > (whole ? 900 : 180) || /[\r\n]/.test(line)) return fallback();
  if (whole) {
    if (
      !line ||
      (literal && !line.includes(literal)) ||
      input.steps?.some((step) => step.literal && !line.includes(step.literal))
    )
      return fallback();
    return line;
  }
  if (!line) return consequence;
  if (outcome === 'no_action' && conversational) {
    if (banter && 'spoken' in reply && reply.spoken === true) return `${banter.prefix}, “${line}”`;
    return line;
  }
  return `${consequence} ${line}`;
}
