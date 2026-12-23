---
name: Connect music continuity
description: The gameplay score must begin on the connection screen and continue into gameplay without restarting.
---

Use the existing gameplay theme as the connection-screen score, then reuse that same audio element through gameplay chapters. Start it synchronously from the Connect user gesture; do not wait for a later asynchronous scene transition to create and play a new audio element. Keep ending tracks as separate crossfaded scenes and keep camera effects on their separate channel. Respect an explicit saved mute choice; only auto-enable sound when no sound preference exists.

**Why:** Starting a new gameplay track after the connection delay triggered browser autoplay rejection. The player also requires the connection-screen music to continue seamlessly into the investigation.

**How to apply:** When changing soundtrack scene mappings or connection handlers, preserve the same source and audio element from Connect through gameplay, and verify trusted-gesture playback, mute persistence, and ending crossfades in Chromium.
