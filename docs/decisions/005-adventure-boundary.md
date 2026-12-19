# 005 · Treat adventures as untrusted data

**Accepted · 18 December 2026**

## Context

Test games, catalog games and future private imports share an engine. A playable file can contain secrets and directions to the Game Master. Accepting a file must never give it control of hosting or publishing.

## Decision

Select games explicitly on the server. Exclude test games from public play. Keep private imports scoped to their owners. Validate data and references, with no executable content, host access, model choice or budget controls. Only send the player and model the information they need. Future executable extensions require a separate isolation decision.

## Consequences

Version the format and content separately. Rewrite test games and fixtures together before release. Once real customers depend on a format, preserve their files and saves through compatible readers or tested migrations.

## Verification

Inspect the package and browser responses for private data. Reject unknown operations and invalid references. At release test direct selection of unpublished IDs, isolation of private saves and loading previously shipped examples.
