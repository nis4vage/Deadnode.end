---
name: Archive read-state migration
description: Preserve old story access while distinguishing actual file opens from terminal story flags.
---

For file-gated story progression, keep file-explorer read state separate from terminal discovery flags. When introducing this distinction to existing local saves, version the migration and credit prior discovered story files and established bundled-read progress so players do not lose access or replay completed steps. New saves should only record a file read after its actual asset has loaded and rendered.

**Why:** Older saves used terminal discovery flags and bundled document records as evidence that files had been read. Requiring new read IDs without migrating those states would relock CAMERA 03 for players who had already reached it.

**How to apply:** When changing archive schemas or lock conditions, add a one-time migration for existing story progress, but do not let new terminal commands mark a file as opened in the explorer.
