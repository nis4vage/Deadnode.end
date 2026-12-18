---
name: Mobile Lighthouse variance
description: How to interpret local mobile Lighthouse runs for this project.
---

**Rule:** Compare repeated mobile Lighthouse runs under the same conditions and report a range when Total Blocking Time varies materially.

**Why:** Repeated runs of the same production build produced inconsistent mobile scores even though LCP and CLS stayed stable; desktop results were also sensitive to host load.

**How to apply:** Separate local lab results from PageSpeed Insights field data, inspect the trace for main-thread work, and do not claim improvement from LCP alone when TBT worsens.
