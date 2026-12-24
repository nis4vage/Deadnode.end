---
name: Connect music continuity
description: The gameplay score must begin on the connection screen and continue into gameplay without restarting.
---

Use the existing gameplay theme as the connection-screen score, then reuse that same audio element through gameplay chapters. Start it synchronously from the Connect user gesture; do not wait for a later asynchronous scene transition to create and play a new audio element. Confirm the music element is unmuted, advancing, and above zero volume before reporting playback; a fulfilled `play()` promise alone can still hide a saved zero-volume setting. Preserve an explicit saved mute and offer a clear, user-initiated enable action; only auto-enable sound when no sound preference exists. Keep server ambience separate from music and keep camera effects on their own channel.

**Why:** Starting a new gameplay track after the connection delay triggered browser autoplay rejection. The player also requires the connection-screen music to continue seamlessly into the investigation. The track begins quietly, so a loud startup cue and a promise-only success label can make silent or inaudible playback look successful.

**How to apply:** When changing soundtrack scene mappings or connection handlers, preserve the same source and audio element from Connect through gameplay. In Chromium, test the trusted gesture, volume/mute preferences, current-time advancement, actual nonzero signal, blocked-playback retry, and continuity into gameplay.
