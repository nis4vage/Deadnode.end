import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const main = readFileSync(new URL("../main.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../style.css", import.meta.url), "utf8");

test("six workstation sections have panels and the ending has no separate scare overlay", () => {
  const expected = ["cameras", "anomalies", "files", "tracking", "recordings", "signal"];
  const tabs = [...html.matchAll(/data-workspace-tab="([^"]+)"/g)].map((match) => match[1]);
  const panels = [...html.matchAll(/data-workspace-panel="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(tabs, expected);
  assert.deepEqual(panels, expected);
  assert.doesNotMatch(html, /data-workspace-tab="(?:audio|control|system)"/);
  assert.doesNotMatch(html, /TRANSMISSIONS|workspace-transmissions|workspace-tab-transmissions/);
  const signalStart = html.indexOf('data-workspace-panel="signal"');
  assert.ok(signalStart >= 0);
  assert.ok(html.indexOf('id="transmission-list"', signalStart) > signalStart);
  assert.ok(html.includes('id="transmission-unread-count"'));
  assert.match(html, /id="workspace-back"/);
  assert.match(html, /id="server-audio-recording-list"/);
  assert.match(html, /id="server-video-recording-list"/);
  assert.doesNotMatch(html, /id="ending-scare"/);
  assert.doesNotMatch(main, /createFinalScareSequence|startFinalScare\(/);
});

test("files section uses app-style windows while preserving Nisahmet special viewer", () => {
  assert.match(html, /class="file-manager__titlebar"/);
  assert.match(html, /id="file-manager-items"/);
  assert.match(html, /class="computer-app__titlebar"/);
  assert.doesNotMatch(main, /archiveViewerOriginal|documentArchiveCategory|documentArchiveFolder/);
  assert.match(main, /personalCard\.addEventListener\("click", openPersonalPhotoViewer\)/);
  assert.match(main, /function openPersonalPhotoViewer\(/);
  assert.match(main, /addEventListener\("dblclick"/);
  assert.match(main, /function openArchiveDocument\(/);
  assert.match(main, /fileManagerBytes/);
  assert.match(main, /archiveViewerApp\.textContent/);
});

test("secondary workstations connect to persisted discoveries and playable source audio", () => {
  assert.match(main, /function renderAnomalyRegister\(/);
  assert.match(main, /function renderTrackingPanel\(/);
  assert.match(main, /function updateSignalConsole\(/);
  assert.match(main, /function lockSignalCarrier\(/);
  assert.match(main, /recordSignalFinding/);
  assert.match(main, /data-audio-recording/);
  assert.match(main, /soundtrack\.playRecording/);
  assert.match(main, /data-audio-action/);
  assert.match(main, /soundtrack\.pauseRecording/);
  assert.match(main, /soundtrack\.resumeRecording/);
  assert.match(main, /soundtrack\.replayRecording/);
  assert.match(main, /function renderVideoRecordingList\(/);
  assert.match(main, /function activateVideoRecording\(/);
  assert.match(html, /id="server-video-player" controls playsinline preload="none"/);
  assert.match(main, /pauseVideoRecordingPlayback\(/);
  assert.match(main, /recordAudioRecordingPlayed/);
  assert.match(main, /function renderTransmissionList\(/);
  assert.match(main, /recordTransmissionRead/);
  assert.doesNotMatch(html, /data-terminal-command="HELP"/);
});

test("original MP4s open from a file list in a separate manual-play viewer", () => {
  assert.match(html, /id="server-recordings-catalog"/);
  assert.match(html, /id="server-video-viewer"[^>]*hidden/);
  assert.match(html, /id="server-video-player" controls playsinline preload="none"/);
  assert.match(html, /id="server-video-viewer-back"/);
  assert.match(html, /id="server-video-seek-back"/);
  assert.match(html, /id="server-video-seek-forward"/);
  assert.match(html, /id="server-video-fullscreen"/);
  assert.doesNotMatch(
    html.slice(html.indexOf('id="server-video-recording-list"'), html.indexOf('id="server-recording-list"')),
    /<video\b/,
  );
  assert.match(main, /row\.dataset\.openVideo = recording\.id/);
  assert.match(main, /function openVideoRecording\(/);
  assert.match(main, /function closeVideoRecordingViewer\(/);
  assert.match(main, /videoPlayer\.src = recording\.src;\s+videoPlayer\.load\(\);/);
  assert.match(main, /async function playSelectedVideo\(/);
  assert.match(main, /videoPlayer\.requestFullscreen/);
  assert.match(main, /if \(activeVideoPlayback === videoPlayer\) \{\s+pauseVideoRecordingPlayback\(\{ reset: true \}\);/);
  assert.match(main, /if \(activeRecordingPlayback\) stopAudioRecordingPlayback\(\)/);
  assert.match(main, /if \(activeVideoPlayback\) \{\s+pauseVideoRecordingPlayback/);
});

test("Connect starts audio after interaction, preserves a saved mute, and exposes playback feedback", () => {
  assert.match(main, /function verifyConnectionAudio\(/);
  assert.match(main, /soundtrack\.waitForTrackPlayback\(AUDIO_TRACKS\.gameplay/);
  assert.match(main, /function waitForConnectionMusicOutput\(/);
  assert.match(main, /currentTime >= startingTime \+ minimumProgressSeconds/);
  assert.match(main, /!audio\.muted[\s\S]*?volume >= minimumVolume[\s\S]*?audio\.readyState >= 2/);
  assert.match(main, /tooQuiet: playing && progressed && \(!audio\.muted && volume < minimumVolume\)/);
  assert.match(main, /setConnectionAudioFeedback\("modal\.audioVolumeTooLow", \{ error: true \}\)/);
  assert.match(main, /if \(output\.ok\) \{\s+setConnectionAudioFeedback\("modal\.audioReady"\)/);
  assert.match(main, /connectionAudioRetry\.addEventListener/);
  assert.match(main, /connectionAudioEnable\.addEventListener/);
  assert.match(main, /if \(!soundEnabled && !soundPreferenceWasSet\)[\s\S]*?setSoundEnabled\(true, \{ feedback: false, verifyConnection: false \}\)/);
  assert.match(main, /if \(!soundEnabled\) \{\s+setConnectionAudioFeedback\("modal\.audioMuted", \{ enable: true \}\);\s+return Promise\.resolve\(\{ ok: false, skipped: true, muted: true, tracks: \[\] \}\);/);
  assert.match(main, /if \(connecting && !connected && verifyConnection\) void verifyConnectionAudio\(\)/);
  assert.match(main, /soundPreferenceWasSet = savedPreference !== null \|\| oldSessionPreference !== null/);
  assert.match(main, /connecting = true;\s+soundtrack\.setScene\("connecting"/);
  assert.match(main, /playSfx\("serverStartup", \{ gain: 0\.28/);
  assert.match(main, /closest\("#sound-toggle, #server-sound-toggle, #connect-btn"\)/);
  assert.match(html, /id="connection-audio-status"/);
  assert.match(html, /id="connection-audio-retry"/);
  assert.match(html, /id="connection-audio-enable"/);
});

test("opening and Camera 03 scare images are contained in their CCTV monitor/feed markup", () => {
  const openingMonitor = html.indexOf('class="intro-scare__monitor"');
  const openingFeed = html.indexOf('class="intro-scare__feed"', openingMonitor);
  const openingImage = html.indexOf('id="intro-scare-image"', openingFeed);
  const cameraStage = html.indexOf('id="server-camera-stage"');
  const camera03Overlay = html.indexOf('id="camera03-scare-overlay"', cameraStage);
  const cameraTimestamp = html.indexOf('id="server-camera-timestamp"', camera03Overlay);
  const cameraSignal = html.indexOf('id="server-camera-signal"', cameraTimestamp);

  assert.ok(openingMonitor >= 0 && openingFeed > openingMonitor && openingImage > openingFeed);
  assert.ok(cameraStage >= 0 && camera03Overlay > cameraStage && cameraTimestamp > camera03Overlay && cameraSignal > cameraTimestamp);
  assert.doesNotMatch(html, /id="server-camera-(?:alert|caption|evidence|source-notice|level)"/);
  assert.match(main, /playSfx\("openingJumpscare", \{ allowWhileSilenced: true/);
  assert.match(main, /onImpact: \(\) => \{[\s\S]*?playSfx\("openingJumpscare"/);
  assert.match(main, /stopSfx\(\[[\s\S]*?"systemAlert"[\s\S]*?"openingJumpscare"[\s\S]*?"endingJumpscare"[\s\S]*?\]\);\s+activeCameraJumpSfx = null;\s+soundtrack\.playSfx\("camera03Jumpscare"/);
  assert.match(main, /soundtrack\.playSfx\("camera03Jumpscare", \{[\s\S]*?onEnded:[\s\S]*?playSfx\("anomalyRadioWhisper"/);
  assert.doesNotMatch(main, /playSfx\("camera03Jumpscare", \{ allowWhileSilenced: true/);
  assert.doesNotMatch(main, /horrorAudio\.playCameraStageCue\(feed\.id/);
});

test("CAM01 and CAM02 peaks use distinct original non-scream MP3 cues that stop with their events", () => {
  const soundtrack = readFileSync(new URL("../soundtrack-manager.js", import.meta.url), "utf8");
  const styles = readFileSync(new URL("../style.css", import.meta.url), "utf8");
  assert.match(main, /"01": \{ anomalyId: "01-v2-silhouette", sfx: "anomalyFootsteps" \}/);
  assert.match(main, /"02": \{ anomalyId: "02-v2-silhouette", sfx: "anomalyRadioWhisper" \}/);
  assert.match(soundtrack, /anomalyFootsteps: "\/audio\/sfx\/anomaly-footsteps\.mp3"/);
  assert.match(soundtrack, /anomalyMetallic: "\/audio\/sfx\/anomaly-metallic\.mp3"/);
  assert.match(soundtrack, /anomalyRadioWhisper: "\/audio\/sfx\/anomaly-radio-whisper\.mp3"/);
  assert.doesNotMatch(
    main.match(/const CAMERA_PEAK_JUMPSCARE_SFX = \{[\s\S]*?\n\};/)?.[0] ?? "",
    /openingJumpscare|endingJumpscare/,
  );
  assert.match(main, /peakScare\?\.anomalyId === anomalyId[\s\S]*?playSfx\(peakScare\.sfx/);
  assert.doesNotMatch(
    main.match(/const CAMERA_PEAK_JUMPSCARE_SFX = \{[\s\S]*?\n\};[\s\S]*?onAnomalyChange:[\s\S]*?\n\s+\},\n\s+onStateChange/)?.[0] ?? "",
    /allowWhileSilenced:\s*true/,
  );
  assert.match(main, /if \(activeCameraJumpSfx\) \{\s+soundtrack\.stopSfx\(\[activeCameraJumpSfx\]\)/);
  assert.match(main, /phase === "done"[\s\S]*?hideCamera03ScareOverlay\(\)/);
  assert.doesNotMatch(main, /phase === "done"[\s\S]*?stopSfx\(\["camera03Jumpscare"\]\)/);
  for (const sound of ["openingJumpscare", "endingJumpscare", "camera03Jumpscare"]) {
    assert.match(soundtrack, new RegExp(`${sound}: \"/audio/sfx/[^\\\"]+\\.mp3\"`));
  }
  assert.match(main, /playPendingOffCameraVisualReveal\(feed\.id\)/);
  assert.match(styles, /data-off-camera-reveal="corridor-door"/);
  assert.match(styles, /data-off-camera-reveal="landing-lights"/);
  assert.match(styles, /data-off-camera-reveal="yard-reflection"/);
});

test("Camera 03 has pre-roll, synchronized impact, non-overlapping aftermath, and real SFX preloading", () => {
  const animator = readFileSync(new URL("../cctv-animator.js", import.meta.url), "utf8");
  const soundtrack = readFileSync(new URL("../soundtrack-manager.js", import.meta.url), "utf8");
  assert.match(animator, /tensionMs:\s*1100/);
  assert.match(animator, /phase:\s*"tension"/);
  assert.match(animator, /phase:\s*"cancelled"/);
  assert.match(main, /phase === "tension"[\s\S]*?playSfx\("cameraMalfunction"/);
  assert.match(main, /camera03ScareOverlay\.dataset\.phase = "reveal";[\s\S]*?playSfx\("camera03Jumpscare"/);
  assert.match(soundtrack, /function preloadSfx\(keys/);
  assert.match(soundtrack, /audio\.readyState >= 2/);
  assert.match(soundtrack, /onEnded = null/);
});

test("story action buttons route file review and CAMERA 03 commands to their workspace tabs", () => {
  assert.match(main, /renderServerChoices\(getPendingStoryActions\(serverStoryState\)\);[\s\S]*?renderDocumentArchive\(\);/);
  assert.match(main, /const pendingActions = result\.actions\.length[\s\S]*?getPendingStoryActions\(serverStoryState\);[\s\S]*?renderServerChoices\(pendingActions, \{ focusScene: Boolean\(pendingActions\.length\) \}\);/);
  assert.match(main, /\{ tab: "files", matches: \(command\) => \["CHOOSE TRUST NISA", "CHOOSE REPORT NISA"\]\.includes\(command\) \}/);
  assert.match(main, /\{ tab: "files", matches: \(command\) => command\.startsWith\("READ "\) \}/);
  assert.match(main, /\{ tab: "tracking", matches: \(command\) => \["CHOOSE FOLLOW SIGNAL", "CHOOSE SEVER LINK"\]\.includes\(command\) \}/);
  assert.match(main, /\{ tab: "cameras", matches: \(command\) => \/\^CAMERA/);
  assert.match(main, /"personnel-disappearance": new Set\([\s\S]*?READ PERSONNEL_DISAPPEARANCE\.PDF[\s\S]*?CHOOSE TRUST NISA/);
  assert.match(main, /"surveillance-log-004": new Set\(\["READ SURVEILLANCE_LOG_004\.LOG"\]\)/);
  assert.match(main, /archiveViewerStoryActions\.addEventListener\("click"[\s\S]*?runServerCommand\(button\.dataset\.terminalCommand\)/);
  assert.match(main, /serverStoryChoices\.scrollIntoView\(\{\s*block: "center"/);
});

test("MIRROR_MAP review stays visible in its viewer and advances into CAMERA 03", () => {
  assert.match(html, /id="archive-viewer-story-actions"/);
  assert.match(main, /"mirror-map": new Set\(\["READ MIRROR_MAP\.TXT", "CAMERA 03"\]\)/);
  assert.match(main, /normalizedCommand = canonicalCommand\.toUpperCase\(\)[\s\S]*normalizedCommand === "READ MIRROR_MAP\.TXT"[\s\S]*hasArchiveDocumentBeenRead\(serverStoryState, "mirror-map"\)[\s\S]*closeArchiveDocument/);
  assert.match(main, /archiveReadPending[\s\S]*scrollIntoView/);
  assert.match(main, /surveillanceLogReviewed[\s\S]*setWorkspaceTab\("tracking"\)/);
  assert.match(css, /\.archive-viewer__story-actions \{\s*position: relative;\s*z-index: 2;/);
  assert.match(css, /\.archive-viewer__story-actions[\s\S]*?\.server-interface__choices \.btn[\s\S]*?min-height: 44px/);
});

test("camera switches stop transient sounds and progress events persist for the hidden camera", () => {
  assert.match(main, /soundtrack\.stopSfx\(\[[\s\S]*?"camera03Jumpscare"[\s\S]*?"anomalyRadioWhisper"/);
  assert.match(main, /offCameraEventsSeen\.has\(`CAM\$\{id\}:off-camera-visit-\$\{serverStoryState\.cameraVisitCounts\[id\]\}`\)/);
  assert.match(main, /const eventId = `CAM\$\{backgroundId\}:off-camera-visit-\$\{visit\}`/);
  assert.match(main, /appendAnomalyLog\(backgroundId, message,[\s\S]*?`off-camera-visit-\$\{visit\}`\)/);
  assert.match(main, /elapsedSeconds >= 24/);
  assert.match(main, /document\.body\.classList\.add\("server-camera-open"\)/);
  assert.match(main, /document\.body\.classList\.remove\("server-camera-open"\)/);
  assert.match(readFileSync(new URL("../style.css", import.meta.url), "utf8"), /\.server-camera-open \.analytics-consent\s*\{\s*position:\s*relative/);
});

test("analytics consent stays out of the way while the server interface is open", () => {
  assert.match(main, /serverInterface\.hidden = false;\s*document\.body\.classList\.add\("server-interface-open"\)/);
  assert.match(main, /serverInterface\.hidden = true;\s*document\.body\.classList\.remove\("server-interface-open"\)/);
  const style = readFileSync(new URL("../style.css", import.meta.url), "utf8");
  assert.match(style, /\.server-interface-open \.analytics-consent\s*\{\s*position:\s*relative/);
  assert.match(style, /\.server-video-open \.analytics-consent,\s*\.server-document-open \.analytics-consent,\s*\.server-personal-open \.analytics-consent\s*\{\s*display:\s*none/);
});
