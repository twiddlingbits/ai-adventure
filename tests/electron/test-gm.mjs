// A deterministic substitute for the GM transport. No keys or network calls.
export async function testGM(raw) {
  const { phase } = JSON.parse(JSON.parse(raw).input[2].content);
  const result = phase === "start" ? {
    reply: "A light shines across the river.", edits: [], outcome: "playing",
    scene: { location: "Landing", description: "A brass bell hangs above a fallen branch.",
      objective: "Cross the river.", exits: [], inventory: ["Sunflower seeds"], optionalObjectives: [] },
  } : {
    reply: "The river glints.", edits: [], outcome: "playing", scene: null,
  };
  return Response.json({ status: "completed", output: [{
    type: "message", role: "assistant", content: [{ type: "output_text", text: JSON.stringify(result) }],
  }] });
}
