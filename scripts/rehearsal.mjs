// Server-only recorded case. Player words never choose the next operation.
const step = (text, args, reply) => ({
  text,
  replies: [{call:{name:'attempt_action',arguments:args}}, {text:reply}],
  reply,
});
export const rehearsalCase = {turns:[
  step('Take the brass token', {verb:'take',targetId:'token'}, 'You pick up the brass token.'),
  step('Head out to the platform', {verb:'move',targetId:'east'}, 'You walk out onto the platform.'),
  step('Ring the bell', {verb:'ring',targetId:'bell'}, 'The bell gives a dry click. Beside it, the round brass slot is empty.'),
  step('Pay with the token', {verb:'insert-fare',targetId:'box',parameters: { item:'token' }}, 'The token drops into the box and the bell mechanism clicks free.'),
  step('Ring the bell twice', {verb:'ring',targetId:'bell',parameters:{count:2}}, 'The bell rings twice. The tram glides up to the platform and opens its doors.'),
  step('Board the tram', {verb:'board',targetId:'tram'}, 'You board the tram, and it carries you home.'),
]};

// The handler passes at most three recent exchanges. Check the entire available
// suffix of recorded outcomes, not the player's wording or just a turn count.
export function rehearsalIndex(history) {
  const turns = rehearsalCase.turns;
  const recent = history.slice(-3);
  for (let index=0; index<=turns.length; index++) {
    const expected = turns.slice(Math.max(0,index-3),index);
    if (recent.length === expected.length && recent.every((turn,i) => turn.reply === expected[i].reply)) return index;
  }
  return -1;
}
export function rehearsalNext(history) {
  const index = rehearsalIndex(history);
  return index < 0 ? null : rehearsalCase.turns[index]?.text ?? null;
}
export function rehearsalMaster(recordedMaster, history) {
  const index = rehearsalIndex(history);
  const next = rehearsalCase.turns[index];
  return {
    async converse(input, perform) {
      if (!next) return 'This rehearsal has left its recorded path. Start again to replay it. Wording was not checked.';
      return recordedMaster(next.replies, {history}).converse(input, perform);
    },
  };
}
