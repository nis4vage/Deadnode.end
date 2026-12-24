---
name: Persisted localized labels
description: How saved event labels should behave when the player changes language.
---

Persist source-language labels in saved event records and localize them only at display time. When migrating older records, reverse-map known translated labels to their canonical source before display.

**Why:** Camera and signal anomaly labels were saved in whichever language was active when the player discovered them. Later language changes left those saved labels in the previous language.

**How to apply:** Keep future persisted UI-facing event labels language-neutral or canonical, and add a compatibility mapping when existing saves may contain translated values.
