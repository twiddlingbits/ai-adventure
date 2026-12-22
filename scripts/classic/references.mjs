// Local author reports can contain puzzle answers. Never add these to a briefing.
import { propertyPath } from "../../engine/classic/format/properties.ts";
import { caught, discoveryKey, interactionRef, readCondition, validateAdventure } from "../../engine/classic/format/adventure.ts";

const fields = {
  parentLocation: "location", dropsTo: "location", startingLocation: "location", to: "location", location: "location",
  objectId: "object", objectIds: "object", after: "interaction",
  itinerary: "location", pursueIn: "location",
  targetId: "object", inside: "object", into: "object", accepts: "object", about: "object",
};
const tests = {
  at: "location", known: "discovery",
  unmoved: "object", reachable: "object", property: "property", carrying: "object", lost: "object", inside: "object",
};

// Only ID-bearing slots form edges. Never infer links from prose or solution outlines.
function scan(value, path, link, condition = false, parameters = value.parameters) {
  if (condition) {
    if (value.anyOf) {
      value.anyOf.forEach((test, index) => scan(test, path + ".anyOf[" + index + "]", link, true, parameters));
      return;
    }
    const { kind, field, item, id } = readCondition(value);
    if (kind === "property" && id.startsWith("parameters.")) {
      if (parameters?.[id.slice("parameters.".length)]?.type === "object") {
        const part = path + "[" + JSON.stringify(field) + "]";
        const v = value[field];
        if (typeof v === "string") link("object", v, part);
        else for (const [op, ref] of Object.entries(v)) {
          if (Array.isArray(ref)) ref.forEach((key, i) => link("object", key, part + "." + op + "[" + i + "]"));
          else link("object", ref, part + "." + op);
        }
      }
      return;
    }
    if (item) link("object", item, path + ".item");
    const suffix = kind === "property" ? "[" + JSON.stringify(field) + "]" : "." + field;
    link(tests[kind], id, path + suffix);
    return;
  }
  for (const [key, child] of Object.entries(value)) {
    if (key === "neighbors") {
      // Room IDs are data, even when a room is called "if" or "objectId".
      for (const [room, destinations] of Object.entries(child)) {
        const here = path + ".neighbors[" + JSON.stringify(room) + "]";
        link("location", room, here);
        destinations.forEach((id, i) => link("location", id, here + "[" + i + "]"));
      }
      continue;
    }
    if (key === "parameters") {
      for (const [role, input] of Object.entries(child))
        input.inferFromInventory?.forEach((id, i) => link("object", id, path + ".parameters." + role + ".inferFromInventory[" + i + "]"));
    }
    if (key === "properties" || key === "parameters" || (key === "objectId" && child.startsWith("parameters.")) ||
        (key === "to" && ["moveObject", "moveObjects"].includes(value.type) && typeof child === "string")) continue;
    if (key === "property" && /\.(?:onEnter|blockers)\[\d+\]\.effect$/.test(path))
      link("property", child, path + ".property");
    const field = path ? path + "." + key : key;
    const kind = fields[key];
    const each = (entry, here) => {
      if (kind && typeof entry === "string") {
        if (key !== "after" || entry !== caught) link(kind, entry, here);
      } else if (typeof entry === "object") {
        scan(entry, here, link, ["if", "visibleIf", "revealIf", "completedIf", "givesLightIf", "noisy"].includes(key), parameters);
      }
    };
    if (Array.isArray(child)) child.forEach((entry, i) => each(entry, field + "[" + i + "]"));
    else each(child, field);
  }
}

function index(story) {
  const records = [];
  function add(kind, path, value, scope) {
    records.push({ kind, path, value, scope, key: kind === "interaction" ? interactionRef(story, value) : value.id, incoming: [], neighbors: new Set() });
  }
  add("adventure", "", { id: story.id, startingLocation: story.startingLocation });
  for (const id of ["world", "player"]) {
    if (!story[id]) continue;
    const { roaming, ...owner } = story[id];
    add(id, id, { ...owner, id });
    roaming?.forEach((group, i) => add("roaming", "world.roaming[" + i + "]", group));
    for (const name of Object.keys(story[id].properties ?? {}))
      add("property", id + ".properties." + name, { id: id + "." + name });
  }
  add("property", "player.carriedCount", { id: "player.carriedCount" });
  if (story.scoring) add("scoring", "scoring", story.scoring);
  for (const kind of ["object", "interaction"]) {
    const list = kind + "s";
    story[list]?.forEach((entry, i) => {
      const path = list + "[" + i + "]";
      add(kind, path, entry);
      for (const name of Object.keys(entry.properties ?? {}))
        add("property", path + ".properties." + name, { id: entry.id + "." + name });
    });
  }
  story.locations.forEach(({ routes, details, ...room }, i) => {
    const path = "locations[" + i + "]";
    add("location", path, room);
    for (const name of Object.keys(room.properties ?? {}))
      add("property", path + ".properties." + name, { id: room.id + "." + name });
    routes.forEach((route, j) => add("route", path + ".routes[" + j + "]", route, room.id));
    details?.forEach((detail, j) => add("detail", path + ".details[" + j + "]", detail));
  });
  story.endings?.forEach((ending, i) => add("ending", "endings[" + i + "]", ending));
  story.objectives.forEach((goal, i) => add("objective", "objectives[" + i + "]", goal));
  if (story.encounter) add("encounter", "encounter", story.encounter);

  // Routes have room-local IDs and cannot be referenced by another record.
  const targets = new Map();
  for (const record of records) {
    const { kind, value } = record;
    if (record.key && kind !== "route") targets.set(kind + ":" + record.key, record);
    if (value.discovery) targets.set("discovery:" + value.id, record);
    if (value.effect?.type === "discover") targets.set("discovery:" + discoveryKey(record.key), record);
  }
  for (const source of records) {
    function link(kind, id, path) {
      const target = targets.get(kind + ":" + id);
      target.incoming.push(path);
      source.neighbors.add(target);
      target.neighbors.add(source);
      if (path === source.path + ".targetId") source.target = target;
      if (kind === "property") {
        const owner = id.split(".")[0];
        const type = target.path.startsWith("locations[") ? "location" : target.path.startsWith("objects[") ? "object" : owner;
        if (id !== "player.carriedCount" || story.player) link(type, owner, path);
      }
    }
    scan(source.value, source.path, link);
    if (source.kind === "scoring") link("property", source.value.property, "scoring.property");
    const owner = source.kind === "interaction" ? source.value.targetId : source.kind === "roaming" ? "world" : source.value.id;
    function write(effect, path) {
      if (effect?.property) link("property", propertyPath(owner, effect.property), source.path + path + ".property");
    }
    function writes(rule, path) {
      write(rule.effect, path + ".effect");
      rule.effects?.forEach((change, index) => write(change, path + ".effects[" + index + "]"));
      if (rule.eachStationary) for (const member of source.value.members)
        link("property", propertyPath(member.objectId, rule.eachStationary.property), source.path + path + ".eachStationary.property");
    }
    writes(source.value, "");
    for (const field of ["onTurnStart", "onTurnStepEnd", "onTurnEnd", "onPropertyChange", "onContact"])
      source.value[field]?.forEach((rule, index) => writes(rule, "." + field + "[" + index + "]"));
    source.value.advanceOn?.forEach((verb, i) => {
      for (const action of story.interactions) if (action.verb === verb)
        link("interaction", interactionRef(story, action), source.path + ".advanceOn[" + i + "]");
    });
  }
  return records;
}

function nearby(record) {
  // Expand a second step through puzzle mechanics only. Never follow exits across the map.
  const mechanics = ["world", "player", "object", "property", "interaction", "roaming"];
  const seen = new Set([record, ...record.neighbors]);
  if (!mechanics.includes(record.kind)) return seen;
  for (const source of record.neighbors) {
    if (!mechanics.includes(source.kind)) continue;
    for (const neighbor of source.neighbors) {
      seen.add(neighbor);
      // A prerequisite transfer can lead to an inscription on its target.
      if (neighbor.target) seen.add(neighbor.target);
    }
  }
  return seen;
}

function describe(record, main) {
  const review = [];
  const excerpts = {};
  for (const { path, value, kind } of nearby(record)) {
    if (path !== record.path) review.push(path || "startingLocation");
    if (value.discovery) {
      review.push(path + ".discovery");
      excerpts[path + ".discovery"] = value.discovery;
    }
    if (value.effect?.type === "discover") excerpts[path + ".effect.text"] = value.effect.text;
    if (kind === "objective" && value.gmSolution) {
      review.push(path + ".gmSolution");
      excerpts[path + ".gmSolution"] = value.gmSolution;
    }
  }
  // A stable main objective has no condition links. Review its private
  // outline for any puzzle edit without claiming a direct reference.
  if (main?.value.gmSolution) {
    const path = main.path + ".gmSolution";
    if (!review.includes(path)) review.push(path);
    excerpts[path] = main.value.gmSolution;
  }
  return {
    kind: record.kind, scope: record.scope, definition: record.path || "id",
    references: record.incoming, review, excerpts,
  };
}

export function references(story, id) {
  validateAdventure(story);
  const records = index(story);
  const main = records.find(r => r.kind === "objective" && !r.value.optional);
  const matches = records.filter(r => r.key === id || (r.kind === 'interaction' && r.value.verb === id)).map(r => describe(r, main));
  if (!matches.length) throw Error("Unknown ID " + JSON.stringify(id) + ". Use an exact ID or interaction verb from this adventure.");
  return {
    id, matches,
    note: "Only references are direct links. Review nearby records and excerpts for possible wording changes. Check unlinked prose, other solution outlines, test inputs and assertions separately.",
  };
}
