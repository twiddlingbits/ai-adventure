# 06AZ · Play a Thinking adventure from different hosts

Keep each development kit independently installable. Classic accepts resolved actions. Thinking accepts the player's prose. Align the lifecycle, public view, title and ordered reply parts. Treat the private save, player view and one-time playback as separate concerns.

1. Expose a trusted Thinking session over the same turn rules as the browser. Keep a model provider behind the GM. Read the title, redraw, undo and restore without a GM call. Reject concurrent work and incompatible saves.
2. Keep the scrolling and ANSI players in Classic Adventure Kit and copy a checked revision into this distribution. Let the host format plain text and opt into art and audio. Keep controls outside the game.
3. Use `aak play` for the terminal and `aak serve` for the existing browser preview. Update the generated project, assistant workflow, examples and the dependent website.
4. Verify input, title, media authorization, rollback, saves, both terminal modes, disposable browser previews and standalone packages. Run catalog regressions and review the changes independently. Preserve gameplay, private state and the hosted save format.
