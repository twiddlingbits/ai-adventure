#!/usr/bin/env bash
# Offline checks of how the documented runner picks an object and an action when words are shared.
# Run from the repository root with Node 24:
#   bash docs/build-plans/03e1-classic-readiness/claude-review/alias-check.sh > docs/build-plans/03e1-classic-readiness/claude-review/observed-alias-check.txt 2>&1
# Uses only the documented runner. No network, account or live model.
D=docs/build-plans/03e1-classic-readiness/claude-review
mkdir -p $D/alias

# Variant A: both transfers gain the natural verb "put". The hives still share the alias "hive".
# Variant B: the same, and the painted hive no longer answers to "hive".
node -e "
const fs=require('fs');
const base=JSON.parse(fs.readFileSync('$D/telling-the-bees.json','utf8'));
const make=(unique)=>{ const a=structuredClone(base);
  for (const id of ['house','house-box']) a.interactions.find(i=>i.id===id).aliases.push('put');
  if (unique) { const box=a.objects.find(o=>o.id==='box'); box.name='Painted box'; box.aliases=['box','painted box','new box','white box']; }
  return JSON.stringify(a,null,2)+'\n'; };
fs.writeFileSync('$D/alias/bees-put-shared-hive.json',make(false));
fs.writeFileSync('$D/alias/bees-put-unique-words.json',make(true));
"

HOME_WITH_SWARM=("take key" "take smoker" "light smoker" south "take basket" "examine straw hive" gap "smoke swarm" "take swarm" "unbolt gate" west)
last() { grep -E '^› ' -A1 | tail -n "$1" | cut -c1-200; }
section() { printf '\n\n######## %s\n' "$1"; }

section "1 delivered file: two objects share the word hive (expected: a question, or the painted hive)"
node scripts/try-adventure.mjs $D/telling-the-bees.json south "examine new hive" "examine painted hive" "examine box" | last 6

section "2 variant A, shared word and shared verb (expected: the swarm goes into the painted hive)"
node scripts/try-adventure.mjs $D/alias/bees-put-shared-hive.json "${HOME_WITH_SWARM[@]}" "put swarm in painted hive" | last 2

section "3 variant B, unique object words, shared verb, first interaction's target (expected: into the straw hive)"
node scripts/try-adventure.mjs $D/alias/bees-put-unique-words.json "${HOME_WITH_SWARM[@]}" "put swarm in straw hive" | last 2

section "4 variant B, unique object words, shared verb, second interaction's target (expected: into the painted box)"
node scripts/try-adventure.mjs $D/alias/bees-put-unique-words.json "${HOME_WITH_SWARM[@]}" "put swarm in painted box" | last 2

section "5 variant B, the second interaction's own alias (expected: into the painted box)"
node scripts/try-adventure.mjs $D/alias/bees-put-unique-words.json "${HOME_WITH_SWARM[@]}" "rehouse swarm in painted box" | last 2

section "6 a shipped game: The Hollow That Answers, vault holds 'Stone slab' and a sunstone with alias 'stone' (expected: the slab cannot be taken)"
node scripts/try-adventure.mjs adventures/catalog/the-hollow-that-answers/adventure.json "take lamp" "light lamp" east shout east wait east "Tap twice quickly and once slowly" "take stone slab" inventory | last 5
