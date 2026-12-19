// One server-only recorded case for developer browser checks. The player text
// selects the next step of this case; it is not an English interpreter.
export const rehearsalCase = {
  turns: [{
    text: 'take token',
    replies: [
      { call: { name: 'attempt_action', arguments: { verb: 'take', target: 'token' } } },
      { text: 'You pick up the brass token.' },
    ],
  }],
};

export function rehearsalMaster(recordedMaster, reserve, history) {
  const turns = rehearsalCase.turns;
  const matches = history.length < turns.length &&
    history.every((entry, index) => entry.input === turns[index].text);
  const next = matches ? turns[history.length] : undefined;
  return {
    async converse(input, perform) {
      if (!next || input.text !== next.text) {
        return 'This offline developer rehearsal only supports its recorded case. Start again to replay it. Wording was not checked.';
      }
      const master = recordedMaster(next.replies, { reserve, history });
      return master.converse(input, perform);
    },
  };
}
