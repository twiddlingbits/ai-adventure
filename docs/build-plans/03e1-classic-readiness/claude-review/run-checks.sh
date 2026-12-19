#!/usr/bin/env bash
# Pass 1 offline checks for "Telling the Bees".
# Run from the repository root with Node 24:
#   bash docs/build-plans/03e1-classic-readiness/claude-review/run-checks.sh > docs/build-plans/03e1-classic-readiness/claude-review/observed-pass1.txt 2>&1
# Uses only the documented runner. No network, account or live model.

D=docs/build-plans/03e1-classic-readiness/claude-review
A=${ADVENTURE:-$D/telling-the-bees.json}
RUN="node scripts/try-adventure.mjs"

section() { printf '\n\n######## %s\n' "$1"; }
play() { $RUN "$A" "$@"; echo "[exit $?]"; }
trace() { $RUN "$A" --trace "$@"; echo "[exit $?]"; }

# Shared prefixes. Each run is a fresh game.
TO_ORCHARD_SMOKE=("take key" "take smoker" "light smoker" south "take basket" "examine straw hive" gap)
HOME_WITH_SWARM=("${TO_ORCHARD_SMOKE[@]}" "smoke swarm" "take swarm" "unbolt gate" west)

section "01 loads (expected: opening scene, won false)"
play

section "02 solution A, smoke (expected: won true)"
play "examine almanac" "${HOME_WITH_SWARM[@]}" "house the bees" knock knock knock "tell the bees"

section "03 solution B, lemon balm, with a return trip for the key (expected: won true)"
play south "take basket" "take balm" "examine straw hive" gap "lure swarm" "take swarm" "unbolt gate" west "house the bees" knock north "examine almanac" "take key" south knock knock knock "tell the bees"

section "04 visible blocked way and hidden way before discovery (expected: east blocked with reason, gap unknown)"
trace south east gap "examine painted hive" gap "examine straw hive" gap

section "05 premature actions (expected: each refused with a useful reason, nothing changes)"
trace "tell the bees" "light smoker" south "tell the bees" knock "light smoker" "examine straw hive" gap "take swarm" "smoke swarm" "lure swarm" "house the bees"

section "06 take conditions: settled but no basket, then basket (expected: bare hands refusal, then success)"
trace "take smoker" "light smoker" south "examine straw hive" gap "smoke swarm" "take swarm" "unbolt gate" west "take basket" east "take swarm"

section "07 repeated actions (expected: light, smoke, unbolt refuse a second time; fourth knock harmless)"
trace "examine almanac" "examine almanac" "take key" "take smoker" "light smoker" "light smoker" south "take basket" "examine straw hive" "examine straw hive" gap "smoke swarm" "smoke swarm" "take swarm" "unbolt gate" "unbolt gate" west "house the bees" "house the bees" knock knock knock knock "tell the bees" "tell the bees"

section "08 gap is blocked while carrying the swarm (expected: blocked both ways, gate still works)"
trace "${TO_ORCHARD_SMOKE[@]}" "smoke swarm" "take swarm" gap "unbolt gate" west gap

section "09 ambiguous references (expected: a question, or at least a consistent choice)"
trace south "examine hive" "examine new hive" "take basket" "examine basket" "examine straw hive" gap "examine gate" gate "open gate" gate

section "10 recoverable mistake: wrong hive (expected: unease, tell refused, shake out, rehouse, win)"
trace "${HOME_WITH_SWARM[@]}" "rehouse" look knock "tell the bees" "empty painted hive" "house the bees" knock knock knock "tell the bees"

section "11 win attempts without meeting the goal (expected: every tell refused, won false)"
trace "${HOME_WITH_SWARM[@]}" "tell the bees" "house the bees" "tell the bees" knock knock "tell the bees" "drop key" knock "tell the bees"

section "12 undo a discovery and a transfer (expected: journal and exits revert)"
play south "examine straw hive" journal undo journal gap
play "${HOME_WITH_SWARM[@]}" "rehouse" undo inventory look

section "13 knocking without the key cannot substitute (expected: no progress)"
trace "take smoker" "light smoker" south "take basket" "examine straw hive" gap "smoke swarm" "take swarm" "unbolt gate" west "house the bees" knock knock knock "tell the bees"

section "14 counted and compound orders offline"
trace "examine almanac" "${HOME_WITH_SWARM[@]}" "house the bees" "knock hive three times" "tell the bees"
trace "take key and take smoker" "light smoker and go south"

section "15 container simulation leak: drop the basket while carrying the swarm"
trace "${TO_ORCHARD_SMOKE[@]}" "smoke swarm" "take swarm" "drop basket" inventory look "drop swarm" look

section "16 hints, goals, journal, restore, restart"
play "${TO_ORCHARD_SMOKE[@]}" hint hint "hint solution" goals journal
play "${HOME_WITH_SWARM[@]}" "house the bees" hint hint restore inventory restart inventory

section "17 out-of-world attempts (expected: refused, nothing changes)"
trace south "climb gate" "reach through the bars and slide the bolt" "break gate" "eat balm" "talk to the bees" "sing to the bees" inventory

section "18 live briefing size, local only"
$RUN "$A" --check-live --trace "${HOME_WITH_SWARM[@]}" "house the bees" knock | grep -i -E 'briefing|characters|chars|limit|shorten|abbrev' | head -40
