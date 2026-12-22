---
name: Supplied recordings
description: Preserve existing archive audio and save semantics when adding user-uploaded media.
---

Add user-supplied recordings as new catalog entries with distinct IDs rather than overwriting legacy archive IDs or source files. Existing listen history is keyed by recording ID, so reusing an ID can mark replacement content as already heard. Keep uploaded capture dates and times unknown unless their source metadata verifies them. Keep real MP4 playback separate from the existing camera-feed recording controls.

**Why:** The archive already contains story audio with saved listened state; replacing it would alter what existing saves mean, and camera feeds are separate from uploaded video files.

**How to apply:** When a user provides original media, verify its type and duration, copy the bytes unchanged into served assets, append it to the appropriate catalog, and preserve existing story gates and camera-feed controls.
