# 06T · Notebook and arithmetic checks

Implemented in `f11d86b`. The Thinking GM may share up to three serial calls between previewing notebook edits and calculating expressions per opening or move. Successful edits accumulate on a private scratch copy. Only the accepted final response commits the result. A correction cannot request another tool call. Notebook capacity is 8,000 UTF-16 code units. The 4,000-unit reply limit stays the same.

Tests cover short and chained responses, arithmetic errors, scratch isolation, failed turns, correction, undo, usage budgets and private event logs. Independent review found that the request allowance, claim lifetime and private audit needed to cover the whole chain. All three were corrected before integration.

In a separate live ferry exercise the GM calculated 32 full groups of 13 with five left from 421, previewed the edit and returned a valid single move. The three provider requests succeeded. The synthetic exercise used no playtest feedback mode, so there were no GM critiques or suggestions to report.
