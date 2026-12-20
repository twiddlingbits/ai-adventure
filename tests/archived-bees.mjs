// Adapt just the historical bee fixtures. Keep deliberate mistakes, including
// the old requirement with an extra level of nesting, at their original sites.
export function updateConditions(entry) {
  if (!entry || typeof entry !== "object") return;
  const names = { smoker: "lit", swarm: "calm", gate: "open" };
  if ("switched" in entry) {
    entry.is = entry.switched + "." + names[entry.switched];
    delete entry.switched;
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
  if ("otherwise" in entry || "otherwize" in entry) entry.if = [entry.if];
  Object.values(entry).forEach(updateConditions);
}
