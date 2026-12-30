// A deterministic substitute for the GM transport. No keys or network calls.
export async function testGM(raw) {
  const { phase } = JSON.parse(JSON.parse(raw).input[2].content);
  const result = phase === "start" ? {
    reply: "The last ferry pulls away just as you reach the end of the pier.", edits: [], outcome: "playing",
    scene: { location: "Pier", description: "Kit pins a letter to the planks with his shoe.",
      objective: "Catch the last ferry.", exits: [], inventory: [], optionalObjectives: [] },
  } : {
    reply: "The river glints.", edits: [], outcome: "playing", scene: null,
  };
  return Response.json({ status: "completed", output: [{
    type: "message", role: "assistant", content: [{ type: "output_text", text: JSON.stringify(result) }],
  }] });
}
