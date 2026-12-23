// A browser demo uses a recorded case with a final text reply on each turn.
// Check all available recent outcomes so undo works regardless of player wording.
export function browserRehearsal({ turns }) {
  function index(history) {
    const recent = history.slice(-3);
    for (let i = 0; i <= turns.length; i++) {
      const expected = turns.slice(Math.max(0, i - 3), i);
      if (recent.length === expected.length &&
          recent.every((turn, j) => turn.reply === expected[j].replies.at(-1).text)) return i;
    }
    return -1;
  }

  return {
    next(history) {
      return turns[index(history)]?.text ?? null;
    },
    master(recordedMaster, history) {
      const next = turns[index(history)];
      if (next) return recordedMaster(next.replies, { history });
      return {
        async converse() {
          return "This rehearsal has left its recorded path. Start again to replay it. Wording was not checked.";
        },
      };
    },
  };
}
