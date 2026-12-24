---
name: Camera decision focus
description: Preserve visible CCTV playback while a camera event creates a decision.
---

When a camera event creates a story decision, do not switch away from the active camera feed while its scare or anomaly is playing. Keep the camera view visible, then focus the workspace containing the pending decision after the player closes the feed.

**Why:** Automatically focusing a decision panel during CAMERA 03's reveal hid the active CCTV workspace, so the jumpscare played in a hidden panel.

**How to apply:** Any future camera-triggered story-choice rendering should defer tab focus until camera-feed close and must leave the pending choice reachable afterward.
