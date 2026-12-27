# Reveal the ending after the final reply

Implemented in `ac5e111`. The story pane reveals the outcome rule and title when a silent reply appears or the last reading finishes. A short window keeps the rule in view. A reader can scroll away during audio loading or playback.

An independent browser check caught an event ordering problem. Playback cleanup could remove the listener before the browser delivered the end event. The player now handles that event in the capture phase. A second check caught a scroll during audio loading and prompted a regression test.

An isolated player with scripted responses and a real MP3 showed both endings at 390 pixels and 1,300 pixels wide. After narration, the title ended eight pixels above the bottom of the short desktop story pane. The checks used no live model, GM feedback or paid calls.

The final run passed 1,155 tests with the catalog, including 45 focused voice tests. Type checks, guide checks and both installed starters passed. The Classic test runner also skips empty directories left behind by Git while still checking incomplete folders.
