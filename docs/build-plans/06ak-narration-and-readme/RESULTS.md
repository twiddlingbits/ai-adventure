# Narration timing and package guide checks

Implementation `17f17e2` queues speech on the first playback update in the last second of a new introduction. In Chrome with the Dragon clips, the desktop Rocky Path cue moved from 8.20 to 7.08 seconds and the phone capture cue from 8.00 to 7.05 seconds. Actual sound depends on the connection and whether the reading needs synthesis. Replay still waits for the full introduction. No rules or saves changed.

Both suites passed 1,167 tests. Type checking, documentation, installed Classic and Thinking starters, independent review, six catalog games and 24 Classic cases passed their checks. The timing comparison used the video controller and real clips. It had no GM feedback on issues, entertainment or difficulty.

The verified 0.5.2 download already contained a root README. The repository now links directly to the package guide alongside npm. The public install workflow compares the README in the downloaded archive with registry metadata. The operator checks the rendered listing separately because a site display failure can persist even when both copies match.
