import { randomUUID } from "node:crypto";
import { cues, presets, roleName } from "./cast.mjs";

const identifier = id => typeof id==="string" && /^[A-Za-z0-9_-]{1,64}$/.test(id);
const tokens = text => new Set(text.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []);

// Only the host can supply bindings and a library. The model sees descriptions
// of the cast and can request a match without receiving account identifiers.
/**
 * @param {{bindings?:Record<string,Record<string,string>>, library?:{id:string,name:string,description:string}[],
 * lookup?:(request:{run:string,slot:number})=>string|undefined,
 * design?:(request:{run:string,role:string,description:string,slot:number})=>Promise<string|undefined>}} options
 */
export function createCasting({bindings={},library=[],design,lookup}={}) {
  const pending = new Map();
  const index = library.map(({id,name,description})=>{
    if (!identifier(id)) throw Error("Invalid library voice.");
    return {id,terms:tokens(name+" "+description)};
  });
  return {
    resolve(story,name) {
      if (typeof name!=="string") return;
      const role = story.cast?.voices.find(v=>v.name===name);
      const id = bindings[story.id]?.[name];
      return role && identifier(id) ? id : presets.get(role?.fallback ?? name);
    },
    find:index.length ? query=>{
      const wanted = tokens(query);
      let best, score = 0;
      for (const {id,terms} of index) {
        let n = 0;
        for (const word of wanted) if (terms.has(word)) n++;
        if (n>score) { score=n; best=id; }
      }
      return best;
    } : undefined,
    lookup,
    // A host must also reserve durably by run and slot across processes.
    design:design && (request=>{
      const key = request.run+"."+request.slot;
      if (!pending.has(key)) {
        const job = Promise.resolve().then(()=>design(request)).finally(()=>pending.delete(key));
        pending.set(key,job);
      }
      return pending.get(key);
    }),
  };
}
const defaults = createCasting();
export const narrator = story => story.cast?.narrator ?? "Darian";
export const resolveVoice = (story,name,casting=defaults) => casting.resolve(story,name) ?? presets.get("Darian");
const rolesOf = frames => new Map(frames.flatMap(f=>f?.roles ?? []).map(r=>[r.name,r]));
const designLimit = 2;

export function castBrief(story,previous,casting) {
  const roles = [...rolesOf(previous?.frames ?? []).values()];
  return {
    narrator:narrator(story),voices:story.cast?.voices.map(({name,description})=>({name,description})) ?? [],
    characters:roles.map(({name,voice,description})=>({name,voice,description})),
    library:!!casting?.find,designs:casting?.design ? designLimit-(previous?.slots ?? 0) : 0,
  };
}

const detail = value => typeof value==="string" && value.length<=320 && value.trim().length>=3 &&
  value.isWellFormed() && !/[\p{Cc}\p{Cf}]/u.test(value) ? value.trim() : undefined;

// The narrator is the default at every boundary. A character must be named
// explicitly, including when the reply opens in dialogue.
export function directors(story,performance,casting=defaults) {
  const known = rolesOf(performance.frames);
  const roles = [];
  function direct(part) {
    const speaker = part?.speaker;
    const cue = cues.has(part?.cue) ? {cue:part.cue} : {};
    if (!roleName(speaker) && !presets.has(speaker)) return cue;
    let role = known.get(speaker);
    if (!role && known.size<64) {
      const cast = casting.resolve(story,speaker);
      const voice = cast ? speaker : casting.resolve(story,part.voice) ? part.voice : narrator(story);
      const design = !cast && casting.design && detail(part.design);
      const query = !cast && casting.find && detail(part.find);
      const match = query && casting.find(query);
      role = {name:speaker,voice,id:match || resolveVoice(story,voice,casting)};
      if (design && design.length>=20 && performance.slots<designLimit) {
        role.slot = performance.slots++;
        role.description = design;
      } else if (match) role.description = query;
      known.set(speaker,role);
      roles.push(role);
    }
    return role ? {speaker,...cue} : cue;
  }
  return {roles,direct};
}

export function performanceHistory(previous,frames) {
  // Undo rewinds casting choices, never the allowance already committed.
  return {id:previous?.id ?? randomUUID(),slots:previous?.slots ?? 0,frames};
}

export async function performer(story,performance,part,casting) {
  const role = part?.speaker && rolesOf(performance?.frames ?? []).get(part.speaker);
  if (role) {
    if (role.slot!==undefined && casting) {
      try {
        const request = {run:performance.id,role:role.name,description:role.description,slot:role.slot};
        const id = casting.lookup?.(request) ?? await casting.design?.(request);
        if (identifier(id)) return id;
      } catch { /* A reserved but unavailable design uses its original fallback. */ }
    }
    return role.id;
  }
  if ((!part?.voice || part.voice===narrator(story)) && performance?.narratorId) return performance.narratorId;
  return resolveVoice(story,part?.voice ?? narrator(story),casting);
}
