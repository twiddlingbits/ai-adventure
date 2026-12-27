# Scene playback and adventure covers

Implementation 188dd98 delays automatic speech through the introduction, restarts the selected effect with manual replay and makes the quiet background setting 5%. Selecting the cover runs the primary action, including resume. The independent review identified a pending reading that could start behind an open menu. The player now holds it while covered and honors a mute in the menu.

Both test runs passed 1,166 cases. Type checks, installed Classic and Thinking starters and the guide check passed. In isolated Chrome tests with local media the desktop reading started after the eight-second introduction and the narrow reading after the single pass. Replay restarted the same effect once without another speech request. Both layouts resumed from the cover without a new GM opening. Classic cover navigation and resume labels passed too.

These browser runs used scripted replies. GM feedback was off for issues, entertainment and challenge ideas. They exercised playback with speech available. They do not add a speech provider to an unvoiced host. Adventure data, saved game formats and rules are unchanged.
