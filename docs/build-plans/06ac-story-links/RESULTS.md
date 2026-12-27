# Links to an adventure

Hosts can link to `/classic.html?story=<id>` or `/thinking.html?story=<id>`. Each link identifies an adventure. A visitor with no matching save can read its card and choose when to begin. Opening a link never sends a move, calls the Game Master to start the story or replaces a different journey.

Browser checks with a simulated Game Master covered direct links, reloading, returning to the catalog, resuming, cancelling a switch and handling an unknown ID. Independent review caught a retry that could show the wrong adventure after a switch. The retry now identifies the original request.

The audio checks also covered a browser allowing narration while holding back background music or an effect. Pressing Play retries the waiting sounds with their existing audio. Stop leaves them alone. The player offers Play sounds if another gesture is needed.

All 1,121 tests passed with the sibling catalog, including the audio regression. Type checks, documentation checks and an independent installation of the packaged players passed. The consumer passed 42 tests with its published dependency and five development server checks. No live Game Master feedback was collected during these interface checks. Nothing was released.
