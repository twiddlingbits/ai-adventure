// Translate only retired fields. Keep the original object or list for each condition.
export function updateConditions(entry) {
  if (!entry || typeof entry !== "object") return;
  // Use the same targets as the current smoke recording and the padded scenery test.
  for (const key of ["id", "target", "container", "known"]) {
    if (entry[key] === "hive") entry[key] = "straw-hive";
    if (entry[key] === "box") entry[key] = "painted-hive";
  }
  if (entry.id === "house" || entry.id === "house-box") entry.id = "put";
  const names = { smoker: "lit", swarm: "calm", gate: "open" };
  // Flip each archived prerequisite before translating the old "not"
  // spelling. Preserve misspelled fields for the diagnostic tests.
  for (const key of ["requires", "take"]) if (Array.isArray(entry[key])) {
    const blockers = entry[key].flatMap(({ if: condition, otherwise, ...rest }) =>
      [condition].flat().map(test => {
        test.not = !test.not;
        return { if: Array.isArray(condition) ? [test] : test, ...rest, text: otherwise };
      }));
    if (key === "take") entry.take = { blockers };
    else {
      entry.blockers = blockers;
      delete entry.requires;
    }
  }
  if (entry.remote) {
    (entry.blockers ??= []).unshift({ if: { notReachable: entry.target }, text: entry.remote });
    delete entry.remote;
  }
  if ("near" in entry) {
    entry.reachable = entry.near;
    delete entry.near;
  }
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
    const key = ["carrying", "known", "reachable", "inside", "complete", "partial", "lost", "stored"].find(k => k in entry);
    if (entry.not && key) {
      entry["not" + key[0].toUpperCase() + key.slice(1)] = entry[key];
      delete entry[key];
    }
    delete entry.not;
  }
  // Preserve a misspelled counter as a misspelled property in the translated fixture.
  for (const key of ["complete", "notComplete"]) {
    if (Object.keys(entry).length !== 1 || !Object.hasOwn(entry, key)) continue;
    const name = entry[key] === "knocks" ? "knockCount" : entry[key];
    entry["straw-hive." + name] = key === "complete" ? { ">=": "threshold" } : { "<": "threshold" };
    delete entry[key];
  }
  Object.values(entry).forEach(updateConditions);
}
