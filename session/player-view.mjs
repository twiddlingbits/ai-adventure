// Project the public Thinking data for any display. The transport resolves
// media references. This module never sees the private save or a model reply.
export function presentation(title, game, reference) {
  const {scene, history, effects, recordings} = game;
  const live = game.voice && (!recordings || recordings.live);
  const outcome = {won:"victory", lost:"defeat"}[game.outcome];
  function illustration(file) {
    if (!file || !Object.hasOwn(game.imageText ?? {}, file)) return;
    const caption = game.imageText[file];
    const video = file.endsWith(".webm");
    const loopStart = game.loopStarts?.[file];
    const stillAt = game.stillTimes?.[file];
    const reverse = game.reverse?.image === file;
    const front = scene.image === file;
    const markers = reverse ? game.reverse.exitMarkers :
      game.exitMarkers?.filter(marker => front ? !marker.handout : marker.handout === file);
    const targets = reverse ? game.reverse.objectTargets : front ? game.objectTargets : undefined;
    const spoken = !front && !reverse && caption && (live || recordings?.images.includes(file));
    return {
      ref:reference({file}), kind:video ? "video" : "image",
      ...(caption && {caption}), ...(spoken && {narration:reference({image:file})}),
      ...(loopStart !== undefined && {loopStart}),
      ...(stillAt !== undefined && {stillAt}),
      ...(markers?.length && {exitMarkers:markers.map(({exit,x,y})=>({exitIndex:scene.exits.indexOf(exit),x,y}))}),
      ...(targets?.length && {objectTargets:targets.map(({index,x,y,width,height})=>({visibleIndex:index,x,y,width,height}))}),
    };
  }
  function items(list, section) {
    return list.map((item,index) => {
      const picture = illustration(item.image);
      return {name:item.name ?? item, ...(picture && {illustration:picture}),
        ...(!picture && live && {narration:reference({section,index})})};
    });
  }
  function playerView() {
    return {
      screen:outcome ? "end" : "play", title, turn:history.length,
      location:{name:scene.location,description:scene.description,
        ...(scene.image && {illustration:illustration(scene.image)}),
        ...(game.reverse && {reverseView:illustration(game.reverse.image)})},
      exits:scene.exits.map(label=>({label})),
      ...(scene.visibleObjects && {visibleObjects:items(scene.visibleObjects,"room")}),
      inventory:items(scene.inventory,"inventory"),
      objective:scene.objective, optionalObjectives:[...scene.optionalObjectives],
      solvedPuzzles:history.flatMap(turn=>turn.newlySolved ?? []),
      ...(outcome && {outcome}), canUndo:game.canUndo,
      ...(effects?.ambience && {ambience:{key:effects.ambience,ref:reference({effect:"ambience"})}}),
    };
  }
  function entry(index) {
    const turn = history[index-1];
    const parts = [{type:"text",text:turn?.reply ?? game.opening}];
    const picture = illustration(turn?.handout ?? turn?.examined?.image);
    if (picture) parts.push({type:"illustration",role:turn.handout ? "handout" : "detail",
      illustration:picture, text:picture.caption ?? turn.examined?.name ?? ""});
    return { ...(turn && {input:turn.text}), parts,
      ...((live || recordings?.replies.includes(index)) && {narration:reference({reply:index})}) };
  }
  function result() {
    const {parts,narration} = entry(history.length);
    return {status:outcome ? "ended" : "ok", parts, ...(outcome && {outcome}),
      ...(narration && {narration}), ...(effects?.event && {soundEffect:reference({effect:"event"})})};
  }
  return {playerView, entry, result};
}
