import { readFileSync } from 'node:fs';
import { initialState, play, resolveProposal } from '../../engine/index.ts';
import { recordedMaster } from '../../scripts/replay.mjs';

const fresh = () => JSON.parse(readFileSync(new URL('../revised/adventure.json', import.meta.url)));
const action = (verb,targetId) => ({kind:'action',verb,...(targetId && {target:targetId})});
const tool = (verb,targetId,parameters) => ({call:{name:'attempt_action',arguments:{verb,targetId,parameters}}});
const lines = result => ({outcome:result.outcome,reply:result.reply,location:result.state.location});
const findings = {};
for (const provider of ['openai', 'gemini']) {
  const requests = report => report.requests.map(request => {
    if (provider === 'openai') return {
      opening: JSON.parse(request.input[0].content.replace(/^Respond in JSON.\n/,'')),
      receipts: request.input.filter(x => x.type === 'function_call_output').map(x => JSON.parse(x.output)),
      tools: request.tools ?? []
    };
    return {
      opening: JSON.parse(request.contents[0].parts[0].text),
      receipts: request.contents.flatMap(x => x.parts).flatMap(x => x.functionResponse?.response ?? []),
      tools: request.tools?.[0]?.functionDeclarations ?? []
    };
  });
  const authored = fresh();
  const location = authored.locations.find(loc => loc.id === 'deck');
  location.gmNarrationGuidance = 'LOCATION_NARRATION_MARKER';
  authored.locations[0].routes[0].gmNarrationGuidance = 'ROUTE_NARRATION_MARKER';
  authored.objects.find(obj => obj.id === 'log').gmNarrationGuidance = 'OBJECT_NARRATION_MARKER';
  const shorter = structuredClone(authored);
  shorter.endings=[{outcome:'win',if:{at:'deck'},text:'The warning reaches the fleet.'}];
  shorter.interactions.pop();
  const reportShortcut = {};
  const outcome = await play(shorter,initialState(shorter),'north',recordedMaster([
    {narration:{outcome:'succeeded',line:'The warning reaches the fleet.'}}
  ],{provider,report:reportShortcut}));
  const reportOrder = {};
  const order = await play(authored,initialState(authored),'Examine the log, record the fog, and go north',recordedMaster([
    tool('examine','log'), tool('record','log'), tool('move','north'), {text:'You reach the deck.'}
  ],{provider,report:reportOrder}));
  const shortcut = requests(reportShortcut);
  const orderRequests=requests(reportOrder);
  findings[provider] = {
    shortcut: {won:outcome.state.won, requests:shortcut.length, toolCounts:shortcut.map(x=>x.tools.length),
      engineGuidance:resolveProposal(shorter,initialState(shorter),action('move','north')).guidance,
      markersOnWire:shortcut.map(x=>JSON.stringify(x).match(/\w+_NARRATION_MARKER/g) ?? [])},
    order: {location:order.state.location, requests:orderRequests.length,
      openingClue:orderRequests[0]?.opening.briefing.knownClues,
      finalReceipts:orderRequests.at(-1)?.receipts.map(x=>({ observations:x.observations, hasBriefing:!!x.briefing, guidance:x.guidance })),
      markersOnWire:orderRequests.map(x=>JSON.stringify(x).match(/\w+_NARRATION_MARKER/g) ?? [])}
  };

  const crowded = fresh();
  const deck = crowded.locations.find(loc => loc.id === 'deck');
  deck.details.unshift(...Array.from({length:12},(_,i)=>({text:'Marker '+i+' '+ 'Heavy weather shrouds the channel. '.repeat(11)})));
  crowded.startingLocation='deck';
  for(let i=0;i<22;i++) crowded.objects.push({id:'tool-'+i,name:'Station tool '+i,aliases:['weather station service tool '+i],startingLocation:'deck',portable:true,examination:'A station tool.'});
  let state = initialState(crowded);
  for(let i=0;i<22;i++) state=resolveProposal(crowded,state,action('take','tool-'+i)).state;
  const crowdReport={};
  await play(crowded,state,'Look around the horn deck',recordedMaster([tool('look'),{text:'The deck is quiet.'}],{provider,report:crowdReport}));
  const crowd=requests(crowdReport);
  findings[provider].crowded = crowd.map(x=>({
    openingCharacters:JSON.stringify(x.opening).length,
    openingInventoryComplete:x.opening.briefing.inventoryComplete,
    openingHeldObjects:x.opening.briefing.objects.filter(o=>o.held).length,
    targetEnumHeldIds:x.tools.find(t=>t.name==='attempt_action')?.parameters.properties.targetId.enum?.filter(id=>id.startsWith('tool-')).length,
    currentReceiptInventoryComplete:x.receipts.at(-1)?.briefing?.inventoryComplete,
    currentReceiptHeldObjects:x.receipts.at(-1)?.briefing?.objects.filter(o=>o.held).length
  }));
}
for(const form of ['effect','effects']) {
  const game=fresh();
  const relocation={type:'moveObject',objectId:'lever',to:{location:'deck'}};
  game.interactions.push({verb:'slide-lever',targetId:'lever',gmActionMeaning:'Slide the horn lever into its deck bracket.',
    [form]:form==='effect'?relocation:[relocation],onSuccess:'The lever slides into its bracket.'});
  const start=resolveProposal(game,initialState(game),action('move','north')).state;
  const rulings=[];
  const compound=await play(game,start,'Slide the horn lever and go south',{converse:async(_,perform)=>{
    for(const [verb,id] of [['slide-lever','lever'],['move','south']]) {
      const evidence=perform(action(verb,id));
      rulings.push({outcome:evidence.result?.outcome,stop:evidence.stop,observations:evidence.result?.observations});
      if(evidence.stop) break;
    }
    return '';
  }});
  findings[form]={rulings,...lines(compound)};
}
const game=fresh();
const office=game.locations[0];
office.details[0].about='log';
const marked=resolveProposal(game,initialState(game),action('record','log')).state;
findings.about={look:lines(resolveProposal(game,marked,action('look'))),examine:lines(resolveProposal(game,marked,action('examine','log')))};
const remote=fresh();
remote.interactions[1].blockers.unshift({if:{notReachable:'lever'},text:'There is no horn lever here.'});
const opening=initialState(remote);
let loaded=resolveProposal(remote,opening,action('move','west')).state;
loaded=resolveProposal(remote,loaded,action('take','weight')).state;
loaded=resolveProposal(remote,loaded,action('move','east')).state;
findings.remoteRefusal=[];
for(const state of [opening,loaded]) {
  const report={};
  await play(remote,state,'Sound the horn',{...recordedMaster([{text:'There is no horn lever here.'}],{report})});
  const {briefing}=JSON.parse(report.requests[0].input[0].content);
  findings.remoteRefusal.push({carrying:briefing.carrying, action:briefing.storyActions.find(x=>x.verb==='sound'),
    withoutCall:briefing.remoteRefusalsWithoutCall});
}
console.log(JSON.stringify(findings,null,2));
