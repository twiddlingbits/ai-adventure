// A deterministic substitute for the GM transport. No keys or network calls.
export function testGM(engine) {
  let round = 0;
  return async () => {
    const message = text => ({
      type: "message", role: "assistant", content: [{ type: "output_text", text }],
    });
    let output;
    if (engine === "thinking") {
      output = message(JSON.stringify({
        reply: "The river glints.", edits: [], outcome: "playing", scene: null,
      }));
    } else if (round++ === 0) {
      output = {
        type: "function_call", name: "attempt_action", call_id: "1",
        arguments: JSON.stringify({ verb: "take", targetId: "kite" }),
      };
    } else output = message("You have the kite.");
    return Response.json({ status: "completed", output: [output] });
  };
}
