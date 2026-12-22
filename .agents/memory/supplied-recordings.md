---
name: Supplied recordings
description: Preserve existing archive audio and save semantics when adding user-uploaded media.
---

Use the five user-supplied MP3s as the visible audio archive, not the four earlier synthesized clips. Keep legacy REC-001–REC-004 IDs accepted by save normalization so old listen history survives, but never map those old listened flags onto the new original media. Keep uploaded capture dates and times unknown unless source metadata verifies them. Keep MP4 playback separate from camera-feed controls.

**Why:** The user chose the five supplied MP3s as the real archive content while requiring existing progress to remain intact; camera feeds are a distinct gameplay system.

**How to apply:** Verify original media type and duration, copy bytes unchanged into served assets, keep five MP3s visible, retain legacy IDs only for state compatibility, preserve existing story gates, and do not alter camera-feed assets.
