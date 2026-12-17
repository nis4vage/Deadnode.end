# Project memory

## Product intent & audience

- "DEAD NODE" — fictional interactive cybersecurity/analog horror experience; static, lightweight frontend only (HTML/CSS/vanilla JS), no backend or database; all terminal/network behavior is fictional simulation.
- Built in staged delivery: stage 1 = homepage (done); later stages planned: story content, simulated Linux terminal, puzzles, jumpscares, sound effects, Google Analytics, additional pages.
- Audience: horror/analog-horror fans; mobile, tablet, and desktop users.

## Brand personality & voice

- Mysterious, unsettling, immersive; ominous but original — no copyrighted horror characters or imagery.
- Copy style: terse system-log fragments, lowercase creepy node speech ("you may look. do not touch."), [REDACTED] placeholders, blinking REC-style elements.

## Visual design & UX direction

- Very dark black background, deep blood-red accents, dark gray panels; cinematic red light cone, vignette, film grain, VHS scanlines, RGB-split title glitches, subtle flicker.
- Professional cybersecurity dashboard aesthetic with clean typography; smooth animations throughout.
- Homepage components: glitching hero title "DEAD NODE" + subtitle "THE UNKNOWN SERVER"; fictional server status panel for UNKNOWN_NODE_13 (ping/uptime/broken-encryption meter animate); streaming intercept-log feed; canvas network visualization with pulsing red hub node and orbiting satellites carrying normal + corrupted packets.
- CONNECT TO SERVER opens terminal-style modal with step-by-step fictional handshake (relays, node answering before queried); switches site to "link active" state with ABORT CONNECTION to disconnect.
- Accessibility: readable contrast, prefers-reduced-motion disables all animation; no camera/microphone permissions; no real network scans or device access.

## Decisions, constraints & rationale

- Replaced default Vite starter entirely with static site; kept tiny JS footprint (<9 KB) and fast loading.
- All interactivity is client-side fiction — buttons functional via simulated sequences only.
- Code organized for easy expansion into future story/terminal/puzzle stages.

## Open questions & assumptions

- Sound effects, jumpscares, and Analytics planned for later stages — implementation details (trigger conditions, volume limits, consent handling) not yet decided.
- Longer narrative and what UNKNOWN_NODE_13 ultimately "is" remain undefined.
- Exact structure of simulated Linux terminal and puzzle mechanics TBD.