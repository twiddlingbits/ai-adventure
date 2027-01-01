// A deterministic substitute for model output in local contract tests.
// Never supplied to a real model or distributed with a generated adventure.
export const route = ["look in hamper","take spoon","signal the captain","strike bell","save letter","board"];

const pier = {location:"Pier", description:"A brass bell hangs above the planks. Kit pins a letter under his shoe.",
  objective:"Catch the last ferry.", optionalObjectives:[], exits:[], inventory:[]};

export async function callLanguageModel({input,signal}) {
  signal.throwIfAborted();
  const {phase, command, scene, notebook} = JSON.parse(input);
  const answer = (reply, scene = null, note, outcome = "playing") =>
    JSON.stringify({reply,scene,edits:note ? [{append:note}] : [],outcome});
  if (phase === "start") return answer(
    "The last ferry pulls away just as you reach the end of the pier.\n\nRING FOR SERVICE, says the sign. The bell’s hook is empty. Its rope dangles beside the exposed rim. An open picnic hamper sits on the bench.",pier);
  const action = command.trim().toLowerCase();
  if (action === "look in hamper") return answer("A wooden spoon lies on a wool scarf.");
  if (action === "take spoon" && !scene.inventory.length)
    return answer("You pick up the wooden spoon.", {...scene,inventory:["Wooden spoon"]},"Player has the spoon.");
  if (action === "examine wooden spoon" && scene.inventory.length) return answer("Stout enough to strike brass.");
  if (action === "signal the captain") return answer("How do you want to signal her?");
  if (action === "strike bell" && notebook.includes("has the spoon") && !scene.exits.length)
    return answer("The spoon strikes a clear note. The ferry returns. A letter slides toward a gap!",
      {...scene,description:"The gangplank is down. A letter teeters on the edge.",exits:["Gangplank"]},"Ferry returned.");
  if (action === "save letter" && scene.exits.length && !notebook.includes("Mail safe"))
    return answer("You catch the letter. Kit takes it with both hands.",
      {...scene,description:"Kit stands beside the gangplank, all his letters safe."},"Mail safe.");
  if (['board','go via "gangplank"'].includes(action) && scene.exits.length)
    return answer(notebook.includes("Mail safe") ? "You board. Kit counts the letters twice and grins."
      : "As you board, a letter slips through the planks. Kit watches the ink run.",
      {...scene,location:"Ferry",description:"The pier recedes.",objective:"You caught the last ferry.",exits:[]},
      undefined,"won");
  return answer("This offline rehearsal recognizes " + route.join(", ") + ".");
}
