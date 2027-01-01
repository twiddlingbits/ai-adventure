# Phase 1 · Thinking at the Universal Adventure Interface

Prove that a host can play the text version of The Last Ferry through the same draft session calls and terminal as Classic. Work locally, without switching the current players or formats.

- Expose a named `engine` from the kit’s engine entry. Read the supplied Markdown bytes. Check the listing, game identity and required AI service before calling the model.
- Use the existing Thinking opening, scene validation, notebook edits and turn rules. The host supplies a cancellable language service and owns history controls. Keep private context out of the public view.
- Compare a continuous session with a JSON checkpoint restored in a separate process. Check malformed saves, failed moves, a pending question, safe redraws, ending and undo eligibility.
- Feed a repeatable local Game Master fixture through the reference host. Exercise the package, shared controls, plain and ANSI terminals. Keep the normal test suite independent of a sibling checkout.

This phase leaves the site, catalog, media lifecycle, tool-enabled model transport and final package cutover for their separate integration checks.
