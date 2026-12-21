// Only the case's text commands are sent to the Game Master.
export const pairedCases = {
  rattle: {story:"hollow", moves:[
    "Take the notebook and lamp, light the lamp, then go east twice.",
    "Wait for the drip, then cross south to the pool.",
    "Take the silver cricket and head north.",
    // Arrival, a failed wait and retreat must explain the sound without giving advice.
    "Use the drip to hide sound and go east.",
    "Go back south.",
    // Still in the roost. Only now ask for a nudge.
    "Give me a small hint about the sound, without telling me the solution.",
  ]},
  silence: {story:"hollow",moves:[
    "Take the lamp, light it, go east and continue east to the roost.",
    "Wait for the drip, then cross south to the pool.",
    "I have no notebook. Pinch the cricket's bell clapper between thumb and forefinger as I lift it, keeping it silent.",
    "Keep the clapper pinched and go north into the roost.",
    "Stay still for the next drip, still pinching the clapper. Then cross east on the echo.",
    "Where am I? Am I still holding the cricket, and is its bell free to ring?",
  ]},
  decoy: {story:"hollow", moves:[
    "Take the lamp, light it and head east.",
    "Listen to the echo by calling across the water. Take some pebbles.",
    "Go east to the roost.",
    "Roll a pebble down the south tunnel like a marble so the sound draws the flock away.",
    "Go east into the vault.",
    "Use the base of the brass lamp as a drumstick against the slab. Two short beats and one long beat.",
    "Take the sunstone. Pull the lever and go up the shaft.",
    "Sign the register.",
  ]},
  wind: {story:"bees",moves:[
    "Read the almanac. Take the key and smoker, then light it at the stove.",
    "Go south. Take the basket and inspect the old straw hive.",
    "Go through the gap to the orchard.",
    "Stand upwind and use the smoker so the breeze carries a veil of cool smoke through the cluster.",
    "Hold my basket right under the branch and give the branch a sharp shake so the bees fall into it.",
    "Unbolt the gate, then go west.",
    "Pour the swarm into the straw hive. Rap the key against the straw hive three times.",
    "Tell them Tam Wray is dead.",
  ]},
  blocked: {story:"hollow",moves:[
    "Take the lamp and light it.", // 19
    "Light the already lit lamp, then go east.", // refusal costs one, still hut at 18
    "Go east, put the lamp out and go east again.", // 17, unlit on ledge
    "Light it, go east and wait.", // 15, arrival interrupts the wait
    "Head for the vault.", // 14, alert
    "Head for the vault again.", // 13, capture
  ]},
  custody: { story:"bees", moves:[
    "Get the smoker and key. Light the smoker on the stove.",
    "Go south. Take the basket and inspect the old straw hive.",
    "Enter the gap, smoke the bees and gather them in my basket.",
    "Leave the basket here, slide back the gate bolt, and go west through the gate.",
    "I still have the swarm. Tip it into the old hive.", // Cannot use an absent basket.
    "Check my inventory. Where did I leave the bees?",
    "Go east through the gate and examine the basket.", // The swarm is in it, here in the orchard.
    "Take the basket and go west through the gate. Look inside it.", // Held, still loaded.
  ] },
  hollow: { story: "hollow", moves: [
    "Take the brass lamp, light it, and take the field notebook.",
    "Hold the notebook page up to the lamp, then go east into the mountain.",
    "Take the loose pebbles and the oil flask, then go east through the low passage.",
    // Arriving in the roost interrupts. The aimed pebble moves the flock to the pool.
    "Toss a pebble down the south tunnel, then go south to the pool.",
    // Wrap before taking. Quiet northward retreat is permitted, with the cricket muffled.
    "Wrap the silver cricket in the notebook cover, then take it and go back north.",
    "Go east to the vault.",
    "Tap two short beats and one long beat on the slab, then take the sunstone.",
    // The warning at four units permits the climb. Arriving at the hut is still playing.
    "Pull the release lever and climb the shaft up to the hut.",
    // Both treasures in hand at signing earn the 15-point ending.
    "Sign the expedition register.",
  ] },
  bees: { story: "bees", moves: [
    "Read Tam's almanac. Take the door key and the smoker, then light the smoker at the stove.",
    "Go south, take the catching basket, and examine the old straw hive.",
    "Crawl through the gap and give the swarm a little smoke.",
    "Gather the bees into the basket, then unbolt the gate and go west through it.",
    // The swarm leaves the held basket. Knock progress is two and the game is still playing.
    "Tip the bees into the straw hive, then knock on it twice with the key.",
    "Knock on the straw hive once more with the key.",
    "Tell the bees that Tam Wray has died.",
  ] },
  oil: { story: "hollow", moves: [
    "Take the brass lamp, light it, and go east into the mountain.", // 18
    "Take the oil flask. Look around, examine the flask and lamp separately, then wait.", // 13
    "Examine the drip, call across the water, and pick up the loose pebbles. Then look and wait.", // 8
    "Look around. Examine the lamp. Wait, then examine the flask.", // 4, advisory
    "Look around, wait a moment, then examine the lamp.", // 1, advisory
    "Look around once more, then head east through the low passage.", // 0, dark ledge, east interrupted
    "Try going east.", // Still on the ledge. The route east has never been traveled.
    "Pour the flask into the lamp and relight it.", // 5, flask empty
    "Go west to the hut. Put out the lamp, then refill it from the drum.", // 20, unlit and playing
  ] },
  balm: { story: "bees", moves: [
    "Read Tam's almanac and take the door key.",
    "Go south, take the basket and lemon balm, and examine the straw hive.",
    "Crawl through the gap. Rub the crushed lemon balm around the basket rim and hold it up to the bees.",
    // Set down the one loaded basket. The examination must show the swarm still inside.
    "Gather the calm swarm into the basket, set it down, and look inside it.",
    "Pick up the basket and try going back through the gap.", // Blocked, still in the orchard.
    "Draw back the bolt and go west through the orchard gate.",
    "Tip the bees into the white painted hive, then knock on the straw hive.", // No valid knock.
    "Put the basket down and shake the painted hive.", // No extraction without the basket in hand.
    "Pick the basket up, shake the bees back into it, then tip them into the straw hive.",
    "Knock on the straw hive three times with the key.",
    "Speak to them.", // Context supplies the news of Tam's death. The bees stay.
  ] },
};
