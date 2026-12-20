// Adapt just the historical bee fixtures. Keep deliberate mistakes, including
// the old requirement with an extra level of nesting, at their original sites.
export function updateConditions(entry) {
  if (!entry || typeof entry !== "object") return;
  const names = { smoker: "lit", swarm: "calm", gate: "open" };
  if ("switched" in entry) {
    entry[entry.switched + "." + names[entry.switched]] = !entry.not;
    delete entry.switched;
    delete entry.not;
  }
  if ("held" in entry) {
    entry.carrying = entry.held;
    delete entry.held;
  }
  if ("to" in entry && "if" in entry) {
    entry.visibleIf = entry.if;
    delete entry.if;
  }
  if ("switch" in entry) {
    entry.properties = { [names[entry.id]]: entry.switch };
    delete entry.switch;
  }
  if (entry.effect?.type === "switch") {
    entry.effect.type = "set";
    entry.effect.property = names[entry.target];
  }
  if ("inside" in entry && "container" in entry) {
    entry.item = entry.inside;
    entry.inside = entry.container;
    delete entry.container;
  }
  if ("not" in entry) {
    const key = ["carrying", "known", "near", "inside", "complete", "partial", "lost", "stored"].find(k => k in entry);
    if (entry.not && key) {
      entry["not" + key[0].toUpperCase() + key.slice(1)] = entry[key];
      delete entry[key];
    }
    delete entry.not;
  }
  if ("otherwise" in entry || "otherwize" in entry) entry.if = [entry.if];
  Object.values(entry).forEach(updateConditions);
}
